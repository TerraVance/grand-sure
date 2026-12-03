import Link from "next/link";
import { DataTable } from "@/features/admin/DataTable";
import { EmptyState } from "@/features/admin/EmptyState";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { PageHeader } from "@/features/admin/PageHeader";
import { adminMuted, adminPrimaryBtn } from "@/features/admin/styles";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function TemplatesPage() {
  await requireAdmin();
  const templates = await prisma.bomTemplate.findMany({
    include: { lines: true },
    orderBy: { name: "asc" },
  });

  return (
    <div>
      <PageHeader
        title="Kits"
        description="Ready lists of items for common installs (e.g. 5kW rooftop)."
        action={
          <Link href="/admin/templates/new" className={adminPrimaryBtn}>
            New kit
          </Link>
        }
      />

      <HelpCallout title="What a kit is for">
        <p>
          Optional shortcut. You build kits from your own items. Jobs can also be created by picking items one by one —
          kits are not required.
        </p>
      </HelpCallout>

      <DataTable
        rowKey={(t) => t.id}
        rows={templates}
        empty={
          <EmptyState
            title="No kits yet"
            description="Add items first, then create a kit (e.g. 9 panels + 1 inverter) for faster jobs."
            action={
              <Link href="/admin/templates/new" className={adminPrimaryBtn}>
                Create first kit
              </Link>
            }
          />
        }
        columns={[
          {
            key: "name",
            header: "Kit",
            cell: (t) => (
              <Link href={`/admin/templates/${t.id}`} className="font-medium underline-offset-2 hover:underline">
                {t.name}
              </Link>
            ),
          },
          {
            key: "kw",
            header: "kW",
            cell: (t) => (t.systemKw ? String(Number(t.systemKw)) : <span className={adminMuted}>—</span>),
          },
          { key: "lines", header: "Lines", cell: (t) => String(t.lines.length) },
          {
            key: "active",
            header: "Active",
            cell: (t) => <span className={adminMuted}>{t.active ? "yes" : "no"}</span>,
          },
          {
            key: "edit",
            header: "",
            cell: (t) => (
              <Link href={`/admin/templates/${t.id}`} className="font-semibold underline-offset-2 hover:underline">
                Edit
              </Link>
            ),
          },
        ]}
      />
    </div>
  );
}
