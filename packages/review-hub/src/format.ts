/** Browser-safe helpers shared by the React view and the widget. */

export interface ReviewsLabels {
  average: (rating: string) => string;
  count: (total: number, brand: string) => string;
  readAll: (brand: string) => string;
  opensInNewTab: string;
  ownerReply: string;
  stars: (rating: number) => string;
}

export function defaultLabels(locale = "en"): ReviewsLabels {
  return {
    average: (rating) => `${rating} average`,
    count: (total, brand) => {
      const noun = total === 1 ? "review" : "reviews";
      return `${total.toLocaleString(locale)} ${brand ? `${brand} ` : ""}${noun}`;
    },
    readAll: (brand) => (brand ? `Read all reviews on ${brand}` : "Read all reviews"),
    opensInNewTab: "(opens in a new tab)",
    ownerReply: "Response from the owner",
    stars: (rating) => `${rating} out of 5 stars`,
  };
}

export function formatReviewDate(iso: string | null, locale = "en", timeZone = "UTC"): string | null {
  if (!iso) return null;
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return null;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone }).format(
    new Date(time),
  );
}

/** Only http(s) links are ever rendered, so a bad config can never produce a javascript: link. */
export function isHttpUrl(value: string | null | undefined): value is string {
  return typeof value === "string" && /^https?:\/\//i.test(value);
}

export function clampStars(rating: number): number {
  return Math.max(0, Math.min(5, Math.round(rating)));
}
