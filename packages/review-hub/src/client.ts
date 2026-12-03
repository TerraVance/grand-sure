import type { ReviewsApiResponse } from "./types";

export type { ManagedReview, Review, ReviewReply, ReviewsApiResponse, ReviewsStats, LocationSummary } from "./types";
export { providerLabel } from "./brand";

export interface FetchReviewsOptions {
  /** Base URL of the site that serves the API. Empty string means same origin. */
  apiBase?: string;
  /** Location id. Omit for the default (first configured) location. */
  location?: string;
  limit?: number;
  offset?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

/**
 * Calls GET /api/reviews from the browser (or anywhere) and checks the response shape.
 * Throws on network errors, non-2xx responses and malformed bodies. Browser safe: this file
 * must not import anything server only.
 */
export async function fetchReviewsApi(options: FetchReviewsOptions = {}): Promise<ReviewsApiResponse> {
  const params = new URLSearchParams();
  if (options.location) params.set("location", options.location);
  if (options.limit !== undefined) params.set("limit", String(options.limit));
  if (options.offset !== undefined) params.set("offset", String(options.offset));
  const query = params.toString();

  const base = (options.apiBase ?? "").replace(/\/+$/, "");
  const url = `${base}/api/reviews${query ? `?${query}` : ""}`;

  const response = await (options.fetchImpl ?? fetch)(url, { signal: options.signal });
  if (!response.ok) throw new Error(`Reviews request failed (${response.status})`);

  const body: unknown = await response.json();
  if (!isReviewsApiResponse(body)) throw new Error("Reviews response had an unexpected shape");
  return body;
}

export function isReviewsApiResponse(value: unknown): value is ReviewsApiResponse {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    Array.isArray(v.reviews) &&
    typeof v.stats === "object" &&
    v.stats !== null &&
    typeof v.location === "object" &&
    v.location !== null
  );
}
