import type { LocationConfig } from "./locations";
import { defineProvider } from "./providers/types";
import type { Review, ReviewReply } from "./types";

export const NOW = new Date("2026-06-01T12:00:00.000Z");
export const now = () => NOW;

export function makeReview(over: Partial<Review> = {}): Review {
  return {
    id: "r1",
    authorName: "Asha",
    rating: 5,
    text: "Great work",
    publishedAt: "2026-01-01T00:00:00.000Z",
    reply: null,
    ...over,
  };
}

export function makeLocation(over: Partial<LocationConfig> = {}): LocationConfig {
  return {
    id: "default",
    name: "Shop",
    provider: "fake",
    providerConfig: {},
    reviewsUrl: "https://maps.example.com/shop",
    allowedOrigins: [],
    ...over,
  };
}

interface FakeState {
  reviews: Review[];
  complete: boolean;
  fetchError: string | null;
  replyError: string | null;
}

/** A controllable provider for tests. Mutate `state` between calls to change what it returns. */
export function fakeProvider(initial: Partial<FakeState> & { canReply?: boolean } = {}) {
  const state: FakeState = {
    reviews: initial.reviews ?? [],
    complete: initial.complete ?? true,
    fetchError: initial.fetchError ?? null,
    replyError: initial.replyError ?? null,
  };
  const calls = { fetch: 0, reply: [] as Array<{ reviewId: string; text: string }> };

  const provider = defineProvider<Record<string, unknown>>({
    id: "fake",
    label: "Fake",
    capabilities: { fullHistory: true, reply: initial.canReply ?? true },
    parseConfig(raw) {
      if (typeof raw === "object" && raw !== null && "bad" in raw) throw new Error("bad config");
      return (raw ?? {}) as Record<string, unknown>;
    },
    async fetchReviews() {
      calls.fetch++;
      if (state.fetchError) throw new Error(state.fetchError);
      return {
        provider: "fake",
        complete: state.complete,
        averageRating: 4.5,
        totalReviewCount: state.reviews.length,
        reviews: state.reviews,
      };
    },
    async replyToReview(_config, reviewId, text): Promise<ReviewReply> {
      calls.reply.push({ reviewId, text });
      if (state.replyError) throw new Error(state.replyError);
      return { text, repliedAt: NOW.toISOString() };
    },
  });

  return { provider, state, calls };
}

type Handler = (url: URL, init: RequestInit | undefined) => unknown | Response;

/** A fetch stand-in. The handler returns a JSON-able body or a Response; every call is recorded. */
export function fakeFetch(handler: Handler) {
  const calls: Array<{ url: URL; init: RequestInit | undefined }> = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
    calls.push({ url, init });
    const result = handler(url, init);
    return result instanceof Response ? result : new Response(JSON.stringify(result), { status: 200 });
  }) as typeof fetch;
  return { impl, calls };
}
