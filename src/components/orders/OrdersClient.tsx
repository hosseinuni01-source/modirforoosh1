"use client";

import { useState } from "react";
import Link from "next/link";
import { formatNumber, formatToman } from "@/lib/format";

interface CustomerOption {
  id: string;
  fullName: string;
  phone: string | null;
}

interface VariantOption {
  id: string;
  sku: string;
  title: string;
  salePrice: string;
  stock: number;
  product: { name: string };
}

interface OrderRecord {
  id: string;
  orderNumber: string;
  channel: string;
  paymentStatus: string;
  paidAmount: string;
  fulfillmentStatus: string;
  totalAmount: string;
  createdAt: string;
  customer: { fullName: string; phone: string | null };
  items: Array<{
    id: string;
    quantity: number;
    lineTotal: string;
    variant: { sku: string; title: string; product: { name: string } };
  }>;
}

const CHANNEL_LABELS: Record<string, string> = {
  INSTAGRAM: "اینستاگرام",
  WHATSAPP: "واتساپ",
  TELEGRAM: "تلگرام",
  WEB: "سایت فروش",
  MANUAL: "ثبت دستی",
};

const PAYMENT_LABELS: Record<string, string> = {
  UNPAID: "پرداخت‌نشده",
  PARTIAL: "پرداخت جزئی",
  PAID: "پرداخت‌شده",
  REFUNDED: "عودت‌داده‌شده",
};

const FULFILLMENT_LABELS: Record<string, string> = {
  NEW: "جدید",
  PREPARING: "در حال آماده‌سازی",
  SHIPPED: "ارسال‌شده",
  DELIVERED: "تحویل‌شده",
  CANCELLED: "لغوشده",
};

export function OrdersClient({
  initialOrders,
  customers,
  variants,
}: {
  initialOrders: OrderRecord[];
  customers: CustomerOption[];
  variants: VariantOption[];
}) {
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [channel, setChannel] = useState("INSTAGRAM");
  const [paymentStatus, setPaymentStatus] = useState("PAID");
  const [shippingFee, setShippingFee] = useState("0");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [lines, setLines] = useState<Array<{ variantId: string; quantity: number }>>([
    { variantId: variants[0]?.id ?? "", quantity: 1 },
  ]);
  const [filterChannel, setFilterChannel] = useState("ALL");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [upgradeRequired, setUpgradeRequired] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function refreshOrders() {
    const res = await fetch("/api/orders");
    if (res.ok) {
      const data = (await res.json()) as { orders: OrderRecord[] };
      setOrders(data.orders);
    }
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setUpgradeRequired(false);
    setNotice(null);
    setLoading(true);
    try {
      const payload = {
        customerId: newCustomerName.trim() ? undefined : customerId || undefined,
        newCustomer: newCustomerName.trim()
          ? { fullName: newCustomerName.trim(), phone: newCustomerPhone.trim() || undefined }
          : undefined,
        channel,
        paymentStatus,
        shippingFee: Number(shippingFee || 0),
        discountAmount: Number(discountAmount || 0),
        items: lines.filter((l) => l.variantId && l.quantity > 0),
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        upgradeRequired?: boolean;
      } | null;

      if (!res.ok) {
        setError(data?.error ?? "خطا در ثبت سفارش.");
        setUpgradeRequired(Boolean(data?.upgradeRequired));
        return;
      }

      setNewCustomerName("");
      setNewCustomerPhone("");
      setDiscountAmount("0");
      setLines([{ variantId: variants[0]?.id ?? "", quantity: 1 }]);
      setNotice("سفارش با موفقیت ثبت شد و موجودی به‌صورت اتمیک کسر گردید.");
      await refreshOrders();
    } finally {
      setLoading(false);
    }
  }

  async function handleStatusChange(
    orderId: string,
    patch: { fulfillmentStatus?: string; paymentStatus?: string }
  ) {
    setError(null);
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) {
      setError(data?.error ?? "خطا در به‌روزرسانی وضعیت سفارش.");
      return;
    }
    await refreshOrders();
  }

  const filteredOrders = orders.filter((o) => {
    if (filterChannel !== "ALL" && o.channel !== filterChannel) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customer.fullName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-slate-900">ثبت سریع سفارش چندقلمی</h1>
            <p className="text-xs text-slate-500">
              قیمت خرید و فروش در لحظه ثبت اسنپ‌شات شده و موجودی به‌صورت اتمیک کسر می‌شود.
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            {upgradeRequired && (
              <Link
                href="/settings"
                className="rounded-lg bg-rose-700 px-3 py-1 text-xs font-medium text-white hover:bg-rose-800"
              >
                ارتقا به پلن PRO
              </Link>
            )}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
            {notice}
          </div>
        )}

        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">مشتری موجود</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">انتخاب کنید...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} {c.phone ? `(${c.phone})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">یا مشتری جدید (نام)</label>
              <input
                value={newCustomerName}
                onChange={(e) => setNewCustomerName(e.target.value)}
                placeholder="در صورت خالی بودن از لیست بالا استفاده می‌شود"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">شماره تماس مشتری جدید</label>
              <input
                value={newCustomerPhone}
                onChange={(e) => setNewCustomerPhone(e.target.value)}
                dir="ltr"
                placeholder="0912..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">کانال فروش</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-sm"
                >
                  {Object.entries(CHANNEL_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">وضعیت پرداخت</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-sm"
                >
                  {Object.entries(PAYMENT_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">اقلام سفارش</span>
              <button
                type="button"
                onClick={() =>
                  setLines((prev) => [...prev, { variantId: variants[0]?.id ?? "", quantity: 1 }])
                }
                className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 cursor-pointer"
              >
                + افزودن قلم
              </button>
            </div>
            {lines.map((line, idx) => (
              <div key={idx} className="flex flex-wrap gap-2">
                <select
                  value={line.variantId}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, variantId: e.target.value } : l))
                    )
                  }
                  className="flex-1 min-w-[220px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                >
                  {variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.product.name} - {v.title} ({v.sku}) | موجودی: {v.stock} |{" "}
                      {formatToman(v.salePrice)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={line.quantity}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((l, i) =>
                        i === idx ? { ...l, quantity: Number(e.target.value || 1) } : l
                      )
                    )
                  }
                  className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                />
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs text-rose-600 cursor-pointer"
                  >
                    حذف
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">هزینه ارسال (تومان)</label>
                <input
                  type="number"
                  min={0}
                  value={shippingFee}
                  onChange={(e) => setShippingFee(e.target.value)}
                  className="w-36 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">تخفیف (تومان)</label>
                <input
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="w-36 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading || variants.length === 0}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {loading ? "در حال ثبت..." : "ثبت سفارش"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">
            سفارش‌ها ({formatNumber(filteredOrders.length)})
          </h2>
          <div className="flex flex-wrap gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جست‌وجوی شماره سفارش یا مشتری..."
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs sm:text-sm"
            />
            <select
              value={filterChannel}
              onChange={(e) => setFilterChannel(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm"
            >
              <option value="ALL">همه کانال‌ها</option>
              {Object.entries(CHANNEL_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <table className="w-full min-w-[780px] text-right text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500">
              <th className="py-2">شماره</th>
              <th className="py-2">مشتری</th>
              <th className="py-2">کانال</th>
              <th className="py-2">اقلام</th>
              <th className="py-2">مبلغ کل</th>
              <th className="py-2">پرداخت</th>
              <th className="py-2">وضعیت ارسال</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredOrders.map((order) => (
              <tr key={order.id}>
                <td className="py-3 font-mono text-xs font-semibold text-slate-800">
                  {order.orderNumber}
                </td>
                <td className="py-3 text-slate-800">{order.customer.fullName}</td>
                <td className="py-3 text-xs text-slate-600">
                  {CHANNEL_LABELS[order.channel] ?? order.channel}
                </td>
                <td className="py-3 text-xs text-slate-600">
                  {order.items
                    .map((i) => `${i.variant.product.name} × ${i.quantity}`)
                    .join("، ")}
                </td>
                <td className="py-3 font-medium text-slate-900">
                  {formatToman(order.totalAmount)}
                </td>
                <td className="py-3">
                  <select
                    value={order.paymentStatus}
                    onChange={(e) =>
                      handleStatusChange(order.id, { paymentStatus: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    {Object.entries(PAYMENT_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-3">
                  <select
                    value={order.fulfillmentStatus}
                    disabled={order.fulfillmentStatus === "CANCELLED"}
                    onChange={(e) =>
                      handleStatusChange(order.id, { fulfillmentStatus: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs disabled:bg-slate-100"
                  >
                    {Object.entries(FULFILLMENT_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
