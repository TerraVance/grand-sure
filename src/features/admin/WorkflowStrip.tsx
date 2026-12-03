import Link from "next/link";
import { AdminSection } from "@/features/admin/AdminSection";
import { adminMuted } from "@/features/admin/styles";

const STEPS = [
  {
    n: "1",
    title: "Items",
    body: "Add any product you sell. You type category, unit, GST, and prices.",
    href: "/admin/skus",
  },
  {
    n: "2",
    title: "Customers",
    body: "Save every buyer — name, phone, GSTIN. Needed for jobs and bills.",
    href: "/admin/people",
  },
  {
    n: "3",
    title: "Stock in",
    body: "When material arrives from a supplier, log it so godown qty updates.",
    href: "/admin/receive/new",
  },
  {
    n: "4",
    title: "Jobs",
    body: "Pick a customer + items, issue from godown to the site.",
    href: "/admin/jobs",
  },
  {
    n: "5",
    title: "Invoices",
    body: "From the job, create the GST bill. Lines come from items you issued.",
    href: "/admin/invoices",
  },
] as const;

export function WorkflowStrip() {
  return (
    <AdminSection
      title="How Grand Sure ops works"
      hint="Follow these five steps. Items you add show on invoices after you issue them on a job."
      spaced
    >
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5">
        {STEPS.map((step) => (
          <li key={step.n} className="min-w-0">
            <Link
              href={step.href}
              className="group flex h-full flex-col rounded-xl border border-[#E8E8E8] bg-[#FAFAFA] p-3.5 outline-none transition hover:border-[#0B1F3A]/25 focus-visible:ring-2 focus-visible:ring-[#0B1F3A]/40"
            >
              <span className="mb-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#0B1F3A] text-xs font-semibold text-white">
                {step.n}
              </span>
              <p className="font-display text-base font-semibold leading-snug text-[#0A0A0A] group-hover:underline">
                {step.title}
              </p>
              <p className={`${adminMuted} mt-1.5 text-xs leading-relaxed`}>{step.body}</p>
            </Link>
          </li>
        ))}
      </ol>
    </AdminSection>
  );
}
