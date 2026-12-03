"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/server/action-result";
import { prisma } from "@/server/db";
import { ValidationError } from "@/server/errors";
import { ensureOrgSettings } from "@/server/org-settings";
import { requireOwner } from "@/server/session";

function revalidateSettings() {
  revalidatePath("/admin");
  revalidatePath("/admin/settings");
  revalidatePath("/admin/invoices");
}

const companySchema = z.object({
  legalName: z.string().trim().min(2).max(120),
  pan: z.string().trim().max(20),
  gstin: z.string().trim().max(20),
  phone: z.string().trim().min(6).max(30),
  email: z.string().trim().email().max(120).or(z.literal("")),
  address: z.string().trim().min(5).max(500),
  placeOfSupplyDefault: z.string().trim().min(2).max(80),
  defaultTaxMode: z.enum(["CGST_SGST", "IGST"]),
});

const bankSchema = z.object({
  bankAccountName: z.string().trim().max(120),
  bankIfsc: z.string().trim().max(20),
  bankAccountNo: z.string().trim().max(40),
  bankName: z.string().trim().max(120),
  termsText: z.string().trim().max(4000),
});

export async function saveCompanySettingsAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  try {
    await requireOwner();
    await ensureOrgSettings();

    const parsed = companySchema.safeParse({
      legalName: formData.get("legalName"),
      pan: String(formData.get("pan") ?? ""),
      gstin: String(formData.get("gstin") ?? ""),
      phone: formData.get("phone"),
      email: String(formData.get("email") ?? "").trim(),
      address: formData.get("address"),
      placeOfSupplyDefault: formData.get("placeOfSupplyDefault"),
      defaultTaxMode: formData.get("defaultTaxMode") ?? "CGST_SGST",
    });
    if (!parsed.success) {
      return fail(new ValidationError(parsed.error.issues[0]?.message ?? "Invalid company settings"));
    }

    await prisma.orgSettings.update({
      where: { id: "default" },
      data: {
        legalName: parsed.data.legalName,
        pan: parsed.data.pan,
        gstin: parsed.data.gstin,
        phone: parsed.data.phone,
        email: parsed.data.email,
        address: parsed.data.address,
        placeOfSupplyDefault: parsed.data.placeOfSupplyDefault,
        defaultTaxMode: parsed.data.defaultTaxMode,
      },
    });

    revalidateSettings();
    return ok("Company & tax settings saved");
  } catch (error) {
    return fail(error);
  }
}

export async function saveBankSettingsAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  try {
    await requireOwner();
    await ensureOrgSettings();

    const parsed = bankSchema.safeParse({
      bankAccountName: String(formData.get("bankAccountName") ?? ""),
      bankIfsc: String(formData.get("bankIfsc") ?? ""),
      bankAccountNo: String(formData.get("bankAccountNo") ?? ""),
      bankName: String(formData.get("bankName") ?? ""),
      termsText: String(formData.get("termsText") ?? ""),
    });
    if (!parsed.success) {
      return fail(new ValidationError(parsed.error.issues[0]?.message ?? "Invalid bank settings"));
    }

    await prisma.orgSettings.update({
      where: { id: "default" },
      data: {
        bankAccountName: parsed.data.bankAccountName,
        bankIfsc: parsed.data.bankIfsc,
        bankAccountNo: parsed.data.bankAccountNo,
        bankName: parsed.data.bankName,
        termsText: parsed.data.termsText,
      },
    });

    revalidateSettings();
    return ok("Bank & terms settings saved");
  } catch (error) {
    return fail(error);
  }
}
