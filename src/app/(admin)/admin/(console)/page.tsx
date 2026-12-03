import Link from "next/link";
import { ActionForm } from "@/features/admin/ActionForm";
import { AdminSection } from "@/features/admin/AdminSection";
import { EmptyState } from "@/features/admin/EmptyState";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { KpiStrip } from "@/features/admin/KpiStrip";
import { PageHeader } from "@/features/admin/PageHeader";
import { WorkflowStrip } from "@/features/admin/WorkflowStrip";
import { sendReorderAlertsAction } from "@/features/admin/ops-actions";
import { adminMuted, adminPrimaryBtn, adminSecondaryBtn } from "@/features/admin/styles";
import { formatInr, formatQty } from "@/lib/money";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function AdminHomePage() {
  const session = await requireAdmin();
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const [balances, arrivals, openJobs, unpaid, skuCount, customerCount] = await Promise.all([
    prisma.stockBalance.findMany({ include: { sku: true }, orderBy: { qty: "asc" } }),
    prisma.purchaseReceipt.findMany({
      where: { status: "CONFIRMED", confirmedAt: { gte: start } },
      include: { supplier: true },
      orderBy: { confirmedAt: "desc" },
      take: 8,
    }),
    prisma.job.findMany({
      where: { status: { notIn: ["CLOSED"] } },
      include: { customer: true },
      orderBy: { updatedAt: "desc" },
      take: 8,
    }),
    prisma.invoice.findMany({
      where: { status: { in: ["ISSUED", "PARTIAL"] } },
      include: { customer: true },
      orderBy: { issuedAt: "desc" },
      take: 8,
    }),
    prisma.sku.count({ where: { active: true } }),
    prisma.customer.count(),
  ]);

  const low = balances.filter((b) => Number(b.qty) <= Number(b.sku.reorderLevel));
  const unpaidTotal = unpaid.reduce((sum, inv) => sum + (Number(inv.total) - Number(inv.amountPaid)), 0);

  return (
    <div>
      <PageHeader
        title="Home"
        description="Add items and customers first. Then stock in, run jobs, and create invoices."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/skus" className={adminPrimaryBtn}>
              Add item
            </Link>
            <Link href="/admin/people" className={adminSecondaryBtn}>
              Add customer
            </Link>
            {session.user.role === "OWNER" ? (
              <ActionForm action={sendReorderAlertsAction} className="space-y-0">
                <button type="submit" className={adminSecondaryBtn}>
                  Email low stock
                </button>
              </ActionForm>
            ) : null}
          </div>
        }
      />

      {skuCount === 0 || customerCount === 0 ? (
        <HelpCallout title="Start here">
          <p>
            Admin starts empty. Begin with <strong className="font-medium text-[#0A0A0A]">Add item</strong> and{" "}
            <strong className="font-medium text-[#0A0A0A]">Add customer</strong>, then follow the numbered steps below.
          </p>
        </HelpCallout>
      ) : null}

      <WorkflowStrip />

      <KpiStrip
        items={[
          { label: "Items", value: String(skuCount) },
          { label: "Customers", value: String(customerCount) },
          { label: "Open jobs", value: String(openJobs.length) },
          { label: "Unpaid", value: formatInr(unpaidTotal) },
        ]}
      />

      <section className="grid gap-6 lg:grid-cols-2">
        <AdminSection title="Low stock" spaced={false} className="h-full">
          {low.length === 0 ? (
            <EmptyState title="All good" description="No items at or below reorder level." className="border-0 p-0 py-6" />
          ) : (
            <ul className="divide-y divide-[#E8E8E8]">
              {low.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#0A0A0A]">{b.sku.name}</p>
                    <p className={adminMuted}>{b.sku.code}</p>
                  </div>
                  <p className="shrink-0 font-display text-base font-semibold">{formatQty(Number(b.qty))}</p>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection title="Arrived today" spaced={false} className="h-full">
          {arrivals.length === 0 ? (
            <EmptyState
              title="No arrivals today"
              description="When a supplier delivers, log stock in."
              className="border-0 p-0 py-6"
              action={
                <Link href="/admin/receive/new" className={adminPrimaryBtn}>
                  Stock in
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-[#E8E8E8]">
              {arrivals.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.number}</p>
                    <p className={adminMuted}>{r.supplier.name}</p>
                  </div>
                  <Link href="/admin/receive" className="shrink-0 font-semibold underline-offset-2 hover:underline">
                    View
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection title="Open jobs" spaced={false} className="h-full">
          {openJobs.length === 0 ? (
            <EmptyState
              title="No open jobs"
              description="Create a job for a customer, issue items, then bill."
              className="border-0 p-0 py-6"
              action={
                <Link href="/admin/jobs" className={adminPrimaryBtn}>
                  New job
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-[#E8E8E8]">
              {openJobs.map((job) => (
                <li key={job.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{job.number}</p>
                    <p className={adminMuted}>{job.customer.name}</p>
                  </div>
                  <Link
                    href={`/admin/jobs/${job.id}`}
                    className="shrink-0 font-semibold underline-offset-2 hover:underline"
                  >
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>

        <AdminSection title="Unpaid invoices" spaced={false} className="h-full">
          {unpaid.length === 0 ? (
            <EmptyState title="No unpaid invoices" description="Balances due will show here." className="border-0 p-0 py-6" />
          ) : (
            <ul className="divide-y divide-[#E8E8E8]">
              {unpaid.map((inv) => (
                <li key={inv.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{inv.number}</p>
                    <p className={adminMuted}>{inv.customer.name}</p>
                  </div>
                  <Link href={`/admin/invoices/${inv.id}`} className="shrink-0 font-display font-semibold">
                    {formatInr(Number(inv.total) - Number(inv.amountPaid))}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </AdminSection>
      </section>
    </div>
  );
}
