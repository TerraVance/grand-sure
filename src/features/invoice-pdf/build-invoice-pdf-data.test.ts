import { describe, expect, it } from "vitest";
import { buildInvoicePdfData } from "@/features/invoice-pdf/build-invoice-pdf-data";
import type { InvoiceSeller } from "@/server/org-settings";

const seller: InvoiceSeller = {
  name: "GRAND SURE ELECTRICALS",
  pan: "ABCDE1234F",
  gstin: "27AAAAA0000A1Z5",
  phone: "8308271171",
  email: "grandsureelectrical1122@gmail.com",
  address: "Chikhli",
  placeOfSupplyDefault: "Maharashtra",
  defaultTaxMode: "CGST_SGST",
  bank: { accountName: "GS", ifsc: "ABCD0XXXXX", accountNo: "1", bankName: "Test Bank" },
  terms: ["Goods once sold will not be taken back or exchanged."],
};

describe("buildInvoicePdfData", () => {
  it("builds tax slabs and round-off for CGST/SGST lines", () => {
    const data = buildInvoicePdfData(
      {
        number: "GS/SL/26-27/1",
        status: "ISSUED",
        taxMode: "CGST_SGST",
        placeOfSupply: "Maharashtra",
        customerGstin: null,
        issuedAt: new Date("2026-08-04T10:00:00Z"),
        createdAt: new Date("2026-08-04T10:00:00Z"),
        amountPaid: 0,
        customer: {
          name: "Test Customer",
          phone: "9000000000",
          address: "Chikhli",
          city: "Chikhli",
          gstin: null,
        },
        job: null,
        lines: [
          {
            description: "Panel",
            qty: 2,
            unitPrice: 10000,
            gstRate: 5,
            sku: { unit: "pcs" },
          },
          {
            description: "Wiring",
            qty: 1,
            unitPrice: 1000,
            gstRate: 18,
            sku: { unit: "nos" },
          },
        ],
      },
      seller,
    );

    expect(data.lines).toHaveLength(2);
    expect(data.taxableAmount).toBe(21000);
    expect(data.seller.gstin).toBe("27AAAAA0000A1Z5");
    expect(data.taxRows.some((r) => r.label.includes("CGST @ 2.5%"))).toBe(true);
    expect(data.taxRows.some((r) => r.label.includes("CGST @ 9%"))).toBe(true);
    expect(data.displayTotal).toBe(Math.round(data.taxableAmount + data.taxSum));
    expect(data.amountInWords.length).toBeGreaterThan(5);
  });
});
