import type { ReviewsService } from "./service";
import { allowedOriginFor, isValidBearer, parseReviewsQuery } from "./support";
import type { SyncResult } from "./sync";

/**
 * Web-standard (Request/Response) handlers, so they run unchanged in Next.js route handlers,
 * Hono, Cloudflare Workers, Deno, Bun, or Express with a thin adapter. No framework imports.
 */

export interface ReviewsHttpOptions {
  service: ReviewsService;
  /** Secret that protects the sync endpoint. When it returns nothing, sync is disabled (503). */
  cronSecret: () => string | undefined;
  /**
   * Runs work after the response has been sent (Next.js `after`, Workers `waitUntil`, ...).
   * Used to refresh stale data without making the visitor wait. Omit to disable.
   */
  scheduleBackground?: (task: () => Promise<void>) => void;
  cacheControl?: string;
  logger?: { error: (...args: unknown[]) => void };
}

export interface ReviewsHttp {
  /** GET /api/reviews?location=&limit=&offset= */
  getReviews(request: Request): Promise<Response>;
  /** OPTIONS /api/reviews (CORS preflight) */
  optionsReviews(request: Request): Response;
  /** GET or POST /api/reviews/sync?location= (Bearer CRON_SECRET) */
  sync(request: Request): Promise<Response>;
}

export const DEFAULT_CACHE_CONTROL = "public, max-age=60, s-maxage=300, stale-while-revalidate=3600";

const NO_STORE = { "Cache-Control": "no-store" };

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

export function createReviewsHttp(options: ReviewsHttpOptions): ReviewsHttp {
  const { service } = options;
  const logger = options.logger ?? console;
  const cacheControl = options.cacheControl ?? DEFAULT_CACHE_CONTROL;

  /** CORS headers for one location and one caller. `Vary` is set whenever CORS is in play. */
  function corsHeaders(request: Request, allowedOrigins: readonly string[]): Record<string, string> {
    if (allowedOrigins.length === 0) return {};
    const allowed = allowedOriginFor(request.headers.get("origin"), allowedOrigins);
    return allowed
      ? { "Access-Control-Allow-Origin": allowed, Vary: "Origin" }
      : { Vary: "Origin" };
  }

  return {
    async getReviews(request) {
      const url = new URL(request.url);
      const parsed = parseReviewsQuery(url.searchParams);
      if (!parsed.success) {
        return json(
          { error: "Invalid query", fieldErrors: parsed.error.flatten().fieldErrors },
          400,
          NO_STORE,
        );
      }
      const { location: locationId, limit, offset } = parsed.data;

      try {
        const location = service.getLocation(locationId);
        const cors = corsHeaders(request, location?.allowedOrigins ?? []);

        const body = await service.getPublicReviews(locationId, { limit, offset });
        if (!body) return json({ error: "Unknown location" }, 404, { ...NO_STORE, ...cors });

        if (location && options.scheduleBackground) {
          const id = location.id;
          options.scheduleBackground(async () => {
            try {
              const result = await service.refreshIfStale(id);
              if (result?.status === "error") {
                logger.error(`[review-hub] background sync failed for "${id}":`, result.message);
              }
            } catch (error) {
              logger.error(`[review-hub] background refresh crashed for "${id}":`, messageOf(error));
            }
          });
        }

        return json(body, 200, { "Cache-Control": cacheControl, ...cors });
      } catch (error) {
        logger.error("[review-hub] GET reviews failed:", messageOf(error));
        return json({ error: "Reviews are temporarily unavailable" }, 503, NO_STORE);
      }
    },

    optionsReviews(request) {
      try {
        const parsed = parseReviewsQuery(new URL(request.url).searchParams);
        const location = service.getLocation(parsed.success ? parsed.data.location : undefined);
        const cors = corsHeaders(request, location?.allowedOrigins ?? []);
        if (!cors["Access-Control-Allow-Origin"]) return new Response(null, { status: 204 });
        return new Response(null, {
          status: 204,
          headers: {
            ...cors,
            "Access-Control-Allow-Methods": "GET, OPTIONS",
            "Access-Control-Max-Age": "86400",
          },
        });
      } catch {
        return new Response(null, { status: 204 });
      }
    },

    async sync(request) {
      const secret = options.cronSecret();
      if (!secret) return json({ error: "Sync is not configured" }, 503, NO_STORE);
      if (!isValidBearer(request.headers.get("authorization"), secret)) {
        return json({ error: "Unauthorized" }, 401, NO_STORE);
      }

      try {
        const locationId = new URL(request.url).searchParams.get("location") ?? undefined;

        let results: Record<string, SyncResult>;
        if (locationId !== undefined) {
          const result = await service.syncLocation(locationId);
          if (!result) return json({ error: "Unknown location" }, 404, NO_STORE);
          results = { [locationId]: result };
        } else {
          results = await service.syncAll();
        }

        const failed = Object.values(results).some((result) => result.status === "error");
        return json({ results }, failed ? 502 : 200, NO_STORE);
      } catch (error) {
        logger.error("[review-hub] sync failed:", messageOf(error));
        return json({ error: "Sync failed" }, 500, NO_STORE);
      }
    },
  };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
