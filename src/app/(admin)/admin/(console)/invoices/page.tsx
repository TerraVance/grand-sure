import Link from "next/link";
import { DataTable } from "@/features/admin/DataTable";
import { EmptyState } from "@/features/admin/EmptyState";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { PageHeader } from "@/features/admin/PageHeader";
import { adminMuted, adminPrimaryBtn, adminStack } from "@/features/admin/styles";
import { formatInr } from "@/lib/money";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function InvoicesPage() {
  await requireAdmin();
  const invoices = await prisma.invoice.findMany({
    include: { customer: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div>
      <PageHeader
        title="Invoices"
        description="GST bills for customers. Invoice lines come from items you issued on a job."
        action={
          <Link href="/admin/jobs" className={adminPrimaryBtn}>
            Go to jobs
          </Link>
        }
      />

      <HelpCallout title="How to create an invoice">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>
            Add the{" "}
            <Link href="/admin/skus" className="font-medium text-[#0A0A0A] underline-offset-2 hover:underline">
              item
            </Link>{" "}
            (sell price + HSN + GST %).
          </li>
          <li>
            Save the{" "}
            <Link href="/admin/people" className="font-medium text-[#0A0A0A] underline-offset-2 hover:underline">
              customer
            </Link>
            .
          </li>
          <li>
            Open a{" "}
            <Link href="/admin/jobs" className="font-medium text-[#0A0A0A] underline-offset-2 hover:underline">
              job
            </Link>
            , tick items and tap <strong className="font-medium text-[#0A0A0A]">Issue selected</strong>, then{" "}
            <strong className="font-medium text-[#0A0A0A]">Create invoice</strong>.
          </li>
          <li>On the invoice page: Issue (finalize), record payments, or print PDF.</li>
        </ol>
      </HelpCallout>

      <div className={adminStack}>
        <DataTable
          rowKey={(inv) => inv.id}
          rows={invoices}
          empty={
            <EmptyState
              title="No invoices yet"
              description="Open a job for a customer, issue items, then create the bill from that job."
              action={
                <Link href="/admin/jobs" className={adminPrimaryBtn}>
                  Open jobs
                </Link>
              }
            />
          }
          columns={[
            {
              key: "number",
              header: "Number",
              cell: (inv) => (
                <Link href={`/admin/invoices/${inv.id}`} className="font-medium underline-offset-2 hover:underline">
                  {inv.number}
                </Link>
              ),
            },
            { key: "customer", header: "Customer", cell: (inv) => inv.customer.name },
            {
              key: "date",
              header: "Date",
              cell: (inv) =>
                new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "2-digit" }).format(
                  inv.issuedAt ?? inv.createdAt,
                ),
            },
            {
              key: "total",
              header: "Total",
              cell: (inv) => <span className="font-display font-semibold">{formatInr(Number(inv.total))}</span>,
            },
            {
              key: "status",
              header: "Status",
              cell: (inv) => <span className={adminMuted}>{inv.status.toLowerCase()}</span>,
            },
          ]}
        />
      </div>
    </div>
  );
}
