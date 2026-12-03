import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { StockError, ValidationError } from "@/server/errors";
import { computeGst, type TaxMode } from "@/server/gst";
import { nextDocumentNumber } from "@/server/numbers";
import { getInvoiceSeller } from "@/server/org-settings";

type LineInput = {
  skuId?: string | null;
  description: string;
  hsn?: string | null;
  qty: number;
  unitPrice: number;
  gstRate: number;
};

function money(n: number) {
  return new Prisma.Decimal(n.toFixed(2));
}

export async function createInvoice(input: {
  customerId: string;
  jobId?: string;
  taxMode?: TaxMode;
  placeOfSupply?: string;
  customerGstin?: string;
  notes?: string;
  createdById?: string;
  lines: LineInput[];
}) {
  if (!input.lines.length) {
    throw new ValidationError("Invoice needs at least one line");
  }
  const taxMode = input.taxMode ?? "CGST_SGST";
  const totals = computeGst(
    input.lines.map((l) => ({ qty: l.qty, unitPrice: l.unitPrice, gstRate: l.gstRate })),
    taxMode,
  );

  return prisma.$transaction(async (tx) => {
    const number = await nextDocumentNumber("INV", tx);
    return tx.invoice.create({
      data: {
        number,
        customerId: input.customerId,
        jobId: input.jobId || null,
        taxMode,
        placeOfSupply: input.placeOfSupply || null,
        customerGstin: input.customerGstin || null,
        notes: input.notes || null,
        createdById: input.createdById,
        status: "DRAFT",
        subtotal: money(totals.subtotal),
        cgstAmount: money(totals.cgstAmount),
        sgstAmount: money(totals.sgstAmount),
        igstAmount: money(totals.igstAmount),
        total: money(totals.total),
        lines: {
          create: input.lines.map((line, index) => ({
            skuId: line.skuId || null,
            description: line.description,
            hsn: line.hsn || null,
            qty: line.qty,
            unitPrice: line.unitPrice,
            gstRate: line.gstRate,
            lineTotal: money(totals.lines[index].lineTotal),
          })),
        },
      },
      include: { lines: true, customer: true },
    });
  });
}

export async function createInvoiceFromJob(jobId: string, createdById?: string) {
  const job = await prisma.job.findUniqueOrThrow({
    where: { id: jobId },
    include: {
      customer: true,
      lines: { include: { sku: true } },
      invoices: { where: { status: { not: "VOID" } }, select: { id: true } },
    },
  });

  if (job.invoices.length > 0) {
    throw new ValidationError("This job already has an invoice");
  }

  const issued = job.lines.filter((line) => Number(line.qtyIssued) > 0);
  if (!issued.length) {
    throw new StockError("Issue material on the job before creating an invoice");
  }

  const seller = await getInvoiceSeller();

  return createInvoice({
    customerId: job.customerId,
    jobId: job.id,
    taxMode: seller.defaultTaxMode,
    placeOfSupply: seller.placeOfSupplyDefault,
    customerGstin: job.customer.gstin || undefined,
    createdById,
    lines: issued.map((line) => ({
      skuId: line.skuId,
      description: line.sku.name,
      hsn: line.sku.hsn,
      qty: Number(line.qtyIssued),
      unitPrice: Number(line.unitPrice || line.sku.defaultSalePrice),
      gstRate: Number(line.sku.gstRate),
    })),
  });
}

export async function issueInvoice(invoiceId: string) {
  const invoice = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
  if (invoice.status !== "DRAFT") {
    throw new ValidationError("Only draft invoices can be issued");
  }
  return prisma.invoice.update({
    where: { id: invoiceId },
    data: { status: "ISSUED", issuedAt: new Date() },
    include: { lines: true, customer: true, payments: true },
  });
}

export async function recordPayment(input: {
  invoiceId: string;
  amount: number;
  method: "CASH" | "UPI" | "BANK" | "OTHER";
  note?: string;
  recordedById?: string;
  paidAt?: Date;
}) {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new ValidationError("Payment amount must be positive");
  }

  return prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUniqueOrThrow({ where: { id: input.invoiceId } });
    if (invoice.status === "VOID" || invoice.status === "DRAFT") {
      throw new ValidationError("Cannot record payment on draft or void invoice");
    }
    if (invoice.status === "PAID") {
      throw new ValidationError("Invoice is already paid");
    }

    const due = Number(invoice.total) - Number(invoice.amountPaid);
    if (input.amount > due + 0.01) {
      throw new ValidationError("Payment exceeds amount due");
    }

    await tx.payment.create({
      data: {
        invoiceId: invoice.id,
        amount: money(input.amount),
        method: input.method,
        note: input.note || null,
        recordedById: input.recordedById,
        paidAt: input.paidAt ?? new Date(),
      },
    });

    const amountPaid = Number(invoice.amountPaid) + input.amount;
    const total = Number(invoice.total);
    const status = amountPaid >= total - 0.01 ? "PAID" : "PARTIAL";

    return tx.invoice.update({
      where: { id: invoice.id },
      data: { amountPaid: money(amountPaid), status },
      include: { payments: true, customer: true, lines: true },
    });
  });
}

export async function voidInvoice(invoiceId: string) {
  const invoice = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
  if (invoice.status === "PAID") {
    throw new ValidationError("Paid invoices cannot be voided");
  }
  if (invoice.status === "VOID") {
    throw new ValidationError("Invoice is already void");
  }
  return prisma.invoice.update({
    where: { id: invoiceId },
    data: { status: "VOID" },
  });
}
