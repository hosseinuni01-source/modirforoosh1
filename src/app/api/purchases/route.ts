import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { serializeBigInt } from "@/lib/format";
import { receivePurchaseOrderForShop } from "@/lib/services/orders";
import { createPurchaseOrderSchema } from "@/lib/validation/operations";
import { getFirstZodError } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireShopContext();
    const purchaseOrders = await db.purchaseOrder.findMany({
      where: { shopId: ctx.shopId },
      include: {
        supplier: { select: { id: true, name: true } },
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
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(serializeBigInt({ purchaseOrders }));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireShopContext();
    const body = await request.json().catch(() => null);
    const parsed = createPurchaseOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const supplier = await db.supplier.findFirst({
      where: { id: parsed.data.supplierId, shopId: ctx.shopId },
      select: { id: true },
    });
    if (!supplier) {
      return NextResponse.json({ error: "تأمین‌کننده یافت نشد." }, { status: 404 });
    }

    const variantIds = parsed.data.items.map((i) => i.variantId);
    const existingVariants = await db.productVariant.count({
      where: { shopId: ctx.shopId, id: { in: variantIds } },
    });
    if (existingVariants !== new Set(variantIds).size) {
      return NextResponse.json({ error: "یکی از کالاها در این فروشگاه یافت نشد." }, { status: 400 });
    }

    let itemsSum = BigInt(0);
    const poItems = parsed.data.items.map((item) => {
      const unitCost = BigInt(item.unitCost);
      const lineTotal = unitCost * BigInt(item.quantity);
      itemsSum += lineTotal;
      return {
        shopId: ctx.shopId,
        variantId: item.variantId,
        quantity: item.quantity,
        unitCost,
        lineTotal,
      };
    });

    const extraCost = BigInt(parsed.data.extraCost);
    const totalCost = itemsSum + extraCost;

    const created = await db.purchaseOrder.create({
      data: {
        shopId: ctx.shopId,
        supplierId: supplier.id,
        status: "DRAFT",
        extraCost,
        totalCost,
        notes: parsed.data.notes || null,
        items: { create: poItems },
      },
    });

    if (parsed.data.receiveNow) {
      await receivePurchaseOrderForShop({
        shopId: ctx.shopId,
        purchaseOrderId: created.id,
        actorUserId: ctx.id,
      });
    }

    return NextResponse.json(serializeBigInt({ purchaseOrder: created }), { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
