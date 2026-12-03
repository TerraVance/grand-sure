import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmDeleteForm } from "@/features/admin/ConfirmDeleteForm";
import { PageHeader } from "@/features/admin/PageHeader";
import { SkuForm } from "@/features/admin/SkuForm";
import { deleteSkuAction } from "@/features/admin/master-actions";
import { adminMuted, adminSecondaryBtn, adminSurface } from "@/features/admin/styles";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";
import { getSkuFieldSuggestions } from "@/server/sku-suggestions";

export default async function EditSkuPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [sku, suggestions] = await Promise.all([
    prisma.sku.findUnique({ where: { id } }),
    getSkuFieldSuggestions(),
  ]);
  if (!sku) notFound();

  return (
    <div>
      <PageHeader
        title={sku.name}
        description={`Code ${sku.code} · edit any field — name, category, HSN, GST %, prices`}
        action={
          <Link href="/admin/skus" className={adminSecondaryBtn}>
            All items
          </Link>
        }
      />
      <section className={adminSurface}>
        <SkuForm
          categorySuggestions={suggestions.categories}
          unitSuggestions={suggestions.units}
          initial={{
            id: sku.id,
            code: sku.code,
            name: sku.name,
            category: sku.category,
            unit: sku.unit,
            hsn: sku.hsn ?? "",
            gstRate: Number(sku.gstRate),
            reorderLevel: Number(sku.reorderLevel),
            defaultPurchasePrice: Number(sku.defaultPurchasePrice),
            defaultSalePrice: Number(sku.defaultSalePrice),
            active: sku.active,
          }}
        />
      </section>

      <section className={`${adminSurface} mt-6`}>
        <h2 className="font-display text-lg font-semibold text-[#8B1E1E]">Delete item</h2>
        <p className={`${adminMuted} mt-1 text-sm`}>
          Unused items are removed. If used in stock or history, they are deactivated instead.
        </p>
        <div className="mt-4">
          <ConfirmDeleteForm
            action={deleteSkuAction}
            id={sku.id}
            label="Delete / deactivate item"
            confirmMessage={`Delete or deactivate “${sku.name}”?`}
          />
        </div>
      </section>
    </div>
  );
}
