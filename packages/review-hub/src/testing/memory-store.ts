import type { ListOptions, ReviewCounts, ReviewStore, SaveResult, SyncState } from "../store";
import type { FetchedReviews, ManagedReview, Review, ReviewReply } from "../types";

interface Seed {
  locationId?: string;
  reviews?: Array<Review & Partial<Pick<ManagedReview, "isHidden" | "isPinned">>>;
  state?: Partial<SyncState>;
}

const DEFAULT_LOCATION = "default";

const blankState = (): SyncState => ({
  provider: null,
  averageRating: null,
  totalReviewCount: null,
  lastSyncedAt: null,
  lastAttemptAt: null,
  lastError: null,
});

const time = (iso: string | null) => (iso ? Date.parse(iso) : 0);

function order(a: ManagedReview, b: ManagedReview): number {
  if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
  return time(b.publishedAt) - time(a.publishedAt) || a.id.localeCompare(b.id);
}

/** In-memory ReviewStore with the same semantics as the Prisma one. For tests and demos. */
export function createMemoryStore(seed: Seed = {}) {
  const reviews = new Map<string, Map<string, ManagedReview>>();
  const states = new Map<string, SyncState>();
  const locks = new Map<string, Date>();

  const bucket = (locationId: string) => {
    let map = reviews.get(locationId);
    if (!map) reviews.set(locationId, (map = new Map()));
    return map;
  };

  const seedLocation = seed.locationId ?? DEFAULT_LOCATION;
  for (const review of seed.reviews ?? []) {
    bucket(seedLocation).set(review.id, {
      isHidden: false,
      isPinned: false,
      ...review,
    });
  }
  if (seed.state) states.set(seedLocation, { ...blankState(), ...seed.state });

  const stripFlags = ({ isHidden, isPinned, ...review }: ManagedReview): Review => {
    void isHidden;
    void isPinned;
    return review;
  };

  const store: ReviewStore & {
    snapshot(locationId?: string): ManagedReview[];
    lock(locationId?: string): Date | null;
  } = {
    async getState(locationId) {
      return states.get(locationId) ?? null;
    },

    async acquireLock(locationId, now, ttlMs) {
      const held = locks.get(locationId);
      if (held && held > now) return false;
      locks.set(locationId, new Date(now.getTime() + ttlMs));
      states.set(locationId, { ...(states.get(locationId) ?? blankState()), lastAttemptAt: now });
      return true;
    },

    async saveSuccess(locationId, fetched: FetchedReviews, now): Promise<SaveResult> {
      const map = bucket(locationId);
      for (const review of fetched.reviews) {
        const existing = map.get(review.id);
        // Moderation flags survive a sync, exactly like the Prisma store.
        map.set(review.id, {
          ...review,
          isHidden: existing?.isHidden ?? false,
          isPinned: existing?.isPinned ?? false,
        });
      }

      let pruned = 0;
      if (fetched.complete && fetched.reviews.length > 0) {
        const keep = new Set(fetched.reviews.map((r) => r.id));
        for (const id of [...map.keys()]) {
          if (!keep.has(id)) {
            map.delete(id);
            pruned++;
          }
        }
      }

      states.set(locationId, {
        ...(states.get(locationId) ?? blankState()),
        provider: fetched.provider,
        averageRating: fetched.averageRating,
        totalReviewCount: fetched.totalReviewCount,
        lastSyncedAt: now,
        lastError: null,
      });
      locks.delete(locationId);
      return { upserted: fetched.reviews.length, pruned };
    },

    async saveFailure(locationId, message, now) {
      states.set(locationId, { ...(states.get(locationId) ?? blankState()), lastError: message, lastAttemptAt: now });
      locks.delete(locationId);
    },

    async listVisible(locationId, { limit, offset }: ListOptions) {
      const all = [...bucket(locationId).values()].filter((r) => !r.isHidden).sort(order);
      return { reviews: all.slice(offset, offset + limit).map(stripFlags), total: all.length };
    },

    async listAll(locationId, { limit, offset }: ListOptions) {
      const all = [...bucket(locationId).values()].sort(order);
      return { reviews: all.slice(offset, offset + limit), total: all.length };
    },

    async getReview(locationId, reviewId) {
      return bucket(locationId).get(reviewId) ?? null;
    },

    async setFlags(locationId, reviewId, flags) {
      const review = bucket(locationId).get(reviewId);
      if (!review) return false;
      if (flags.isHidden !== undefined) review.isHidden = flags.isHidden;
      if (flags.isPinned !== undefined) review.isPinned = flags.isPinned;
      return true;
    },

    async setReply(locationId, reviewId, reply: ReviewReply | null) {
      const review = bucket(locationId).get(reviewId);
      if (!review) return false;
      review.reply = reply;
      return true;
    },

    async getCounts(locationId): Promise<ReviewCounts> {
      const all = [...bucket(locationId).values()];
      return {
        stored: all.length,
        hidden: all.filter((r) => r.isHidden).length,
        pinned: all.filter((r) => r.isPinned).length,
      };
    },

    snapshot: (locationId = DEFAULT_LOCATION) => [...bucket(locationId).values()],
    lock: (locationId = DEFAULT_LOCATION) => locks.get(locationId) ?? null,
  };

  return store;
}
