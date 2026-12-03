import Link from "next/link";
import { ConfirmDeleteForm } from "@/features/admin/ConfirmDeleteForm";
import { DataTable } from "@/features/admin/DataTable";
import { EmptyState } from "@/features/admin/EmptyState";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { PageHeader } from "@/features/admin/PageHeader";
import { deleteReceiptAction } from "@/features/admin/master-actions";
import { adminMuted, adminPrimaryBtn } from "@/features/admin/styles";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function ReceivePage() {
  await requireAdmin();
  const receipts = await prisma.purchaseReceipt.findMany({
    include: { supplier: true, lines: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div>
      <PageHeader
        title="Stock in"
        description="When items arrive from a supplier, log them here so godown quantity increases."
        action={
          <Link href="/admin/receive/new" className={adminPrimaryBtn}>
            Log stock in
          </Link>
        }
      />

      <HelpCallout title="What this action does">
        <p>
          Pick a supplier, choose items you already added under Items, enter qty and buy cost, then confirm. That adds
          quantity to Stock so you can issue material on jobs.
        </p>
      </HelpCallout>

      <DataTable
        rowKey={(r) => r.id}
        rows={receipts}
        empty={
          <EmptyState
            title="No arrivals yet"
            description="Log the first supplier bill when stock reaches the godown."
            action={
              <Link href="/admin/receive/new" className={adminPrimaryBtn}>
                Log arrival
              </Link>
            }
          />
        }
        columns={[
          { key: "number", header: "GRN", cell: (r) => <span className="font-medium">{r.number}</span> },
          { key: "supplier", header: "Supplier", cell: (r) => r.supplier.name },
          { key: "bill", header: "Bill no", cell: (r) => r.billNo || <span className={adminMuted}>—</span> },
          { key: "lines", header: "Lines", cell: (r) => String(r.lines.length) },
          {
            key: "status",
            header: "Status",
            cell: (r) => <span className={adminMuted}>{r.status.toLowerCase()}</span>,
          },
          {
            key: "when",
            header: "When",
            cell: (r) =>
              new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(
                r.confirmedAt ?? r.createdAt,
              ),
          },
          {
            key: "actions",
            header: "",
            cell: (r) =>
              r.status === "DRAFT" ? (
                <ConfirmDeleteForm
                  action={deleteReceiptAction}
                  id={r.id}
                  label="Delete"
                  confirmMessage={`Delete draft ${r.number}?`}
                />
              ) : (
                <span className={adminMuted}>—</span>
              ),
          },
        ]}
      />
    </div>
  );
}
