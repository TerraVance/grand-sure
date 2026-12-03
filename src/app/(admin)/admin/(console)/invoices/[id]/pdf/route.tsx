import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { buildInvoicePdfData } from "@/features/invoice-pdf/build-invoice-pdf-data";
import { TaxInvoiceDocument } from "@/features/invoice-pdf/TaxInvoiceDocument";
import { prisma } from "@/server/db";
import { getInvoiceSeller } from "@/server/org-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.redirect(new URL("/admin/login", process.env.AUTH_URL || "http://localhost:3003"));
  }

  const { id } = await context.params;
  const [invoice, seller] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
        lines: { include: { sku: true }, orderBy: { id: "asc" } },
        job: true,
      },
    }),
    getInvoiceSeller(),
  ]);
  if (!invoice) {
    return new NextResponse("Not found", { status: 404 });
  }

  const data = buildInvoicePdfData(invoice, seller);
  const buffer = await renderToBuffer(<TaxInvoiceDocument data={data} />);
  const filename = `GrandSure-TaxInvoice-${data.number.replaceAll("/", "-")}.pdf`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
