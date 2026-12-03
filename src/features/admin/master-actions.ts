"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, isRedirectError, ok, type ActionResult } from "@/server/action-result";
import { prisma } from "@/server/db";
import { ValidationError } from "@/server/errors";
import { requireAdmin } from "@/server/session";

function revalidateAdmin(...parts: string[]) {
  revalidatePath("/admin");
  for (const p of parts) revalidatePath(p);
}

const idSchema = z.string().trim().min(1);
const nonNeg = z.coerce.number().finite().min(0);

const skuSchema = z.object({
  id: z.string().trim().optional(),
  code: z.string().trim().min(1).max(80),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(1).max(80),
  unit: z.string().trim().min(1).max(40),
  hsn: z.string().trim().max(20).optional(),
  gstRate: nonNeg.max(40),
  reorderLevel: nonNeg,
  defaultPurchasePrice: nonNeg,
  defaultSalePrice: nonNeg,
  active: z.boolean(),
});

function boolFromForm(value: FormDataEntryValue | null) {
  return value === "on" || value === "true" || value === "1";
}

export async function saveSkuAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const parsed = skuSchema.safeParse({
      id: String(formData.get("id") ?? "").trim() || undefined,
      code: formData.get("code"),
      name: formData.get("name"),
      category: formData.get("category"),
      unit: formData.get("unit") || "pcs",
      hsn: String(formData.get("hsn") ?? "").trim() || undefined,
      gstRate: formData.get("gstRate"),
      reorderLevel: formData.get("reorderLevel"),
      defaultPurchasePrice: formData.get("defaultPurchasePrice"),
      defaultSalePrice: formData.get("defaultSalePrice"),
      active: boolFromForm(formData.get("active")),
    });
    if (!parsed.success) {
      return fail(new ValidationError(parsed.error.issues[0]?.message ?? "Invalid item"));
    }

    const data = {
      code: parsed.data.code,
      name: parsed.data.name,
      category: parsed.data.category,
      unit: parsed.data.unit,
      hsn: parsed.data.hsn || null,
      gstRate: parsed.data.gstRate,
      reorderLevel: parsed.data.reorderLevel,
      defaultPurchasePrice: parsed.data.defaultPurchasePrice,
      defaultSalePrice: parsed.data.defaultSalePrice,
      active: parsed.data.active,
    };

    if (parsed.data.id) {
      await prisma.sku.update({ where: { id: parsed.data.id }, data });
      revalidateAdmin("/admin/skus", `/admin/skus/${parsed.data.id}`, "/admin/stock");
      return ok("Item updated");
    }

    const created = await prisma.sku.create({ data });
    const godown = await prisma.godown.findFirst({ where: { isDefault: true } });
    if (godown) {
      await prisma.stockBalance.upsert({
        where: { godownId_skuId: { godownId: godown.id, skuId: created.id } },
        create: { godownId: godown.id, skuId: created.id, qty: 0 },
        update: {},
      });
    }

    revalidateAdmin("/admin/skus", "/admin/stock");
    redirect(`/admin/skus/${created.id}`);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") {
      return fail(new ValidationError("Item code already exists"));
    }
    return fail(error);
  }
}

export async function saveCustomerAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = String(formData.get("id") ?? "").trim() || undefined;
    const name = String(formData.get("name") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    if (name.length < 2 || phone.length < 8) {
      return fail(new ValidationError("Name and phone required"));
    }

    const data = {
      name,
      phone,
      email: String(formData.get("email") ?? "").trim() || null,
      gstin: String(formData.get("gstin") ?? "").trim() || null,
      address: String(formData.get("address") ?? "").trim() || null,
      city: String(formData.get("city") ?? "").trim() || null,
      notes: String(formData.get("notes") ?? "").trim() || null,
    };

    if (id) {
      await prisma.customer.update({ where: { id }, data });
      revalidateAdmin("/admin/people", `/admin/people/customers/${id}`, "/admin/jobs");
      return ok("Customer updated");
    }

    const created = await prisma.customer.create({ data });
    revalidateAdmin("/admin/people", "/admin/jobs");
    redirect(`/admin/people/customers/${created.id}`);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return fail(error);
  }
}

export async function saveSupplierAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = String(formData.get("id") ?? "").trim() || undefined;
    const name = String(formData.get("name") ?? "").trim();
    if (name.length < 2) return fail(new ValidationError("Supplier name required"));

    const data = {
      name,
      phone: String(formData.get("phone") ?? "").trim() || null,
      email: String(formData.get("email") ?? "").trim() || null,
      gstin: String(formData.get("gstin") ?? "").trim() || null,
      address: String(formData.get("address") ?? "").trim() || null,
      active: boolFromForm(formData.get("active")),
    };

    if (id) {
      await prisma.supplier.update({ where: { id }, data });
      revalidateAdmin("/admin/people", `/admin/people/suppliers/${id}`, "/admin/receive");
      return ok("Supplier updated");
    }

    const created = await prisma.supplier.create({ data: { ...data, active: true } });
    revalidateAdmin("/admin/people", "/admin/receive");
    redirect(`/admin/people/suppliers/${created.id}`);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return fail(error);
  }
}

export async function updateJobAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const parsed = z
      .object({
        id: idSchema,
        status: z.enum(["DRAFT", "SURVEY", "DESIGN", "INSTALLATION", "SUPPORT", "CLOSED"]),
        siteAddress: z.string().trim().optional(),
        systemKw: z.union([nonNeg, z.nan()]).optional(),
        notes: z.string().trim().optional(),
      })
      .safeParse({
        id: formData.get("id"),
        status: formData.get("status"),
        siteAddress: String(formData.get("siteAddress") ?? "").trim() || undefined,
        systemKw: String(formData.get("systemKw") ?? "").trim()
          ? Number(formData.get("systemKw"))
          : Number.NaN,
        notes: String(formData.get("notes") ?? "").trim() || undefined,
      });

    if (!parsed.success) return fail(new ValidationError("Invalid job details"));

    await prisma.job.update({
      where: { id: parsed.data.id },
      data: {
        status: parsed.data.status,
        siteAddress: parsed.data.siteAddress || null,
        systemKw: Number.isFinite(parsed.data.systemKw) ? parsed.data.systemKw : null,
        notes: parsed.data.notes || null,
      },
    });

    revalidateAdmin("/admin/jobs", `/admin/jobs/${parsed.data.id}`);
    return ok("Job updated");
  } catch (error) {
    return fail(error);
  }
}

export async function addJobLineAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const jobId = String(formData.get("jobId") ?? "").trim();
    const skuId = String(formData.get("skuId") ?? "").trim();
    const qty = Number(formData.get("qty"));
    const unitPriceRaw = String(formData.get("unitPrice") ?? "").trim();
    const unitPrice = unitPriceRaw ? Number(unitPriceRaw) : Number.NaN;

    if (!jobId || !skuId) return fail(new ValidationError("Job and item are required"));
    if (!Number.isFinite(qty) || qty <= 0) return fail(new ValidationError("Qty must be greater than 0"));

    const [job, sku] = await Promise.all([
      prisma.job.findUnique({ where: { id: jobId } }),
      prisma.sku.findUnique({ where: { id: skuId } }),
    ]);
    if (!job) return fail(new ValidationError("Job not found"));
    if (job.status === "CLOSED") return fail(new ValidationError("Closed jobs cannot be edited"));
    if (!sku || !sku.active) return fail(new ValidationError("Item not found or inactive"));

    await prisma.jobLine.create({
      data: {
        jobId,
        skuId,
        qtyPlanned: qty,
        unitPrice: Number.isFinite(unitPrice) ? unitPrice : Number(sku.defaultSalePrice),
      },
    });

    revalidateAdmin("/admin/jobs", `/admin/jobs/${jobId}`);
    return ok("Item added to job");
  } catch (error) {
    return fail(error);
  }
}

export async function updateInvoiceDraftAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  try {
    await requireAdmin();
    const invoiceId = String(formData.get("invoiceId") ?? "");
    if (!invoiceId) return fail(new ValidationError("Invoice required"));

    const invoice = await prisma.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
    if (invoice.status !== "DRAFT") {
      return fail(new ValidationError("Only draft invoices can be edited"));
    }

    const notes = String(formData.get("notes") ?? "").trim() || null;
    const placeOfSupply = String(formData.get("placeOfSupply") ?? "").trim() || null;
    const customerGstin = String(formData.get("customerGstin") ?? "").trim() || null;
    const taxMode = String(formData.get("taxMode") ?? "CGST_SGST");
    if (taxMode !== "CGST_SGST" && taxMode !== "IGST") {
      return fail(new ValidationError("Invalid tax mode"));
    }

    const lineIds = formData.getAll("lineId").map(String);
    const unitPrices = formData.getAll("unitPrice").map(Number);
    const qtys = formData.getAll("qty").map(Number);
    const descriptions = formData.getAll("description").map(String);

    await prisma.$transaction(async (tx) => {
      for (let i = 0; i < lineIds.length; i++) {
        const qty = qtys[i];
        const unitPrice = unitPrices[i];
        if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
          throw new ValidationError("Line qty/price invalid");
        }
        const lineTotal = Number((qty * unitPrice).toFixed(2));
        await tx.invoiceLine.update({
          where: { id: lineIds[i] },
          data: {
            description: descriptions[i]?.trim() || "Item",
            qty,
            unitPrice,
            lineTotal,
          },
        });
      }

      const lines = await tx.invoiceLine.findMany({ where: { invoiceId } });
      const { computeGst } = await import("@/server/gst");
      const totals = computeGst(
        lines.map((l) => ({
          qty: Number(l.qty),
          unitPrice: Number(l.unitPrice),
          gstRate: Number(l.gstRate),
        })),
        taxMode,
      );

      await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          notes,
          placeOfSupply,
          customerGstin,
          taxMode,
          subtotal: totals.subtotal,
          cgstAmount: totals.cgstAmount,
          sgstAmount: totals.sgstAmount,
          igstAmount: totals.igstAmount,
          total: totals.total,
        },
      });
    });

    revalidateAdmin("/admin/invoices", `/admin/invoices/${invoiceId}`);
    return ok("Draft invoice updated");
  } catch (error) {
    return fail(error);
  }
}

export async function saveBomTemplateAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = String(formData.get("id") ?? "").trim() || undefined;
    const name = String(formData.get("name") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim() || null;
    const systemKwRaw = String(formData.get("systemKw") ?? "").trim();
    const systemKw = systemKwRaw ? Number(systemKwRaw) : null;
    const active = boolFromForm(formData.get("active"));

    if (name.length < 2) return fail(new ValidationError("Template name required"));
    if (systemKw !== null && (!Number.isFinite(systemKw) || systemKw < 0)) {
      return fail(new ValidationError("Invalid system kW"));
    }

    const skuIds = formData.getAll("skuId").map(String);
    const qtys = formData.getAll("qty").map(Number);
    const lines = skuIds
      .map((skuId, i) => ({ skuId, qty: qtys[i] }))
      .filter((l) => l.skuId && Number.isFinite(l.qty) && l.qty > 0);

    if (!lines.length) return fail(new ValidationError("Add at least one BOM line"));

    if (id) {
      await prisma.$transaction(async (tx) => {
        await tx.bomTemplateLine.deleteMany({ where: { templateId: id } });
        await tx.bomTemplate.update({
          where: { id },
          data: {
            name,
            description,
            systemKw,
            active,
            lines: { create: lines },
          },
        });
      });
      revalidateAdmin("/admin/templates", `/admin/templates/${id}`, "/admin/jobs");
      return ok("Template updated");
    }

    const created = await prisma.bomTemplate.create({
      data: {
        name,
        description,
        systemKw,
        active,
        lines: { create: lines },
      },
    });
    revalidateAdmin("/admin/templates", "/admin/jobs");
    redirect(`/admin/templates/${created.id}`);
  } catch (error) {
    if (isRedirectError(error)) throw error;
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") {
      return fail(new ValidationError("Template name already exists"));
    }
    return fail(error);
  }
}

export async function deleteLeadAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = String(formData.get("id") ?? "");
    if (!id) return fail(new ValidationError("Lead required"));
    await prisma.lead.delete({ where: { id } });
    revalidateAdmin("/admin/people");
    return ok("Lead removed");
  } catch (error) {
    return fail(error);
  }
}

/**
 * SKU delete strategy:
 * - No stock history / job / GRN / invoice usage → hard delete
 * - Otherwise → deactivate (soft delete) so history stays intact
 */
export async function deleteSkuAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = String(formData.get("id") ?? "");
    if (!id) return fail(new ValidationError("SKU required"));

    const [movements, receiptLines, jobLines, invoiceLines, balances] = await Promise.all([
      prisma.stockMovement.count({ where: { skuId: id } }),
      prisma.purchaseReceiptLine.count({ where: { skuId: id } }),
      prisma.jobLine.count({ where: { skuId: id } }),
      prisma.invoiceLine.count({ where: { skuId: id } }),
      prisma.stockBalance.findMany({ where: { skuId: id } }),
    ]);

    const hasHistory = movements + receiptLines + jobLines + invoiceLines > 0;
    const hasStock = balances.some((b) => Number(b.qty) !== 0);

    if (hasHistory || hasStock) {
      await prisma.sku.update({ where: { id }, data: { active: false } });
      revalidateAdmin("/admin/skus", `/admin/skus/${id}`, "/admin/stock", "/admin/templates");
      return ok(
        hasStock
          ? "SKU has stock on hand — deactivated instead of deleted"
          : "SKU is used in history — deactivated instead of deleted",
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.bomTemplateLine.deleteMany({ where: { skuId: id } });
      await tx.stockBalance.deleteMany({ where: { skuId: id } });
      await tx.sku.delete({ where: { id } });
    });

    revalidateAdmin("/admin/skus", "/admin/stock", "/admin/templates");
    redirect("/admin/skus");
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return fail(error);
  }
}

/** Supplier: hard delete if unused; otherwise deactivate. */
export async function deleteSupplierAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = String(formData.get("id") ?? "");
    if (!id) return fail(new ValidationError("Supplier required"));

    const receipts = await prisma.purchaseReceipt.count({ where: { supplierId: id } });
    if (receipts > 0) {
      await prisma.supplier.update({ where: { id }, data: { active: false } });
      revalidateAdmin("/admin/people", `/admin/people/suppliers/${id}`, "/admin/receive");
      return ok("Supplier has receipts — deactivated instead of deleted");
    }

    await prisma.supplier.delete({ where: { id } });
    revalidateAdmin("/admin/people", "/admin/receive");
    redirect("/admin/people");
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return fail(error);
  }
}

/** Customer: hard delete only with no jobs/invoices; detach leads first. */
export async function deleteCustomerAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = String(formData.get("id") ?? "");
    if (!id) return fail(new ValidationError("Customer required"));

    const [jobs, invoices] = await Promise.all([
      prisma.job.count({ where: { customerId: id } }),
      prisma.invoice.count({ where: { customerId: id } }),
    ]);

    if (jobs > 0 || invoices > 0) {
      return fail(
        new ValidationError(
          `Cannot delete: customer has ${jobs} job(s) and ${invoices} invoice(s). Remove or close those first.`,
        ),
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.lead.updateMany({ where: { customerId: id }, data: { customerId: null } });
      await tx.customer.delete({ where: { id } });
    });

    revalidateAdmin("/admin/people", "/admin/jobs");
    redirect("/admin/people");
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return fail(error);
  }
}

/** BOM templates are safe to hard-delete (jobs copy lines at creation). */
export async function deleteBomTemplateAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = String(formData.get("id") ?? "");
    if (!id) return fail(new ValidationError("Template required"));

    await prisma.$transaction(async (tx) => {
      await tx.bomTemplateLine.deleteMany({ where: { templateId: id } });
      await tx.bomTemplate.delete({ where: { id } });
    });

    revalidateAdmin("/admin/templates", "/admin/jobs");
    redirect("/admin/templates");
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return fail(error);
  }
}

/**
 * Job delete: only DRAFT jobs with nothing issued and no invoices.
 * Otherwise close the job.
 */
export async function deleteJobAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = String(formData.get("id") ?? "");
    if (!id) return fail(new ValidationError("Job required"));

    const job = await prisma.job.findUniqueOrThrow({
      where: { id },
      include: { lines: true, invoices: true },
    });

    const issued = job.lines.some((l) => Number(l.qtyIssued) > 0);
    const hasInvoices = job.invoices.length > 0;

    if (issued || hasInvoices || job.status !== "DRAFT") {
      await prisma.job.update({ where: { id }, data: { status: "CLOSED" } });
      revalidateAdmin("/admin/jobs", `/admin/jobs/${id}`);
      return ok(
        issued || hasInvoices
          ? "Job has issued stock or invoices — closed instead of deleted"
          : "Non-draft job — closed instead of deleted",
      );
    }

    await prisma.job.delete({ where: { id } });
    revalidateAdmin("/admin/jobs");
    redirect("/admin/jobs");
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return fail(error);
  }
}

/** Draft invoices can be deleted; issued ones must be voided. */
export async function deleteInvoiceAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = String(formData.get("id") ?? "");
    if (!id) return fail(new ValidationError("Invoice required"));

    const invoice = await prisma.invoice.findUniqueOrThrow({
      where: { id },
      include: { payments: true },
    });

    if (invoice.status !== "DRAFT") {
      return fail(new ValidationError("Only draft invoices can be deleted. Use Void for issued bills."));
    }
    if (invoice.payments.length > 0) {
      return fail(new ValidationError("Invoice has payments and cannot be deleted"));
    }

    await prisma.invoice.delete({ where: { id } });
    revalidateAdmin("/admin/invoices", "/admin/jobs");
    redirect("/admin/invoices");
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return fail(error);
  }
}

/** Draft GRNs only (confirmed ones already moved stock). */
export async function deleteReceiptAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireAdmin();
    const id = String(formData.get("id") ?? "");
    if (!id) return fail(new ValidationError("Receipt required"));

    const receipt = await prisma.purchaseReceipt.findUniqueOrThrow({ where: { id } });
    if (receipt.status !== "DRAFT") {
      return fail(new ValidationError("Only draft arrivals can be deleted"));
    }

    await prisma.purchaseReceipt.delete({ where: { id } });
    revalidateAdmin("/admin/receive");
    return ok("Draft arrival deleted");
  } catch (error) {
    return fail(error);
  }
}

