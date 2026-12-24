import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { calculateReorderSuggestion } from "@/lib/domain/reorder";
import { AppShell } from "@/components/layout/AppShell";
import { AnalyticsClient } from "@/components/analytics/AnalyticsClient";

export const dynamic = "force-dynamic";

function getSinceDate(periodDays: number): Date {
  return new Date(new Date().getTime() - periodDays * 86400000);
}

export default async function AnalyticsPage() {
  const session = await getSession();
  if (!session || session.role !== "SHOP_OWNER" || !session.shopId || !session.shop) {
    redirect("/login");
  }

  const periodDays = 30;
  const since = getSinceDate(periodDays);
  const [variants, orderItems] = await Promise.all([
    db.productVariant.findMany({
      where: { shopId: session.shopId },
      include: { product: { select: { name: true, unit: true } } },
    }),
    db.orderItem.findMany({
      where: {
        shopId: session.shopId,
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

  const rows = variants
    .map((v) => {
      const stat = soldMap.get(v.id) ?? { qty: 0, revenue: BigInt(0) };
      const reorder = calculateReorderSuggestion({
        soldUnits: stat.qty,
        periodDays,
        currentStock: v.stock,
        minStock: v.minStock,
        leadTimeDays: session.shop!.leadTimeDays,
        safetyBufferDays: session.shop!.safetyBufferDays,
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
    })
    .sort((a, b) => b.suggestedReorderQty - a.suggestedReorderQty);

  return (
    <AppShell
      shopName={session.shop.name}
      userName={session.fullName}
      planTier={session.shop.planTier}
      active="analytics"
    >
      <AnalyticsClient initialDays={periodDays} initialRows={rows} />
    </AppShell>
  );
}
