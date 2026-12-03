/**
 * Phase 2 domain shapes — kept in sync with Prisma models for docs/clients.
 */

export type Role = "OWNER" | "STAFF";
export type MovementType = "IN" | "OUT" | "ADJUST";
export type ReceiptStatus = "DRAFT" | "CONFIRMED" | "VOID";
export type JobStatus = "DRAFT" | "SURVEY" | "DESIGN" | "INSTALLATION" | "SUPPORT" | "CLOSED";
export type InvoiceStatus = "DRAFT" | "ISSUED" | "PARTIAL" | "PAID" | "VOID";
export type PaymentMethod = "CASH" | "UPI" | "BANK" | "OTHER";
export type TaxMode = "CGST_SGST" | "IGST";

export interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  gstin?: string | null;
}

export interface QuotationLine {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export interface Quotation {
  id: string;
  customerId: string;
  items: QuotationLine[];
  status: "draft" | "sent" | "accepted" | "expired";
  total: number;
  currency: "INR";
}

export interface Invoice {
  id: string;
  jobId?: string | null;
  customerId: string;
  number: string;
  status: InvoiceStatus;
  total: number;
  currency: "INR";
  issuedAt: string | null;
}

export interface Order {
  id: string;
  customerId: string;
  status: JobStatus;
}
