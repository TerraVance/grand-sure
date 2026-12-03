import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaReviewStore } from "./prisma";
import { makeReview, NOW } from "./test-utils";
import type { FetchedReviews } from "./types";

/**
 * Runs against a REAL Postgres, only when REVIEWS_TEST_DATABASE_URL is set, for example:
 *   REVIEWS_TEST_DATABASE_URL=postgresql://... npx vitest run prisma.integration
 * The database must already have the schema (prisma migrate deploy). Every run uses random
 * location ids and removes only its own rows, so it is safe on a shared dev database.
 */
const url = process.env.REVIEWS_TEST_DATABASE_URL;

describe.skipIf(!url)("createPrismaReviewStore (real Postgres)", () => {
  const prisma = new PrismaClient({ datasourceUrl: url ?? "postgresql://unused" });
  const store = createPrismaReviewStore(prisma);
  const suffix = randomUUID().slice(0, 8);
  const loc = `it-${suffix}-a`;
  const other = `it-${suffix}-b`;
  const fresh = `it-${suffix}-c`;
  const created = [loc, other, fresh];

  afterAll(async () => {
    await prisma.externalReview.deleteMany({ where: { locationId: { in: created } } });
    await prisma.externalReviewSyncState.deleteMany({ where: { locationId: { in: created } } });
    await prisma.$disconnect();
  });

  const fetched = (reviews: ReturnType<typeof makeReview>[], over: Partial<FetchedReviews> = {}): FetchedReviews => ({
    provider: "google-business-profile",
    complete: true,
    averageRating: 4.5,
    totalReviewCount: reviews.length,
    reviews,
    ...over,
  });

  it("has no state before the first sync", async () => {
    expect(await store.getState(loc)).toBeNull();
    expect(await store.getCounts(loc)).toEqual({ stored: 0, hidden: 0, pinned: 0 });
  });

  it("hands out the lock to one caller at a time and lets it expire", async () => {
    expect(await store.acquireLock(loc, NOW, 120_000)).toBe(true);
    expect(await store.acquireLock(loc, NOW, 120_000)).toBe(false);
    expect(await store.acquireLock(loc, new Date(NOW.getTime() + 121_000), 120_000)).toBe(true);
    expect((await store.getState(loc))?.lastAttemptAt).not.toBeNull();
  });

  it("saves reviews, stats and releases the lock; flags and replies survive later syncs", async () => {
    await store.saveSuccess(loc, fetched([makeReview({ id: "a", text: "v1" }), makeReview({ id: "b" })]), NOW);

    expect(await store.getState(loc)).toMatchObject({ provider: "google-business-profile", averageRating: 4.5, lastError: null });
    expect(await store.acquireLock(loc, NOW, 120_000)).toBe(true); // lock was released by saveSuccess

    expect(await store.setFlags(loc, "a", { isHidden: true, isPinned: true })).toBe(true);
    expect(await store.setReply(loc, "a", { text: "Thanks", repliedAt: NOW.toISOString() })).toBe(true);

    // The provider is the source of truth for content and replies: new text, no reply any more.
    // Our own moderation choices (hide / pin) must survive.
    const result = await store.saveSuccess(loc, fetched([makeReview({ id: "a", text: "v2" }), makeReview({ id: "b" })]), NOW);
    expect(result).toEqual({ upserted: 2, pruned: 0 });

    const a = await store.getReview(loc, "a");
    expect(a).toMatchObject({ text: "v2", isHidden: true, isPinned: true, reply: null });
    expect(await store.getCounts(loc)).toEqual({ stored: 2, hidden: 1, pinned: 1 });
  });

  it("lists visible reviews only, newest first, with pagination totals", async () => {
    await store.saveSuccess(
      loc,
      fetched([
        makeReview({ id: "a", reply: { text: "Thanks", repliedAt: NOW.toISOString() } }),
        makeReview({ id: "b", publishedAt: "2026-03-01T00:00:00.000Z" }),
        makeReview({ id: "c", publishedAt: "2026-02-01T00:00:00.000Z" }),
      ]),
      NOW,
    );

    const visible = await store.listVisible(loc, { limit: 1, offset: 0 });
    expect(visible.total).toBe(2); // "a" is hidden
    expect(visible.reviews.map((r) => r.id)).toEqual(["b"]);
    expect(visible.reviews[0]).not.toHaveProperty("isHidden");

    expect((await store.listVisible(loc, { limit: 5, offset: 1 })).reviews.map((r) => r.id)).toEqual(["c"]);

    const all = await store.listAll(loc, { limit: 10, offset: 0 });
    expect(all.reviews.map((r) => r.id)).toEqual(["a", "b", "c"]); // pinned "a" first
    expect(all.reviews[0]).toMatchObject({ isHidden: true, isPinned: true, reply: { text: "Thanks" } });
  });

  it("prunes only complete, non-empty fetches, and only inside its own location", async () => {
    await store.saveSuccess(other, fetched([makeReview({ id: "x" })]), NOW);

    expect(await store.saveSuccess(loc, fetched([makeReview({ id: "b" })], { complete: false }), NOW)).toMatchObject({ pruned: 0 });
    expect(await store.saveSuccess(loc, fetched([]), NOW)).toMatchObject({ pruned: 0 });
    expect((await store.getCounts(loc)).stored).toBe(3);

    expect(await store.saveSuccess(loc, fetched([makeReview({ id: "b" })]), NOW)).toMatchObject({ pruned: 2 });
    expect((await store.listAll(loc, { limit: 10, offset: 0 })).reviews.map((r) => r.id)).toEqual(["b"]);
    expect((await store.getCounts(other)).stored).toBe(1);
  });

  it("handles a large first import in chunks", async () => {
    const many = Array.from({ length: 250 }, (_, i) =>
      makeReview({ id: `bulk-${String(i).padStart(3, "0")}`, publishedAt: new Date(NOW.getTime() - i * 1000).toISOString() }),
    );
    const result = await store.saveSuccess(other, fetched(many), NOW);
    expect(result).toEqual({ upserted: 250, pruned: 1 }); // "x" is no longer in the complete list
    expect((await store.getCounts(other)).stored).toBe(250);
  });

  it("records results even when no lock row exists yet", async () => {
    await store.saveFailure(fresh, "first ever attempt failed", NOW);
    expect(await store.getState(fresh)).toMatchObject({ lastError: "first ever attempt failed" });

    await store.saveSuccess(fresh, fetched([makeReview({ id: "only" })]), NOW);
    expect(await store.getState(fresh)).toMatchObject({ lastError: null, averageRating: 4.5 });
    expect((await store.getCounts(fresh)).stored).toBe(1);
  });

  it("returns false for unknown reviews and records failures without touching data", async () => {
    expect(await store.setFlags(loc, "missing", { isHidden: true })).toBe(false);
    expect(await store.setReply(loc, "missing", null)).toBe(false);
    expect(await store.getReview(loc, "missing")).toBeNull();

    await store.saveFailure(loc, "quota exceeded", NOW);
    expect(await store.getState(loc)).toMatchObject({ lastError: "quota exceeded" });
    expect((await store.getCounts(loc)).stored).toBe(1);
  });
});
