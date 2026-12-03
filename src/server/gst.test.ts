import { describe, expect, it } from "vitest";
import { computeGst } from "@/server/gst";

describe("computeGst", () => {
  it("splits CGST/SGST evenly", () => {
    const result = computeGst([{ qty: 2, unitPrice: 1000, gstRate: 18 }], "CGST_SGST");
    expect(result.subtotal).toBe(2000);
    expect(result.cgstAmount + result.sgstAmount).toBe(360);
    expect(result.igstAmount).toBe(0);
    expect(result.total).toBe(2360);
  });

  it("applies IGST as a single tax", () => {
    const result = computeGst([{ qty: 1, unitPrice: 10000, gstRate: 18 }], "IGST");
    expect(result.igstAmount).toBe(1800);
    expect(result.cgstAmount).toBe(0);
    expect(result.total).toBe(11800);
  });
});
