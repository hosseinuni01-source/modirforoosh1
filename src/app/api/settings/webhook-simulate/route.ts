import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { serializeBigInt } from "@/lib/format";
import { createOrderForShop } from "@/lib/services/orders";
import { orderChannelValues } from "@/lib/validation/operations";
import { getFirstZodError } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

const simulateSchema = z.object({
  source: z.enum(orderChannelValues).default("WEB"),
  sku: z.string().trim().min(1),
  quantity: z.coerce.number().int().min(1).default(1),
  customerName: z.string().trim().min(2).default("مشتری شبیه‌سازی وب‌هوک"),
  externalEventId: z.string().trim().min(2).optional(),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireShopContext();
    const body = await request.json().catch(() => null);
    const parsed = simulateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const { source, sku, quantity, customerName } = parsed.data;
    const externalEventId =
      parsed.data.externalEventId || `sim-${Date.now().toString()}`;

    const existing = await db.webhookEvent.findUnique({
      where: {
        shopId_source_externalEventId: {
          shopId: ctx.shopId,
          source,
          externalEventId,
        },
      },
    });
    if (existing && existing.status === "PROCESSED") {
      return NextResponse.json({
        ok: true,
        duplicate: true,
        orderId: existing.orderId,
        message: "رویداد تکراری شناسایی شد و سفارش مجدد ثبت نشد (Idempotent).",
      });
    }

    const variant = await db.productVariant.findFirst({
      where: { shopId: ctx.shopId, sku },
      select: { id: true },
    });
    if (!variant) {
      return NextResponse.json({ error: "کد کالا در فروشگاه یافت نشد." }, { status: 404 });
    }

    const order = await createOrderForShop({
      shopId: ctx.shopId,
      planTier: ctx.shop.planTier,
      maxMonthlyOrders: ctx.shop.maxMonthlyOrders,
      actorUserId: ctx.id,
      newCustomer: { fullName: customerName },
      channel: source,
      paymentStatus: "PAID",
      paymentMethod: "شبیه‌ساز وب‌هوک",
      paymentReference: externalEventId,
      shippingFee: 0,
      discountAmount: 0,
      items: [{ variantId: variant.id, quantity }],
    });

    await db.webhookEvent.create({
      data: {
        shopId: ctx.shopId,
        source,
        externalEventId,
        payload: { source, sku, quantity, customerName } as Prisma.InputJsonValue,
        status: "PROCESSED",
        orderId: order.id,
      },
    });

    return NextResponse.json(
      serializeBigInt({
        ok: true,
        duplicate: false,
        orderNumber: order.orderNumber,
        externalEventId,
      }),
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
