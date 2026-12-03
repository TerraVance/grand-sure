import { MovementType, Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { StockError } from "@/server/errors";

export { StockError };

type Tx = Prisma.TransactionClient;
type Db = typeof prisma | Tx;

type ApplyArgs = {
  type: MovementType;
  skuId: string;
  godownId: string;
  /** Positive magnitude for IN / OUT. */
  qty?: number | string | Prisma.Decimal;
  /** Signed delta for ADJUST only. */
  signedQty?: number | string | Prisma.Decimal;
  refType?: string;
  refId?: string;
  note?: string;
  createdById?: string;
  allowNegative?: boolean;
  tx?: Tx;
};

function toDecimal(value: number | string | Prisma.Decimal) {
  return new Prisma.Decimal(value);
}

async function ensureBalance(client: Db, godownId: string, skuId: string) {
  await client.stockBalance.upsert({
    where: { godownId_skuId: { godownId, skuId } },
    create: { godownId, skuId, qty: 0 },
    update: {},
  });
}

/**
 * Append-only stock ledger write with conditional balance update.
 * OUT refuses to go negative unless allowNegative (OWNER override).
 */
export async function applyMovement(args: ApplyArgs) {
  const client = args.tx ?? prisma;

  let signedDelta: Prisma.Decimal;
  let recordedQty: Prisma.Decimal;

  if (args.type === "ADJUST") {
    if (args.signedQty === undefined) {
      throw new StockError("ADJUST requires signedQty");
    }
    signedDelta = toDecimal(args.signedQty);
    if (signedDelta.eq(0)) {
      throw new StockError("Quantity cannot be zero");
    }
    recordedQty = signedDelta.abs();
  } else {
    if (args.qty === undefined) {
      throw new StockError("Quantity is required");
    }
    recordedQty = toDecimal(args.qty);
    if (!recordedQty.isFinite() || recordedQty.lte(0)) {
      throw new StockError("Quantity must be greater than zero");
    }
    signedDelta = args.type === "OUT" ? recordedQty.negated() : recordedQty;
  }

  await ensureBalance(client, args.godownId, args.skuId);

  if (args.type === "OUT" && !args.allowNegative) {
    const updated = await client.stockBalance.updateMany({
      where: {
        godownId: args.godownId,
        skuId: args.skuId,
        qty: { gte: recordedQty },
      },
      data: { qty: { decrement: recordedQty } },
    });
    if (updated.count === 0) {
      throw new StockError("Insufficient stock for this issue");
    }
  } else if (signedDelta.gt(0)) {
    await client.stockBalance.update({
      where: { godownId_skuId: { godownId: args.godownId, skuId: args.skuId } },
      data: { qty: { increment: signedDelta } },
    });
  } else {
    await client.stockBalance.update({
      where: { godownId_skuId: { godownId: args.godownId, skuId: args.skuId } },
      data: { qty: { decrement: signedDelta.abs() } },
    });
  }

  const balance = await client.stockBalance.findUniqueOrThrow({
    where: { godownId_skuId: { godownId: args.godownId, skuId: args.skuId } },
  });

  const movement = await client.stockMovement.create({
    data: {
      type: args.type,
      qty: recordedQty,
      skuId: args.skuId,
      godownId: args.godownId,
      refType: args.refType,
      refId: args.refId,
      note: args.note,
      createdById: args.createdById,
    },
  });

  return { movement, qty: balance.qty };
}

/** Set absolute on-hand qty (OWNER opening stock / correction). */
export async function setAbsoluteQty(args: {
  skuId: string;
  godownId: string;
  qty: number;
  createdById?: string;
  note?: string;
  tx?: Tx;
}) {
  if (!Number.isFinite(args.qty) || args.qty < 0) {
    throw new StockError("On-hand quantity cannot be negative");
  }

  const client = args.tx ?? prisma;
  await ensureBalance(client, args.godownId, args.skuId);

  const current = await client.stockBalance.findUniqueOrThrow({
    where: { godownId_skuId: { godownId: args.godownId, skuId: args.skuId } },
  });

  const target = toDecimal(args.qty);
  const delta = target.sub(current.qty);
  if (delta.eq(0)) {
    return { qty: current.qty };
  }

  return applyMovement({
    type: "ADJUST",
    skuId: args.skuId,
    godownId: args.godownId,
    signedQty: delta,
    note: args.note ?? `Set on-hand to ${args.qty}`,
    createdById: args.createdById,
    allowNegative: true,
    tx: args.tx,
  });
}
