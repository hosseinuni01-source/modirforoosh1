import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { calculateReorderSuggestion } from "@/lib/domain/reorder";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const ctx = await requireShopContext();
    const { searchParams } = new URL(request.url);
    const rawDays = Number(searchParams.get("days") ?? "30");
    const periodDays = [7, 30, 90].includes(rawDays) ? rawDays : 30;
    const since = new Date(Date.now() - periodDays * 86400000);

    const [variants, orderItems] = await Promise.all([
      db.productVariant.findMany({
        where: { shopId: ctx.shopId },
        include: { product: { select: { name: true, unit: true } } },
      }),
      db.orderItem.findMany({
        where: {
          shopId: ctx.shopId,
          order: {
            createdAt: { gte: since },
            fulfillmentStatus: { not: "CANCELLED" },
          },
        },
        select: { variantId: true, quantity: true, lineTotal: true },
      }),
    ]);

    const soldMap = new Map<string, { qty: number; revenue: bigint }>();
    for (const item of orderItems) {
      const prev = soldMap.get(item.variantId) ?? { qty: 0, revenue: BigInt(0) };
      soldMap.set(item.variantId, {
        qty: prev.qty + item.quantity,
        revenue: prev.revenue + item.lineTotal,
      });
    }

    const rows = variants.map((v) => {
      const stat = soldMap.get(v.id) ?? { qty: 0, revenue: BigInt(0) };
      const reorder = calculateReorderSuggestion({
        soldUnits: stat.qty,
        periodDays,
        currentStock: v.stock,
        minStock: v.minStock,
        leadTimeDays: ctx.shop.leadTimeDays,
        safetyBufferDays: ctx.shop.safetyBufferDays,
      });
      return {
        variantId: v.id,
        sku: v.sku,
        productName: v.product.name,
        variantTitle: v.title,
        unit: v.product.unit,
        currentStock: v.stock,
        minStock: v.minStock,
        soldUnits: stat.qty,
        revenue: stat.revenue.toString(),
        ...reorder,
      };
    });

    rows.sort((a, b) => b.suggestedReorderQty - a.suggestedReorderQty);
    return NextResponse.json({ periodDays, rows });
  } catch (error) {
    return handleApiError(error);
  }
}
