import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/features/admin/ActionForm";
import { ConfirmDeleteForm } from "@/features/admin/ConfirmDeleteForm";
import { PageHeader } from "@/features/admin/PageHeader";
import { deleteSupplierAction, saveSupplierAction } from "@/features/admin/master-actions";
import { adminInput, adminMuted, adminPrimaryBtn, adminSecondaryBtn, adminSurface } from "@/features/admin/styles";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function EditSupplierPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: { _count: { select: { receipts: true } } },
  });
  if (!supplier) notFound();

  return (
    <div>
      <PageHeader
        title={supplier.name}
        description="Edit supplier details"
        action={
          <Link href="/admin/people" className={adminSecondaryBtn}>
            People
          </Link>
        }
      />
      <section className={adminSurface}>
        <ActionForm action={saveSupplierAction} className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={supplier.id} />
          <label className="block text-sm">
            <span className={adminMuted}>Name</span>
            <input name="name" required defaultValue={supplier.name} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>Phone</span>
            <input name="phone" defaultValue={supplier.phone ?? ""} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>Email</span>
            <input name="email" type="email" defaultValue={supplier.email ?? ""} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>GSTIN</span>
            <input name="gstin" defaultValue={supplier.gstin ?? ""} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className={adminMuted}>Address</span>
            <input name="address" defaultValue={supplier.address ?? ""} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="active" defaultChecked={supplier.active} className="h-4 w-4" />
            Active
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className={adminPrimaryBtn}>
              Save supplier
            </button>
          </div>
        </ActionForm>
      </section>

      <section className={`${adminSurface} mt-6`}>
        <h2 className="font-display text-lg font-semibold text-[#8B1E1E]">Delete supplier</h2>
        <p className={`${adminMuted} mt-1 text-sm`}>
          {supplier._count.receipts > 0
            ? `Has ${supplier._count.receipts} receipt(s) — will deactivate instead of hard delete.`
            : "Permanently remove this supplier."}
        </p>
        <div className="mt-4">
          <ConfirmDeleteForm
            action={deleteSupplierAction}
            id={supplier.id}
            label="Delete / deactivate supplier"
            confirmMessage={`Delete or deactivate “${supplier.name}”?`}
          />
        </div>
      </section>
    </div>
  );
}
