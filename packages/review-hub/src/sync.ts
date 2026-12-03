import type { LocationConfig } from "./locations";
import type { ProviderRegistry } from "./providers/types";
import type { ReviewStore, SyncState } from "./store";
import type { ProviderId } from "./types";

/** Stored reviews older than this are refreshed in the background on the next API read. */
export const STALE_AFTER_MS = 60 * 60 * 1000;
/** After any sync attempt (even a failed one), wait this long before auto-retrying. */
export const RETRY_BACKOFF_MS = 10 * 60 * 1000;
/** A sync that crashes without releasing its lock is considered dead after this long. */
export const LOCK_TTL_MS = 2 * 60 * 1000;

export type SyncResult =
  | { status: "skipped"; reason: "locked" }
  | { status: "ok"; provider: ProviderId; fetched: number; upserted: number; pruned: number }
  | { status: "error"; message: string };

export interface SyncDeps {
  store: ReviewStore;
  providers: ProviderRegistry;
  location: LocationConfig;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}

/**
 * One sync run for one location: take the lock, read the provider, write to the store,
 * record the outcome. Never throws; failures (including bad config) are recorded in the
 * store and returned as { status: "error" }. On failure the stored reviews keep being served.
 */
export async function syncLocation(deps: SyncDeps): Promise<SyncResult> {
  const { store, providers, location } = deps;
  const now = deps.now ?? (() => new Date());

  if (!(await store.acquireLock(location.id, now(), LOCK_TTL_MS))) {
    return { status: "skipped", reason: "locked" };
  }

  try {
    const provider = providers.get(location.provider);
    if (!provider) throw new Error(`Unknown provider "${location.provider}"`);

    const config = provider.parseConfig(location.providerConfig);
    const fetched = await provider.fetchReviews(config, { fetchImpl: deps.fetchImpl ?? fetch, now });
    const saved = await store.saveSuccess(location.id, fetched, now());

    return {
      status: "ok",
      provider: fetched.provider,
      fetched: fetched.reviews.length,
      upserted: saved.upserted,
      pruned: saved.pruned,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    try {
      await store.saveFailure(location.id, message, now());
    } catch {
      // The lock expires on its own after LOCK_TTL_MS.
    }
    return { status: "error", message };
  }
}

/**
 * True when the stored reviews are older than STALE_AFTER_MS and we have not already
 * tried recently (the back-off stops a failing provider from being retried per request).
 */
export function shouldRefresh(state: SyncState | null, now: Date): boolean {
  const attemptedAt = state?.lastAttemptAt?.getTime();
  if (attemptedAt !== undefined && now.getTime() - attemptedAt < RETRY_BACKOFF_MS) return false;

  const syncedAt = state?.lastSyncedAt?.getTime();
  if (syncedAt !== undefined && now.getTime() - syncedAt < STALE_AFTER_MS) return false;

  return true;
}

/** Runs a sync only when the data is stale. Returns null when nothing needed doing. */
export async function refreshIfStale(deps: SyncDeps): Promise<SyncResult | null> {
  const now = (deps.now ?? (() => new Date()))();
  if (!shouldRefresh(await deps.store.getState(deps.location.id), now)) return null;
  return syncLocation(deps);
}
