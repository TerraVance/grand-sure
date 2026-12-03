import Link from "next/link";
import { notFound } from "next/navigation";
import { BomTemplateForm } from "@/features/admin/BomTemplateForm";
import { ConfirmDeleteForm } from "@/features/admin/ConfirmDeleteForm";
import { PageHeader } from "@/features/admin/PageHeader";
import { deleteBomTemplateAction } from "@/features/admin/master-actions";
import { adminMuted, adminSecondaryBtn, adminSurface } from "@/features/admin/styles";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function EditTemplatePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [template, skus] = await Promise.all([
    prisma.bomTemplate.findUnique({ where: { id }, include: { lines: true } }),
    prisma.sku.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!template) notFound();

  return (
    <div>
      <PageHeader
        title={template.name}
        description="Edit BOM lines and details."
        action={
          <Link href="/admin/templates" className={adminSecondaryBtn}>
            All templates
          </Link>
        }
      />
      <section className={adminSurface}>
        <BomTemplateForm
          skus={skus.map((s) => ({ id: s.id, code: s.code, name: s.name }))}
          initial={{
            id: template.id,
            name: template.name,
            description: template.description ?? "",
            systemKw: template.systemKw ? String(Number(template.systemKw)) : "",
            active: template.active,
            lines: template.lines.map((l) => ({ skuId: l.skuId, qty: Number(l.qty) })),
          }}
        />
      </section>

      <section className={`${adminSurface} mt-6`}>
        <h2 className="font-display text-lg font-semibold text-[#8B1E1E]">Delete template</h2>
        <p className={`${adminMuted} mt-1 text-sm`}>Existing jobs keep their copied lines.</p>
        <div className="mt-4">
          <ConfirmDeleteForm
            action={deleteBomTemplateAction}
            id={template.id}
            label="Delete template"
            confirmMessage={`Delete BOM template “${template.name}”?`}
          />
        </div>
      </section>
    </div>
  );
}
