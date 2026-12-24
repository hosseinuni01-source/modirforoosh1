import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { serializeBigInt } from "@/lib/format";
import { updateOrderForShop } from "@/lib/services/orders";
import { updateOrderSchema } from "@/lib/validation/operations";
import { getFirstZodError } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireShopContext();
    const { id } = await context.params;
    const order = await db.order.findFirst({
      where: { id, shopId: ctx.shopId },
      include: {
        customer: true,
        items: {
          include: {
            variant: { include: { product: { select: { name: true, unit: true } } } },
          },
        },
      },
    });
    if (!order) {
      return NextResponse.json({ error: "سفارش یافت نشد." }, { status: 404 });
    }
    return NextResponse.json(serializeBigInt({ order }));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireShopContext();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = updateOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const order = await updateOrderForShop({
      shopId: ctx.shopId,
      orderId: id,
      actorUserId: ctx.id,
      data: parsed.data,
    });
    return NextResponse.json(serializeBigInt({ order }));
  } catch (error) {
    return handleApiError(error);
  }
}
