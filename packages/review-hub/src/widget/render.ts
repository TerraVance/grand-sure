import { providerLabel } from "../brand";
import { clampStars, defaultLabels, formatReviewDate, isHttpUrl } from "../format";
import type { ReviewsApiResponse } from "../types";

export interface RenderOptions {
  heading?: string | null;
  locale?: string;
  timeZone?: string;
}

/**
 * Theming: set these CSS variables on the <review-widget> element (they pass through the
 * shadow boundary): --rw-font, --rw-text, --rw-muted, --rw-card-bg, --rw-border,
 * --rw-accent, --rw-radius. `theme="dark"` switches the defaults.
 */
export const WIDGET_CSS = `
:host{display:block;
  --_font:var(--rw-font,system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif);
  --_text:var(--rw-text,#111827);--_muted:var(--rw-muted,#6b7280);
  --_card:var(--rw-card-bg,#ffffff);--_border:var(--rw-border,#e5e7eb);
  --_accent:var(--rw-accent,#f59e0b);--_radius:var(--rw-radius,16px)}
:host([theme="dark"]){--_text:var(--rw-text,#f9fafb);--_muted:var(--rw-muted,#9ca3af);
  --_card:var(--rw-card-bg,#111827);--_border:var(--rw-border,#374151)}
*{box-sizing:border-box}
.rw{font-family:var(--_font);color:var(--_text);line-height:1.5}
.rw-heading{margin:0 0 .5rem;font-size:1.5rem;line-height:1.2}
.rw-summary{margin:0 0 1rem;color:var(--_muted);font-size:.875rem}
.rw-summary strong{color:var(--_text)}
.rw-list{list-style:none;margin:0;padding:0;display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
.rw-card{display:flex;flex-direction:column;gap:.75rem;padding:1.25rem;background:var(--_card);border:1px solid var(--_border);border-radius:var(--_radius)}
.rw-head{display:flex;justify-content:space-between;align-items:center;gap:.5rem}
.rw-stars{color:var(--_accent);letter-spacing:.05em;font-size:1.05rem}
.rw-stars-off{opacity:.25}
.rw-brand{color:var(--_muted);font-size:.7rem;font-weight:600;letter-spacing:.14em;text-transform:uppercase}
.rw-figure{margin:0;display:flex;flex-direction:column;gap:.75rem;flex:1}
.rw-quote{margin:0;flex:1;white-space:pre-line;overflow-wrap:anywhere}
.rw-caption{display:flex;align-items:center;gap:.6rem;color:var(--_muted);font-size:.85rem}
.rw-avatar{display:grid;place-items:center;width:2.25rem;height:2.25rem;flex:none;border-radius:50%;background:var(--_text);color:var(--_card);font-weight:600}
.rw-author{display:block;color:var(--_text);font-weight:600}
.rw-date{display:block}
.rw-reply{padding:.75rem;border-left:3px solid var(--_border);background:color-mix(in srgb,var(--_text) 4%,transparent);border-radius:0 8px 8px 0;font-size:.875rem}
.rw-reply-label{margin:0 0 .25rem;color:var(--_muted);font-size:.7rem;font-weight:600;letter-spacing:.1em;text-transform:uppercase}
.rw-reply-text{margin:0;white-space:pre-line;overflow-wrap:anywhere}
.rw-more{margin:1rem 0 0}
.rw-more a{color:var(--_text);font-weight:600}
.rw-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
`;

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // textContent only: review text is never parsed as HTML
  return node;
}

/** Builds the widget DOM. Returns null when there is nothing to show. */
export function buildWidget(doc: Document, data: ReviewsApiResponse, options: RenderOptions = {}): HTMLElement | null {
  if (data.reviews.length === 0) return null;

  const locale = options.locale ?? "en";
  const text = defaultLabels(locale);
  const brand = providerLabel(data.stats.provider);
  const { averageRating, totalReviewCount } = data.stats;

  const root = el(doc, "section", "rw");

  if (options.heading) root.append(el(doc, "h2", "rw-heading", options.heading));

  const summary = el(doc, "p", "rw-summary");
  if (averageRating !== null) summary.append(el(doc, "strong", undefined, text.average(averageRating.toFixed(1))));
  if (averageRating !== null && totalReviewCount !== null) summary.append(doc.createTextNode(" · "));
  if (totalReviewCount !== null) summary.append(doc.createTextNode(text.count(totalReviewCount, brand)));
  if (summary.childNodes.length > 0) root.append(summary);

  const list = el(doc, "ul", "rw-list");
  for (const review of data.reviews) {
    const stars = clampStars(review.rating);
    const card = el(doc, "li", "rw-card");

    const head = el(doc, "div", "rw-head");
    const starsEl = el(doc, "span", "rw-stars", "★".repeat(stars));
    starsEl.setAttribute("role", "img");
    starsEl.setAttribute("aria-label", text.stars(stars));
    starsEl.append(el(doc, "span", "rw-stars-off", "★".repeat(5 - stars)));
    head.append(starsEl);
    if (brand) head.append(el(doc, "span", "rw-brand", brand));

    const figure = el(doc, "figure", "rw-figure");
    figure.append(el(doc, "blockquote", "rw-quote", `“${review.text}”`));

    const caption = el(doc, "figcaption", "rw-caption");
    const avatar = el(doc, "span", "rw-avatar", review.authorName.trim().charAt(0).toUpperCase() || "?");
    avatar.setAttribute("aria-hidden", "true");
    const who = el(doc, "span");
    who.append(el(doc, "span", "rw-author", review.authorName));
    const date = formatReviewDate(review.publishedAt, locale, options.timeZone);
    if (date) who.append(el(doc, "span", "rw-date", date));
    caption.append(avatar, who);
    figure.append(caption);

    card.append(head, figure);

    if (review.reply) {
      const reply = el(doc, "div", "rw-reply");
      reply.append(el(doc, "p", "rw-reply-label", text.ownerReply), el(doc, "p", "rw-reply-text", review.reply.text));
      card.append(reply);
    }

    list.append(card);
  }
  root.append(list);

  const url = data.location.reviewsUrl;
  if (isHttpUrl(url)) {
    const more = el(doc, "p", "rw-more");
    const link = el(doc, "a", undefined, text.readAll(brand));
    link.setAttribute("href", url);
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener noreferrer");
    link.append(el(doc, "span", "rw-sr", ` ${text.opensInNewTab}`));
    more.append(link);
    root.append(more);
  }

  return root;
}
