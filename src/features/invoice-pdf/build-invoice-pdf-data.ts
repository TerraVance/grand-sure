import type { InvoicePdfData } from "@/features/invoice-pdf/types";
import { amountInWordsInr } from "@/lib/amount-in-words";
import type { InvoiceSeller } from "@/server/org-settings";

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function trimRate(rate: number) {
  return Number.isInteger(rate) ? String(rate) : String(rate);
}

type InvoiceSource = {
  number: string;
  status: string;
  taxMode: "CGST_SGST" | "IGST";
  placeOfSupply: string | null;
  customerGstin: string | null;
  issuedAt: Date | null;
  createdAt: Date;
  amountPaid: unknown;
  customer: {
    name: string;
    phone: string;
    address: string | null;
    city: string | null;
    gstin: string | null;
  };
  job: { siteAddress: string | null } | null;
  lines: Array<{
    description: string;
    qty: unknown;
    unitPrice: unknown;
    gstRate: unknown;
    sku: { unit: string } | null;
  }>;
};

export function buildInvoicePdfData(invoice: InvoiceSource, seller: InvoiceSeller): InvoicePdfData {
  const issued = invoice.issuedAt ?? invoice.createdAt;
  const date = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(issued);

  const placeOfSupply = invoice.placeOfSupply || seller.placeOfSupplyDefault;
  const billAddress = [invoice.customer.address, invoice.customer.city].filter(Boolean).join(", ");
  const shipAddress = invoice.job?.siteAddress || billAddress;

  const lines = invoice.lines.map((line, index) => {
    const qty = Number(line.qty);
    const rate = Number(line.unitPrice);
    const gstRate = Number(line.gstRate);
    const taxable = round2(qty * rate);
    const tax = round2((taxable * gstRate) / 100);
    return {
      no: index + 1,
      description: line.description,
      qty,
      unit: (line.sku?.unit || "PCS").toUpperCase(),
      rate,
      gstRate,
      taxable,
      tax,
      total: round2(taxable + tax),
    };
  });

  const qtySum = lines.reduce((s, l) => s + l.qty, 0);
  const taxSum = round2(lines.reduce((s, l) => s + l.tax, 0));
  const lineTotalSum = round2(lines.reduce((s, l) => s + l.total, 0));
  const taxableAmount = round2(lines.reduce((s, l) => s + l.taxable, 0));

  const slabMap = new Map<number, { tax: number }>();
  for (const line of lines) {
    const cur = slabMap.get(line.gstRate) ?? { tax: 0 };
    cur.tax = round2(cur.tax + line.tax);
    slabMap.set(line.gstRate, cur);
  }

  const taxRows: InvoicePdfData["taxRows"] = [];
  if (invoice.taxMode === "IGST") {
    for (const [rate, slab] of [...slabMap.entries()].sort((a, b) => a[0] - b[0])) {
      taxRows.push({ label: `IGST @ ${trimRate(rate)}%`, amount: slab.tax });
    }
  } else {
    for (const [rate, slab] of [...slabMap.entries()].sort((a, b) => a[0] - b[0])) {
      const half = round2(rate / 2);
      const halfTax = round2(slab.tax / 2);
      const other = round2(slab.tax - halfTax);
      taxRows.push({ label: `CGST @ ${trimRate(half)}%`, amount: halfTax });
      taxRows.push({ label: `SGST @ ${trimRate(half)}%`, amount: other });
    }
  }

  const exactTotal = round2(taxableAmount + taxSum);
  const displayTotal = Math.round(exactTotal);
  const roundOff = round2(displayTotal - exactTotal);
  const received = Number(invoice.amountPaid);
  const balance = round2(displayTotal - received);

  return {
    number: invoice.number,
    date,
    status: invoice.status,
    seller: {
      name: seller.name,
      pan: seller.pan || "—",
      gstin: seller.gstin || "—",
      phone: seller.phone,
      email: seller.email,
      address: seller.address,
    },
    billTo: {
      name: invoice.customer.name,
      address: billAddress,
      phone: invoice.customer.phone,
      gstin: invoice.customerGstin || invoice.customer.gstin || "",
      placeOfSupply,
    },
    shipTo: {
      name: invoice.customer.name,
      address: shipAddress,
      phone: invoice.customer.phone,
    },
    lines,
    qtySum,
    taxSum,
    lineTotalSum,
    taxableAmount,
    taxRows,
    roundOff,
    displayTotal,
    received,
    balance,
    amountInWords: amountInWordsInr(displayTotal),
    bank: {
      accountName: seller.bank.accountName || "—",
      ifsc: seller.bank.ifsc || "—",
      accountNo: seller.bank.accountNo || "—",
      bankName: seller.bank.bankName || "—",
    },
    terms: [...seller.terms],
  };
}
