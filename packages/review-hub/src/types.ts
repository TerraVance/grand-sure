/** Identifies a review source, e.g. "google-business-profile". Custom providers pick their own id. */
export type ProviderId = string;

export interface ReviewReply {
  text: string;
  /** RFC 3339 timestamp, or null when the provider does not say. */
  repliedAt: string | null;
}

/** A review as exposed to the public (API, widget, website). */
export interface Review {
  /** Stable id from the provider, unique within a location. */
  id: string;
  authorName: string;
  /** Whole stars, 1 to 5. */
  rating: number;
  text: string;
  /** RFC 3339 timestamp, or null when the provider omits it. */
  publishedAt: string | null;
  /** The business owner's public reply, if any. */
  reply: ReviewReply | null;
}

/** A stored review as the admin sees it, including local moderation flags. */
export interface ManagedReview extends Review {
  /** Hidden reviews are kept in the database but never served publicly. */
  isHidden: boolean;
  /** Pinned reviews are served first. */
  isPinned: boolean;
}

/** What a provider returned from one fetch. */
export interface FetchedReviews {
  provider: ProviderId;
  /**
   * True when `reviews` is every review the provider has (all pages read). Only then may
   * the sync remove stored reviews that no longer appear.
   */
  complete: boolean;
  /** The provider's own average and total (these include rating-only reviews). */
  averageRating: number | null;
  totalReviewCount: number | null;
  /** Only reviews that have written text. */
  reviews: Review[];
}

export interface ReviewsStats {
  provider: ProviderId | null;
  averageRating: number | null;
  totalReviewCount: number | null;
  lastSyncedAt: string | null;
}

export interface LocationSummary {
  id: string;
  name: string;
  /** Link to the full set of reviews on the provider, for "Read all reviews". */
  reviewsUrl: string | null;
}

/** Response body of GET /api/reviews. */
export interface ReviewsApiResponse {
  location: LocationSummary;
  stats: ReviewsStats;
  /** Pinned first, then newest first. Hidden reviews are never included. */
  reviews: Review[];
  page: { limit: number; offset: number; total: number };
}
