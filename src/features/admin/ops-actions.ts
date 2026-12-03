"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, isRedirectError, ok, type ActionResult } from "@/server/action-result";
import { ValidationError } from "@/server/errors";
import { receiveMaterial } from "@/server/grn";
import {
  createInvoiceFromJob,
  issueInvoice,
  recordPayment,
  voidInvoice,
} from "@/server/invoices";
import { createJob, issueJobLines } from "@/server/jobs";
import { prisma } from "@/server/db";
import { requireAdmin, requireOwner } from "@/server/session";
import { setAbsoluteQty } from "@/server/stock";

function revalidateAdmin(...parts: string[]) {
  revalidatePath("/admin");
  for (const p of parts) revalidatePath(p);
}

const idSchema = z.string().trim().min(1);
const nonNegNumber = z.coerce.number().finite().min(0);
const positiveNumber = z.coerce.number().finite().positive();

export async function adjustStockAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireOwner();
    const parsed = z
      .object({
        skuId: idSchema,
        godownId: idSchema,
        qty: nonNegNumber,
      })
      .safeParse({
        skuId: formData.get("skuId"),
        godownId: formData.get("godownId"),
        qty: formData.get("qty"),
      });
    if (!parsed.success) return fail(new ValidationError("Invalid stock adjustment"));

    await setAbsoluteQty({
      ...parsed.data,
      createdById: session.user.id,
      note: "Opening / correction",
    });
    revalidateAdmin("/admin/stock");
    return ok("Stock updated");
  } catch (error) {
    return fail(error);
  }
}

const receiptSchema = z.object({
  supplierId: idSchema,
  godownId: idSchema,
  billNo: z.string().trim().optional(),
  lines: z
    .array(
      z.object({
        skuId: idSchema,
        qty: positiveNumber,
        unitCost: nonNegNumber,
      }),
    )
    .min(1, "Add at least one line"),
});

export async function createAndConfirmReceiptAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const session = await requireAdmin();
    const skuIds = formData.getAll("skuId").map(String);
    const qtys = formData.getAll("qty").map(Number);
    const costs = formData.getAll("unitCost").map(Number);

    const lines = skuIds
      .map((skuId, i) => ({
        skuId,
        qty: qtys[i],
        unitCost: Number.isFinite(costs[i]) ? costs[i] : 0,
      }))
      .filter((l) => l.skuId && Number.isFinite(l.qty) && l.qty > 0);

    const parsed = receiptSchema.safeParse({
      supplierId: formData.get("supplierId"),
      godownId: formData.get("godownId"),
      billNo: String(formData.get("billNo") ?? "").trim() || undefined,
      lines,
    });
    if (!parsed.success) {
      return fail(new ValidationError(parsed.error.issues[0]?.message ?? "Check supplier and lines"));
    }

    await receiveMaterial({
      ...parsed.data,
      billNo: parsed.data.billNo,
      createdById: session.user.id,
    });

    revalidateAdmin("/admin/receive", "/admin/stock");
    redirect("/admin/receive");
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return fail(error);
  }
}

export async function createJobAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireAdmin();
    const customerId = String(formData.get("customerId") ?? "");
    const godownId = String(formData.get("godownId") ?? "");
    const templateId = String(formData.get("templateId") ?? "").trim() || undefined;
    const siteAddress = String(formData.get("siteAddress") ?? "").trim() || undefined;
    const systemKwRaw = String(formData.get("systemKw") ?? "").trim();
    const systemKw = systemKwRaw ? Number(systemKwRaw) : undefined;

    const skuIds = formData.getAll("skuId").map(String);
    const qtys = formData.getAll("qty").map(Number);
    const manualLines = skuIds
      .map((skuId, i) => ({ skuId, qtyPlanned: qtys[i] }))
      .filter((l) => l.skuId && Number.isFinite(l.qtyPlanned) && l.qtyPlanned > 0);

    if (!customerId || !godownId) {
      return fail(new ValidationError("Customer and godown required"));
    }
    if (systemKw !== undefined && (!Number.isFinite(systemKw) || systemKw < 0)) {
      return fail(new ValidationError("System kW is invalid"));
    }
    if (!templateId && !manualLines.length) {
      return fail(new ValidationError("Pick a kit or add at least one item"));
    }

    const priceById = new Map<string, number>();
    if (manualLines.length) {
      const skus = await prisma.sku.findMany({
        where: { id: { in: manualLines.map((l) => l.skuId) } },
      });
      for (const s of skus) priceById.set(s.id, Number(s.defaultSalePrice));
    }

    const pricedManual = manualLines.map((l) => ({
      ...l,
      unitPrice: priceById.get(l.skuId) ?? 0,
    }));

    const job = await createJob({
      customerId,
      godownId,
      templateId,
      lines: templateId ? undefined : pricedManual,
      siteAddress,
      systemKw,
      createdById: session.user.id,
    });

    if (templateId && pricedManual.length) {
      await prisma.jobLine.createMany({
        data: pricedManual.map((l) => ({
          jobId: job.id,
          skuId: l.skuId,
          qtyPlanned: l.qtyPlanned,
          unitPrice: l.unitPrice,
        })),
      });
    }

    revalidateAdmin("/admin/jobs");
    redirect(`/admin/jobs/${job.id}`);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return fail(error);
  }
}

export async function issueJobAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireAdmin();
    const jobId = String(formData.get("jobId") ?? "");
    const lineIds = formData.getAll("lineId").map(String).filter(Boolean);
    if (!jobId) return fail(new ValidationError("Job is required"));

    await issueJobLines({
      jobId,
      lineIds,
      createdById: session.user.id,
      allowNegative: session.user.role === "OWNER",
    });
    revalidateAdmin("/admin/jobs", `/admin/jobs/${jobId}`, "/admin/stock");
    return ok("Material issued");
  } catch (error) {
    return fail(error);
  }
}

export async function invoiceFromJobAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireAdmin();
    const jobId = String(formData.get("jobId") ?? "");
    if (!jobId) return fail(new ValidationError("Job is required"));

    const invoice = await createInvoiceFromJob(jobId, session.user.id);
    revalidateAdmin("/admin/invoices", "/admin/jobs");
    redirect(`/admin/invoices/${invoice.id}`);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return fail(error);
  }
}

export async function issueInvoiceAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const invoiceId = String(formData.get("invoiceId") ?? "");
    if (!invoiceId) return fail(new ValidationError("Invoice is required"));
    await issueInvoice(invoiceId);
    revalidateAdmin("/admin/invoices", `/admin/invoices/${invoiceId}`);
    return ok("Invoice issued");
  } catch (error) {
    return fail(error);
  }
}

export async function recordPaymentAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireAdmin();
    const parsed = z
      .object({
        invoiceId: idSchema,
        amount: positiveNumber,
        method: z.enum(["CASH", "UPI", "BANK", "OTHER"]),
      })
      .safeParse({
        invoiceId: formData.get("invoiceId"),
        amount: formData.get("amount"),
        method: formData.get("method") ?? "UPI",
      });
    if (!parsed.success) return fail(new ValidationError("Invalid payment"));

    await recordPayment({
      ...parsed.data,
      recordedById: session.user.id,
    });
    revalidateAdmin("/admin/invoices", `/admin/invoices/${parsed.data.invoiceId}`, "/admin");
    return ok("Payment recorded");
  } catch (error) {
    return fail(error);
  }
}

export async function voidInvoiceAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireOwner();
    const invoiceId = String(formData.get("invoiceId") ?? "");
    if (!invoiceId) return fail(new ValidationError("Invoice is required"));
    await voidInvoice(invoiceId);
    revalidateAdmin("/admin/invoices", `/admin/invoices/${invoiceId}`);
    return ok("Invoice voided");
  } catch (error) {
    return fail(error);
  }
}

export async function importOpeningStockCsvAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const session = await requireOwner();
    const godownId = String(formData.get("godownId") ?? "");
    const csv = String(formData.get("csv") ?? "");
    if (!godownId || !csv.trim()) {
      return fail(new ValidationError("Godown and CSV required"));
    }

    const rows = csv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const start = rows[0]?.toLowerCase().includes("code") ? 1 : 0;
    let updated = 0;
    let skipped = 0;

    await prisma.$transaction(async (tx) => {
      for (let i = start; i < rows.length; i++) {
        const [code, qtyRaw] = rows[i].split(/[,;\t]/).map((p) => p.trim());
        const qty = Number(qtyRaw);
        if (!code || !Number.isFinite(qty) || qty < 0) {
          skipped += 1;
          continue;
        }
        const sku = await tx.sku.findUnique({ where: { code } });
        if (!sku) {
          skipped += 1;
          continue;
        }
        await setAbsoluteQty({
          skuId: sku.id,
          godownId,
          qty,
          createdById: session.user.id,
          note: "CSV opening stock",
          tx,
        });
        updated += 1;
      }
    });

    revalidateAdmin("/admin/stock", "/admin");
    return ok(`Imported ${updated} item(s)${skipped ? `, skipped ${skipped}` : ""}`);
  } catch (error) {
    return fail(error);
  }
}

export async function sendReorderAlertsAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  void formData;
  try {
    await requireOwner();
    const { sendReorderEmail } = await import("@/server/alerts");
    const count = await sendReorderEmail();
    revalidateAdmin("/admin");
    return ok(count ? `Alerted for ${count} low item(s)` : "No low-stock items");
  } catch (error) {
    return fail(error);
  }
}
