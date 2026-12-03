import type { FetchedReviews, ReviewReply } from "../types";

export interface ProviderContext {
  fetchImpl: typeof fetch;
  now: () => Date;
}

export interface ProviderCapabilities {
  /** Returns every review (paginated) rather than a small sample. */
  fullHistory: boolean;
  /** Supports posting owner replies. */
  reply: boolean;
}

/**
 * A review source. Implement this to add Facebook, Trustpilot, a CSV import, and so on,
 * then pass it to `createReviewsService({ providers: [...] })`.
 */
export interface ReviewProvider<Config = unknown> {
  readonly id: string;
  /** Human readable name, shown in the admin and as the brand on review cards. */
  readonly label: string;
  readonly capabilities: ProviderCapabilities;

  /** Validates the raw `config` of a location. Must throw an Error with a readable message. */
  parseConfig(raw: unknown): Config;

  /** Reads reviews. Must throw on any provider error; the sync records it. */
  fetchReviews(config: Config, ctx: ProviderContext): Promise<FetchedReviews>;

  /** Posts (or replaces) the owner's reply. Only called when `capabilities.reply` is true. */
  replyToReview?(config: Config, reviewId: string, text: string, ctx: ProviderContext): Promise<ReviewReply>;
}

/** Lets providers with different config types live in one registry. */
export function defineProvider<Config>(provider: ReviewProvider<Config>): ReviewProvider {
  const { replyToReview } = provider;
  return {
    id: provider.id,
    label: provider.label,
    capabilities: provider.capabilities,
    parseConfig: (raw) => provider.parseConfig(raw),
    fetchReviews: (config, ctx) => provider.fetchReviews(config as Config, ctx),
    replyToReview: replyToReview
      ? (config, reviewId, text, ctx) => replyToReview.call(provider, config as Config, reviewId, text, ctx)
      : undefined,
  };
}

export type ProviderRegistry = ReadonlyMap<string, ReviewProvider>;
