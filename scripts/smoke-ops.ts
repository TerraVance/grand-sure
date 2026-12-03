import { PrismaClient } from "@prisma/client";
import { applyMovement } from "../src/server/stock";
import { createDraftReceipt, confirmReceipt } from "../src/server/grn";
import { createJob, issueJobLines } from "../src/server/jobs";
import { createInvoiceFromJob, issueInvoice } from "../src/server/invoices";

const prisma = new PrismaClient();

async function main() {
  const godown = await prisma.godown.findFirstOrThrow({ where: { isDefault: true } });
  const sku = await prisma.sku.findFirstOrThrow({ where: { code: "mono-perc-550" } });
  let supplier = await prisma.supplier.findFirst();
  if (!supplier) supplier = await prisma.supplier.create({ data: { name: "Acme Solar" } });
  let customer = await prisma.customer.findFirst();
  if (!customer) customer = await prisma.customer.create({ data: { name: "Test Site", phone: "9999999999" } });
  const template = await prisma.bomTemplate.findFirstOrThrow();

  const draft = await createDraftReceipt({
    supplierId: supplier.id,
    godownId: godown.id,
    billNo: "B-1",
    lines: [{ skuId: sku.id, qty: 20, unitCost: 12000 }],
  });
  await confirmReceipt(draft.id);
  const bal = await prisma.stockBalance.findUniqueOrThrow({
    where: { godownId_skuId: { godownId: godown.id, skuId: sku.id } },
  });
  console.log("after GRN qty", Number(bal.qty));

  for (const code of ["hybrid-inverter-5", "roof-rail-kit", "protection-kit"]) {
    const s = await prisma.sku.findFirstOrThrow({ where: { code } });
    await applyMovement({ type: "IN", skuId: s.id, godownId: godown.id, qty: 20 });
  }

  const job = await createJob({
    customerId: customer.id,
    godownId: godown.id,
    templateId: template.id,
    systemKw: 5,
  });
  await issueJobLines({ jobId: job.id, lineIds: job.lines.map((l) => l.id) });
  const inv = await createInvoiceFromJob(job.id);
  await issueInvoice(inv.id);
  console.log("invoice", inv.number, Number(inv.total));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
