import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { serializeBigInt } from "@/lib/format";
import {
  extractBearerOrHeaderToken,
  hashWebhookToken,
} from "@/lib/domain/webhook";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const rawToken = extractBearerOrHeaderToken(request);
  if (!rawToken) {
    return NextResponse.json({ error: "توکن احراز هویت ارسال نشده است." }, { status: 401 });
  }

  const shop = await db.shop.findUnique({
    where: { webhookTokenHash: hashWebhookToken(rawToken) },
    select: { id: true, status: true, name: true },
  });
  if (!shop || shop.status === "SUSPENDED") {
    return NextResponse.json({ error: "توکن نامعتبر یا فروشگاه غیرفعال است." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const sku = searchParams.get("sku")?.trim();

  const variants = await db.productVariant.findMany({
    where: {
      shopId: shop.id,
      ...(sku ? { sku } : {}),
    },
    select: {
      sku: true,
      title: true,
      stock: true,
      salePrice: true,
      updatedAt: true,
      product: { select: { name: true, unit: true, isActive: true } },
    },
    orderBy: { sku: "asc" },
    take: 200,
  });

  return NextResponse.json(serializeBigInt({ shop: shop.name, items: variants }));
}
