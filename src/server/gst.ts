export type TaxMode = "CGST_SGST" | "IGST";

export type GstLineInput = {
  qty: number;
  unitPrice: number;
  gstRate: number;
};

export type GstTotals = {
  subtotal: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  total: number;
  lines: Array<{ lineTotal: number; taxAmount: number }>;
};

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function computeGst(lines: GstLineInput[], taxMode: TaxMode): GstTotals {
  const computed = lines.map((line) => {
    const taxable = round2(line.qty * line.unitPrice);
    const taxAmount = round2((taxable * line.gstRate) / 100);
    return { lineTotal: taxable, taxAmount };
  });

  const subtotal = round2(computed.reduce((sum, l) => sum + l.lineTotal, 0));
  const taxTotal = round2(computed.reduce((sum, l) => sum + l.taxAmount, 0));

  if (taxMode === "IGST") {
    return {
      subtotal,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: taxTotal,
      total: round2(subtotal + taxTotal),
      lines: computed,
    };
  }

  const half = round2(taxTotal / 2);
  const cgstAmount = half;
  const sgstAmount = round2(taxTotal - half);
  return {
    subtotal,
    cgstAmount,
    sgstAmount,
    igstAmount: 0,
    total: round2(subtotal + cgstAmount + sgstAmount),
    lines: computed,
  };
}
