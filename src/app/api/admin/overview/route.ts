import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { serializeBigInt } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSuperAdmin();
    const [shops, totalUsers, totalOrders, payments, failedWebhooks] = await Promise.all([
      db.shop.findMany({
        include: {
          _count: { select: { products: true, orders: true, users: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.user.count(),
      db.order.count(),
      db.subscriptionPayment.findMany({
        include: { shop: { select: { name: true, planTier: true } } },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      db.webhookEvent.findMany({
        where: { status: "FAILED" },
        include: { shop: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    return NextResponse.json(
      serializeBigInt({
        stats: { totalShops: shops.length, totalUsers, totalOrders },
        shops,
        payments,
        failedWebhooks,
      })
    );
  } catch (error) {
    return handleApiError(error);
  }
}
