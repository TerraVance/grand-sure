import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeReview } from "../test-utils";
import type { ReviewsApiResponse } from "../types";
import { ReviewsView } from "./ReviewsView";

function makeData(over: Partial<ReviewsApiResponse> = {}): ReviewsApiResponse {
  return {
    location: { id: "default", name: "Shop", reviewsUrl: "https://maps.example.com/shop" },
    stats: { provider: "google-places", averageRating: 4.8, totalReviewCount: 2, lastSyncedAt: null },
    reviews: [
      makeReview({ id: "a", authorName: "Asha", text: "Wonderful", rating: 5 }),
      makeReview({ id: "b", authorName: "", text: "Okay", rating: 3, publishedAt: null }),
    ],
    page: { limit: 6, offset: 0, total: 2 },
    ...over,
  };
}

describe("ReviewsView", () => {
  it("renders nothing without reviews", () => {
    const { container } = render(<ReviewsView data={makeData({ reviews: [] })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the summary, reviews, stars and the all-reviews link", () => {
    render(<ReviewsView data={makeData()} />);

    expect(screen.getByText("4.8 average")).toBeInTheDocument();
    expect(screen.getByText("2 Google reviews")).toBeInTheDocument();
    expect(screen.getByText(/Wonderful/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "5 out of 5 stars" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "3 out of 5 stars" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Read all reviews on Google/ })).toHaveAttribute(
      "href",
      "https://maps.example.com/shop",
    );
  });

  it("shows the owner reply, and can hide it", () => {
    const data = makeData({ reviews: [makeReview({ reply: { text: "Thank you!", repliedAt: null } })] });
    const { rerender } = render(<ReviewsView data={data} />);
    expect(screen.getByText("Response from the owner")).toBeInTheDocument();
    expect(screen.getByText("Thank you!")).toBeInTheDocument();

    rerender(<ReviewsView data={data} showReplies={false} />);
    expect(screen.queryByText("Thank you!")).not.toBeInTheDocument();
  });

  it("never renders a non-http link", () => {
    render(<ReviewsView data={makeData({ location: { id: "d", name: "x", reviewsUrl: "javascript:alert(1)" } })} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("lets the host replace class names and labels", () => {
    const { container } = render(
      <ReviewsView
        data={makeData()}
        classNames={{ item: "my-card", root: "my-root" }}
        labels={{ readAll: (brand) => `Mehr auf ${brand}` }}
      />,
    );
    expect(container.querySelector(".my-root")).not.toBeNull();
    expect(container.querySelectorAll("li.my-card")).toHaveLength(2);
    expect(screen.getByRole("link", { name: /Mehr auf Google/ })).toBeInTheDocument();
  });

  it("falls back to an initial for nameless authors and formats dates in the given zone", () => {
    render(<ReviewsView data={makeData()} locale="en-IN" timeZone="Asia/Kolkata" />);
    expect(screen.getByText("1 Jan 2026")).toBeInTheDocument();
    expect(screen.getAllByText("?")).toHaveLength(1);
  });
});
