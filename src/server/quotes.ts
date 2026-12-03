import type { QuoteInput } from "@/lib/quote-schema";
import { prisma } from "@/server/db";

/**
 * Persist website quote leads into Customer + Lead.
 * Failures are logged but must never break the public quote email flow.
 */
export async function persistQuote(quote: QuoteInput): Promise<void> {
  try {
    const email = quote.email.toLowerCase();

    await prisma.$transaction(async (tx) => {
      const existing = await tx.customer.findFirst({
        where: {
          OR: [{ phone: quote.phone }, { email }],
        },
      });

      const customer = existing
        ? await tx.customer.update({
            where: { id: existing.id },
            data: {
              name: quote.name,
              email,
              city: quote.city,
              notes: quote.message,
              source: existing.source ?? "website-quote",
            },
          })
        : await tx.customer.create({
            data: {
              name: quote.name,
              phone: quote.phone,
              email,
              city: quote.city,
              source: "website-quote",
              notes: quote.message,
            },
          });

      await tx.lead.create({
        data: {
          customerId: customer.id,
          name: quote.name,
          phone: quote.phone,
          email,
          city: quote.city,
          message: quote.message,
          productId: quote.productId || null,
          monthlyBill: quote.monthlyBill ?? null,
        },
      });
    });
  } catch (error) {
    console.error("persistQuote failed", error);
  }
}
