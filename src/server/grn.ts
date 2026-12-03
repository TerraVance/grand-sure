import { prisma } from "@/server/db";
import { StockError } from "@/server/errors";
import { nextDocumentNumber } from "@/server/numbers";
import { applyMovement } from "@/server/stock";

export type ReceiptLineInput = {
  skuId: string;
  qty: number;
  unitCost: number;
};

export async function createDraftReceipt(input: {
  supplierId: string;
  godownId: string;
  billNo?: string;
  billDate?: Date | null;
  notes?: string;
  createdById?: string;
  lines: ReceiptLineInput[];
}) {
  if (!input.lines.length) {
    throw new StockError("Add at least one line");
  }

  return prisma.$transaction(async (tx) => {
    const number = await nextDocumentNumber("GRN", tx);
    return tx.purchaseReceipt.create({
      data: {
        number,
        supplierId: input.supplierId,
        godownId: input.godownId,
        billNo: input.billNo || null,
        billDate: input.billDate ?? null,
        notes: input.notes || null,
        createdById: input.createdById,
        status: "DRAFT",
        lines: {
          create: input.lines.map((line) => ({
            skuId: line.skuId,
            qty: line.qty,
            unitCost: line.unitCost,
          })),
        },
      },
      include: { lines: true, supplier: true },
    });
  });
}

export async function confirmReceipt(receiptId: string, userId?: string) {
  return prisma.$transaction(async (tx) => {
    const receipt = await tx.purchaseReceipt.findUniqueOrThrow({
      where: { id: receiptId },
      include: { lines: true },
    });
    if (receipt.status !== "DRAFT") {
      throw new StockError("Only draft receipts can be confirmed");
    }
    if (!receipt.lines.length) {
      throw new StockError("Receipt has no lines");
    }

    for (const line of receipt.lines) {
      await applyMovement({
        type: "IN",
        skuId: line.skuId,
        godownId: receipt.godownId,
        qty: line.qty,
        refType: "PurchaseReceipt",
        refId: receipt.id,
        note: `GRN ${receipt.number}`,
        createdById: userId,
        tx,
      });
    }

    return tx.purchaseReceipt.update({
      where: { id: receipt.id },
      data: { status: "CONFIRMED", confirmedAt: new Date() },
      include: { lines: { include: { sku: true } }, supplier: true },
    });
  });
}

/** Create + confirm in one transaction (preferred UI path). */
export async function receiveMaterial(input: {
  supplierId: string;
  godownId: string;
  billNo?: string;
  billDate?: Date | null;
  notes?: string;
  createdById?: string;
  lines: ReceiptLineInput[];
}) {
  if (!input.lines.length) {
    throw new StockError("Add at least one line");
  }

  return prisma.$transaction(async (tx) => {
    const number = await nextDocumentNumber("GRN", tx);
    const receipt = await tx.purchaseReceipt.create({
      data: {
        number,
        supplierId: input.supplierId,
        godownId: input.godownId,
        billNo: input.billNo || null,
        billDate: input.billDate ?? null,
        notes: input.notes || null,
        createdById: input.createdById,
        status: "DRAFT",
        lines: {
          create: input.lines.map((line) => ({
            skuId: line.skuId,
            qty: line.qty,
            unitCost: line.unitCost,
          })),
        },
      },
      include: { lines: true },
    });

    for (const line of receipt.lines) {
      await applyMovement({
        type: "IN",
        skuId: line.skuId,
        godownId: receipt.godownId,
        qty: line.qty,
        refType: "PurchaseReceipt",
        refId: receipt.id,
        note: `GRN ${receipt.number}`,
        createdById: input.createdById,
        tx,
      });
    }

    return tx.purchaseReceipt.update({
      where: { id: receipt.id },
      data: { status: "CONFIRMED", confirmedAt: new Date() },
      include: { lines: { include: { sku: true } }, supplier: true },
    });
  });
}
