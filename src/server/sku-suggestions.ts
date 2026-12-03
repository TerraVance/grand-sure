import { prisma } from "@/server/db";

/** Distinct values the admin has already typed — never a fixed product taxonomy. */
export async function getSkuFieldSuggestions() {
  const skus = await prisma.sku.findMany({
    select: { category: true, unit: true },
    orderBy: { updatedAt: "desc" },
    take: 500,
  });

  const categories = [...new Set(skus.map((s) => s.category.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
  const units = [...new Set(skus.map((s) => s.unit.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));

  return { categories, units };
}
