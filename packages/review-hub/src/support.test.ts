import { describe, expect, it } from "vitest";
import { allowedOriginFor, isValidBearer, parseReviewsQuery } from "./support";

describe("allowedOriginFor", () => {
  it("is same-origin only for an empty list", () => {
    expect(allowedOriginFor("https://a.com", [])).toBeNull();
  });
  it("allows everyone for *", () => {
    expect(allowedOriginFor("https://a.com", ["*"])).toBe("*");
  });
  it("echoes only listed origins", () => {
    expect(allowedOriginFor("https://a.com", ["https://a.com"])).toBe("https://a.com");
    expect(allowedOriginFor("https://evil.com", ["https://a.com"])).toBeNull();
    expect(allowedOriginFor("https://a.com.evil.com", ["https://a.com"])).toBeNull();
  });
  it("ignores requests without an Origin header", () => {
    expect(allowedOriginFor(null, ["*"])).toBeNull();
  });
});

describe("isValidBearer", () => {
  it("accepts only the exact secret", () => {
    expect(isValidBearer("Bearer s3cret", "s3cret")).toBe(true);
    expect(isValidBearer("Bearer s3cret ", "s3cret")).toBe(false);
    expect(isValidBearer("Bearer nope", "s3cret")).toBe(false);
    expect(isValidBearer("s3cret", "s3cret")).toBe(false);
    expect(isValidBearer(null, "s3cret")).toBe(false);
  });
});

describe("parseReviewsQuery", () => {
  const parse = (query: string) => parseReviewsQuery(new URLSearchParams(query));

  it("applies defaults", () => {
    expect(parse("")).toMatchObject({ success: true, data: { limit: 6, offset: 0 } });
  });
  it("accepts a location slug, limit and offset", () => {
    expect(parse("location=main&limit=10&offset=20")).toMatchObject({
      success: true,
      data: { location: "main", limit: 10, offset: 20 },
    });
  });
  it.each(["limit=0", "limit=51", "limit=abc", "limit=1.5", "offset=-1", "offset=10001", "location=Bad%20Slug", "location=../x"])(
    "rejects %s",
    (query) => {
      expect(parse(query).success).toBe(false);
    },
  );
});
