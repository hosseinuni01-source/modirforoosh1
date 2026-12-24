import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { AdminClient } from "@/components/admin/AdminClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (session.role !== "SUPER_ADMIN") {
    redirect("/");
  }

  const [shops, totalUsers, totalOrders, payments, failedWebhooks] = await Promise.all([
    db.shop.findMany({
      include: { _count: { select: { products: true, orders: true, users: true } } },
      orderBy: { createdAt: "desc" },
    }),
    db.user.count(),
    db.order.count(),
    db.subscriptionPayment.findMany({
      include: { shop: { select: { name: true } } },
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

  return (
    <AdminClient
      adminName={session.fullName}
      initialData={{
        stats: { totalShops: shops.length, totalUsers, totalOrders },
        shops: shops.map((s) => ({
          id: s.id,
          name: s.name,
          businessType: s.businessType,
          planTier: s.planTier,
          status: s.status,
          _count: s._count,
        })),
        payments: payments.map((p) => ({
          id: p.id,
          requestedPlan: p.requestedPlan,
          amount: p.amount.toString(),
          paymentReference: p.paymentReference,
          status: p.status,
          shop: { name: p.shop.name },
        })),
        failedWebhooks: failedWebhooks.map((w) => ({
          id: w.id,
          source: w.source,
          externalEventId: w.externalEventId,
          errorMessage: w.errorMessage,
          shop: { name: w.shop.name },
        })),
      }}
    />
  );
}
