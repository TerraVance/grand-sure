import { ReviewsError } from "./errors";
import type { LocationConfig } from "./locations";
import { createProviderRegistry } from "./providers/registry";
import { MAX_REPLY_BYTES } from "./providers/util";
import type { ProviderCapabilities, ProviderRegistry, ReviewProvider } from "./providers/types";
import type { ReviewCounts, ReviewStore, SyncState } from "./store";
import { refreshIfStale, syncLocation, type SyncResult } from "./sync";
import type { ManagedReview, ReviewReply, ReviewsApiResponse } from "./types";

export interface ReviewsServiceOptions {
  store: ReviewStore;
  /**
   * The configured locations. Pass a function so configuration errors surface per call
   * (and in the admin) instead of crashing at import time. The FIRST location is the default.
   */
  locations: LocationConfig[] | (() => LocationConfig[]);
  /** Extra providers, merged with the built-in Google ones. */
  providers?: ReviewProvider[];
  fetchImpl?: typeof fetch;
  now?: () => Date;
}

/** Everything the admin needs to know about a location. Never includes provider secrets. */
export interface LocationStatus {
  id: string;
  name: string;
  provider: string;
  providerLabel: string | null;
  reviewsUrl: string | null;
  allowedOrigins: string[];
  capabilities: ProviderCapabilities | null;
  /** Why the location cannot sync (unknown provider or invalid provider config), if so. */
  configProblem: string | null;
  state: SyncState | null;
  counts: ReviewCounts;
}

export interface ReviewsService {
  /** Throws LocationConfigError when the configuration is invalid. */
  listLocations(): LocationConfig[];
  /** Returns the configuration problem as text, or null when the configuration is valid. */
  configError(): string | null;
  /** `undefined` selects the default (first) location. */
  getLocation(id?: string): LocationConfig | undefined;

  /** Public read. Returns null for an unknown location. Never calls the provider. */
  getPublicReviews(
    locationId: string | undefined,
    query: { limit: number; offset: number },
  ): Promise<ReviewsApiResponse | null>;

  syncLocation(locationId: string): Promise<SyncResult | null>;
  /** Syncs every location one after another; one failing does not stop the rest. */
  syncAll(): Promise<Record<string, SyncResult>>;
  /** Syncs only when the stored data is stale. Returns null when nothing was needed. */
  refreshIfStale(locationId: string): Promise<SyncResult | null>;

  /* Admin */
  getStatus(): Promise<LocationStatus[]>;
  listManagedReviews(
    locationId: string,
    query: { limit: number; offset: number },
  ): Promise<{ reviews: ManagedReview[]; total: number } | null>;
  setHidden(locationId: string, reviewId: string, hidden: boolean): Promise<void>;
  setPinned(locationId: string, reviewId: string, pinned: boolean): Promise<void>;
  /** Posts the reply to the provider, then stores it. Throws ReviewsError for caller mistakes. */
  reply(locationId: string, reviewId: string, text: string): Promise<ReviewReply>;
}

export function createReviewsService(options: ReviewsServiceOptions): ReviewsService {
  const { store } = options;
  const providers: ProviderRegistry = createProviderRegistry(options.providers);
  const now = options.now ?? (() => new Date());
  const resolveLocations = () =>
    typeof options.locations === "function" ? options.locations() : options.locations;

  const getLocation = (id?: string) => {
    const locations = resolveLocations();
    return id === undefined ? locations[0] : locations.find((location) => location.id === id);
  };

  const requireLocation = (id: string): LocationConfig => {
    const location = getLocation(id);
    if (!location) throw new ReviewsError(`Unknown location "${id}"`, "NOT_FOUND");
    return location;
  };

  const syncDeps = (location: LocationConfig) => ({
    store,
    providers,
    location,
    fetchImpl: options.fetchImpl,
    now,
  });

  const requireReview = async (locationId: string, reviewId: string) => {
    const review = await store.getReview(locationId, reviewId);
    if (!review) throw new ReviewsError("Review not found", "NOT_FOUND");
    return review;
  };

  return {
    listLocations: resolveLocations,

    configError() {
      try {
        resolveLocations();
        return null;
      } catch (error) {
        return error instanceof Error ? error.message : "Invalid review configuration";
      }
    },

    getLocation,

    async getPublicReviews(locationId, query) {
      const location = getLocation(locationId);

      if (!location) {
        // Nothing configured at all: an empty answer is friendlier to the UI than an error.
        if (locationId === undefined) {
          return {
            location: { id: "default", name: "", reviewsUrl: null },
            stats: { provider: null, averageRating: null, totalReviewCount: null, lastSyncedAt: null },
            reviews: [],
            page: { limit: query.limit, offset: query.offset, total: 0 },
          };
        }
        return null;
      }

      const [state, list] = await Promise.all([store.getState(location.id), store.listVisible(location.id, query)]);

      return {
        location: { id: location.id, name: location.name, reviewsUrl: location.reviewsUrl },
        stats: {
          provider: state?.provider ?? null,
          averageRating: state?.averageRating ?? null,
          totalReviewCount: state?.totalReviewCount ?? null,
          lastSyncedAt: state?.lastSyncedAt ? state.lastSyncedAt.toISOString() : null,
        },
        reviews: list.reviews,
        page: { limit: query.limit, offset: query.offset, total: list.total },
      };
    },

    async syncLocation(locationId) {
      const location = getLocation(locationId);
      return location ? syncLocation(syncDeps(location)) : null;
    },

    async syncAll() {
      const results: Record<string, SyncResult> = {};
      for (const location of resolveLocations()) {
        try {
          results[location.id] = await syncLocation(syncDeps(location));
        } catch (error) {
          results[location.id] = {
            status: "error",
            message: error instanceof Error ? error.message : "Unknown error",
          };
        }
      }
      return results;
    },

    async refreshIfStale(locationId) {
      const location = getLocation(locationId);
      return location ? refreshIfStale(syncDeps(location)) : null;
    },

    async getStatus() {
      return Promise.all(
        resolveLocations().map(async (location): Promise<LocationStatus> => {
          const provider = providers.get(location.provider);
          let configProblem: string | null = null;
          if (!provider) {
            configProblem = `Unknown provider "${location.provider}"`;
          } else {
            try {
              provider.parseConfig(location.providerConfig);
            } catch (error) {
              configProblem = error instanceof Error ? error.message : "Invalid provider config";
            }
          }

          const [state, counts] = await Promise.all([store.getState(location.id), store.getCounts(location.id)]);
          return {
            id: location.id,
            name: location.name,
            provider: location.provider,
            providerLabel: provider?.label ?? null,
            reviewsUrl: location.reviewsUrl,
            allowedOrigins: location.allowedOrigins,
            capabilities: provider?.capabilities ?? null,
            configProblem,
            state,
            counts,
          };
        }),
      );
    },

    async listManagedReviews(locationId, query) {
      const location = getLocation(locationId);
      return location ? store.listAll(location.id, query) : null;
    },

    async setHidden(locationId, reviewId, hidden) {
      requireLocation(locationId);
      if (!(await store.setFlags(locationId, reviewId, { isHidden: hidden }))) {
        throw new ReviewsError("Review not found", "NOT_FOUND");
      }
    },

    async setPinned(locationId, reviewId, pinned) {
      requireLocation(locationId);
      if (!(await store.setFlags(locationId, reviewId, { isPinned: pinned }))) {
        throw new ReviewsError("Review not found", "NOT_FOUND");
      }
    },

    async reply(locationId, reviewId, text) {
      const location = requireLocation(locationId);
      const provider = providers.get(location.provider);
      if (!provider) throw new ReviewsError(`Unknown provider "${location.provider}"`, "INVALID");
      if (!provider.capabilities.reply || !provider.replyToReview) {
        throw new ReviewsError(`${provider.label} reviews cannot be replied to from here`, "UNSUPPORTED");
      }

      const comment = text.trim();
      if (!comment) throw new ReviewsError("Write a reply first", "INVALID");
      if (new TextEncoder().encode(comment).length > MAX_REPLY_BYTES) {
        throw new ReviewsError("That reply is too long (limit about 4000 characters)", "INVALID");
      }

      await requireReview(locationId, reviewId);

      let config: unknown;
      try {
        config = provider.parseConfig(location.providerConfig);
      } catch (error) {
        throw new ReviewsError(error instanceof Error ? error.message : "Invalid provider config", "INVALID");
      }

      // Post to the provider first: if it fails nothing is stored, so we never show a reply that is not live.
      const reply = await provider.replyToReview(config, reviewId, comment, {
        fetchImpl: options.fetchImpl ?? fetch,
        now,
      });
      await store.setReply(locationId, reviewId, reply);
      return reply;
    },
  };
}
