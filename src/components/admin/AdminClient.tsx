"use client";

import { useState } from "react";
import { formatNumber, formatToman } from "@/lib/format";
import { LogoutButton } from "@/components/auth/LogoutButton";

interface AdminProps {
  adminName: string;
  initialData: {
    stats: { totalShops: number; totalUsers: number; totalOrders: number };
    shops: Array<{
      id: string;
      name: string;
      businessType: string | null;
      planTier: "FREE" | "PRO";
      status: "ACTIVE" | "SUSPENDED";
      _count: { products: number; orders: number; users: number };
    }>;
    payments: Array<{
      id: string;
      requestedPlan: string;
      amount: string;
      paymentReference: string;
      status: string;
      shop: { name: string };
    }>;
    failedWebhooks: Array<{
      id: string;
      source: string;
      externalEventId: string;
      errorMessage: string | null;
      shop: { name: string };
    }>;
  };
}

export function AdminClient({ adminName, initialData }: AdminProps) {
  const [data, setData] = useState(initialData);
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/admin/overview");
    if (res.ok) {
      const json = (await res.json()) as AdminProps["initialData"];
      setData(json);
    }
  }

  async function updateShop(id: string, patch: { status?: string; planTier?: string }) {
    const res = await fetch(`/api/admin/shops/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setNotice("وضعیت فروشگاه به‌روزرسانی شد.");
      await refresh();
    }
  }

  async function reviewPayment(id: string, decision: "APPROVED" | "REJECTED") {
    const res = await fetch(`/api/admin/subscriptions/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      setNotice(
        decision === "APPROVED"
          ? "پرداخت تایید شد و پلن فروشگاه به PRO ارتقا یافت."
          : "درخواست پرداخت رد شد."
      );
      await refresh();
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="text-lg font-bold text-slate-900">مدیرفروش</span>
            <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs text-white">
              پنل مدیریت کل
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">{adminName}</span>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
            {notice}
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs text-slate-500">تعداد کل فروشگاه‌ها</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {formatNumber(data.stats.totalShops)}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs text-slate-500">تعداد کل کاربران</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {formatNumber(data.stats.totalUsers)}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs text-slate-500">کل سفارش‌های ثبت‌شده</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {formatNumber(data.stats.totalOrders)}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
          <h2 className="mb-4 text-base font-bold text-slate-900">صف تایید پرداخت‌های اشتراک</h2>
          {data.payments.length === 0 ? (
            <p className="text-sm text-slate-500">درخواستی ثبت نشده است.</p>
          ) : (
            <table className="w-full min-w-[640px] text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2">فروشگاه</th>
                  <th className="py-2">مبلغ</th>
                  <th className="py-2">شماره پیگیری</th>
                  <th className="py-2">وضعیت</th>
                  <th className="py-2">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 font-medium">{p.shop.name}</td>
                    <td className="py-2.5">{formatToman(p.amount)}</td>
                    <td className="py-2.5 font-mono text-xs">{p.paymentReference}</td>
                    <td className="py-2.5 text-xs font-semibold">{p.status}</td>
                    <td className="py-2.5 flex gap-2">
                      {p.status === "PENDING" && (
                        <>
                          <button
                            type="button"
                            onClick={() => reviewPayment(p.id, "APPROVED")}
                            className="rounded-lg bg-emerald-700 px-3 py-1 text-xs text-white cursor-pointer"
                          >
                            تایید و ارتقا به PRO
                          </button>
                          <button
                            type="button"
                            onClick={() => reviewPayment(p.id, "REJECTED")}
                            className="rounded-lg border border-rose-300 px-3 py-1 text-xs text-rose-700 cursor-pointer"
                          >
                            رد
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
          <h2 className="mb-4 text-base font-bold text-slate-900">مدیریت فروشگاه‌ها</h2>
          <table className="w-full min-w-[680px] text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2">نام فروشگاه</th>
                <th className="py-2">صنف</th>
                <th className="py-2">محصول / سفارش</th>
                <th className="py-2">پلن</th>
                <th className="py-2">وضعیت</th>
                <th className="py-2">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.shops.map((shop) => (
                <tr key={shop.id}>
                  <td className="py-2.5 font-medium text-slate-900">{shop.name}</td>
                  <td className="py-2.5 text-slate-600">{shop.businessType ?? "—"}</td>
                  <td className="py-2.5 text-xs text-slate-600">
                    {formatNumber(shop._count.products)} / {formatNumber(shop._count.orders)}
                  </td>
                  <td className="py-2.5 text-xs font-semibold">{shop.planTier}</td>
                  <td className="py-2.5 text-xs">{shop.status}</td>
                  <td className="py-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateShop(shop.id, {
                          planTier: shop.planTier === "FREE" ? "PRO" : "FREE",
                        })
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs cursor-pointer"
                    >
                      تغییر به {shop.planTier === "FREE" ? "PRO" : "FREE"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateShop(shop.id, {
                          status: shop.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                        })
                      }
                      className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs text-rose-700 cursor-pointer"
                    >
                      {shop.status === "ACTIVE" ? "مسدود کردن" : "فعال‌سازی"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {data.failedWebhooks.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
            <h2 className="mb-3 text-base font-bold text-slate-900">وب‌هوک‌های خطادار اخیر</h2>
            <table className="w-full min-w-[520px] text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">فروشگاه</th>
                  <th className="py-2">کانال</th>
                  <th className="py-2">شناسه رویداد</th>
                  <th className="py-2">خطا</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.failedWebhooks.map((w) => (
                  <tr key={w.id}>
                    <td className="py-2">{w.shop.name}</td>
                    <td className="py-2">{w.source}</td>
                    <td className="py-2 font-mono">{w.externalEventId}</td>
                    <td className="py-2 text-rose-600">{w.errorMessage ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </main>
    </div>
  );
}
