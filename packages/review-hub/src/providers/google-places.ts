import { z } from "zod";
import type { FetchedReviews, Review } from "../types";
import { defineProvider } from "./types";
import { byNewest, parseConfigWith } from "./util";

/**
 * Google Places API (New): works with just an API key and a Place ID, but Google returns
 * at most 5 reviews and no owner replies.
 * https://developers.google.com/maps/documentation/places/web-service/place-details
 */

const configSchema = z.object({
  apiKey: z.string().min(1),
  placeId: z.string().min(1),
});

export type GooglePlacesConfig = z.infer<typeof configSchema>;

export const GOOGLE_PLACES = "google-places";

interface RawReview {
  name?: string;
  rating?: number;
  text?: { text?: string };
  originalText?: { text?: string };
  authorAttribution?: { displayName?: string };
  publishTime?: string;
}

interface RawPlace {
  rating?: number;
  userRatingCount?: number;
  reviews?: RawReview[];
}

export const googlePlaces = defineProvider<GooglePlacesConfig>({
  id: GOOGLE_PLACES,
  label: "Google",
  capabilities: { fullHistory: false, reply: false },

  parseConfig: (raw) => parseConfigWith(configSchema, raw, "Google Places"),

  async fetchReviews(config, ctx): Promise<FetchedReviews> {
    const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(config.placeId)}`;
    const res = await ctx.fetchImpl(url, {
      headers: {
        "X-Goog-Api-Key": config.apiKey,
        "X-Goog-FieldMask": "rating,userRatingCount,reviews",
      },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Places reviews request failed (${res.status})`);

    const body = (await res.json()) as RawPlace;
    return {
      provider: GOOGLE_PLACES,
      // Google returns at most 5 reviews here, so this is never the full list.
      complete: false,
      averageRating: typeof body.rating === "number" ? body.rating : null,
      totalReviewCount: typeof body.userRatingCount === "number" ? body.userRatingCount : null,
      reviews: mapPlacesReviews(body.reviews ?? []),
    };
  },
});

export function mapPlacesReviews(raw: RawReview[]): Review[] {
  return raw
    .map((r, index): Review | null => {
      const text = (r.text?.text ?? r.originalText?.text ?? "").trim();
      const rating = typeof r.rating === "number" ? Math.round(r.rating) : 0;
      if (!text || rating < 1) return null;
      return {
        id: r.name ?? `place-review-${index}`,
        authorName: r.authorAttribution?.displayName?.trim() || "Google user",
        rating,
        text,
        publishedAt: r.publishTime ?? null,
        reply: null,
      };
    })
    .filter((r): r is Review => r !== null)
    .sort(byNewest);
}
