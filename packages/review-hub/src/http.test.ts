import { describe, expect, it, vi } from "vitest";
import { createReviewsHttp, DEFAULT_CACHE_CONTROL } from "./http";
import { createReviewsService } from "./service";
import { createMemoryStore } from "./testing";
import { fakeProvider, makeLocation, makeReview, now } from "./test-utils";

async function setup(
  options: {
    allowedOrigins?: string[];
    cronSecret?: string;
    schedule?: boolean;
    locations?: ReturnType<typeof makeLocation>[];
  } = {},
) {
  const fake = fakeProvider({ reviews: [makeReview({ id: "a" })] });
  const store = createMemoryStore();
  const service = createReviewsService({
    store,
    providers: [fake.provider],
    now,
    locations: options.locations ?? [makeLocation({ allowedOrigins: options.allowedOrigins ?? [] })],
  });
  await service.syncAll();
  fake.calls.fetch = 0;

  const background: Array<() => Promise<void>> = [];
  const logger = { error: vi.fn() };
  const http = createReviewsHttp({
    service,
    cronSecret: () => options.cronSecret,
    scheduleBackground: options.schedule ? (task) => void background.push(task) : undefined,
    logger,
  });
  return { ...fake, store, service, http, background, logger };
}

const get = (path: string, headers: Record<string, string> = {}) =>
  new Request(`https://site.test/api/reviews${path}`, { headers });

describe("GET /api/reviews", () => {
  it("returns reviews with a CDN-friendly cache header and no CORS for same-origin setups", async () => {
    const { http } = await setup();
    const res = await http.getReviews(get("?limit=3"));

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe(DEFAULT_CACHE_CONTROL);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(res.headers.get("Vary")).toBeNull();
    const body = await res.json();
    expect(body.reviews).toHaveLength(1);
    expect(body.page).toEqual({ limit: 3, offset: 0, total: 1 });
  });

  it("answers 400 for a bad query and 404 for an unknown location", async () => {
    const { http } = await setup();
    const bad = await http.getReviews(get("?limit=999"));
    expect(bad.status).toBe(400);
    expect(bad.headers.get("Cache-Control")).toBe("no-store");
    expect((await bad.json()).fieldErrors.limit).toBeDefined();

    expect((await http.getReviews(get("?location=nope"))).status).toBe(404);
  });

  it("selects a location by slug", async () => {
    const { http } = await setup({ locations: [makeLocation({ id: "a" }), makeLocation({ id: "b", name: "Branch" })] });
    expect((await (await http.getReviews(get("?location=b"))).json()).location.name).toBe("Branch");
    expect((await (await http.getReviews(get(""))).json()).location.id).toBe("a");
  });

  it("answers 503 and logs when the store fails, without leaking the error", async () => {
    const { http, store, logger } = await setup();
    store.getState = async () => {
      throw new Error("db password leaked here");
    };
    const res = await http.getReviews(get(""));

    expect(res.status).toBe(503);
    expect(await res.text()).not.toContain("password");
    expect(logger.error).toHaveBeenCalled();
  });

  describe("CORS", () => {
    it("echoes an allowed origin and varies on Origin", async () => {
      const { http } = await setup({ allowedOrigins: ["https://client.com"] });
      const res = await http.getReviews(get("", { origin: "https://client.com" }));
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://client.com");
      expect(res.headers.get("Vary")).toBe("Origin");
    });

    it("does not allow other origins (but still varies so caches stay correct)", async () => {
      const { http } = await setup({ allowedOrigins: ["https://client.com"] });
      const res = await http.getReviews(get("", { origin: "https://evil.com" }));
      expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
      expect(res.headers.get("Vary")).toBe("Origin");
    });

    it("supports the * wildcard", async () => {
      const { http } = await setup({ allowedOrigins: ["*"] });
      const res = await http.getReviews(get("", { origin: "https://anything.com" }));
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    });

    it("answers preflight only for allowed origins", async () => {
      const { http } = await setup({ allowedOrigins: ["https://client.com"] });
      const ok = http.optionsReviews(new Request("https://site.test/api/reviews", { method: "OPTIONS", headers: { origin: "https://client.com" } }));
      expect(ok.status).toBe(204);
      expect(ok.headers.get("Access-Control-Allow-Origin")).toBe("https://client.com");
      expect(ok.headers.get("Access-Control-Allow-Methods")).toBe("GET, OPTIONS");

      const denied = http.optionsReviews(new Request("https://site.test/api/reviews", { method: "OPTIONS", headers: { origin: "https://evil.com" } }));
      expect(denied.status).toBe(204);
      expect(denied.headers.get("Access-Control-Allow-Origin")).toBeNull();
    });

    it("applies the rules of the location that was asked for", async () => {
      const { http } = await setup({
        locations: [makeLocation({ id: "a", allowedOrigins: [] }), makeLocation({ id: "b", allowedOrigins: ["https://client.com"] })],
      });
      const origin = { origin: "https://client.com" };
      expect((await http.getReviews(get("?location=a", origin))).headers.get("Access-Control-Allow-Origin")).toBeNull();
      expect((await http.getReviews(get("?location=b", origin))).headers.get("Access-Control-Allow-Origin")).toBe("https://client.com");
    });
  });

  describe("background refresh", () => {
    it("is scheduled after the response and skips fresh data", async () => {
      const { http, background, calls } = await setup({ schedule: true });
      await http.getReviews(get(""));
      expect(background).toHaveLength(1);
      await background[0]();
      expect(calls.fetch).toBe(0); // just synced in setup: fresh
    });

    it("syncs stale data and swallows (but logs) failures", async () => {
      const { http, background, store, state, logger } = await setup({ schedule: true });
      // Pretend the last sync (and attempt) happened long ago.
      store.getState = async () => ({
        provider: "fake", averageRating: 5, totalReviewCount: 1, lastSyncedAt: new Date(0), lastAttemptAt: new Date(0), lastError: null,
      });
      state.fetchError = "boom";

      await http.getReviews(get(""));
      await expect(background[0]()).resolves.toBeUndefined();
      expect(logger.error).toHaveBeenCalledWith(expect.stringContaining("background sync failed"), "boom");
    });
  });
});

describe("sync endpoint", () => {
  const sync = (path = "", auth?: string) =>
    new Request(`https://site.test/api/reviews/sync${path}`, { headers: auth ? { authorization: auth } : {} });

  it("is disabled without a secret", async () => {
    const { http } = await setup();
    expect((await http.sync(sync())).status).toBe(503);
  });

  it("rejects missing and wrong secrets", async () => {
    const { http, calls } = await setup({ cronSecret: "s3cret" });
    expect((await http.sync(sync())).status).toBe(401);
    expect((await http.sync(sync("", "Bearer wrong"))).status).toBe(401);
    expect(calls.fetch).toBe(0);
  });

  it("syncs every location with the right secret", async () => {
    const { http, calls } = await setup({ cronSecret: "s3cret" });
    const res = await http.sync(sync("", "Bearer s3cret"));
    expect(res.status).toBe(200);
    expect((await res.json()).results.default.status).toBe("ok");
    expect(calls.fetch).toBe(1);
  });

  it("can target one location and 404s on unknown ones", async () => {
    const { http } = await setup({ cronSecret: "s3cret" });
    expect((await http.sync(sync("?location=nope", "Bearer s3cret"))).status).toBe(404);
    expect((await http.sync(sync("?location=default", "Bearer s3cret"))).status).toBe(200);
  });

  it("answers 502 when a sync fails so the scheduler notices", async () => {
    const { http, state } = await setup({ cronSecret: "s3cret" });
    state.fetchError = "quota";
    const res = await http.sync(sync("", "Bearer s3cret"));
    expect(res.status).toBe(502);
    expect((await res.json()).results.default).toEqual({ status: "error", message: "quota" });
  });
});
