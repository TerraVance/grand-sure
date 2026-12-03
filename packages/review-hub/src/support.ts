import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/* ---------------------------------- CORS --------------------------------- */

/**
 * Returns the value for `Access-Control-Allow-Origin`, or null when the caller's origin
 * is not allowed. `[]` means same-origin only; `["*"]` means any site.
 */
export function allowedOriginFor(requestOrigin: string | null, allowed: readonly string[]): string | null {
  if (!requestOrigin || allowed.length === 0) return null;
  if (allowed.includes("*")) return "*";
  return allowed.includes(requestOrigin) ? requestOrigin : null;
}

/* ---------------------------------- Auth --------------------------------- */

/**
 * Checks an `Authorization: Bearer <secret>` header in constant time.
 * Vercel Cron sends exactly this header when the CRON_SECRET env var is set.
 */
export function isValidBearer(header: string | null, secret: string): boolean {
  if (!header || !header.startsWith("Bearer ")) return false;
  const given = createHash("sha256").update(header.slice("Bearer ".length)).digest();
  const expected = createHash("sha256").update(secret).digest();
  return timingSafeEqual(given, expected);
}

/* --------------------------------- Query --------------------------------- */

export const DEFAULT_LIMIT = 6;
export const MAX_LIMIT = 50;

const number = { invalid_type_error: "must be a whole number" };

const reviewsQuerySchema = z.object({
  location: z
    .string()
    .regex(/^[a-z0-9][a-z0-9_-]{0,63}$/, "invalid location id")
    .optional(),
  limit: z.coerce.number(number).int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
  offset: z.coerce.number(number).int().min(0).max(10_000).default(0),
});

export type ReviewsQuery = z.infer<typeof reviewsQuerySchema>;

export function parseReviewsQuery(searchParams: URLSearchParams) {
  const raw: Record<string, string> = {};
  for (const key of ["location", "limit", "offset"] as const) {
    const value = searchParams.get(key);
    if (value !== null) raw[key] = value;
  }
  return reviewsQuerySchema.safeParse(raw);
}
