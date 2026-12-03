import { formatQty } from "@/lib/money";
import { prisma } from "@/server/db";
import { AppError } from "@/server/errors";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function sendResendEmail(payload: { subject: string; html: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.QUOTE_TO_EMAIL || process.env.ADMIN_EMAIL;
  const from = process.env.QUOTE_FROM_EMAIL || "Grand Sure Ops <onboarding@resend.dev>";
  if (!apiKey || !to) {
    console.info("[reorder-alert]", payload.subject);
    return { logged: true as const };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to, subject: payload.subject, html: payload.html }),
  });
  if (!res.ok) {
    throw new AppError(`Reorder email failed (${res.status})`, "EMAIL_ERROR");
  }
  return { logged: false as const };
}

export async function sendReorderEmail() {
  const balances = await prisma.stockBalance.findMany({
    include: { sku: true, godown: true },
    orderBy: { qty: "asc" },
  });
  const low = balances.filter((b) => Number(b.qty) <= Number(b.sku.reorderLevel));
  if (!low.length) return 0;

  const rows = low
    .map(
      (b) =>
        `<tr><td>${escapeHtml(b.sku.name)}</td><td>${escapeHtml(b.sku.code)}</td><td>${formatQty(Number(b.qty))}</td><td>${formatQty(Number(b.sku.reorderLevel))}</td><td>${escapeHtml(b.godown.name)}</td></tr>`,
    )
    .join("");

  await sendResendEmail({
    subject: `Grand Sure: ${low.length} SKU(s) below reorder`,
    html: `<p>Low stock alert</p><table border="1" cellpadding="6"><thead><tr><th>SKU</th><th>Code</th><th>Qty</th><th>Reorder</th><th>Godown</th></tr></thead><tbody>${rows}</tbody></table>`,
  });

  return low.length;
}
