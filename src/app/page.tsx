import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { calculateFinanceSummary } from "@/lib/domain/finance";
import { AppShell } from "@/components/layout/AppShell";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();

  if (!session) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            سیستم مدیریت یکپارچه فروش برای انواع آنلاین‌شاپ‌ها
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">مدیرفروش</h1>
            <p className="text-sm leading-6 text-slate-600">
              سفارش‌ها، مشتریان، موجودی انبار، پیشنهاد خرید مجدد و سود خالص واقعی فروشگاه خود را
              به‌صورت یکپارچه مدیریت کنید.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              ورود به پنل
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              ساخت فروشگاه رایگان
            </Link>
            <Link
              href="/api/health"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800"
            >
              سلامت سرویس
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (session.role === "SUPER_ADMIN") {
    redirect("/admin");
  }

  if (!session.shopId || !session.shop) {
    redirect("/login");
  }

  const [orders, expenses, variants, customerCount] = await Promise.all([
    db.order.findMany({
      where: { shopId: session.shopId },
      include: {
        customer: { select: { fullName: true } },
        items: {
          include: {
            variant: { select: { product: { select: { name: true } } } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.expense.findMany({ where: { shopId: session.shopId } }),
    db.productVariant.findMany({
      where: { shopId: session.shopId },
      include: { product: { select: { name: true } } },
    }),
    db.customer.count({ where: { shopId: session.shopId } }),
  ]);

  const finance = calculateFinanceSummary(orders, expenses);
  const totalStock = variants.reduce((acc, v) => acc + v.stock, 0);
  const pendingFulfillment = orders.filter(
    (o) => o.fulfillmentStatus === "NEW" || o.fulfillmentStatus === "PREPARING"
  ).length;

  const dailySalesMap = new Map<string, number>();
  const productSalesMap = new Map<string, number>();
  for (const order of orders) {
    if (order.fulfillmentStatus === "CANCELLED") continue;
    const dayKey = order.createdAt.toISOString().slice(5, 10);
    dailySalesMap.set(dayKey, (dailySalesMap.get(dayKey) ?? 0) + Number(order.totalAmount));
    for (const item of order.items) {
      const pName = item.variant.product.name;
      productSalesMap.set(pName, (productSalesMap.get(pName) ?? 0) + item.quantity);
    }
  }

  const salesSeries = Array.from(dailySalesMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, sales]) => ({ date, sales }));

  const topProducts = Array.from(productSalesMap.entries())
    .sort(([, a], [, b]) => b - a)
    .slice(0, 6)
    .map(([name, sold]) => ({ name, sold }));

  const financeBreakdown = [
    { name: "فروش", amount: Number(finance.grossRevenue) },
    { name: "COGS", amount: Number(finance.cogs) },
    { name: "هزینه‌ها", amount: Number(finance.totalExpenses) },
    { name: "سود خالص", amount: Number(finance.netProfit) },
  ];

  const recentOrders = orders.slice(0, 6).map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customer.fullName,
    totalAmount: o.totalAmount.toString(),
    fulfillmentStatus: o.fulfillmentStatus,
  }));

  const lowStockItems = variants
    .filter((v) => v.stock <= v.minStock)
    .slice(0, 6)
    .map((v) => ({
      id: v.id,
      sku: v.sku,
      productName: v.product.name,
      stock: v.stock,
      minStock: v.minStock,
    }));

  return (
    <AppShell
      shopName={session.shop.name}
      userName={session.fullName}
      planTier={session.shop.planTier}
      active="home"
    >
      <DashboardClient
        stats={{
          grossRevenue: finance.grossRevenue.toString(),
          netProfit: finance.netProfit.toString(),
          orderCount: finance.validOrderCount,
          customerCount,
          totalStock,
          pendingFulfillment,
        }}
        salesSeries={salesSeries}
        financeBreakdown={financeBreakdown}
        topProducts={topProducts}
        recentOrders={recentOrders}
        lowStockItems={lowStockItems}
      />
    </AppShell>
  );
}
