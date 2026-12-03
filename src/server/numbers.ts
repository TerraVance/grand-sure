import type { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";

type Db = typeof prisma | Prisma.TransactionClient;
export type DocPrefix = "GRN" | "JOB" | "INV";

/** Indian fiscal year start (April). */
export function fiscalYear(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth();
  return month >= 3 ? year : year - 1;
}

export function fyLabel(fyStart: number) {
  const a = String(fyStart).slice(-2);
  const b = String(fyStart + 1).slice(-2);
  return `${a}${b}`;
}

/**
 * Allocate the next document number.
 * Pass `tx` when creating the document inside a transaction so the sequence
 * and the row commit together.
 */
export async function nextDocumentNumber(prefix: DocPrefix, tx?: Db) {
  const client = tx ?? prisma;
  const fy = fiscalYear();
  const seqId = `${prefix}-${fy}`;

  const row = await client.invoiceSequence.upsert({
    where: { id: seqId },
    create: { id: seqId, year: fy, last: 1 },
    update: { last: { increment: 1 } },
  });

  // Match Grand Sure printed tax invoices: GS/SL/24-25/59
  if (prefix === "INV") {
    const start = String(fy).slice(-2);
    const end = String(fy + 1).slice(-2);
    return `GS/SL/${start}-${end}/${row.last}`;
  }

  return `${prefix}-${fyLabel(fy)}-${String(row.last).padStart(4, "0")}`;
}
