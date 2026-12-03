import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEFAULT_TERMS = [
  "Goods once sold will not be taken back or exchanged.",
  "All disputes are subject to Chikhli jurisdiction only.",
].join("\n");

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "owner@grandsure.local").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "GrandSure@123";
  const passwordHash = await hash(password, 10);

  const owner = await prisma.user.upsert({
    where: { email },
    create: {
      email,
      name: "Grand Sure Owner",
      passwordHash,
      role: "OWNER",
    },
    update: {
      passwordHash,
      role: "OWNER",
    },
  });

  const godown = await prisma.godown.upsert({
    where: { name: "Main" },
    create: { name: "Main", isDefault: true },
    update: { isDefault: true },
  });

  const settings = await prisma.orgSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      legalName: "GRAND SURE ELECTRICALS",
      pan: process.env.SELLER_PAN?.trim() || "",
      gstin: process.env.SELLER_GSTIN?.trim() || "",
      phone: "8308271171",
      email: "grandsureelectrical1122@gmail.com",
      address:
        "WARD NO 8, JALNA ROAD, PUNDLIK NAGAR, KHEDEKAR NAGAR, CHIKHLI, BULDHANA, MAHARASHTRA 443201",
      placeOfSupplyDefault: "Maharashtra",
      defaultTaxMode: "CGST_SGST",
      bankAccountName: process.env.SELLER_BANK_ACCOUNT_NAME?.trim() || "",
      bankIfsc: process.env.SELLER_BANK_IFSC?.trim() || "",
      bankAccountNo: process.env.SELLER_BANK_ACCOUNT?.trim() || "",
      bankName: process.env.SELLER_BANK_NAME?.trim() || "",
      termsText: DEFAULT_TERMS,
    },
    update: {},
  });

  console.log(
    `Seeded owner ${owner.email}, godown ${godown.name}, org settings “${settings.legalName}” (no demo items).`,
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
