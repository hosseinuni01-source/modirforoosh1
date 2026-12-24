import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { serializeBigInt } from "@/lib/format";
import { createOrderForShop } from "@/lib/services/orders";
import { createOrderSchema } from "@/lib/validation/operations";
import { getFirstZodError } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireShopContext();
    const orders = await db.order.findMany({
      where: { shopId: ctx.shopId },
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
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json(serializeBigInt({ orders }));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireShopContext();
    const body = await request.json().catch(() => null);
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const order = await createOrderForShop({
      shopId: ctx.shopId,
      planTier: ctx.shop.planTier,
      maxMonthlyOrders: ctx.shop.maxMonthlyOrders,
      actorUserId: ctx.id,
      ...parsed.data,
    });

    return NextResponse.json(serializeBigInt({ order }), { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
