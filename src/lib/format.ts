export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/** Marketing calculator / stats — whole rupees. */
export function formatInr(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatYears(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return value.toFixed(1);
}
