import type { FetchedReviews, ManagedReview, ProviderId, Review, ReviewReply } from "./types";

export interface SyncState {
  provider: ProviderId | null;
  averageRating: number | null;
  totalReviewCount: number | null;
  lastSyncedAt: Date | null;
  lastAttemptAt: Date | null;
  lastError: string | null;
}

export interface SaveResult {
  upserted: number;
  pruned: number;
}

export interface ListOptions {
  limit: number;
  offset: number;
}

export interface ReviewCounts {
  stored: number;
  hidden: number;
  pinned: number;
}

/**
 * Persistence boundary. Implement it for any database; `review-hub/prisma` ships a Prisma
 * implementation and `review-hub/testing` an in-memory one. Every method is scoped to one
 * location.
 */
export interface ReviewStore {
  getState(locationId: string): Promise<SyncState | null>;

  /**
   * Atomically takes the sync lock for a location and stamps lastAttemptAt. Returns false
   * when another sync holds an unexpired lock.
   */
  acquireLock(locationId: string, now: Date, ttlMs: number): Promise<boolean>;

  /**
   * Stores a successful fetch, updates stats and releases the lock. Must upsert by review id
   * WITHOUT touching the moderation flags, and may remove reviews missing from the fetch only
   * when `fetched.complete` is true and the fetch is non-empty.
   */
  saveSuccess(locationId: string, fetched: FetchedReviews, now: Date): Promise<SaveResult>;

  /** Records a failed sync and releases the lock. Existing reviews are left untouched. */
  saveFailure(locationId: string, message: string, now: Date): Promise<void>;

  /** Public list: hidden reviews excluded, pinned first, then newest first. */
  listVisible(locationId: string, options: ListOptions): Promise<{ reviews: Review[]; total: number }>;

  /** Admin list: everything, including hidden. Same ordering as listVisible. */
  listAll(locationId: string, options: ListOptions): Promise<{ reviews: ManagedReview[]; total: number }>;

  getReview(locationId: string, reviewId: string): Promise<ManagedReview | null>;

  /** Returns false when the review does not exist. */
  setFlags(locationId: string, reviewId: string, flags: { isHidden?: boolean; isPinned?: boolean }): Promise<boolean>;

  /** Returns false when the review does not exist. */
  setReply(locationId: string, reviewId: string, reply: ReviewReply | null): Promise<boolean>;

  getCounts(locationId: string): Promise<ReviewCounts>;
}
