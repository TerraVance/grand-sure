import Link from "next/link";
import { BomTemplateForm } from "@/features/admin/BomTemplateForm";
import { PageHeader } from "@/features/admin/PageHeader";
import { adminSecondaryBtn, adminSurface } from "@/features/admin/styles";
import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/session";

export default async function NewTemplatePage() {
  await requireAdmin();
  const skus = await prisma.sku.findMany({ where: { active: true }, orderBy: { name: "asc" } });

  return (
    <div>
      <PageHeader
        title="New BOM template"
        description="Build a reusable install kit."
        action={
          <Link href="/admin/templates" className={adminSecondaryBtn}>
            Back
          </Link>
        }
      />
      <section className={adminSurface}>
        <BomTemplateForm skus={skus.map((s) => ({ id: s.id, code: s.code, name: s.name }))} />
      </section>
    </div>
  );
}
