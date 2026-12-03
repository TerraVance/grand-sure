import { describe, expect, it } from "vitest";
import { StockError } from "@/server/errors";

describe("StockError", () => {
  it("carries a stable code", () => {
    const error = new StockError("Insufficient stock for this issue");
    expect(error.name).toBe("StockError");
    expect(error.code).toBe("STOCK_ERROR");
    expect(error.message).toContain("Insufficient");
  });
});
