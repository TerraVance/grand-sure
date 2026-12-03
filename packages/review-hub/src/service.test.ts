import { describe, expect, it } from "vitest";
import { LocationConfigError, ReviewsError } from "./index";
import { createReviewsService } from "./service";
import { createMemoryStore } from "./testing";
import { fakeProvider, makeLocation, makeReview, now } from "./test-utils";

function setup(options: { canReply?: boolean; locations?: ReturnType<typeof makeLocation>[] } = {}) {
  const fake = fakeProvider({ canReply: options.canReply });
  const store = createMemoryStore();
  const service = createReviewsService({
    store,
    locations: options.locations ?? [makeLocation()],
    providers: [fake.provider],
    now,
  });
  return { ...fake, store, service };
}

const page = { limit: 10, offset: 0 };

describe("getPublicReviews", () => {
  it("serves stored reviews with stats, pins first and hides hidden ones", async () => {
    const { service, state } = setup();
    state.reviews = [
      makeReview({ id: "old", publishedAt: "2025-01-01T00:00:00Z" }),
      makeReview({ id: "new", publishedAt: "2026-01-01T00:00:00Z" }),
      makeReview({ id: "spam", publishedAt: "2026-02-01T00:00:00Z" }),
    ];
    await service.syncLocation("default");
    await service.setHidden("default", "spam", true);
    await service.setPinned("default", "old", true);

    const body = await service.getPublicReviews(undefined, page);

    expect(body?.reviews.map((r) => r.id)).toEqual(["old", "new"]);
    expect(body?.page.total).toBe(2);
    expect(body?.stats).toMatchObject({ provider: "fake", averageRating: 4.5, lastSyncedAt: now().toISOString() });
    expect(body?.location).toEqual({ id: "default", name: "Shop", reviewsUrl: "https://maps.example.com/shop" });
    // Moderation flags are internal and never leave the server.
    expect(body?.reviews[0]).not.toHaveProperty("isHidden");
    expect(JSON.stringify(body)).not.toContain("providerConfig");
  });

  it("returns null for an unknown location but an empty answer when nothing is configured", async () => {
    const { service } = setup();
    expect(await service.getPublicReviews("nope", page)).toBeNull();

    const empty = createReviewsService({ store: createMemoryStore(), locations: [] });
    expect(await empty.getPublicReviews(undefined, page)).toMatchObject({ reviews: [], page: { total: 0 } });
    expect(await empty.getPublicReviews("x", page)).toBeNull();
  });

  it("keeps locations isolated from each other", async () => {
    const { service, state, store } = setup({ locations: [makeLocation({ id: "a" }), makeLocation({ id: "b" })] });
    state.reviews = [makeReview({ id: "only-a" })];
    await service.syncLocation("a");

    expect((await service.getPublicReviews("a", page))?.reviews).toHaveLength(1);
    expect((await service.getPublicReviews("b", page))?.reviews).toHaveLength(0);
    expect(store.snapshot("b")).toHaveLength(0);
  });
});

describe("configuration", () => {
  it("reports configuration errors instead of throwing from configError()", () => {
    const service = createReviewsService({
      store: createMemoryStore(),
      locations: () => {
        throw new LocationConfigError("REVIEWS_LOCATIONS is not valid JSON");
      },
    });
    expect(service.configError()).toBe("REVIEWS_LOCATIONS is not valid JSON");
    expect(() => service.listLocations()).toThrow(LocationConfigError);
  });
});

describe("getStatus", () => {
  it("describes each location without exposing secrets", async () => {
    const { service, state } = setup({
      locations: [
        makeLocation({ id: "ok", providerConfig: { apiKey: "TOPSECRET" } }),
        makeLocation({ id: "broken", providerConfig: { bad: true } }),
        makeLocation({ id: "unknown", provider: "mystery" }),
      ],
    });
    state.reviews = [makeReview()];
    await service.syncLocation("ok");

    const statuses = await service.getStatus();
    const byId = Object.fromEntries(statuses.map((s) => [s.id, s]));

    expect(byId.ok).toMatchObject({ configProblem: null, providerLabel: "Fake", counts: { stored: 1, hidden: 0, pinned: 0 } });
    expect(byId.broken.configProblem).toBe("bad config");
    expect(byId.unknown.configProblem).toBe('Unknown provider "mystery"');
    expect(JSON.stringify(statuses)).not.toContain("TOPSECRET");
  });
});

describe("syncAll", () => {
  it("lets one failing location not stop the others", async () => {
    const { service, state } = setup({
      locations: [makeLocation({ id: "bad", providerConfig: { bad: true } }), makeLocation({ id: "good" })],
    });
    state.reviews = [makeReview()];

    const results = await service.syncAll();
    expect(results.bad.status).toBe("error");
    expect(results.good.status).toBe("ok");
  });
});

describe("moderation", () => {
  it("throws NOT_FOUND for unknown reviews or locations", async () => {
    const { service } = setup();
    await expect(service.setHidden("default", "missing", true)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(service.setPinned("nope", "x", true)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lists everything, including hidden reviews, for the admin", async () => {
    const { service, state } = setup();
    state.reviews = [makeReview({ id: "a" }), makeReview({ id: "b" })];
    await service.syncLocation("default");
    await service.setHidden("default", "a", true);

    const managed = await service.listManagedReviews("default", page);
    expect(managed?.total).toBe(2);
    expect(managed?.reviews.find((r) => r.id === "a")).toMatchObject({ isHidden: true });
    expect(await service.listManagedReviews("nope", page)).toBeNull();
  });
});

describe("reply", () => {
  async function withReview(canReply = true) {
    const ctx = setup({ canReply });
    ctx.state.reviews = [makeReview({ id: "r1" })];
    await ctx.service.syncLocation("default");
    return ctx;
  }

  it("posts to the provider first, then stores the reply so the site shows it", async () => {
    const { service, calls } = await withReview();

    const reply = await service.reply("default", "r1", "  Thank you!  ");

    expect(reply.text).toBe("Thank you!");
    expect(calls.reply).toEqual([{ reviewId: "r1", text: "Thank you!" }]);
    const body = await service.getPublicReviews("default", page);
    expect(body?.reviews[0].reply).toMatchObject({ text: "Thank you!" });
  });

  it("stores nothing when the provider rejects the reply", async () => {
    const { service, state } = await withReview();
    state.replyError = "Google said no";

    await expect(service.reply("default", "r1", "Hello")).rejects.toThrow("Google said no");
    expect((await service.getPublicReviews("default", page))?.reviews[0].reply).toBeNull();
  });

  it.each([
    ["empty text", "default", "r1", "   ", "INVALID"],
    ["oversized text", "default", "r1", "é".repeat(2100), "INVALID"], // 2 bytes each > 4096
    ["unknown review", "default", "missing", "Hi", "NOT_FOUND"],
    ["unknown location", "nope", "r1", "Hi", "NOT_FOUND"],
  ])("rejects %s", async (_label, location, id, text, code) => {
    const { service, calls } = await withReview();
    const error = await service.reply(location, id, text).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ReviewsError);
    expect(error).toMatchObject({ code });
    expect(calls.reply).toHaveLength(0);
  });

  it("refuses providers that cannot reply", async () => {
    const { service } = await withReview(false);
    await expect(service.reply("default", "r1", "Hi")).rejects.toMatchObject({ code: "UNSUPPORTED" });
  });
});
