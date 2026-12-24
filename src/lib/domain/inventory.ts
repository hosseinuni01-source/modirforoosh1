import type { InventoryMovementType, Prisma } from "@prisma/client";

export function calculateWeightedAverageCost(params: {
  currentStock: number;
  currentBuyPrice: bigint;
  incomingQty: number;
  incomingUnitCost: bigint;
}): bigint {
  const safeCurrentStock = Math.max(0, params.currentStock);
  const totalQty = safeCurrentStock + params.incomingQty;
  if (totalQty <= 0) {
    return params.incomingUnitCost;
  }
  const totalValue =
    BigInt(safeCurrentStock) * params.currentBuyPrice +
    BigInt(params.incomingQty) * params.incomingUnitCost;
  return totalValue / BigInt(totalQty);
}

export async function decrementStockAtomically(
  tx: Prisma.TransactionClient,
  params: {
    shopId: string;
    variantId: string;
    quantity: number;
    reason: string;
    referenceType?: string;
    referenceId?: string;
    createdByUserId?: string;
    type?: InventoryMovementType;
  }
) {
  const result = await tx.productVariant.updateMany({
    where: {
      id: params.variantId,
      shopId: params.shopId,
      stock: { gte: params.quantity },
    },
    data: {
      stock: { decrement: params.quantity },
    },
  });

  if (result.count === 0) {
    throw new Error("DOMAIN:موجودی یکی از کالاها برای این عملیات کافی نیست.");
  }

  await tx.inventoryMovement.create({
    data: {
      shopId: params.shopId,
      variantId: params.variantId,
      type: params.type ?? "SALE_OUT",
      quantityDelta: -params.quantity,
      reason: params.reason,
      referenceType: params.referenceType,
      referenceId: params.referenceId,
      createdByUserId: params.createdByUserId,
    },
  });
}

export async function incrementStockAtomically(
  tx: Prisma.TransactionClient,
  params: {
    shopId: string;
    variantId: string;
    quantity: number;
    reason: string;
    referenceType?: string;
    referenceId?: string;
    createdByUserId?: string;
    type: InventoryMovementType;
    newBuyPrice?: bigint;
  }
) {
  const data: Prisma.ProductVariantUpdateManyMutationInput = {
    stock: { increment: params.quantity },
  };
  if (params.newBuyPrice !== undefined) {
    data.buyPrice = params.newBuyPrice;
  }

  const result = await tx.productVariant.updateMany({
    where: {
      id: params.variantId,
      shopId: params.shopId,
    },
    data,
  });

  if (result.count === 0) {
    throw new Error("DOMAIN:کالا در این فروشگاه یافت نشد.");
  }

  await tx.inventoryMovement.create({
    data: {
      shopId: params.shopId,
      variantId: params.variantId,
      type: params.type,
      quantityDelta: params.quantity,
      reason: params.reason,
      referenceType: params.referenceType,
      referenceId: params.referenceId,
      createdByUserId: params.createdByUserId,
    },
  });
}
