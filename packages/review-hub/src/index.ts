/**
 * review-hub: sync business reviews from Google (and other providers) into your own
 * database, serve them over a JSON API, and embed them anywhere.
 *
 * This entry point is SERVER side. For browser code use `review-hub/client`,
 * `review-hub/react` or `review-hub/widget`.
 */

export { createReviewsService } from "./service";
export type { LocationStatus, ReviewsService, ReviewsServiceOptions } from "./service";

export { readLocationsFromEnv, parseLocations } from "./locations";
export type { EnvDefaults, LocationConfig } from "./locations";

export { createProviderRegistry, builtInProviders } from "./providers/registry";
export { defineProvider } from "./providers/types";
export type {
  ProviderCapabilities,
  ProviderContext,
  ProviderRegistry,
  ReviewProvider,
} from "./providers/types";
export { googleBusinessProfile, GOOGLE_BUSINESS_PROFILE } from "./providers/google-business-profile";
export { googlePlaces, GOOGLE_PLACES } from "./providers/google-places";

export { syncLocation, refreshIfStale, shouldRefresh } from "./sync";
export type { SyncDeps, SyncResult } from "./sync";
export { STALE_AFTER_MS, RETRY_BACKOFF_MS, LOCK_TTL_MS } from "./sync";

export type { ListOptions, ReviewCounts, ReviewStore, SaveResult, SyncState } from "./store";

export { ReviewsError, LocationConfigError } from "./errors";
export type { ReviewsErrorCode } from "./errors";

export { providerLabel } from "./brand";
export { isValidBearer, parseReviewsQuery, DEFAULT_LIMIT, MAX_LIMIT } from "./support";

export type {
  FetchedReviews,
  LocationSummary,
  ManagedReview,
  ProviderId,
  Review,
  ReviewReply,
  ReviewsApiResponse,
  ReviewsStats,
} from "./types";
