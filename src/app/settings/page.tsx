import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getMonthStartDate } from "@/lib/services/orders";
import { AppShell } from "@/components/layout/AppShell";
import { SettingsClient } from "@/components/settings/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getSession();
  if (!session || session.role !== "SHOP_OWNER" || !session.shopId || !session.shop) {
    redirect("/login");
  }

  const [productsCount, monthOrdersCount, variants, events, payments] = await Promise.all([
    db.product.count({ where: { shopId: session.shopId } }),
    db.order.count({
      where: { shopId: session.shopId, createdAt: { gte: getMonthStartDate() } },
    }),
    db.productVariant.findMany({
      where: { shopId: session.shopId },
      select: { sku: true, title: true, product: { select: { name: true } } },
      take: 50,
    }),
    db.webhookEvent.findMany({
      where: { shopId: session.shopId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.subscriptionPayment.findMany({
      where: { shopId: session.shopId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return (
    <AppShell
      shopName={session.shop.name}
      userName={session.fullName}
      planTier={session.shop.planTier}
      active="settings"
    >
      <SettingsClient
        shop={session.shop}
        usage={{ productsCount, monthOrdersCount }}
        paymentLinkUrl={process.env.PAYMENT_LINK_URL ?? ""}
        variants={variants.map((v) => ({
          sku: v.sku,
          title: v.title,
          productName: v.product.name,
        }))}
        initialEvents={events.map((e) => ({
          id: e.id,
          source: e.source,
          externalEventId: e.externalEventId,
          status: e.status,
          errorMessage: e.errorMessage,
          createdAt: e.createdAt.toISOString(),
        }))}
        initialPayments={payments.map((p) => ({
          id: p.id,
          requestedPlan: p.requestedPlan,
          amount: p.amount.toString(),
          paymentReference: p.paymentReference,
          status: p.status,
          createdAt: p.createdAt.toISOString(),
        }))}
      />
    </AppShell>
  );
}
