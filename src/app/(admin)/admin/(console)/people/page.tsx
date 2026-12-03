import Link from "next/link";
import { ActionForm } from "@/features/admin/ActionForm";
import { AdminSection } from "@/features/admin/AdminSection";
import { ConfirmDeleteForm } from "@/features/admin/ConfirmDeleteForm";
import { DataTable } from "@/features/admin/DataTable";
import { EmptyState } from "@/features/admin/EmptyState";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { PageHeader } from "@/features/admin/PageHeader";
import { deleteLeadAction, saveCustomerAction, saveSupplierAction } from "@/features/admin/master-actions";
import { adminInput, adminMuted, adminPrimaryBtn, adminSectionTitle, adminStack } from "@/features/admin/styles";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function CustomersPage() {
  await requireAdmin();
  const [customers, suppliers, leads] = await Promise.all([
    prisma.customer.findMany({ orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    prisma.lead.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
  ]);

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Your buyer directory. Jobs and invoices use this list."
      />

      <HelpCallout title="What this page does">
        <p>
          Save every customer (home owner or firm) here. When you create a job or invoice, you pick from this list —
          so keep names, phone, and GSTIN accurate.
        </p>
        <p>
          <strong className="font-medium text-[#0A0A0A]">Suppliers</strong> (vendors you buy from) and{" "}
          <strong className="font-medium text-[#0A0A0A]">website leads</strong> are listed lower on this page.
        </p>
      </HelpCallout>

      <AdminSection title="Add customer" hint="Name and phone are required. GSTIN prints on the tax invoice when filled.">
        <ActionForm action={saveCustomerAction} className="grid gap-3 sm:grid-cols-2">
          <input name="name" required placeholder="Full name / firm" className={adminInput} />
          <input name="phone" required placeholder="Phone" className={adminInput} />
          <input name="email" type="email" placeholder="Email (optional)" className={adminInput} />
          <input name="gstin" placeholder="GSTIN (optional)" className={adminInput} />
          <input name="city" placeholder="City" className={adminInput} />
          <input name="address" placeholder="Address" className={`${adminInput} sm:col-span-2`} />
          <div className="sm:col-span-2">
            <button type="submit" className={adminPrimaryBtn}>
              Save customer
            </button>
          </div>
        </ActionForm>
      </AdminSection>

      <div className={`${adminStack} flex items-end justify-between gap-3`}>
        <h2 className={adminSectionTitle}>All customers ({customers.length})</h2>
        <Link href="/admin/jobs" className="shrink-0 text-sm font-semibold underline-offset-2 hover:underline">
          Start a job →
        </Link>
      </div>
      <div className={adminStack}>
        <DataTable
          rowKey={(c) => c.id}
          rows={customers}
          empty={<EmptyState title="No customers yet" description="Add one above — then create a job and invoice for them." />}
          columns={[
            {
              key: "name",
              header: "Name",
              cell: (c) => (
                <Link href={`/admin/people/customers/${c.id}`} className="font-medium underline-offset-2 hover:underline">
                  {c.name}
                </Link>
              ),
            },
            { key: "phone", header: "Phone", cell: (c) => c.phone },
            { key: "gstin", header: "GSTIN", cell: (c) => c.gstin || <span className={adminMuted}>—</span> },
            { key: "email", header: "Email", cell: (c) => c.email || <span className={adminMuted}>—</span> },
            { key: "city", header: "City", cell: (c) => c.city || <span className={adminMuted}>—</span> },
            {
              key: "edit",
              header: "",
              cell: (c) => (
                <Link href={`/admin/people/customers/${c.id}`} className="font-semibold underline-offset-2 hover:underline">
                  Edit
                </Link>
              ),
            },
          ]}
        />
      </div>

      <AdminSection title="Suppliers" hint="Used when you stock in material from a vendor.">
        <ActionForm action={saveSupplierAction} className="mb-6 grid gap-3 sm:grid-cols-2">
          <input name="name" required placeholder="Supplier name" className={adminInput} />
          <input name="phone" placeholder="Phone" className={adminInput} />
          <input name="email" type="email" placeholder="Email" className={adminInput} />
          <input name="gstin" placeholder="GSTIN" className={adminInput} />
          <input name="address" placeholder="Address" className={`${adminInput} sm:col-span-2`} />
          <input type="hidden" name="active" value="true" />
          <div className="sm:col-span-2">
            <button type="submit" className={adminPrimaryBtn}>
              Save supplier
            </button>
          </div>
        </ActionForm>
        <DataTable
          rowKey={(s) => s.id}
          rows={suppliers}
          empty={<EmptyState title="No suppliers" description="Add the vendors you buy from." className="border-0 p-0 py-8" />}
          columns={[
            {
              key: "name",
              header: "Name",
              cell: (s) => (
                <Link href={`/admin/people/suppliers/${s.id}`} className="font-medium underline-offset-2 hover:underline">
                  {s.name}
                </Link>
              ),
            },
            { key: "phone", header: "Phone", cell: (s) => s.phone || "—" },
            { key: "gstin", header: "GSTIN", cell: (s) => s.gstin || "—" },
            {
              key: "active",
              header: "Active",
              cell: (s) => <span className={adminMuted}>{s.active ? "yes" : "no"}</span>,
            },
            {
              key: "edit",
              header: "",
              cell: (s) => (
                <Link href={`/admin/people/suppliers/${s.id}`} className="font-semibold underline-offset-2 hover:underline">
                  Edit
                </Link>
              ),
            },
          ]}
        />
      </AdminSection>

      <div className={`${adminStack} mb-3`}>
        <h2 className={adminSectionTitle}>Website leads</h2>
        <p className="mt-1 text-sm leading-relaxed text-[#737373]">
          Quote form submissions from the public site. Convert to a customer when they buy.
        </p>
      </div>
      <DataTable
        rowKey={(l) => l.id}
        rows={leads}
        empty={<EmptyState title="No leads yet" description="Website quote form submissions will land here." />}
        columns={[
          { key: "name", header: "Name", cell: (l) => l.name },
          { key: "phone", header: "Phone", cell: (l) => l.phone },
          { key: "city", header: "City", cell: (l) => l.city || "—" },
          {
            key: "when",
            header: "When",
            cell: (l) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(l.createdAt),
          },
          {
            key: "remove",
            header: "",
            cell: (l) => (
              <ConfirmDeleteForm
                action={deleteLeadAction}
                id={l.id}
                label="Remove"
                confirmMessage={`Remove lead “${l.name}”?`}
              />
            ),
          },
        ]}
      />
    </div>
  );
}
