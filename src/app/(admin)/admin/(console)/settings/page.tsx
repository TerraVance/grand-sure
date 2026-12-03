import Link from "next/link";
import { ActionForm } from "@/features/admin/ActionForm";
import { AdminSection } from "@/features/admin/AdminSection";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { PageHeader } from "@/features/admin/PageHeader";
import { saveBankSettingsAction, saveCompanySettingsAction } from "@/features/admin/settings-actions";
import { adminInput, adminMuted, adminPrimaryBtn } from "@/features/admin/styles";
import { ensureOrgSettings } from "@/server/org-settings";
import { requireAdmin } from "@/server/session";

export default async function SettingsPage() {
  const session = await requireAdmin();
  const settings = await ensureOrgSettings();

  if (session.user.role !== "OWNER") {
    return (
      <div>
        <PageHeader title="Settings" description="Permanent company values for tax invoices." />
        <HelpCallout title="Owner only">
          <p>
            Only the OWNER account can edit permanent settings (PAN, GSTIN, bank details, invoice terms). Ask the owner
            if something on the PDF needs updating.
          </p>
          <p className="mt-2">
            <Link href="/admin" className="font-medium text-[#0A0A0A] underline-offset-2 hover:underline">
              Back to Home
            </Link>
          </p>
        </HelpCallout>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Permanent values used on every tax invoice. Edit once — PDF and new invoices pick them up."
      />

      <HelpCallout title="Where these values are used">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>
            <strong className="font-medium text-[#0A0A0A]">Company &amp; tax</strong> → tax invoice PDF header (name,
            PAN, GSTIN, phone, email, address) and defaults when creating an invoice from a job (place of supply, tax
            mode).
          </li>
          <li>
            <strong className="font-medium text-[#0A0A0A]">Bank &amp; terms</strong> → last page of the PDF (bank block +
            numbered terms).
          </li>
        </ol>
      </HelpCallout>

      <AdminSection
        title="1. Company & tax"
        hint="Printed on every PDF page header. Also sets Place of supply and tax mode for new job invoices."
      >
        <ActionForm action={saveCompanySettingsAction} className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">
            <span className={adminMuted}>Legal name (on invoice)</span>
            <input name="legalName" required defaultValue={settings.legalName} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>PAN</span>
            <input name="pan" defaultValue={settings.pan} placeholder="e.g. ABCDE1234F" className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>GSTIN</span>
            <input
              name="gstin"
              defaultValue={settings.gstin}
              placeholder="e.g. 27AAAAA0000A1Z5"
              className={`${adminInput} mt-1.5`}
            />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>Phone</span>
            <input name="phone" required defaultValue={settings.phone} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>Email</span>
            <input name="email" type="email" defaultValue={settings.email} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className={adminMuted}>Invoice address</span>
            <textarea
              name="address"
              required
              rows={3}
              defaultValue={settings.address}
              className={`${adminInput} mt-1.5 h-auto py-3`}
            />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>Default place of supply</span>
            <input
              name="placeOfSupplyDefault"
              required
              defaultValue={settings.placeOfSupplyDefault}
              className={`${adminInput} mt-1.5`}
            />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>Default tax mode</span>
            <select name="defaultTaxMode" defaultValue={settings.defaultTaxMode} className={`${adminInput} mt-1.5`}>
              <option value="CGST_SGST">CGST + SGST (intra-state)</option>
              <option value="IGST">IGST (inter-state)</option>
            </select>
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className={adminPrimaryBtn}>
              Save company & tax
            </button>
          </div>
        </ActionForm>
      </AdminSection>

      <AdminSection
        title="2. Bank & terms"
        hint="Printed on the last page of the PDF. Put one term per line — they are numbered automatically."
      >
        <ActionForm action={saveBankSettingsAction} className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className={adminMuted}>Account name</span>
            <input name="bankAccountName" defaultValue={settings.bankAccountName} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>Bank name</span>
            <input name="bankName" defaultValue={settings.bankName} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>Account number</span>
            <input name="bankAccountNo" defaultValue={settings.bankAccountNo} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>IFSC</span>
            <input name="bankIfsc" defaultValue={settings.bankIfsc} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className={adminMuted}>Terms and conditions (one per line)</span>
            <textarea
              name="termsText"
              rows={5}
              defaultValue={settings.termsText}
              className={`${adminInput} mt-1.5 h-auto py-3`}
              placeholder={"Goods once sold will not be taken back or exchanged.\nAll disputes are subject to Chikhli jurisdiction only."}
            />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className={adminPrimaryBtn}>
              Save bank & terms
            </button>
          </div>
        </ActionForm>
      </AdminSection>
    </div>
  );
}
