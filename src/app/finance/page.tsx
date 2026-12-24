import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { serializeBigInt } from "@/lib/format";
import { calculateFinanceSummary } from "@/lib/domain/finance";
import { AppShell } from "@/components/layout/AppShell";
import { FinanceClient } from "@/components/finance/FinanceClient";

export const dynamic = "force-dynamic";

export default async function FinancePage() {
  const session = await getSession();
  if (!session || session.role !== "SHOP_OWNER" || !session.shopId || !session.shop) {
    redirect("/login");
  }

  const [orders, expenses] = await Promise.all([
    db.order.findMany({
      where: { shopId: session.shopId },
      include: {
        customer: { select: { fullName: true } },
        items: { select: { quantity: true, unitCostPriceSnapshot: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.expense.findMany({
      where: { shopId: session.shopId },
      orderBy: { incurredAt: "desc" },
    }),
  ]);

  const summary = calculateFinanceSummary(orders, expenses);
  const receivables = orders
    .filter((o) => o.fulfillmentStatus !== "CANCELLED" && o.totalAmount > o.paidAmount)
    .map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      totalAmount: o.totalAmount.toString(),
      paidAmount: o.paidAmount.toString(),
      customer: { fullName: o.customer.fullName },
    }));

  return (
    <AppShell
      shopName={session.shop.name}
      userName={session.fullName}
      planTier={session.shop.planTier}
      active="finance"
    >
      <FinanceClient
        initialSummary={serializeBigInt(summary)}
        initialExpenses={serializeBigInt(
          expenses.map((e) => ({ ...e, incurredAt: e.incurredAt.toISOString() }))
        )}
        initialReceivables={receivables}
      />
    </AppShell>
  );
}
