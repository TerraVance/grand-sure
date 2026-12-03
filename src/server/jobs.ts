import { prisma } from "@/server/db";
import { StockError, ValidationError } from "@/server/errors";
import { nextDocumentNumber } from "@/server/numbers";
import { applyMovement } from "@/server/stock";

export async function createJob(input: {
  customerId: string;
  godownId: string;
  siteAddress?: string;
  systemKw?: number;
  notes?: string;
  createdById?: string;
  templateId?: string;
  lines?: Array<{ skuId: string; qtyPlanned: number; unitPrice?: number }>;
}) {
  let lines = input.lines ?? [];
  if (input.templateId) {
    const template = await prisma.bomTemplate.findUniqueOrThrow({
      where: { id: input.templateId },
      include: { lines: { include: { sku: true } } },
    });
    lines = template.lines.map((line) => ({
      skuId: line.skuId,
      qtyPlanned: Number(line.qty),
      unitPrice: Number(line.sku.defaultSalePrice),
    }));
  }
  if (!lines.length) {
    throw new ValidationError("Add BOM lines or pick a template");
  }

  return prisma.$transaction(async (tx) => {
    const number = await nextDocumentNumber("JOB", tx);
    return tx.job.create({
      data: {
        number,
        customerId: input.customerId,
        godownId: input.godownId,
        siteAddress: input.siteAddress || null,
        systemKw: input.systemKw ?? null,
        notes: input.notes || null,
        createdById: input.createdById,
        status: "DRAFT",
        lines: {
          create: lines.map((line) => ({
            skuId: line.skuId,
            qtyPlanned: line.qtyPlanned,
            unitPrice: line.unitPrice ?? 0,
          })),
        },
      },
      include: { lines: { include: { sku: true } }, customer: true },
    });
  });
}

export async function issueJobLines(input: {
  jobId: string;
  lineIds: string[];
  createdById?: string;
  allowNegative?: boolean;
}) {
  if (!input.lineIds.length) {
    throw new ValidationError("Select at least one line to issue");
  }

  return prisma.$transaction(async (tx) => {
    const job = await tx.job.findUniqueOrThrow({
      where: { id: input.jobId },
      include: { lines: true },
    });

    const selected = job.lines.filter((line) => input.lineIds.includes(line.id));
    if (!selected.length) {
      throw new ValidationError("No matching job lines selected");
    }

    let issuedAny = false;
    for (const line of selected) {
      const remaining = Number(line.qtyPlanned) - Number(line.qtyIssued);
      if (remaining <= 0) continue;
      issuedAny = true;

      await applyMovement({
        type: "OUT",
        skuId: line.skuId,
        godownId: job.godownId,
        qty: remaining,
        refType: "Job",
        refId: job.id,
        note: `Issue ${job.number}`,
        createdById: input.createdById,
        allowNegative: input.allowNegative,
        tx,
      });

      await tx.jobLine.update({
        where: { id: line.id },
        data: { qtyIssued: line.qtyPlanned },
      });
    }

    if (!issuedAny) {
      throw new StockError("Selected lines are already fully issued");
    }

    if (job.status === "DRAFT") {
      await tx.job.update({
        where: { id: job.id },
        data: { status: "INSTALLATION" },
      });
    }

    return tx.job.findUniqueOrThrow({
      where: { id: job.id },
      include: { lines: { include: { sku: true } }, customer: true },
    });
  });
}
