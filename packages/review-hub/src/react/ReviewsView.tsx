import { providerLabel } from "../brand";
import { clampStars, defaultLabels, formatReviewDate, isHttpUrl, type ReviewsLabels } from "../format";
import type { Review, ReviewsApiResponse } from "../types";

export type ReviewsViewSlot =
  | "root"
  | "summary"
  | "average"
  | "count"
  | "list"
  | "item"
  | "header"
  | "stars"
  | "starsOff"
  | "brand"
  | "figure"
  | "quote"
  | "caption"
  | "avatar"
  | "authorName"
  | "date"
  | "reply"
  | "replyLabel"
  | "replyText"
  | "linkWrap"
  | "link"
  | "srOnly";

export type ReviewsViewClassNames = Record<ReviewsViewSlot, string>;

/** Unstyled hooks by default: pass `classNames` (Tailwind, CSS modules, ...) to skin it. */
export const defaultClassNames: ReviewsViewClassNames = {
  root: "rh-root",
  summary: "rh-summary",
  average: "rh-average",
  count: "rh-count",
  list: "rh-list",
  item: "rh-item",
  header: "rh-header",
  stars: "rh-stars",
  starsOff: "rh-stars-off",
  brand: "rh-brand",
  figure: "rh-figure",
  quote: "rh-quote",
  caption: "rh-caption",
  avatar: "rh-avatar",
  authorName: "rh-author",
  date: "rh-date",
  reply: "rh-reply",
  replyLabel: "rh-reply-label",
  replyText: "rh-reply-text",
  linkWrap: "rh-link-wrap",
  link: "rh-link",
  srOnly: "rh-sr-only",
};

export interface ReviewsViewProps {
  data: ReviewsApiResponse;
  classNames?: Partial<ReviewsViewClassNames>;
  labels?: Partial<ReviewsLabels>;
  locale?: string;
  timeZone?: string;
  /** Show the owner's replies under reviews. Default true. */
  showReplies?: boolean;
}

/**
 * Presentational list of reviews. No data fetching and no hooks, so it works in server and
 * client components. Renders nothing when there are no reviews.
 */
export function ReviewsView({
  data,
  classNames,
  labels,
  locale = "en",
  timeZone = "UTC",
  showReplies = true,
}: ReviewsViewProps) {
  if (data.reviews.length === 0) return null;

  const cx = { ...defaultClassNames, ...classNames };
  const text = { ...defaultLabels(locale), ...labels };
  const brand = providerLabel(data.stats.provider);
  const { averageRating, totalReviewCount } = data.stats;
  const reviewsUrl = isHttpUrl(data.location.reviewsUrl) ? data.location.reviewsUrl : null;

  return (
    <div className={cx.root}>
      <p className={cx.summary}>
        {averageRating !== null ? <span className={cx.average}>{text.average(averageRating.toFixed(1))}</span> : null}
        {averageRating !== null && totalReviewCount !== null ? <span aria-hidden="true"> · </span> : null}
        {totalReviewCount !== null ? <span className={cx.count}>{text.count(totalReviewCount, brand)}</span> : null}
      </p>

      <ul className={cx.list}>
        {data.reviews.map((review) => (
          <ReviewItem
            key={review.id}
            review={review}
            cx={cx}
            text={text}
            brand={brand}
            locale={locale}
            timeZone={timeZone}
            showReply={showReplies}
          />
        ))}
      </ul>

      {reviewsUrl ? (
        <p className={cx.linkWrap}>
          <a href={reviewsUrl} target="_blank" rel="noopener noreferrer" className={cx.link}>
            {text.readAll(brand)}
            <span className={cx.srOnly}> {text.opensInNewTab}</span>
          </a>
        </p>
      ) : null}
    </div>
  );
}

function ReviewItem({
  review,
  cx,
  text,
  brand,
  locale,
  timeZone,
  showReply,
}: {
  review: Review;
  cx: ReviewsViewClassNames;
  text: ReviewsLabels;
  brand: string;
  locale: string;
  timeZone: string;
  showReply: boolean;
}) {
  const stars = clampStars(review.rating);
  const initial = review.authorName.trim().charAt(0).toUpperCase() || "?";
  const date = formatReviewDate(review.publishedAt, locale, timeZone);

  return (
    <li className={cx.item}>
      <div className={cx.header}>
        <span role="img" aria-label={text.stars(stars)} className={cx.stars}>
          {"★".repeat(stars)}
          <span className={cx.starsOff}>{"★".repeat(5 - stars)}</span>
        </span>
        {brand ? <span className={cx.brand}>{brand}</span> : null}
      </div>

      <figure className={cx.figure}>
        <blockquote className={cx.quote}>“{review.text}”</blockquote>
        <figcaption className={cx.caption}>
          <span aria-hidden="true" className={cx.avatar}>
            {initial}
          </span>
          <span>
            <span className={cx.authorName}>{review.authorName}</span>
            {date ? <span className={cx.date}>{date}</span> : null}
          </span>
        </figcaption>
      </figure>

      {showReply && review.reply ? (
        <div className={cx.reply}>
          <p className={cx.replyLabel}>{text.ownerReply}</p>
          <p className={cx.replyText}>{review.reply.text}</p>
        </div>
      ) : null}
    </li>
  );
}
