import { z } from "zod";
import type { FetchedReviews, Review, ReviewReply } from "../types";
import { defineProvider, type ProviderContext } from "./types";
import { byNewest, MAX_REPLY_BYTES, parseConfigWith } from "./util";

/**
 * Google Business Profile API: every review on a verified profile, with owner replies.
 * Needs approved API access and an owner/manager OAuth refresh token (business.manage scope).
 * https://developers.google.com/my-business/content/prereqs
 */

const configSchema = z.object({
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
  refreshToken: z.string().min(1),
  /** e.g. "accounts/123/locations/456". Strictly checked because it is put into a URL. */
  locationName: z.string().regex(/^accounts\/[\w-]+\/locations\/[\w-]+$/, "must look like accounts/123/locations/456"),
});

export type GoogleBusinessProfileConfig = z.infer<typeof configSchema>;

export const GOOGLE_BUSINESS_PROFILE = "google-business-profile";

const API = "https://mybusiness.googleapis.com/v4";
const PAGE_SIZE = 50;
const MAX_PAGES = 20;

interface RawReply {
  comment?: string;
  updateTime?: string;
  reviewReplyState?: string;
}

interface RawReview {
  name?: string;
  reviewId?: string;
  reviewer?: { displayName?: string; isAnonymous?: boolean };
  starRating?: string;
  comment?: string;
  createTime?: string;
  updateTime?: string;
  reviewReply?: RawReply;
}

interface RawPage {
  reviews?: RawReview[];
  averageRating?: number;
  totalReviewCount?: number;
  nextPageToken?: string;
}

export const googleBusinessProfile = defineProvider<GoogleBusinessProfileConfig>({
  id: GOOGLE_BUSINESS_PROFILE,
  label: "Google",
  capabilities: { fullHistory: true, reply: true },

  parseConfig: (raw) => parseConfigWith(configSchema, raw, "Google Business Profile"),

  async fetchReviews(config, ctx): Promise<FetchedReviews> {
    const accessToken = await getAccessToken(config, ctx);

    const raw: RawReview[] = [];
    let averageRating: number | null = null;
    let totalReviewCount: number | null = null;
    let pageToken: string | undefined;

    for (let page = 0; page < MAX_PAGES; page++) {
      const url = new URL(`${API}/${config.locationName}/reviews`);
      url.searchParams.set("pageSize", String(PAGE_SIZE));
      url.searchParams.set("orderBy", "updateTime desc");
      if (pageToken) url.searchParams.set("pageToken", pageToken);

      const res = await ctx.fetchImpl(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Business Profile reviews request failed (${res.status})`);

      const body = (await res.json()) as RawPage;
      if (page === 0) {
        averageRating = typeof body.averageRating === "number" ? body.averageRating : null;
        totalReviewCount = typeof body.totalReviewCount === "number" ? body.totalReviewCount : null;
      }
      raw.push(...(body.reviews ?? []));

      pageToken = body.nextPageToken || undefined;
      if (!pageToken) break;
    }

    return {
      provider: GOOGLE_BUSINESS_PROFILE,
      // Still holding a page token means we hit the page cap and have not seen everything.
      complete: !pageToken,
      averageRating,
      totalReviewCount,
      reviews: mapBusinessProfileReviews(raw),
    };
  },

  async replyToReview(config, reviewId, text, ctx): Promise<ReviewReply> {
    const comment = text.trim();
    if (!comment) throw new Error("Reply text is empty");
    if (new TextEncoder().encode(comment).length > MAX_REPLY_BYTES) {
      throw new Error(`Reply is longer than ${MAX_REPLY_BYTES} bytes`);
    }

    const accessToken = await getAccessToken(config, ctx);
    const url = `${API}/${config.locationName}/reviews/${encodeURIComponent(reviewId)}/reply`;
    const res = await ctx.fetchImpl(url, {
      method: "PUT",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ comment }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Business Profile reply request failed (${res.status})`);

    const body = (await res.json().catch(() => ({}))) as RawReply;
    return { text: body.comment?.trim() || comment, repliedAt: body.updateTime ?? ctx.now().toISOString() };
  },
});

/* ------------------------------ OAuth token ----------------------------- */

const tokenCache = new Map<string, { token: string; expiresAt: number }>();

async function getAccessToken(config: GoogleBusinessProfileConfig, ctx: ProviderContext): Promise<string> {
  const now = ctx.now().getTime();
  const cached = tokenCache.get(config.refreshToken);
  if (cached && cached.expiresAt > now + 60_000) return cached.token;

  const res = await ctx.fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: config.refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google OAuth token refresh failed (${res.status})`);

  const body = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new Error("Google OAuth response had no access_token");

  tokenCache.set(config.refreshToken, {
    token: body.access_token,
    expiresAt: now + (body.expires_in ?? 3600) * 1000,
  });
  return body.access_token;
}

/* -------------------------------- Mapping ------------------------------- */

const STAR_VALUES: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };

/** Replies Google has not approved (or has rejected) are not shown. */
const HIDDEN_REPLY_STATES = new Set(["REJECTED", "PENDING"]);

export function mapBusinessProfileReviews(raw: RawReview[]): Review[] {
  return raw
    .map((r, index): Review | null => {
      const text = (r.comment ?? "").trim();
      const rating = STAR_VALUES[r.starRating ?? ""] ?? 0;
      if (!text || rating === 0) return null;

      const name = r.reviewer?.isAnonymous ? "" : (r.reviewer?.displayName ?? "").trim();
      const replyText = (r.reviewReply?.comment ?? "").trim();
      const replyVisible = replyText && !HIDDEN_REPLY_STATES.has(r.reviewReply?.reviewReplyState ?? "");

      return {
        id: r.reviewId ?? r.name ?? `review-${index}`,
        authorName: name || "Google user",
        rating,
        text,
        publishedAt: r.createTime ?? null,
        reply: replyVisible ? { text: replyText, repliedAt: r.reviewReply?.updateTime ?? null } : null,
      };
    })
    .filter((r): r is Review => r !== null)
    .sort(byNewest);
}
