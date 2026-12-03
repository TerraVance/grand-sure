import { describe, expect, it } from "vitest";
import { createProviderRegistry } from "./providers/registry";
import { refreshIfStale, RETRY_BACKOFF_MS, shouldRefresh, STALE_AFTER_MS, syncLocation } from "./sync";
import { createMemoryStore } from "./testing";
import { fakeProvider, makeLocation, makeReview, NOW, now } from "./test-utils";

const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);

function setup(initial: Parameters<typeof fakeProvider>[0] = {}, locationOver = {}) {
  const fake = fakeProvider(initial);
  const store = createMemoryStore();
  const deps = {
    store,
    providers: createProviderRegistry([fake.provider]),
    location: makeLocation(locationOver),
    now,
  };
  return { ...fake, store, deps };
}

describe("syncLocation", () => {
  it("stores reviews and records the outcome", async () => {
    const { deps, store, state } = setup();
    state.reviews = [makeReview({ id: "a" }), makeReview({ id: "b" })];

    const result = await syncLocation(deps);

    expect(result).toEqual({ status: "ok", provider: "fake", fetched: 2, upserted: 2, pruned: 0 });
    expect(store.snapshot().map((r) => r.id).sort()).toEqual(["a", "b"]);
    expect(await store.getState("default")).toMatchObject({ averageRating: 4.5, lastError: null, lastSyncedAt: NOW });
    expect(store.lock()).toBeNull();
  });

  it("keeps old reviews and records the error when the provider fails", async () => {
    const { deps, store, state } = setup({ reviews: [makeReview({ id: "a" })] });
    await syncLocation(deps);

    state.fetchError = "quota exceeded";
    const result = await syncLocation(deps);

    expect(result).toEqual({ status: "error", message: "quota exceeded" });
    expect(store.snapshot()).toHaveLength(1);
    expect(await store.getState("default")).toMatchObject({ lastError: "quota exceeded" });
    expect(store.lock()).toBeNull(); // lock released so the next attempt is not blocked
  });

  it("does not call the provider while another sync holds the lock", async () => {
    const { deps, store, calls } = setup();
    await store.acquireLock("default", now(), 120_000);

    expect(await syncLocation(deps)).toEqual({ status: "skipped", reason: "locked" });
    expect(calls.fetch).toBe(0);
  });

  it("takes over a lock that has expired", async () => {
    const { deps, store, calls } = setup();
    await store.acquireLock("default", minutesAgo(10), 120_000);

    expect((await syncLocation(deps)).status).toBe("ok");
    expect(calls.fetch).toBe(1);
  });

  it("records an unknown provider and an invalid config as errors, never throws", async () => {
    const unknown = setup({}, { provider: "does-not-exist" });
    expect(await syncLocation(unknown.deps)).toEqual({ status: "error", message: 'Unknown provider "does-not-exist"' });

    const bad = setup({}, { providerConfig: { bad: true } });
    expect(await syncLocation(bad.deps)).toEqual({ status: "error", message: "bad config" });
    expect(await bad.store.getState("default")).toMatchObject({ lastError: "bad config" });
  });

  it("removes reviews deleted at the source only when the list is complete", async () => {
    const { deps, store, state } = setup({ reviews: [makeReview({ id: "a" }), makeReview({ id: "b" })] });
    await syncLocation(deps);

    state.reviews = [makeReview({ id: "a" })];
    state.complete = false; // a sample (like Places): never prune
    expect(await syncLocation(deps)).toMatchObject({ pruned: 0 });
    expect(store.snapshot()).toHaveLength(2);

    state.complete = true;
    expect(await syncLocation(deps)).toMatchObject({ pruned: 1 });
    expect(store.snapshot().map((r) => r.id)).toEqual(["a"]);

    // An empty "complete" answer is treated as suspicious: keep what we have.
    state.reviews = [];
    expect(await syncLocation(deps)).toMatchObject({ pruned: 0 });
    expect(store.snapshot()).toHaveLength(1);
  });

  it("never overwrites hide/pin choices", async () => {
    const { deps, store, state } = setup({ reviews: [makeReview({ id: "a", text: "v1" })] });
    await syncLocation(deps);
    await store.setFlags("default", "a", { isHidden: true, isPinned: true });

    state.reviews = [makeReview({ id: "a", text: "v2" })];
    await syncLocation(deps);

    expect(store.snapshot()[0]).toMatchObject({ text: "v2", isHidden: true, isPinned: true });
  });
});

describe("shouldRefresh", () => {
  it("refreshes when never synced", () => {
    expect(shouldRefresh(null, NOW)).toBe(true);
  });

  const state = (over: object) => ({
    provider: null,
    averageRating: null,
    totalReviewCount: null,
    lastSyncedAt: null,
    lastAttemptAt: null,
    lastError: null,
    ...over,
  });

  it("leaves fresh data alone", () => {
    expect(shouldRefresh(state({ lastSyncedAt: minutesAgo(30) }), NOW)).toBe(false);
  });

  it("refreshes stale data", () => {
    expect(shouldRefresh(state({ lastSyncedAt: new Date(NOW.getTime() - STALE_AFTER_MS - 1) }), NOW)).toBe(true);
  });

  it("backs off after a recent attempt, even a failed one", () => {
    expect(shouldRefresh(state({ lastSyncedAt: minutesAgo(120), lastAttemptAt: minutesAgo(5) }), NOW)).toBe(false);
    expect(
      shouldRefresh(state({ lastSyncedAt: minutesAgo(120), lastAttemptAt: new Date(NOW.getTime() - RETRY_BACKOFF_MS - 1) }), NOW),
    ).toBe(true);
  });
});

describe("refreshIfStale", () => {
  it("syncs once, then does nothing while the data is fresh", async () => {
    const { deps, calls } = setup({ reviews: [makeReview()] });
    expect((await refreshIfStale(deps))?.status).toBe("ok");
    expect(await refreshIfStale(deps)).toBeNull();
    expect(calls.fetch).toBe(1);
  });
});
