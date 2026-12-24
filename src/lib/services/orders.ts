import type { OrderChannel, PaymentStatus, PlanTier, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  calculateWeightedAverageCost,
  decrementStockAtomically,
  incrementStockAtomically,
} from "@/lib/domain/inventory";
import { assertOrderQuota } from "@/lib/domain/webhook";

export function getMonthStartDate(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
}

function generateOrderNumber(): string {
  const stamp = Date.now().toString().slice(-6);
  const rand = Math.floor(100 + Math.random() * 900);
  return `ORD-${stamp}-${rand}`;
}

export async function createOrderForShop(params: {
  shopId: string;
  planTier: PlanTier;
  maxMonthlyOrders: number;
  actorUserId?: string;
  customerId?: string;
  newCustomer?: { fullName: string; phone?: string; address?: string };
  channel: OrderChannel;
  paymentStatus: PaymentStatus;
  paidAmount?: number;
  paymentMethod?: string;
  paymentReference?: string;
  shippingFee: number;
  discountAmount: number;
  notes?: string;
  items: Array<{ variantId: string; quantity: number }>;
}) {
  return db.$transaction(async (tx) => {
    const monthOrders = await tx.order.count({
      where: {
        shopId: params.shopId,
        createdAt: { gte: getMonthStartDate() },
      },
    });

    assertOrderQuota({
      planTier: params.planTier,
      maxMonthlyOrders: params.maxMonthlyOrders,
      currentMonthOrders: monthOrders,
    });

    let resolvedCustomerId = params.customerId;
    if (resolvedCustomerId) {
      const existingCustomer = await tx.customer.findFirst({
        where: { id: resolvedCustomerId, shopId: params.shopId },
        select: { id: true },
      });
      if (!existingCustomer) {
        throw new Error("DOMAIN:مشتری انتخاب‌شده متعلق به این فروشگاه نیست.");
      }
    } else if (params.newCustomer) {
      const createdCustomer = await tx.customer.create({
        data: {
          shopId: params.shopId,
          fullName: params.newCustomer.fullName,
          phone: params.newCustomer.phone || null,
          address: params.newCustomer.address || null,
        },
        select: { id: true },
      });
      resolvedCustomerId = createdCustomer.id;
    } else {
      throw new Error("DOMAIN:انتخاب مشتری یا ثبت نام مشتری جدید الزامی است.");
    }

    const mergedMap = new Map<string, number>();
    for (const item of params.items) {
      mergedMap.set(item.variantId, (mergedMap.get(item.variantId) ?? 0) + item.quantity);
    }
    const mergedItems = Array.from(mergedMap.entries()).map(([variantId, quantity]) => ({
      variantId,
      quantity,
    }));

    const variantIds = mergedItems.map((i) => i.variantId);
    const variants = await tx.productVariant.findMany({
      where: { shopId: params.shopId, id: { in: variantIds } },
    });

    if (variants.length !== variantIds.length) {
      throw new Error("DOMAIN:یک یا چند قلم کالا در این فروشگاه یافت نشد.");
    }

    const variantById = new Map(variants.map((v) => [v.id, v]));
    const orderNumber = generateOrderNumber();

    let itemsTotal = BigInt(0);
    const orderItemsPayload: Array<{
      shopId: string;
      variantId: string;
      quantity: number;
      unitSalePriceSnapshot: bigint;
      unitCostPriceSnapshot: bigint;
      lineTotal: bigint;
    }> = [];

    for (const item of mergedItems) {
      const variant = variantById.get(item.variantId)!;
      const lineTotal = variant.salePrice * BigInt(item.quantity);
      itemsTotal += lineTotal;
      orderItemsPayload.push({
        shopId: params.shopId,
        variantId: variant.id,
        quantity: item.quantity,
        unitSalePriceSnapshot: variant.salePrice,
        unitCostPriceSnapshot: variant.buyPrice,
        lineTotal,
      });
    }

    const shippingFee = BigInt(params.shippingFee);
    const discountAmount = BigInt(params.discountAmount);
    const rawTotal = itemsTotal + shippingFee - discountAmount;
    const totalAmount = rawTotal > BigInt(0) ? rawTotal : BigInt(0);

    let paidAmount = BigInt(0);
    if (params.paidAmount !== undefined) {
      paidAmount = BigInt(params.paidAmount);
    } else if (params.paymentStatus === "PAID") {
      paidAmount = totalAmount;
    }

    const order = await tx.order.create({
      data: {
        shopId: params.shopId,
        customerId: resolvedCustomerId,
        orderNumber,
        channel: params.channel,
        paymentStatus: params.paymentStatus,
        paidAmount,
        paymentMethod: params.paymentMethod || null,
        paymentReference: params.paymentReference || null,
        fulfillmentStatus: "NEW",
        shippingFee,
        discountAmount,
        totalAmount,
        notes: params.notes || null,
        items: {
          create: orderItemsPayload,
        },
      },
      include: {
        customer: { select: { id: true, fullName: true, phone: true } },
        items: {
          include: {
            variant: {
              select: {
                id: true,
                sku: true,
                title: true,
                product: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    for (const item of mergedItems) {
      await decrementStockAtomically(tx, {
        shopId: params.shopId,
        variantId: item.variantId,
        quantity: item.quantity,
        reason: `کسر موجودی بابت سفارش ${orderNumber}`,
        referenceType: "Order",
        referenceId: order.id,
        createdByUserId: params.actorUserId,
        type: "SALE_OUT",
      });
    }

    return order;
  });
}

export async function updateOrderForShop(params: {
  shopId: string;
  orderId: string;
  actorUserId?: string;
  data: {
    paymentStatus?: PaymentStatus;
    paidAmount?: number;
    paymentMethod?: string | null;
    paymentReference?: string | null;
    fulfillmentStatus?: "NEW" | "PREPARING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
    notes?: string | null;
  };
}) {
  return db.$transaction(async (tx) => {
    const existing = await tx.order.findFirst({
      where: { id: params.orderId, shopId: params.shopId },
      include: { items: true },
    });

    if (!existing) {
      throw new Error("DOMAIN:سفارش مورد نظر یافت نشد.");
    }

    if (
      existing.fulfillmentStatus === "CANCELLED" &&
      params.data.fulfillmentStatus &&
      params.data.fulfillmentStatus !== "CANCELLED"
    ) {
      throw new Error("DOMAIN:سفارش لغوشده قابل بازگردانی به وضعیت فعال نیست.");
    }

    const isCancellingNow =
      params.data.fulfillmentStatus === "CANCELLED" &&
      existing.fulfillmentStatus !== "CANCELLED";

    const updateData: Prisma.OrderUpdateInput = {};
    if (params.data.paymentStatus !== undefined) {
      updateData.paymentStatus = params.data.paymentStatus;
      if (params.data.paymentStatus === "PAID" && params.data.paidAmount === undefined) {
        updateData.paidAmount = existing.totalAmount;
      }
      if (params.data.paymentStatus === "UNPAID" && params.data.paidAmount === undefined) {
        updateData.paidAmount = BigInt(0);
      }
    }
    if (params.data.paidAmount !== undefined) {
      updateData.paidAmount = BigInt(params.data.paidAmount);
    }
    if (params.data.paymentMethod !== undefined) {
      updateData.paymentMethod = params.data.paymentMethod;
    }
    if (params.data.paymentReference !== undefined) {
      updateData.paymentReference = params.data.paymentReference;
    }
    if (params.data.fulfillmentStatus !== undefined) {
      updateData.fulfillmentStatus = params.data.fulfillmentStatus;
    }
    if (params.data.notes !== undefined) {
      updateData.notes = params.data.notes;
    }

    const updated = await tx.order.update({
      where: { id: existing.id },
      data: updateData,
    });

    if (isCancellingNow) {
      for (const item of existing.items) {
        await incrementStockAtomically(tx, {
          shopId: params.shopId,
          variantId: item.variantId,
          quantity: item.quantity,
          reason: `بازگشت موجودی بابت لغو سفارش ${existing.orderNumber}`,
          referenceType: "Order",
          referenceId: existing.id,
          createdByUserId: params.actorUserId,
          type: "ORDER_CANCEL_IN",
        });
      }
    }

    return updated;
  });
}

export async function receivePurchaseOrderForShop(params: {
  shopId: string;
  purchaseOrderId: string;
  actorUserId?: string;
}) {
  return db.$transaction(async (tx) => {
    const po = await tx.purchaseOrder.findFirst({
      where: { id: params.purchaseOrderId, shopId: params.shopId },
      include: { items: true },
    });

    if (!po) {
      throw new Error("DOMAIN:فاکتور خرید یافت نشد.");
    }
    if (po.status === "RECEIVED") {
      throw new Error("DOMAIN:این فاکتور قبلاً وارد انبار شده است.");
    }
    if (po.status === "CANCELLED") {
      throw new Error("DOMAIN:فاکتور لغوشده قابل ورود به انبار نیست.");
    }

    for (const item of po.items) {
      const variant = await tx.productVariant.findFirst({
        where: { id: item.variantId, shopId: params.shopId },
        select: { stock: true, buyPrice: true },
      });
      if (!variant) {
        throw new Error("DOMAIN:کالای موجود در فاکتور یافت نشد.");
      }

      const nextBuyPrice = calculateWeightedAverageCost({
        currentStock: variant.stock,
        currentBuyPrice: variant.buyPrice,
        incomingQty: item.quantity,
        incomingUnitCost: item.unitCost,
      });

      await incrementStockAtomically(tx, {
        shopId: params.shopId,
        variantId: item.variantId,
        quantity: item.quantity,
        reason: `ورود کالا از فاکتور خرید ${po.id.slice(-6)}`,
        referenceType: "PurchaseOrder",
        referenceId: po.id,
        createdByUserId: params.actorUserId,
        type: "PURCHASE_IN",
        newBuyPrice: nextBuyPrice,
      });
    }

    return tx.purchaseOrder.update({
      where: { id: po.id },
      data: {
        status: "RECEIVED",
        receivedAt: new Date(),
      },
    });
  });
}
