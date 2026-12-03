import { fetchReviewsApi } from "../client";
import { buildWidget, WIDGET_CSS } from "./render";

/**
 * <review-widget> custom element. Drop it on any site (React, WordPress, plain HTML):
 *
 *   <script src="https://YOUR-SITE/reviews-widget.js" async></script>
 *   <review-widget location="default" limit="6"></review-widget>
 *
 * Attributes: location, limit (1-50), api-base (defaults to the origin the script was loaded
 * from), theme ("light" | "dark"), heading, locale, time-zone.
 * Events: `review-widget:loaded` and `review-widget:error` (bubbling, detail = data / message).
 *
 * The site that hosts the API must allow your origin for that location (`allowedOrigins`).
 */

export const TAG_NAME = "review-widget";

const DEFAULT_LIMIT = 6;

// Captured at load: for a classic <script src> this is where the API lives.
const SCRIPT_ORIGIN = (() => {
  try {
    const script = typeof document !== "undefined" ? (document.currentScript as HTMLScriptElement | null) : null;
    return script?.src ? new URL(script.src).origin : "";
  } catch {
    return "";
  }
})();

function readLimit(value: string | null): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? Math.min(50, Math.max(1, parsed)) : DEFAULT_LIMIT;
}

export class ReviewWidget extends HTMLElement {
  static observedAttributes = ["api-base", "location", "limit", "heading", "locale", "time-zone"];

  private controller: AbortController | null = null;
  private readonly root: ShadowRoot;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
  }

  connectedCallback() {
    void this.load();
  }

  disconnectedCallback() {
    this.controller?.abort();
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null) {
    if (this.isConnected && oldValue !== newValue) void this.load();
  }

  private async load() {
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;

    try {
      const data = await fetchReviewsApi({
        apiBase: this.getAttribute("api-base") ?? SCRIPT_ORIGIN,
        location: this.getAttribute("location") ?? undefined,
        limit: readLimit(this.getAttribute("limit")),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      const view = buildWidget(document, data, {
        heading: this.getAttribute("heading"),
        locale: this.getAttribute("locale") ?? undefined,
        timeZone: this.getAttribute("time-zone") ?? undefined,
      });

      const style = document.createElement("style");
      style.textContent = WIDGET_CSS;
      this.root.replaceChildren(...(view ? [style, view] : []));
      this.dispatchEvent(new CustomEvent("review-widget:loaded", { bubbles: true, detail: data }));
    } catch (error) {
      if (controller.signal.aborted) return;
      // Fail quiet: a broken widget must never break the host page.
      this.root.replaceChildren();
      this.dispatchEvent(
        new CustomEvent("review-widget:error", {
          bubbles: true,
          detail: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }
}

export function defineReviewWidget(): void {
  if (typeof customElements !== "undefined" && !customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, ReviewWidget);
  }
}

defineReviewWidget();
