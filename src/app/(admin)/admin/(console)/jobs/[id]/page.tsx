import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/features/admin/ActionForm";
import { AddJobLineForm } from "@/features/admin/AddJobLineForm";
import { ConfirmDeleteForm } from "@/features/admin/ConfirmDeleteForm";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { PageHeader } from "@/features/admin/PageHeader";
import { deleteJobAction, updateJobAction } from "@/features/admin/master-actions";
import { invoiceFromJobAction, issueJobAction } from "@/features/admin/ops-actions";
import { adminInput, adminMuted, adminPrimaryBtn, adminSecondaryBtn, adminSurface } from "@/features/admin/styles";
import { formatInr, formatQty } from "@/lib/money";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

const STATUSES = [
  { value: "DRAFT", label: "Draft" },
  { value: "SURVEY", label: "Survey" },
  { value: "DESIGN", label: "Design" },
  { value: "INSTALLATION", label: "Installation" },
  { value: "SUPPORT", label: "Support" },
  { value: "CLOSED", label: "Closed" },
] as const;

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [job, items] = await Promise.all([
    prisma.job.findUnique({
      where: { id },
      include: {
        customer: true,
        lines: { include: { sku: true } },
        invoices: { where: { status: { not: "VOID" } }, select: { id: true, number: true } },
      },
    }),
    prisma.sku.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!job) notFound();

  const hasIssued = job.lines.some((l) => Number(l.qtyIssued) > 0);
  const hasRemaining = job.lines.some((l) => Number(l.qtyPlanned) > Number(l.qtyIssued));
  const existingInvoice = job.invoices[0];

  return (
    <div>
      <PageHeader
        title={job.number}
        description={`${job.customer.name}${job.siteAddress ? ` · ${job.siteAddress}` : ""}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/people/customers/${job.customerId}`} className={adminSecondaryBtn}>
              Edit customer
            </Link>
            <Link href="/admin/jobs" className={adminSecondaryBtn}>
              All jobs
            </Link>
          </div>
        }
      />

      <section className={`${adminSurface} mb-6`}>
        <h2 className="mb-4 font-display text-lg font-semibold tracking-tight">Job details</h2>
        <ActionForm action={updateJobAction} className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={job.id} />
          <label className="block text-sm">
            <span className={adminMuted}>Status</span>
            <select name="status" defaultValue={job.status} className={`${adminInput} mt-1.5`}>
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className={adminMuted}>System kW</span>
            <input
              name="systemKw"
              type="number"
              min={0}
              step="0.1"
              defaultValue={job.systemKw ? Number(job.systemKw) : ""}
              className={`${adminInput} mt-1.5`}
            />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className={adminMuted}>Site address</span>
            <input name="siteAddress" defaultValue={job.siteAddress ?? ""} className={`${adminInput} mt-1.5`} />
          </label>
          <label className="block text-sm sm:col-span-2">
            <span className={adminMuted}>Notes</span>
            <textarea name="notes" rows={3} defaultValue={job.notes ?? ""} className={`${adminInput} mt-1.5 h-auto py-3`} />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className={adminPrimaryBtn}>
              Save job
            </button>
          </div>
        </ActionForm>
      </section>

      <HelpCallout title="Next actions on this job" className="mb-6">
        <p>
          Add any missing items below. Then tick lines and tap{" "}
          <strong className="font-medium text-[#0A0A0A]">Issue selected</strong> (godown stock reduces). After that,
          create the invoice for {job.customer.name}.
        </p>
      </HelpCallout>

      {job.status !== "CLOSED" ? (
        <section className={`${adminSurface} mb-6`}>
          <h2 className="font-display text-lg font-semibold tracking-tight">Add item to this job</h2>
          <p className={`${adminMuted} mt-1 mb-4 max-w-2xl text-sm leading-relaxed`}>
            Pick from items you created. Sale ₹ blank = item default sell price.
          </p>
          <AddJobLineForm
            jobId={job.id}
            items={items.map((s) => ({
              id: s.id,
              label: `${s.name} (${s.code})`,
              salePrice: Number(s.defaultSalePrice),
            }))}
          />
        </section>
      ) : null}

      <ActionForm action={issueJobAction}>
        <input type="hidden" name="jobId" value={job.id} />
        <div className="overflow-x-auto border-y border-[#E8E8E8] bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-[0.12em] text-[#737373]">
                <th className="px-4 py-3">Issue</th>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Planned</th>
                <th className="px-4 py-3">Issued</th>
                <th className="px-4 py-3">Left</th>
                <th className="px-4 py-3">Sale ₹</th>
              </tr>
            </thead>
            <tbody>
              {job.lines.map((line) => {
                const left = Number(line.qtyPlanned) - Number(line.qtyIssued);
                return (
                  <tr key={line.id} className="border-t border-[#E8E8E8]">
                    <td className="px-4 py-3">
                      {left > 0 ? (
                        <input type="checkbox" name="lineId" value={line.id} defaultChecked className="h-4 w-4" />
                      ) : (
                        <span className={adminMuted}>—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/admin/skus/${line.skuId}`} className="font-medium underline-offset-2 hover:underline">
                        {line.sku.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{formatQty(Number(line.qtyPlanned))}</td>
                    <td className="px-4 py-3">{formatQty(Number(line.qtyIssued))}</td>
                    <td className="px-4 py-3 font-display font-semibold">{formatQty(left)}</td>
                    <td className="px-4 py-3">{formatInr(Number(line.unitPrice))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {hasRemaining ? (
          <div className="mt-4">
            <button type="submit" className={adminPrimaryBtn}>
              Issue selected
            </button>
          </div>
        ) : null}
      </ActionForm>

      <section className={`${adminSurface} mb-6 mt-6`}>
        <h2 className="font-display text-lg font-semibold tracking-tight">Invoice</h2>
        {existingInvoice ? (
          <p className={`${adminMuted} mt-1 text-sm`}>
            Already billed as{" "}
            <Link href={`/admin/invoices/${existingInvoice.id}`} className="font-semibold text-[#0A0A0A] underline-offset-2 hover:underline">
              {existingInvoice.number}
            </Link>
            . Issued items appear as invoice lines.
          </p>
        ) : hasIssued ? (
          <>
            <p className={`${adminMuted} mt-1 text-sm`}>
              Creates a GST invoice for {job.customer.name} using the items you issued above (name, HSN, GST %, sell price).
            </p>
            <ActionForm action={invoiceFromJobAction} className="mt-4">
              <input type="hidden" name="jobId" value={job.id} />
              <button type="submit" className={adminPrimaryBtn}>
                Create invoice
              </button>
            </ActionForm>
          </>
        ) : (
          <p className={`${adminMuted} mt-1 text-sm`}>
            Issue at least one item above first. Those lines become the invoice.
          </p>
        )}
      </section>

      <section className={adminSurface}>
        <h2 className="font-display text-lg font-semibold tracking-tight text-[#8B1E1E]">Delete job</h2>
        <p className={`${adminMuted} mt-1 text-sm`}>
          Draft jobs with no issues are removed. Otherwise the job is closed.
        </p>
        <div className="mt-4">
          <ConfirmDeleteForm
            action={deleteJobAction}
            id={job.id}
            label="Delete / close job"
            confirmMessage={`Delete or close job ${job.number}?`}
          />
        </div>
      </section>
    </div>
  );
}
