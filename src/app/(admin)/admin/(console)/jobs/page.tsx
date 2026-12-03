import Link from "next/link";
import { ActionForm } from "@/features/admin/ActionForm";
import { AdminSection } from "@/features/admin/AdminSection";
import { DataTable } from "@/features/admin/DataTable";
import { EmptyState } from "@/features/admin/EmptyState";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { JobCreateForm } from "@/features/admin/JobCreateForm";
import { PageHeader } from "@/features/admin/PageHeader";
import { saveCustomerAction } from "@/features/admin/master-actions";
import { adminInput, adminMuted, adminPrimaryBtn, adminStack } from "@/features/admin/styles";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function JobsPage() {
  await requireAdmin();
  const [jobs, customers, templates, items, godown] = await Promise.all([
    prisma.job.findMany({
      include: { customer: true, lines: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
    prisma.customer.findMany({ orderBy: { name: "asc" } }),
    prisma.bomTemplate.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.sku.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.godown.findFirst({ where: { isDefault: true } }),
  ]);

  return (
    <div>
      <PageHeader
        title="Jobs"
        description="One site / install for one customer. You choose the items — kits are optional shortcuts."
      />

      <HelpCallout title="How to create a job">
        <p>
          1) Customer must exist (or add one on the right). 2) Add items yourself, or optionally pick a kit you built
          under Kits. 3) Open the job → issue stock → create invoice.
        </p>
      </HelpCallout>

      <div className={`${adminStack} grid gap-6 lg:grid-cols-2`}>
        <AdminSection
          title="New job"
          hint="Kit is optional. You can pick any items you added under Items."
          spaced={false}
          className="h-full"
        >
          {godown ? (
            <JobCreateForm
              godownId={godown.id}
              customers={customers.map((c) => ({ id: c.id, label: `${c.name} · ${c.phone}` }))}
              templates={templates.map((t) => ({ id: t.id, label: t.name }))}
              items={items.map((s) => ({ id: s.id, label: `${s.name} (${s.code})` }))}
            />
          ) : (
            <p className={adminMuted}>Main godown missing — run db seed.</p>
          )}
        </AdminSection>

        <AdminSection title="Quick add customer" hint="Saved to Customers for jobs and invoices." spaced={false} className="h-full">
          <ActionForm action={saveCustomerAction} className="space-y-3">
            <input name="name" required placeholder="Name" className={adminInput} />
            <input name="phone" required placeholder="Phone" className={adminInput} />
            <input name="email" type="email" placeholder="Email (optional)" className={adminInput} />
            <input name="gstin" placeholder="GSTIN (optional)" className={adminInput} />
            <input name="city" placeholder="City (optional)" className={adminInput} />
            <button type="submit" className={adminPrimaryBtn}>
              Save customer
            </button>
          </ActionForm>
          <p className={`${adminMuted} mt-4 text-sm`}>
            Full list:{" "}
            <Link href="/admin/people" className="font-medium text-[#0A0A0A] underline-offset-2 hover:underline">
              Customers
            </Link>
          </p>
        </AdminSection>
      </div>

      <div className={adminStack}>
        <DataTable
          rowKey={(j) => j.id}
          rows={jobs}
          empty={<EmptyState title="No jobs yet" description="Create a job with a customer and at least one item." />}
          columns={[
            {
              key: "number",
              header: "Job",
              cell: (j) => (
                <Link href={`/admin/jobs/${j.id}`} className="font-medium underline-offset-2 hover:underline">
                  {j.number}
                </Link>
              ),
            },
            { key: "customer", header: "Customer", cell: (j) => j.customer.name },
            {
              key: "status",
              header: "Status",
              cell: (j) => <span className={adminMuted}>{j.status.toLowerCase()}</span>,
            },
            { key: "lines", header: "Items", cell: (j) => String(j.lines.length) },
          ]}
        />
      </div>
    </div>
  );
}
