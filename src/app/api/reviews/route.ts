import { reviewsHttp } from "@/server/reviews";

export const runtime = "nodejs";

/**
 * GET /api/reviews?location=&limit=6&offset=0
 *
 * Public, read-only. Serves reviews from our database and never calls the provider while the
 * visitor waits; stale data is refreshed in the background. Other sites may call it from the
 * browser only if their origin is allowed for that location (see packages/review-hub/README.md).
 */
export const GET = (request: Request) => reviewsHttp.getReviews(request);

export const OPTIONS = (request: Request) => reviewsHttp.optionsReviews(request);
