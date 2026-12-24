"use client";

import { useState } from "react";
import { formatNumber, formatToman } from "@/lib/format";

interface SettingsProps {
  shop: {
    name: string;
    businessType: string | null;
    planTier: string;
    maxProducts: number;
    maxMonthlyOrders: number;
    leadTimeDays: number;
    safetyBufferDays: number;
    webhookTokenPrefix: string | null;
  };
  usage: {
    productsCount: number;
    monthOrdersCount: number;
  };
  paymentLinkUrl: string;
  variants: Array<{ sku: string; title: string; productName: string }>;
  initialEvents: Array<{
    id: string;
    source: string;
    externalEventId: string;
    status: string;
    errorMessage: string | null;
    createdAt: string;
  }>;
  initialPayments: Array<{
    id: string;
    requestedPlan: string;
    amount: string;
    paymentReference: string;
    status: string;
    createdAt: string;
  }>;
}

export function SettingsClient({
  shop,
  usage,
  paymentLinkUrl,
  variants,
  initialEvents,
  initialPayments,
}: SettingsProps) {
  const [name, setName] = useState(shop.name);
  const [businessType, setBusinessType] = useState(shop.businessType ?? "");
  const [leadTimeDays, setLeadTimeDays] = useState(String(shop.leadTimeDays));
  const [safetyBufferDays, setSafetyBufferDays] = useState(String(shop.safetyBufferDays));
  const [tokenPrefix, setTokenPrefix] = useState(shop.webhookTokenPrefix);
  const [newRawToken, setNewRawToken] = useState<string | null>(null);
  const [simSource, setSimSource] = useState("WEB");
  const [simSku, setSimSku] = useState(variants[0]?.sku ?? "");
  const [simQty, setSimQty] = useState("1");
  const [simEventId, setSimEventId] = useState("");
  const [subAmount, setSubAmount] = useState("290000");
  const [subRef, setSubRef] = useState("");
  const [payments, setPayments] = useState(initialPayments);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        businessType: businessType || null,
        leadTimeDays: Number(leadTimeDays),
        safetyBufferDays: Number(safetyBufferDays),
      }),
    });
    if (!res.ok) {
      setError("خطا در ذخیره تنظیمات.");
      return;
    }
    setNotice("تنظیمات فروشگاه ذخیره شد.");
  }

  async function handleGenerateToken() {
    setError(null);
    const res = await fetch("/api/settings/webhook-token", { method: "POST" });
    const data = (await res.json().catch(() => null)) as {
      rawToken?: string;
      tokenPrefix?: string;
      error?: string;
    } | null;
    if (!res.ok || !data?.rawToken) {
      setError(data?.error ?? "خطا در تولید توکن.");
      return;
    }
    setNewRawToken(data.rawToken);
    setTokenPrefix(data.tokenPrefix ?? null);
    setNotice("توکن جدید ساخته شد؛ همین الان آن را کپی کنید (فقط یک‌بار نمایش داده می‌شود).");
  }

  async function handleSimulateWebhook(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/settings/webhook-simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: simSource,
        sku: simSku,
        quantity: Number(simQty || 1),
        externalEventId: simEventId.trim() || undefined,
      }),
    });
    const data = (await res.json().catch(() => null)) as {
      error?: string;
      orderNumber?: string;
      duplicate?: boolean;
      message?: string;
    } | null;
    if (!res.ok) {
      setError(data?.error ?? "خطا در شبیه‌سازی وب‌هوک.");
      return;
    }
    setNotice(
      data?.duplicate
        ? (data.message ?? "رویداد تکراری بود.")
        : `سفارش وب‌هوک با شماره ${data?.orderNumber} ثبت شد.`
    );
  }

  async function handleSubmitSubscription(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: Number(subAmount || 0),
        paymentReference: subRef,
      }),
    });
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) {
      setError(data?.error ?? "خطا در ثبت درخواست ارتقا.");
      return;
    }
    setSubRef("");
    setNotice("درخواست ارتقا به پلن PRO ثبت شد و در صف بررسی مدیر کل قرار گرفت.");
    const listRes = await fetch("/api/subscriptions");
    if (listRes.ok) {
      const listData = (await listRes.json()) as { payments: typeof payments };
      setPayments(listData.payments);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          {notice}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h1 className="text-lg font-bold text-slate-900">تنظیمات فروشگاه و پارامترهای Reorder</h1>
        <form onSubmit={handleSaveSettings} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">نام فروشگاه</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">صنف / نوع کسب‌وکار</label>
            <input
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">زمان تأمین (روز)</label>
            <input
              type="number"
              min={1}
              value={leadTimeDays}
              onChange={(e) => setLeadTimeDays(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">حاشیه امنیت (روز)</label>
            <input
              type="number"
              min={1}
              value={safetyBufferDays}
              onChange={(e) => setSafetyBufferDays(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-medium text-white cursor-pointer"
            >
              ذخیره تنظیمات
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">پلن اشتراک و سهمیه مصرف</h2>
            <p className="text-xs text-slate-500">
              پلن فعلی: <strong>{shop.planTier}</strong> • محصولات:{" "}
              {formatNumber(usage.productsCount)} / {formatNumber(shop.maxProducts)} • سفارش ماه جاری:{" "}
              {formatNumber(usage.monthOrdersCount)} / {formatNumber(shop.maxMonthlyOrders)}
            </p>
          </div>
          {paymentLinkUrl && (
            <a
              href={paymentLinkUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white"
            >
              لینک پرداخت واسط
            </a>
          )}
        </div>

        {shop.planTier === "FREE" && (
          <form onSubmit={handleSubmitSubscription} className="grid gap-3 sm:grid-cols-3">
            <input
              type="number"
              value={subAmount}
              onChange={(e) => setSubAmount(e.target.value)}
              placeholder="مبلغ پرداختی (تومان)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              value={subRef}
              onChange={(e) => setSubRef(e.target.value)}
              placeholder="شماره پیگیری کارت‌به‌کارت یا رسید"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-medium text-white cursor-pointer"
            >
              ثبت درخواست ارتقا به PRO
            </button>
          </form>
        )}

        {payments.length > 0 && (
          <div className="text-xs text-slate-600 space-y-1">
            {payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between border-t border-slate-100 pt-2">
                <span>
                  درخواست {p.requestedPlan} • {formatToman(p.amount)} • کد پیگیری: {p.paymentReference}
                </span>
                <span className="font-semibold">{p.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              یکپارچه‌سازی Webhook Adapter و شبیه‌ساز دریافت سفارش
            </h2>
            <p className="text-xs text-slate-500">
              اندپوینت‌ها: <code dir="ltr">POST /api/integrations/webhook</code> و{" "}
              <code dir="ltr">GET /api/inventory?sku=...</code>
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateToken}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            {tokenPrefix ? "تولید مجدد توکن وب‌هوک" : "تولید توکن وب‌هوک"}
          </button>
        </div>

        {tokenPrefix && (
          <div className="text-xs text-slate-600">
            پیشوند توکن فعال: <code dir="ltr" className="font-mono font-semibold">{tokenPrefix}...</code>
          </div>
        )}
        {newRawToken && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-mono break-all" dir="ltr">
            {newRawToken}
          </div>
        )}

        <form onSubmit={handleSimulateWebhook} className="grid gap-3 sm:grid-cols-5">
          <select
            value={simSource}
            onChange={(e) => setSimSource(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="WEB">سایت فروش (WEB)</option>
            <option value="INSTAGRAM">اینستاگرام</option>
            <option value="WHATSAPP">واتساپ</option>
            <option value="TELEGRAM">تلگرام</option>
          </select>
          <select
            value={simSku}
            onChange={(e) => setSimSku(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {variants.map((v) => (
              <option key={v.sku} value={v.sku}>
                {v.productName} ({v.sku})
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            value={simQty}
            onChange={(e) => setSimQty(e.target.value)}
            placeholder="تعداد"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={simEventId}
            onChange={(e) => setSimEventId(e.target.value)}
            dir="ltr"
            placeholder="externalEventId (اختیاری)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={!simSku}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white cursor-pointer"
          >
            ارسال سفارش شبیه‌سازی
          </button>
        </form>

        {initialEvents.length > 0 && (
          <div className="overflow-x-auto pt-2">
            <table className="w-full min-w-[520px] text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">کانال</th>
                  <th className="py-2">شناسه رویداد</th>
                  <th className="py-2">وضعیت</th>
                  <th className="py-2">پیام خطا</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {initialEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2">{ev.source}</td>
                    <td className="py-2 font-mono">{ev.externalEventId}</td>
                    <td className="py-2 font-semibold">{ev.status}</td>
                    <td className="py-2 text-rose-600">{ev.errorMessage ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
