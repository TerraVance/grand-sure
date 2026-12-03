import Link from "next/link";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { PageHeader } from "@/features/admin/PageHeader";
import { SkuForm } from "@/features/admin/SkuForm";
import { adminSecondaryBtn, adminSurface } from "@/features/admin/styles";
import { requireAdmin } from "@/server/session";
import { getSkuFieldSuggestions } from "@/server/sku-suggestions";

export default async function NewSkuPage() {
  await requireAdmin();
  const suggestions = await getSkuFieldSuggestions();

  return (
    <div>
      <PageHeader
        title="Add item"
        description="Type every field yourself — category, unit, GST, prices."
        action={
          <Link href="/admin/skus" className={adminSecondaryBtn}>
            All items
          </Link>
        }
      />
      <HelpCallout title="Nothing is fixed">
        <p>Category is free text. Suggestions only appear after you have used a value before.</p>
      </HelpCallout>
      <section className={adminSurface}>
        <SkuForm categorySuggestions={suggestions.categories} unitSuggestions={suggestions.units} />
      </section>
    </div>
  );
}
