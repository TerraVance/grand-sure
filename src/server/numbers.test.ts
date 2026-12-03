import { describe, expect, it } from "vitest";
import { fiscalYear, fyLabel } from "@/server/numbers";

describe("document numbering helpers", () => {
  it("uses April as fiscal year boundary", () => {
    expect(fiscalYear(new Date("2026-03-31T12:00:00"))).toBe(2025);
    expect(fiscalYear(new Date("2026-04-01T12:00:00"))).toBe(2026);
  });

  it("formats FY label", () => {
    expect(fyLabel(2025)).toBe("2526");
    expect(fyLabel(2026)).toBe("2627");
  });
});
