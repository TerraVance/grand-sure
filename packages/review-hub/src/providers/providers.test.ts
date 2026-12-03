import { describe, expect, it } from "vitest";
import { fakeFetch, now } from "../test-utils";
import { googleBusinessProfile, mapBusinessProfileReviews } from "./google-business-profile";
import { googlePlaces, mapPlacesReviews } from "./google-places";

const ctx = (impl: typeof fetch) => ({ fetchImpl: impl, now });

const bpConfig = (suffix: string) => ({
  clientId: "cid",
  clientSecret: "csecret",
  refreshToken: `refresh-${suffix}`, // the token cache is keyed by refresh token
  locationName: "accounts/1/locations/2",
});

describe("mapBusinessProfileReviews", () => {
  it("maps stars, hides unapproved replies, names anonymous users and sorts newest first", () => {
    const result = mapBusinessProfileReviews([
      { reviewId: "old", starRating: "FOUR", comment: " Good ", createTime: "2025-01-01T00:00:00Z", reviewer: { displayName: "Ravi" } },
      {
        reviewId: "new",
        starRating: "FIVE",
        comment: "Best",
        createTime: "2026-01-01T00:00:00Z",
        reviewer: { displayName: "Secret", isAnonymous: true },
        reviewReply: { comment: "Thanks!", updateTime: "2026-01-02T00:00:00Z", reviewReplyState: "APPROVED" },
      },
      { reviewId: "pending", starRating: "FIVE", comment: "x", createTime: "2025-06-01T00:00:00Z", reviewReply: { comment: "later", reviewReplyState: "PENDING" } },
      { reviewId: "no-text", starRating: "FIVE", comment: "  " },
      { reviewId: "no-stars", comment: "hello" },
    ]);

    expect(result.map((r) => r.id)).toEqual(["new", "pending", "old"]);
    expect(result[0]).toMatchObject({
      authorName: "Google user",
      rating: 5,
      reply: { text: "Thanks!", repliedAt: "2026-01-02T00:00:00Z" },
    });
    expect(result[1].reply).toBeNull();
    expect(result[2]).toMatchObject({ text: "Good", rating: 4, authorName: "Ravi" });
  });
});

describe("googleBusinessProfile", () => {
  it("has the right capabilities", () => {
    expect(googleBusinessProfile.capabilities).toEqual({ fullHistory: true, reply: true });
  });

  it("rejects a bad config without leaking the secret values", () => {
    expect(() =>
      googleBusinessProfile.parseConfig({ clientId: "cid", clientSecret: "TOPSECRET", refreshToken: "tok", locationName: "../etc" }),
    ).toThrow(/locationName/);
    try {
      googleBusinessProfile.parseConfig({ clientId: "cid", clientSecret: "TOPSECRET", refreshToken: "tok", locationName: "../etc" });
    } catch (error) {
      expect((error as Error).message).not.toContain("TOPSECRET");
    }
  });

  it("refreshes the token once, follows page tokens and reports a complete list", async () => {
    const { impl, calls } = fakeFetch((url) => {
      if (url.hostname === "oauth2.googleapis.com") return { access_token: "AT", expires_in: 3600 };
      if (!url.searchParams.get("pageToken")) {
        return {
          averageRating: 4.8,
          totalReviewCount: 3,
          nextPageToken: "p2",
          reviews: [{ reviewId: "a", starRating: "FIVE", comment: "one", createTime: "2026-02-01T00:00:00Z" }],
        };
      }
      return { reviews: [{ reviewId: "b", starRating: "FIVE", comment: "two", createTime: "2026-01-01T00:00:00Z" }] };
    });

    const config = googleBusinessProfile.parseConfig(bpConfig("paged"));
    const result = await googleBusinessProfile.fetchReviews(config, ctx(impl));

    expect(result).toMatchObject({ provider: "google-business-profile", complete: true, averageRating: 4.8, totalReviewCount: 3 });
    expect(result.reviews.map((r) => r.id)).toEqual(["a", "b"]);

    const apiCalls = calls.filter((c) => c.url.hostname === "mybusiness.googleapis.com");
    expect(apiCalls).toHaveLength(2);
    expect(apiCalls[0].url.pathname).toBe("/v4/accounts/1/locations/2/reviews");
    expect((apiCalls[0].init?.headers as Record<string, string>).Authorization).toBe("Bearer AT");

    // Second fetch reuses the cached token: no further OAuth call.
    await googleBusinessProfile.fetchReviews(config, ctx(impl));
    expect(calls.filter((c) => c.url.hostname === "oauth2.googleapis.com")).toHaveLength(1);
  });

  it("marks the result incomplete when the page cap is hit", async () => {
    const { impl } = fakeFetch((url) =>
      url.hostname === "oauth2.googleapis.com"
        ? { access_token: "AT" }
        : { nextPageToken: "more", reviews: [{ reviewId: `r${Math.random()}`, starRating: "FIVE", comment: "x" }] },
    );
    const config = googleBusinessProfile.parseConfig(bpConfig("cap"));
    const result = await googleBusinessProfile.fetchReviews(config, ctx(impl));
    expect(result.complete).toBe(false);
  });

  it("throws on provider errors so the sync can record them", async () => {
    const { impl } = fakeFetch((url) =>
      url.hostname === "oauth2.googleapis.com" ? { access_token: "AT" } : new Response("nope", { status: 403 }),
    );
    const config = googleBusinessProfile.parseConfig(bpConfig("403"));
    await expect(googleBusinessProfile.fetchReviews(config, ctx(impl))).rejects.toThrow(/403/);
  });

  it("posts a reply with PUT and returns the stored reply", async () => {
    const { impl, calls } = fakeFetch((url) =>
      url.hostname === "oauth2.googleapis.com"
        ? { access_token: "AT" }
        : { comment: "Thank you!", updateTime: "2026-03-01T00:00:00Z" },
    );
    const config = googleBusinessProfile.parseConfig(bpConfig("reply"));
    const reply = await googleBusinessProfile.replyToReview!(config, "rev/1", "  Thank you!  ", ctx(impl));

    expect(reply).toEqual({ text: "Thank you!", repliedAt: "2026-03-01T00:00:00Z" });
    const put = calls.find((c) => c.init?.method === "PUT")!;
    expect(put.url.pathname).toBe("/v4/accounts/1/locations/2/reviews/rev%2F1/reply");
    expect(JSON.parse(put.init!.body as string)).toEqual({ comment: "Thank you!" });
  });

  it("refuses an empty or oversized reply before calling Google", async () => {
    const { impl, calls } = fakeFetch(() => ({}));
    const config = googleBusinessProfile.parseConfig(bpConfig("limits"));
    await expect(googleBusinessProfile.replyToReview!(config, "r", "   ", ctx(impl))).rejects.toThrow(/empty/);
    await expect(googleBusinessProfile.replyToReview!(config, "r", "x".repeat(4097), ctx(impl))).rejects.toThrow(/longer/);
    expect(calls).toHaveLength(0);
  });
});

describe("googlePlaces", () => {
  it("is limited and read-only", () => {
    expect(googlePlaces.capabilities).toEqual({ fullHistory: false, reply: false });
  });

  it("sends the field mask and never claims a complete list", async () => {
    const { impl, calls } = fakeFetch(() => ({
      rating: 4.6,
      userRatingCount: 120,
      reviews: [
        { name: "places/x/reviews/1", rating: 5, text: { text: "Lovely" }, authorAttribution: { displayName: "Meena" }, publishTime: "2026-01-01T00:00:00Z" },
      ],
    }));
    const config = googlePlaces.parseConfig({ apiKey: "KEY", placeId: "abc/def" });
    const result = await googlePlaces.fetchReviews(config, ctx(impl));

    expect(result).toMatchObject({ complete: false, averageRating: 4.6, totalReviewCount: 120 });
    expect(result.reviews[0]).toMatchObject({ authorName: "Meena", rating: 5, reply: null });
    expect(calls[0].url.pathname).toBe("/v1/places/abc%2Fdef");
    expect((calls[0].init?.headers as Record<string, string>)["X-Goog-FieldMask"]).toBe("rating,userRatingCount,reviews");
  });

  it("skips reviews without text or a rating", () => {
    expect(mapPlacesReviews([{ rating: 5 }, { text: { text: "hi" } }, { rating: 4, text: { text: "ok" } }])).toHaveLength(1);
  });
});
