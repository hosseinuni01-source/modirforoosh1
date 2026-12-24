import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { handleApiError } from "@/lib/api";
import { serializeBigInt } from "@/lib/format";
import {
  extractBearerOrHeaderToken,
  hashWebhookToken,
} from "@/lib/domain/webhook";
import { createOrderForShop } from "@/lib/services/orders";
import { webhookOrderSchema } from "@/lib/validation/operations";
import { getFirstZodError } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rawToken = extractBearerOrHeaderToken(request);
  if (!rawToken) {
    return NextResponse.json(
      { error: "توکن وب‌هوک در هدر X-Webhook-Token یا Authorization ارسال نشده است." },
      { status: 401 }
    );
  }

  const tokenHash = hashWebhookToken(rawToken);
  const shop = await db.shop.findUnique({
    where: { webhookTokenHash: tokenHash },
  });

  if (!shop) {
    return NextResponse.json({ error: "توکن وب‌هوک نامعتبر است." }, { status: 401 });
  }
  if (shop.status === "SUSPENDED") {
    return NextResponse.json({ error: "فروشگاه غیرفعال است." }, { status: 403 });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = webhookOrderSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
  }

  const data = parsed.data;
  const existingEvent = await db.webhookEvent.findUnique({
    where: {
      shopId_source_externalEventId: {
        shopId: shop.id,
        source: data.source,
        externalEventId: data.externalEventId,
      },
    },
  });

  if (existingEvent && existingEvent.status === "PROCESSED") {
    return NextResponse.json({
      ok: true,
      duplicate: true,
      orderId: existingEvent.orderId,
      message: "این رویداد قبلاً پردازش شده است (Idempotent).",
    });
  }

  try {
    const skus = data.items.map((i) => i.sku);
    const variants = await db.productVariant.findMany({
      where: { shopId: shop.id, sku: { in: skus } },
      select: { id: true, sku: true },
    });
    const skuMap = new Map(variants.map((v) => [v.sku, v.id]));
    const resolvedItems = data.items.map((item) => {
      const variantId = skuMap.get(item.sku);
      if (!variantId) {
        throw new Error(`DOMAIN:کد کالا (${item.sku}) در فروشگاه یافت نشد.`);
      }
      return { variantId, quantity: item.quantity };
    });

    const matchedCustomer = data.customer.phone
      ? await db.customer.findFirst({
          where: { shopId: shop.id, phone: data.customer.phone },
          select: { id: true },
        })
      : null;

    const order = await createOrderForShop({
      shopId: shop.id,
      planTier: shop.planTier,
      maxMonthlyOrders: shop.maxMonthlyOrders,
      customerId: matchedCustomer?.id,
      newCustomer: matchedCustomer ? undefined : data.customer,
      channel: data.source,
      paymentStatus: data.paymentStatus,
      paymentMethod: data.paymentMethod ?? "وب‌هوک",
      paymentReference: data.paymentReference ?? data.externalEventId,
      shippingFee: data.shippingFee,
      discountAmount: data.discountAmount,
      notes: data.notes,
      items: resolvedItems,
    });

    await db.webhookEvent.upsert({
      where: {
        shopId_source_externalEventId: {
          shopId: shop.id,
          source: data.source,
          externalEventId: data.externalEventId,
        },
      },
      update: {
        status: "PROCESSED",
        orderId: order.id,
        errorMessage: null,
        payload: rawBody as Prisma.InputJsonValue,
      },
      create: {
        shopId: shop.id,
        source: data.source,
        externalEventId: data.externalEventId,
        payload: rawBody as Prisma.InputJsonValue,
        status: "PROCESSED",
        orderId: order.id,
      },
    });

    return NextResponse.json(
      serializeBigInt({ ok: true, duplicate: false, orderId: order.id, orderNumber: order.orderNumber }),
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message.replace(/^(DOMAIN:|QUOTA:)/, "").trim()
        : "خطا در پردازش وب‌هوک";

    await db.webhookEvent.upsert({
      where: {
        shopId_source_externalEventId: {
          shopId: shop.id,
          source: data.source,
          externalEventId: data.externalEventId,
        },
      },
      update: {
        status: "FAILED",
        errorMessage: message,
        payload: rawBody as Prisma.InputJsonValue,
      },
      create: {
        shopId: shop.id,
        source: data.source,
        externalEventId: data.externalEventId,
        payload: rawBody as Prisma.InputJsonValue,
        status: "FAILED",
        errorMessage: message,
      },
    });

    return handleApiError(error, message);
  }
}
