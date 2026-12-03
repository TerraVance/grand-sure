import type { TaxMode } from "@prisma/client";
import { prisma } from "@/server/db";

export type InvoiceSeller = {
  name: string;
  pan: string;
  gstin: string;
  phone: string;
  email: string;
  address: string;
  placeOfSupplyDefault: string;
  defaultTaxMode: TaxMode;
  bank: {
    accountName: string;
    ifsc: string;
    accountNo: string;
    bankName: string;
  };
  terms: string[];
};

const FALLBACK: InvoiceSeller = {
  name: "GRAND SURE ELECTRICALS",
  pan: "",
  gstin: "",
  phone: "8308271171",
  email: "grandsureelectrical1122@gmail.com",
  address:
    "WARD NO 8, JALNA ROAD, PUNDLIK NAGAR, KHEDEKAR NAGAR, CHIKHLI, BULDHANA, MAHARASHTRA 443201",
  placeOfSupplyDefault: "Maharashtra",
  defaultTaxMode: "CGST_SGST",
  bank: {
    accountName: "",
    ifsc: "",
    accountNo: "",
    bankName: "",
  },
  terms: [
    "Goods once sold will not be taken back or exchanged.",
    "All disputes are subject to Chikhli jurisdiction only.",
  ],
};

export function parseTermsText(termsText: string): string[] {
  return termsText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Permanent seller block for tax invoices — from Admin Settings (OrgSettings). */
export async function getInvoiceSeller(): Promise<InvoiceSeller> {
  const row = await prisma.orgSettings.findUnique({ where: { id: "default" } });
  if (!row) return FALLBACK;

  const terms = parseTermsText(row.termsText);
  return {
    name: row.legalName || FALLBACK.name,
    pan: row.pan,
    gstin: row.gstin,
    phone: row.phone || FALLBACK.phone,
    email: row.email || FALLBACK.email,
    address: row.address || FALLBACK.address,
    placeOfSupplyDefault: row.placeOfSupplyDefault || FALLBACK.placeOfSupplyDefault,
    defaultTaxMode: row.defaultTaxMode,
    bank: {
      accountName: row.bankAccountName,
      ifsc: row.bankIfsc,
      accountNo: row.bankAccountNo,
      bankName: row.bankName,
    },
    terms: terms.length ? terms : FALLBACK.terms,
  };
}

export async function getOrgSettingsOrNull() {
  return prisma.orgSettings.findUnique({ where: { id: "default" } });
}

export async function ensureOrgSettings() {
  const existing = await prisma.orgSettings.findUnique({ where: { id: "default" } });
  if (existing) return existing;
  return prisma.orgSettings.create({
    data: {
      id: "default",
      legalName: FALLBACK.name,
      phone: FALLBACK.phone,
      email: FALLBACK.email,
      address: FALLBACK.address,
      placeOfSupplyDefault: FALLBACK.placeOfSupplyDefault,
      defaultTaxMode: FALLBACK.defaultTaxMode,
      termsText: FALLBACK.terms.join("\n"),
    },
  });
}
