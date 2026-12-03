import { describe, expect, it } from "vitest";
import { LocationConfigError } from "./errors";
import { parseLocations, readLocationsFromEnv } from "./locations";

const good = { id: "main", name: "Main shop", provider: "google-places", config: { apiKey: "k", placeId: "p" } };

describe("parseLocations", () => {
  it("applies defaults", () => {
    expect(parseLocations([good])).toEqual([
      {
        id: "main",
        name: "Main shop",
        provider: "google-places",
        providerConfig: { apiKey: "k", placeId: "p" },
        reviewsUrl: null,
        allowedOrigins: [],
      },
    ]);
  });

  it("normalises origins and accepts the wildcard", () => {
    const [location] = parseLocations([{ ...good, allowedOrigins: ["https://Example.com", "*"] }]);
    expect(location.allowedOrigins).toEqual(["https://example.com", "*"]);
  });

  it.each([
    ["a bad slug", { ...good, id: "Has Space" }, /id/],
    ["an origin with a path", { ...good, allowedOrigins: ["https://example.com/path"] }, /allowedOrigins/],
    ["a javascript: reviews link", { ...good, reviewsUrl: "javascript:alert(1)" }, /reviewsUrl/],
    ["a missing name", { ...good, name: " " }, /name/],
  ])("rejects %s", (_label, input, pattern) => {
    expect(() => parseLocations([input])).toThrow(LocationConfigError);
    expect(() => parseLocations([input])).toThrow(pattern);
  });

  it("rejects duplicate ids", () => {
    expect(() => parseLocations([good, good])).toThrow(/duplicate location id "main"/);
  });
});

describe("readLocationsFromEnv", () => {
  it("returns nothing when unconfigured", () => {
    expect(readLocationsFromEnv({})).toEqual([]);
  });

  it("prefers REVIEWS_LOCATIONS and keeps several locations in order", () => {
    const env = {
      REVIEWS_LOCATIONS: JSON.stringify([good, { ...good, id: "branch", name: "Branch" }]),
      GOOGLE_PLACES_API_KEY: "ignored",
      GOOGLE_PLACE_ID: "ignored",
    };
    expect(readLocationsFromEnv(env).map((l) => l.id)).toEqual(["main", "branch"]);
  });

  it("reports invalid JSON without echoing the value", () => {
    expect(() => readLocationsFromEnv({ REVIEWS_LOCATIONS: "{oops secret" })).toThrow("REVIEWS_LOCATIONS is not valid JSON");
  });

  it("builds the legacy Places location with defaults and allowed origins", () => {
    const [location] = readLocationsFromEnv(
      {
        GOOGLE_PLACES_API_KEY: "k",
        GOOGLE_PLACE_ID: "p",
        REVIEWS_ALLOWED_ORIGINS: " https://a.com , https://b.com ,",
      },
      { name: "Grand Sure", reviewsUrl: "https://maps.example.com/x" },
    );
    expect(location).toMatchObject({
      id: "default",
      name: "Grand Sure",
      provider: "google-places",
      reviewsUrl: "https://maps.example.com/x",
      allowedOrigins: ["https://a.com", "https://b.com"],
    });
  });

  it("prefers Business Profile over Places in the legacy variables", () => {
    const [location] = readLocationsFromEnv({
      GOOGLE_BUSINESS_CLIENT_ID: "c",
      GOOGLE_BUSINESS_CLIENT_SECRET: "s",
      GOOGLE_BUSINESS_REFRESH_TOKEN: "r",
      GOOGLE_BUSINESS_LOCATION_NAME: "accounts/1/locations/2",
      GOOGLE_PLACES_API_KEY: "k",
      GOOGLE_PLACE_ID: "p",
    });
    expect(location.provider).toBe("google-business-profile");
  });

  it("ignores a partial Business Profile setup", () => {
    expect(readLocationsFromEnv({ GOOGLE_BUSINESS_CLIENT_ID: "c" })).toEqual([]);
  });
});
