/** Shared money / qty formatters for admin + PDF. */

export function formatInr(value: number | string, fractionDigits = 2) {
  const amount = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits > 0 ? Math.min(2, fractionDigits) : 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatQty(value: number | string) {
  const qty = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 3,
  }).format(Number.isFinite(qty) ? qty : 0);
}

/** Plain Indian number for invoice tables (no ₹ symbol). */
export function formatInrAmount(value: number | string, fractionDigits = 2) {
  const amount = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits > 0 ? Math.min(2, fractionDigits) : 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function parseMoneyInput(raw: FormDataEntryValue | null | undefined) {
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}
