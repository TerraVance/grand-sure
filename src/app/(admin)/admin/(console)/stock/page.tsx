import Link from "next/link";
import { ActionForm } from "@/features/admin/ActionForm";
import { AdminSection } from "@/features/admin/AdminSection";
import { DataTable } from "@/features/admin/DataTable";
import { EmptyState } from "@/features/admin/EmptyState";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { PageHeader } from "@/features/admin/PageHeader";
import { adjustStockAction, importOpeningStockCsvAction } from "@/features/admin/ops-actions";
import { adminInput, adminMuted, adminPrimaryBtn, adminSecondaryBtn, adminStack } from "@/features/admin/styles";
import { formatQty } from "@/lib/money";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const session = await requireAdmin();
  const params = await searchParams;
  const filter = params.filter ?? "all";

  const [balances, godown] = await Promise.all([
    prisma.stockBalance.findMany({
      include: { sku: true, godown: true },
      orderBy: [{ sku: { category: "asc" } }, { sku: { name: "asc" } }],
    }),
    prisma.godown.findFirst({ where: { isDefault: true } }),
  ]);

  const rows = balances.filter((b) => {
    if (filter === "low") return Number(b.qty) <= Number(b.sku.reorderLevel);
    if (filter === "all") return true;
    return b.sku.category === filter;
  });

  const categories = [...new Set(balances.map((b) => b.sku.category.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
  const chips = [
    { id: "all", label: "All" },
    { id: "low", label: "Low" },
    ...categories.map((c) => ({ id: c, label: c })),
  ];

  return (
    <div>
      <PageHeader
        title="Stock"
        description="Current godown quantities for your items. Add new items under Items, then stock them in."
      />

      <HelpCallout title="How to read this page">
        <p>
          This is your live godown balance. Qty goes <strong className="font-medium text-[#0A0A0A]">up</strong> when you
          Stock in, and <strong className="font-medium text-[#0A0A0A]">down</strong> when you Issue on a job. Owner can
          also set an absolute qty (correction) or import a CSV of opening stock below.
        </p>
      </HelpCallout>

      <div className={`${adminStack} flex flex-wrap gap-2`}>
        {chips.map((chip) => (
          <Link
            key={chip.id}
            href={chip.id === "all" ? "/admin/stock" : `/admin/stock?filter=${encodeURIComponent(chip.id)}`}
            className={
              filter === chip.id
                ? "inline-flex h-9 items-center rounded-xl bg-[#0B1F3A] px-3.5 text-sm font-medium text-white"
                : "inline-flex h-9 items-center rounded-xl border border-[#E8E8E8] bg-white px-3.5 text-sm font-medium text-[#737373] hover:border-[#0A0A0A]/25 hover:text-[#0A0A0A]"
            }
          >
            {chip.label}
          </Link>
        ))}
      </div>

      <div className={adminStack}>
        <DataTable
          rowKey={(b) => b.id}
          rows={rows}
          empty={<EmptyState title="No stock yet" description="Add items, then log stock in when material arrives." />}
          columns={[
            {
              key: "sku",
              header: "Item",
              cell: (b) => (
                <div>
                  <p className="font-medium">{b.sku.name}</p>
                  <p className={adminMuted}>{b.sku.code}</p>
                </div>
              ),
            },
            { key: "category", header: "Category", cell: (b) => b.sku.category },
            {
              key: "qty",
              header: "Qty",
              cell: (b) => <span className="font-display font-semibold">{formatQty(Number(b.qty))}</span>,
            },
            {
              key: "reorder",
              header: "Reorder",
              cell: (b) => formatQty(Number(b.sku.reorderLevel)),
            },
            {
              key: "status",
              header: "Status",
              cell: (b) =>
                Number(b.qty) <= Number(b.sku.reorderLevel) ? (
                  <span className="text-[#8B1E1E]">Low</span>
                ) : (
                  <span className={adminMuted}>OK</span>
                ),
            },
          ]}
        />
      </div>

      {session.user.role === "OWNER" && godown ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <AdminSection title="Set opening qty" hint="Sets absolute on-hand quantity for one item." spaced={false}>
            <ActionForm action={adjustStockAction} className="space-y-3">
              <input type="hidden" name="godownId" value={godown.id} />
              <select name="skuId" required className={adminInput} defaultValue="">
                <option value="" disabled>
                  Select item
                </option>
                {balances.map((b) => (
                  <option key={b.skuId} value={b.skuId}>
                    {b.sku.name}
                  </option>
                ))}
              </select>
              <input name="qty" type="number" min={0} step="0.001" required placeholder="On-hand qty" className={adminInput} />
              <button type="submit" className={adminPrimaryBtn}>
                Save
              </button>
            </ActionForm>
          </AdminSection>

          <AdminSection title="CSV import" hint="One line per item: code,qty" spaced={false}>
            <ActionForm action={importOpeningStockCsvAction} className="space-y-3">
              <input type="hidden" name="godownId" value={godown.id} />
              <textarea
                name="csv"
                required
                rows={5}
                className={`${adminInput} h-auto py-3`}
                placeholder={"ITEM-001,40\nITEM-002,2"}
              />
              <button type="submit" className={adminSecondaryBtn}>
                Import opening stock
              </button>
            </ActionForm>
          </AdminSection>
        </div>
      ) : null}
    </div>
  );
}
