import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/features/admin/ActionForm";
import { ConfirmDeleteForm } from "@/features/admin/ConfirmDeleteForm";
import { PageHeader } from "@/features/admin/PageHeader";
import { deleteCustomerAction, saveCustomerAction } from "@/features/admin/master-actions";
import { adminInput, adminMuted, adminPrimaryBtn, adminSecondaryBtn, adminSurface } from "@/features/admin/styles";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function EditCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: { _count: { select: { jobs: true, invoices: true } } },
  });
  if (!customer) notFound();

  return (
    <div>
      <PageHeader
        title={customer.name}
        description={`${customer._count.jobs} jobs · ${customer._count.invoices} invoices`}
        action={
          <Link href="/admin/people" className={adminSecondaryBtn}>
            All customers
          </Link>
        }
      />
      <section className={adminSurface}>
        <ActionForm action={saveCustomerAction} className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={customer.id} />
          <label className="block text-sm">
            <span className={adminMuted}>Name</span>
            <input name="name" required defaultValue={customer.name} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>Phone</span>
            <input name="phone" required defaultValue={customer.phone} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>Email</span>
            <input name="email" type="email" defaultValue={customer.email ?? ""} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>GSTIN</span>
            <input name="gstin" defaultValue={customer.gstin ?? ""} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>City</span>
            <input name="city" defaultValue={customer.city ?? ""} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className={adminMuted}>Address</span>
            <input name="address" defaultValue={customer.address ?? ""} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className={adminMuted}>Notes</span>
            <textarea name="notes" rows={3} defaultValue={customer.notes ?? ""} className={`${adminInput} mt-1.5 h-auto py-3`} />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className={adminPrimaryBtn}>
              Save customer
            </button>
          </div>
        </ActionForm>
      </section>

      <section className={`${adminSurface} mt-6`}>
        <h2 className="font-display text-lg font-semibold text-[#8B1E1E]">Delete customer</h2>
        <p className={`${adminMuted} mt-1 text-sm`}>
          {customer._count.jobs || customer._count.invoices
            ? `Blocked while ${customer._count.jobs} job(s) / ${customer._count.invoices} invoice(s) exist.`
            : "Permanently remove this customer."}
        </p>
        <div className="mt-4">
          <ConfirmDeleteForm
            action={deleteCustomerAction}
            id={customer.id}
            label="Delete customer"
            confirmMessage={`Delete customer “${customer.name}”? This cannot be undone.`}
          />
        </div>
      </section>
    </div>
  );
}
