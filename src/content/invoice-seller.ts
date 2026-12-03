/**
 * @deprecated Prefer `getInvoiceSeller()` from `@/server/org-settings`.
 * Kept as static fallbacks for tests / seed reference only.
 */
export const invoiceSellerDefaults = {
  name: "GRAND SURE ELECTRICALS",
  phone: "8308271171",
  email: "grandsureelectrical1122@gmail.com",
  address:
    "WARD NO 8, JALNA ROAD, PUNDLIK NAGAR, KHEDEKAR NAGAR, CHIKHLI, BULDHANA, MAHARASHTRA 443201",
  placeOfSupplyDefault: "Maharashtra",
  terms: [
    "Goods once sold will not be taken back or exchanged.",
    "All disputes are subject to Chikhli jurisdiction only.",
  ],
} as const;
