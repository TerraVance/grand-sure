import { z } from "zod";
import { LocationConfigError } from "./errors";
import { GOOGLE_BUSINESS_PROFILE } from "./providers/google-business-profile";
import { GOOGLE_PLACES } from "./providers/google-places";

/**
 * A "location" is one business or place whose reviews you show: one Google profile,
 * one branch, one client of an agency. Everything (sync state, reviews, moderation,
 * CORS rules) is scoped per location.
 */
export interface LocationConfig {
  /** URL-safe slug used in `?location=` and as the database key. */
  id: string;
  name: string;
  /** Id of a registered provider, e.g. "google-business-profile". */
  provider: string;
  /** Provider specific settings (validated by the provider). Contains secrets: never send to clients. */
  providerConfig: unknown;
  /** Link for "Read all reviews". Must be http(s). */
  reviewsUrl: string | null;
  /**
   * Origins allowed to call the public API from a browser on another site (the embeddable
   * widget). `[]` means same-origin only, `["*"]` means any site.
   */
  allowedOrigins: string[];
}

const slug = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]{0,63}$/, "use lowercase letters, digits, '-' or '_' (max 64)");

const httpUrl = z
  .string()
  .url()
  .refine((value) => /^https?:\/\//i.test(value), "must start with http:// or https://");

const origin = z
  .string()
  .refine((value) => value === "*" || isOrigin(value), "must be '*' or an origin like https://example.com")
  .transform((value) => (value === "*" ? value : new URL(value).origin));

const locationSchema = z.object({
  id: slug,
  name: z.string().trim().min(1).max(120),
  provider: z.string().min(1),
  config: z.record(z.unknown()).default({}),
  reviewsUrl: httpUrl.nullable().optional(),
  allowedOrigins: z.array(origin).optional(),
});

const locationsSchema = z.array(locationSchema).superRefine((locations, ctx) => {
  const seen = new Set<string>();
  locations.forEach((location, index) => {
    if (seen.has(location.id)) {
      ctx.addIssue({ code: "custom", path: [index, "id"], message: `duplicate location id "${location.id}"` });
    }
    seen.add(location.id);
  });
});

function isOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && url.origin === value.toLowerCase();
  } catch {
    return false;
  }
}

/** Validates a list of locations (for example parsed from JSON). Throws LocationConfigError. */
export function parseLocations(raw: unknown): LocationConfig[] {
  const result = locationsSchema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new LocationConfigError(`Invalid review locations: ${problems}`);
  }
  return result.data.map((location) => ({
    id: location.id,
    name: location.name,
    provider: location.provider,
    providerConfig: location.config,
    reviewsUrl: location.reviewsUrl ?? null,
    allowedOrigins: location.allowedOrigins ?? [],
  }));
}

export interface EnvDefaults {
  /** Name of the single location created from the legacy env vars. */
  name?: string;
  reviewsUrl?: string | null;
}

/**
 * Reads locations from the environment.
 *
 * 1. `REVIEWS_LOCATIONS`: a JSON array, one entry per location (see README). Use this for
 *    more than one location, other providers, or per-location CORS.
 * 2. Otherwise the single-location shortcut: `GOOGLE_BUSINESS_*` (all reviews) or
 *    `GOOGLE_PLACES_API_KEY` + `GOOGLE_PLACE_ID` (5 reviews), exposed as location "default".
 *    `REVIEWS_ALLOWED_ORIGINS` (comma separated) opens it to widgets on other sites.
 *
 * Returns [] when nothing is configured. Throws LocationConfigError when it is configured wrongly.
 */
export function readLocationsFromEnv(
  env: Record<string, string | undefined>,
  defaults: EnvDefaults = {},
): LocationConfig[] {
  const json = env.REVIEWS_LOCATIONS?.trim();
  if (json) {
    let raw: unknown;
    try {
      raw = JSON.parse(json);
    } catch {
      throw new LocationConfigError("REVIEWS_LOCATIONS is not valid JSON");
    }
    return parseLocations(raw);
  }

  const base = {
    id: "default",
    name: defaults.name ?? "Default",
    reviewsUrl: defaults.reviewsUrl ?? null,
    allowedOrigins: (env.REVIEWS_ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  };

  if (
    env.GOOGLE_BUSINESS_CLIENT_ID &&
    env.GOOGLE_BUSINESS_CLIENT_SECRET &&
    env.GOOGLE_BUSINESS_REFRESH_TOKEN &&
    env.GOOGLE_BUSINESS_LOCATION_NAME
  ) {
    return parseLocations([
      {
        ...base,
        provider: GOOGLE_BUSINESS_PROFILE,
        config: {
          clientId: env.GOOGLE_BUSINESS_CLIENT_ID,
          clientSecret: env.GOOGLE_BUSINESS_CLIENT_SECRET,
          refreshToken: env.GOOGLE_BUSINESS_REFRESH_TOKEN,
          locationName: env.GOOGLE_BUSINESS_LOCATION_NAME,
        },
      },
    ]);
  }

  if (env.GOOGLE_PLACES_API_KEY && env.GOOGLE_PLACE_ID) {
    return parseLocations([
      {
        ...base,
        provider: GOOGLE_PLACES,
        config: { apiKey: env.GOOGLE_PLACES_API_KEY, placeId: env.GOOGLE_PLACE_ID },
      },
    ]);
  }

  return [];
}
