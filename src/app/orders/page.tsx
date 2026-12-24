import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { serializeBigInt } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { OrdersClient } from "@/components/orders/OrdersClient";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const session = await getSession();
  if (!session || session.role !== "SHOP_OWNER" || !session.shopId || !session.shop) {
    redirect("/login");
  }

  const [orders, customers, variants] = await Promise.all([
    db.order.findMany({
      where: { shopId: session.shopId },
      include: {
        customer: { select: { fullName: true, phone: true } },
        items: {
          include: {
            variant: {
              select: { sku: true, title: true, product: { select: { name: true } } },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.customer.findMany({
      where: { shopId: session.shopId },
      select: { id: true, fullName: true, phone: true },
      orderBy: { createdAt: "desc" },
    }),
    db.productVariant.findMany({
      where: { shopId: session.shopId },
      select: {
        id: true,
        sku: true,
        title: true,
        salePrice: true,
        stock: true,
        product: { select: { name: true } },
      },
      orderBy: { sku: "asc" },
    }),
  ]);

  return (
    <AppShell
      shopName={session.shop.name}
      userName={session.fullName}
      planTier={session.shop.planTier}
      active="orders"
    >
      <OrdersClient
        initialOrders={serializeBigInt(
          orders.map((o) => ({ ...o, createdAt: o.createdAt.toISOString() }))
        )}
        customers={customers}
        variants={serializeBigInt(variants)}
      />
    </AppShell>
  );
}
