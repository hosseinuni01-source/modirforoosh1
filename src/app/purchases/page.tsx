import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { serializeBigInt } from "@/lib/format";
import { AppShell } from "@/components/layout/AppShell";
import { PurchasesClient } from "@/components/purchases/PurchasesClient";

export const dynamic = "force-dynamic";

export default async function PurchasesPage() {
  const session = await getSession();
  if (!session || session.role !== "SHOP_OWNER" || !session.shopId || !session.shop) {
    redirect("/login");
  }

  const [purchases, suppliers, variants] = await Promise.all([
    db.purchaseOrder.findMany({
      where: { shopId: session.shopId },
      include: {
        supplier: { select: { name: true } },
        items: {
          include: {
            variant: { select: { sku: true, product: { select: { name: true } } } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.supplier.findMany({
      where: { shopId: session.shopId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.productVariant.findMany({
      where: { shopId: session.shopId },
      select: {
        id: true,
        sku: true,
        title: true,
        buyPrice: true,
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
      active="purchases"
    >
      <PurchasesClient
        initialPurchases={serializeBigInt(
          purchases.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }))
        )}
        suppliers={suppliers}
        variants={serializeBigInt(variants)}
      />
    </AppShell>
  );
}
