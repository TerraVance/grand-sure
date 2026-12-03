/**
 * Removes catalog/ops demo data. Keeps admin users and the Main godown.
 * Run: npx tsx prisma/clear-demo.ts
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.$transaction(async (tx) => {
    await tx.payment.deleteMany();
    await tx.invoiceLine.deleteMany();
    await tx.invoice.deleteMany();
    await tx.invoiceSequence.deleteMany();

    await tx.jobLine.deleteMany();
    await tx.job.deleteMany();

    await tx.purchaseReceiptLine.deleteMany();
    await tx.purchaseReceipt.deleteMany();

    await tx.stockMovement.deleteMany();
    await tx.stockBalance.deleteMany();

    await tx.bomTemplateLine.deleteMany();
    await tx.bomTemplate.deleteMany();

    await tx.sku.deleteMany();
    await tx.customer.deleteMany();
    await tx.supplier.deleteMany();
    await tx.lead.deleteMany();
  });

  const godown = await prisma.godown.upsert({
    where: { name: "Main" },
    create: { name: "Main", isDefault: true },
    update: { isDefault: true },
  });

  const [users, skus, customers] = await Promise.all([
    prisma.user.count(),
    prisma.sku.count(),
    prisma.customer.count(),
  ]);

  console.log(
    `Cleared demo data. Kept ${users} user(s) and godown “${godown.name}”. Items=${skus}, customers=${customers}.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
