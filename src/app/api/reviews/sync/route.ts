import { reviewsHttp } from "@/server/reviews";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * GET or POST /api/reviews/sync[?location=]
 *
 * Runs the sync agent now. Protected by `Authorization: Bearer $CRON_SECRET`. Vercel Cron calls
 * it with GET and adds that header; for another scheduler or a manual run use curl.
 */
export const GET = (request: Request) => reviewsHttp.sync(request);
export const POST = (request: Request) => reviewsHttp.sync(request);
