import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReviewsApiResponse } from "../types";
import { makeReview } from "../test-utils";
import { ReviewWidget, TAG_NAME } from "./index";
import { buildWidget } from "./render";

function makeData(over: Partial<ReviewsApiResponse> = {}): ReviewsApiResponse {
  return {
    location: { id: "default", name: "Shop", reviewsUrl: "https://maps.example.com/shop" },
    stats: { provider: "google-business-profile", averageRating: 4.66, totalReviewCount: 1234, lastSyncedAt: null },
    reviews: [makeReview({ id: "a", authorName: "Asha", text: "Very good", rating: 4 })],
    page: { limit: 6, offset: 0, total: 1 },
    ...over,
  };
}

describe("buildWidget", () => {
  it("returns null when there is nothing to show", () => {
    expect(buildWidget(document, makeData({ reviews: [] }))).toBeNull();
  });

  it("renders the summary, stars, author and brand", () => {
    const root = buildWidget(document, makeData(), { heading: "Customers say" })!;

    expect(root.querySelector("h2")?.textContent).toBe("Customers say");
    expect(root.querySelector(".rw-summary")?.textContent).toBe("4.7 average · 1,234 Google reviews");
    expect(root.querySelector(".rw-stars")?.getAttribute("aria-label")).toBe("4 out of 5 stars");
    expect(root.querySelector(".rw-author")?.textContent).toBe("Asha");
    expect(root.querySelector(".rw-brand")?.textContent).toBe("Google");
    expect(root.querySelector(".rw-date")?.textContent).toBe("Jan 1, 2026");
  });

  it("shows the owner reply only when there is one", () => {
    const withReply = buildWidget(
      document,
      makeData({ reviews: [makeReview({ reply: { text: "Thanks a lot", repliedAt: null } })] }),
    )!;
    expect(withReply.querySelector(".rw-reply-text")?.textContent).toBe("Thanks a lot");
    expect(buildWidget(document, makeData())!.querySelector(".rw-reply")).toBeNull();
  });

  it("treats review text as text, never as HTML", () => {
    const evil = `<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script>`;
    const root = buildWidget(
      document,
      makeData({ reviews: [makeReview({ text: evil, authorName: evil, reply: { text: evil, repliedAt: null } })] }),
    )!;

    expect(root.querySelector("img")).toBeNull();
    expect(root.querySelector("script")).toBeNull();
    expect(root.querySelector(".rw-quote")?.textContent).toContain(evil);
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
  });

  it("only links to http(s) URLs", () => {
    const safe = buildWidget(document, makeData())!.querySelector("a");
    expect(safe?.getAttribute("href")).toBe("https://maps.example.com/shop");
    expect(safe?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(safe?.getAttribute("target")).toBe("_blank");

    const unsafe = makeData({ location: { id: "d", name: "x", reviewsUrl: "javascript:alert(1)" } });
    expect(buildWidget(document, unsafe)!.querySelector("a")).toBeNull();
  });

  it("uses the singular noun for one review and omits missing stats", () => {
    const one = buildWidget(document, makeData({ stats: { provider: null, averageRating: null, totalReviewCount: 1, lastSyncedAt: null } }))!;
    expect(one.querySelector(".rw-summary")?.textContent).toBe("1 review");
    expect(one.querySelector(".rw-brand")).toBeNull();
  });
});

describe("<review-widget>", () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  const mount = (attrs: Record<string, string> = {}) => {
    const el = document.createElement(TAG_NAME) as ReviewWidget;
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    document.body.append(el);
    return el;
  };
  const once = (el: Element, type: string) =>
    new Promise<CustomEvent>((resolve) => el.addEventListener(type, (e) => resolve(e as CustomEvent), { once: true }));

  it("is registered and renders inside a shadow root", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(makeData()), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const el = mount({ "api-base": "https://api.example.com/", location: "main", limit: "3" });
    await once(el, "review-widget:loaded");

    expect(customElements.get(TAG_NAME)).toBe(ReviewWidget);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.example.com/api/reviews?location=main&limit=3");
    expect(el.shadowRoot?.querySelector(".rw-author")?.textContent).toBe("Asha");
    expect(el.shadowRoot?.querySelector("style")?.textContent).toContain("--rw-accent");
    expect(el.querySelector(".rw-author")).toBeNull(); // host page DOM stays untouched
  });

  it("clamps the limit and defaults to same origin", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(makeData()), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const el = mount({ limit: "9999" });
    await once(el, "review-widget:loaded");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/reviews?limit=50");
  });

  it("fails quietly with an event, leaving the page clean", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));

    const el = mount();
    const event = await once(el, "review-widget:error");

    expect(event.detail).toContain("503");
    expect(el.shadowRoot?.childNodes.length).toBe(0);
  });

  it("renders nothing for a location without reviews", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(makeData({ reviews: [] })), { status: 200 })));

    const el = mount();
    await once(el, "review-widget:loaded");
    expect(el.shadowRoot?.childNodes.length).toBe(0);
  });

  it("reloads when an attribute changes and ignores the superseded response", async () => {
    let call = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const mine = ++call;
        if (mine === 1) {
          await new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));
        }
        return new Response(JSON.stringify(makeData({ reviews: [makeReview({ authorName: `call ${mine}` })] })), { status: 200 });
      }),
    );

    const el = mount({ location: "one" });
    const loaded = once(el, "review-widget:loaded");
    el.setAttribute("location", "two");
    await loaded;

    expect(el.shadowRoot?.querySelector(".rw-author")?.textContent).toBe("call 2");
  });
});
