export type ReviewsErrorCode = "NOT_FOUND" | "UNSUPPORTED" | "INVALID";

/** Raised for caller mistakes (unknown location or review, bad reply text, unsupported action). */
export class ReviewsError extends Error {
  readonly code: ReviewsErrorCode;

  constructor(message: string, code: ReviewsErrorCode) {
    super(message);
    this.name = "ReviewsError";
    this.code = code;
  }
}

/** Raised when the location configuration (env or code) is invalid. */
export class LocationConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LocationConfigError";
  }
}
