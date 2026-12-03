import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/features/admin/ActionForm";
import { ConfirmDeleteForm } from "@/features/admin/ConfirmDeleteForm";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { PageHeader } from "@/features/admin/PageHeader";
import { deleteInvoiceAction, updateInvoiceDraftAction } from "@/features/admin/master-actions";
import {
  issueInvoiceAction,
  recordPaymentAction,
  voidInvoiceAction,
} from "@/features/admin/ops-actions";
import {
  adminInput,
  adminMuted,
  adminPrimaryBtn,
  adminSecondaryBtn,
  adminSurface,
} from "@/features/admin/styles";
import { formatInr, formatQty } from "@/lib/money";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  const { id } = await params;
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: { customer: true, lines: true, payments: { orderBy: { paidAt: "desc" } } },
  });
  if (!invoice) notFound();

  const due = Number(invoice.total) - Number(invoice.amountPaid);
  const isDraft = invoice.status === "DRAFT";

  return (
    <div>
      <PageHeader
        title={invoice.number}
        description={`${invoice.customer.name} · ${invoice.status.toLowerCase()}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/people/customers/${invoice.customerId}`} className={adminSecondaryBtn}>
              Edit customer
            </Link>
            <Link href={`/admin/invoices/${invoice.id}/pdf`} className={adminSecondaryBtn} target="_blank" rel="noreferrer">
              Download PDF
            </Link>
            <Link href="/admin/invoices" className={adminSecondaryBtn}>
              All invoices
            </Link>
          </div>
        }
      />

      <HelpCallout title="What to do on this invoice">
        {isDraft ? (
          <p>
            This is a <strong className="font-medium text-[#0A0A0A]">draft</strong>. Adjust tax mode / customer GSTIN if
            needed, then tap <strong className="font-medium text-[#0A0A0A]">Issue invoice</strong>. Seller PAN, GSTIN,
            bank, and terms come from{" "}
            <Link href="/admin/settings" className="font-medium text-[#0A0A0A] underline-offset-2 hover:underline">
              Settings
            </Link>
            . <strong className="font-medium text-[#0A0A0A]">Download PDF</strong> uses those permanent values.
          </p>
        ) : (
          <p>
            Invoice is finalized. Record payments below.{" "}
            <strong className="font-medium text-[#0A0A0A]">Download PDF</strong> is multi-page — long item lists continue
            on page 2+ with header/columns repeated; bank &amp; totals stay on the last page. Seller identity is set in{" "}
            <Link href="/admin/settings" className="font-medium text-[#0A0A0A] underline-offset-2 hover:underline">
              Settings
            </Link>
            .
          </p>
        )}
      </HelpCallout>

      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Stat label="Subtotal" value={formatInr(Number(invoice.subtotal))} />
        <Stat label="CGST" value={formatInr(Number(invoice.cgstAmount))} />
        <Stat label="SGST" value={formatInr(Number(invoice.sgstAmount))} />
        <Stat label="Total" value={formatInr(Number(invoice.total))} />
      </div>

      {isDraft ? (
        <section className={`${adminSurface} mb-6`}>
          <h2 className="mb-4 font-display text-lg font-semibold tracking-tight">Edit draft</h2>
          <ActionForm action={updateInvoiceDraftAction} className="space-y-4">
            <input type="hidden" name="invoiceId" value={invoice.id} />
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-sm">
                <span className={adminMuted}>Tax mode</span>
                <select name="taxMode" defaultValue={invoice.taxMode} className={`${adminInput} mt-1.5`}>
                  <option value="CGST_SGST">CGST + SGST</option>
                  <option value="IGST">IGST</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className={adminMuted}>Place of supply</span>
                <input name="placeOfSupply" defaultValue={invoice.placeOfSupply ?? ""} className={`${adminInput} mt-1.5`} />
              </label>
              <label className="block text-sm">
                <span className={adminMuted}>Customer GSTIN</span>
                <input name="customerGstin" defaultValue={invoice.customerGstin ?? ""} className={`${adminInput} mt-1.5`} />
              </label>
            </div>
            <label className="block text-sm">
              <span className={adminMuted}>Notes</span>
              <textarea name="notes" rows={2} defaultValue={invoice.notes ?? ""} className={`${adminInput} mt-1.5 h-auto py-3`} />
            </label>

            <div className="overflow-x-auto border-y border-[#E8E8E8] bg-white">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.12em] text-[#737373]">
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Qty</th>
                    <th className="px-4 py-3">Rate</th>
                    <th className="px-4 py-3">GST%</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.lines.map((line) => (
                    <tr key={line.id} className="border-t border-[#E8E8E8]">
                      <td className="px-4 py-3">
                        <input type="hidden" name="lineId" value={line.id} />
                        <input name="description" defaultValue={line.description} className={adminInput} />
                      </td>
                      <td className="px-4 py-3">
                        <input name="qty" type="number" min={0.001} step="0.001" defaultValue={Number(line.qty)} className={`${adminInput} max-w-[7rem]`} />
                      </td>
                      <td className="px-4 py-3">
                        <input name="unitPrice" type="number" min={0} step="0.01" defaultValue={Number(line.unitPrice)} className={`${adminInput} max-w-[8rem]`} />
                      </td>
                      <td className="px-4 py-3">{Number(line.gstRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button type="submit" className={adminPrimaryBtn}>
              Save draft
            </button>
          </ActionForm>
        </section>
      ) : (
        <div className="overflow-x-auto border-y border-[#E8E8E8] bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-[0.12em] text-[#737373]">
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">HSN</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">Rate</th>
                <th className="px-4 py-3">GST%</th>
                <th className="px-4 py-3">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((line) => (
                <tr key={line.id} className="border-t border-[#E8E8E8]">
                  <td className="px-4 py-3 font-medium">{line.description}</td>
                  <td className="px-4 py-3">{line.hsn || "—"}</td>
                  <td className="px-4 py-3">{formatQty(Number(line.qty))}</td>
                  <td className="px-4 py-3">{formatInr(Number(line.unitPrice))}</td>
                  <td className="px-4 py-3">{Number(line.gstRate)}</td>
                  <td className="px-4 py-3 font-display font-semibold">{formatInr(Number(line.lineTotal))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={adminSurface}>
          <h2 className="font-display text-lg font-semibold tracking-tight">Actions</h2>
          <div className="mt-4 space-y-3">
            {isDraft ? (
              <ActionForm action={issueInvoiceAction}>
                <input type="hidden" name="invoiceId" value={invoice.id} />
                <button type="submit" className={adminPrimaryBtn}>
                  Issue invoice
                </button>
              </ActionForm>
            ) : null}
            {isDraft ? (
              <ConfirmDeleteForm
                action={deleteInvoiceAction}
                id={invoice.id}
                label="Delete draft"
                confirmMessage={`Delete draft invoice ${invoice.number}?`}
              />
            ) : null}
            {session.user.role === "OWNER" && invoice.status !== "PAID" && invoice.status !== "VOID" ? (
              <ActionForm action={voidInvoiceAction}>
                <input type="hidden" name="invoiceId" value={invoice.id} />
                <button type="submit" className={adminSecondaryBtn}>
                  Void
                </button>
              </ActionForm>
            ) : null}
          </div>
        </section>

        {invoice.status === "ISSUED" || invoice.status === "PARTIAL" ? (
          <section className={adminSurface}>
            <h2 className="font-display text-lg font-semibold tracking-tight">Record payment</h2>
            <p className={`${adminMuted} mt-1 max-w-2xl text-sm leading-relaxed`}>Due {formatInr(due)}</p>
            <ActionForm action={recordPaymentAction} className="mt-4 space-y-3">
              <input type="hidden" name="invoiceId" value={invoice.id} />
              <input
                name="amount"
                type="number"
                min={0.01}
                step="0.01"
                required
                defaultValue={due > 0 ? due.toFixed(2) : undefined}
                className={adminInput}
              />
              <select name="method" className={adminInput} defaultValue="UPI">
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="BANK">Bank</option>
                <option value="OTHER">Other</option>
              </select>
              <button type="submit" className={adminPrimaryBtn}>
                Mark paid
              </button>
            </ActionForm>
          </section>
        ) : null}
      </div>

      {invoice.payments.length ? (
        <section className="mt-8">
          <h2 className="mb-3 font-display text-lg font-semibold">Payments</h2>
          <ul className="divide-y divide-[#E8E8E8] border-y border-[#E8E8E8] bg-white">
            {invoice.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <span>
                  {p.method} · {new Intl.DateTimeFormat("en-IN").format(p.paidAt)}
                </span>
                <span className="font-display font-semibold">{formatInr(Number(p.amount))}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className={`${adminMuted} text-xs uppercase tracking-[0.14em]`}>{label}</p>
      <p className="mt-1 font-display text-xl font-semibold">{value}</p>
    </div>
  );
}
