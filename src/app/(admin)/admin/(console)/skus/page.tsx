import Link from "next/link";
import { AdminSection } from "@/features/admin/AdminSection";
import { DataTable } from "@/features/admin/DataTable";
import { EmptyState } from "@/features/admin/EmptyState";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { PageHeader } from "@/features/admin/PageHeader";
import { SkuForm } from "@/features/admin/SkuForm";
import { adminMuted, adminPrimaryBtn, adminStack } from "@/features/admin/styles";
import { formatInr, formatQty } from "@/lib/money";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";
import { getSkuFieldSuggestions } from "@/server/sku-suggestions";

export default async function ItemsPage() {
  await requireAdmin();
  const [skus, suggestions] = await Promise.all([
    prisma.sku.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    getSkuFieldSuggestions(),
  ]);

  return (
    <div>
      <PageHeader
        title="Items"
        description="Everything you sell or install. You invent codes, names, categories, and prices."
        action={
          <Link href="/admin/skus/new" className={adminPrimaryBtn}>
            Add item
          </Link>
        }
      />

      <HelpCallout title="You control every field">
        <p>
          There is no fixed category list. Type your own category (and unit). Name, HSN, GST %, and sell price go onto
          invoices when you bill a job.
        </p>
      </HelpCallout>

      <AdminSection title="Quick add item" hint="Fill what you use in the shop — nothing is pre-filled for you.">
        <SkuForm categorySuggestions={suggestions.categories} unitSuggestions={suggestions.units} />
      </AdminSection>

      <div className={adminStack}>
        <DataTable
          rowKey={(s) => s.id}
          rows={skus}
          empty={
            <EmptyState
              title="No items yet"
              description="Add your first product above. Categories appear after you type them."
            />
          }
          columns={[
            {
              key: "name",
              header: "Item",
              cell: (s) => (
                <div>
                  <Link href={`/admin/skus/${s.id}`} className="font-medium underline-offset-2 hover:underline">
                    {s.name}
                  </Link>
                  <p className={adminMuted}>{s.code}</p>
                </div>
              ),
            },
            { key: "category", header: "Category", cell: (s) => s.category },
            { key: "unit", header: "Unit", cell: (s) => s.unit },
            { key: "hsn", header: "HSN", cell: (s) => s.hsn || "—" },
            {
              key: "gst",
              header: "GST %",
              cell: (s) => formatQty(Number(s.gstRate)),
            },
            {
              key: "sale",
              header: "Sell ₹",
              cell: (s) => formatInr(Number(s.defaultSalePrice)),
            },
            {
              key: "active",
              header: "Active",
              cell: (s) => <span className={adminMuted}>{s.active ? "Yes" : "No"}</span>,
            },
            {
              key: "edit",
              header: "",
              cell: (s) => (
                <Link href={`/admin/skus/${s.id}`} className="font-semibold underline-offset-2 hover:underline">
                  Edit
                </Link>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
