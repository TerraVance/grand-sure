import Link from "next/link";
import { ActionForm } from "@/features/admin/ActionForm";
import { PageHeader } from "@/features/admin/PageHeader";
import { ReceiveForm } from "@/features/admin/ReceiveForm";
import { saveSupplierAction } from "@/features/admin/master-actions";
import { adminInput, adminMuted, adminPrimaryBtn, adminSecondaryBtn, adminSurface } from "@/features/admin/styles";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function NewReceivePage() {
  await requireAdmin();
  const [suppliers, skus, godown] = await Promise.all([
    prisma.supplier.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.sku.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.godown.findFirst({ where: { isDefault: true } }),
  ]);

  if (!godown) {
    return <p className={adminMuted}>No godown seeded. Run prisma db seed.</p>;
  }

  return (
    <div>
      <PageHeader
        title="Stock in"
        description="Confirm puts stock into the Main godown in one step."
        action={
          <Link href="/admin/receive" className={adminSecondaryBtn}>
            Cancel
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <section className={adminSurface}>
          <ReceiveForm
            godownId={godown.id}
            suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))}
            skus={skus.map((s) => ({
              id: s.id,
              code: s.code,
              name: s.name,
              defaultPurchasePrice: Number(s.defaultPurchasePrice),
            }))}
          />
        </section>

        <aside className={adminSurface}>
          <h2 className="font-display text-lg font-semibold">New supplier</h2>
          <p className={`${adminMuted} mt-1 text-sm`}>Quick add without leaving this screen.</p>
          <ActionForm action={saveSupplierAction} className="mt-4 space-y-3">
            <input name="name" required placeholder="Name" className={adminInput} />
            <input name="phone" placeholder="Phone" className={adminInput} />
            <input name="gstin" placeholder="GSTIN" className={adminInput} />
            <button type="submit" className={adminPrimaryBtn}>
              Save supplier
            </button>
          </ActionForm>
        </aside>
      </div>
    </div>
  );
}
