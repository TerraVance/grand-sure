"use client";

import { useEffect, useState } from "react";
import { fetchReviewsApi, type ReviewsApiResponse } from "review-hub/client";
import { ReviewsView, type ReviewsViewClassNames } from "review-hub/react";
import { Section } from "@/components/ui/Section";
import { focusRing, textLink } from "@/components/ui/styles";
import { cn } from "@/lib/format";
import type { SectionCopy } from "@/types/content";

const classNames: Partial<ReviewsViewClassNames> = {
  root: "flex flex-col gap-8",
  summary: "flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted",
  average: "font-semibold text-ink",
  list: "grid gap-4 md:grid-cols-2",
  item: "flex flex-col gap-4 rounded-3xl border border-line bg-white p-8",
  header: "flex items-center justify-between gap-4",
  stars: "text-lg tracking-wide text-black",
  starsOff: "text-black/20",
  brand: "text-xs font-semibold uppercase tracking-[0.18em] text-muted",
  figure: "flex flex-1 flex-col",
  quote: "flex-1 text-base leading-7 text-ink",
  caption: "mt-6 flex items-center gap-3 text-sm text-muted",
  avatar: "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black text-sm font-semibold text-white",
  authorName: "block font-semibold text-ink",
  date: "block",
  reply: "rounded-2xl bg-surface p-4 text-sm",
  replyLabel: "text-xs font-semibold uppercase tracking-[0.14em] text-muted",
  replyText: "mt-1 whitespace-pre-line text-ink",
  link: cn(textLink, focusRing, "rounded-sm"),
  srOnly: "sr-only",
};

/**
 * Homepage section. Loads reviews from our own GET /api/reviews, so the page itself stays
 * static. Renders nothing while loading, on error, or when there are no reviews.
 */
export function ReviewsSection({
  section,
  location,
  limit = 6,
}: {
  section: SectionCopy;
  /** Location slug; the first configured location when omitted. */
  location?: string;
  limit?: number;
}) {
  const [data, setData] = useState<ReviewsApiResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchReviewsApi({ location, limit, signal: controller.signal })
      .then(setData)
      .catch(() => {
        // Aborted on unmount, or the API is down: the section simply stays hidden.
      });

    return () => controller.abort();
  }, [location, limit]);

  if (!data || data.reviews.length === 0) return null;

  return (
    <Section id={section.id} eyebrow={section.eyebrow} title={section.title} intro={section.intro} tone="plain">
      <ReviewsView data={data} classNames={classNames} locale="en-IN" timeZone="Asia/Kolkata" />
    </Section>
  );
}
