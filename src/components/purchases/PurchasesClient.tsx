"use client";

import { useState } from "react";
import { formatNumber, formatToman } from "@/lib/format";

interface SupplierOption {
  id: string;
  name: string;
}

interface VariantOption {
  id: string;
  sku: string;
  title: string;
  buyPrice: string;
  product: { name: string };
}

interface PurchaseRecord {
  id: string;
  status: string;
  extraCost: string;
  totalCost: string;
  createdAt: string;
  supplier: { name: string };
  items: Array<{
    id: string;
    quantity: number;
    unitCost: string;
    variant: { sku: string; product: { name: string } };
  }>;
}

export function PurchasesClient({
  initialPurchases,
  suppliers,
  variants,
}: {
  initialPurchases: PurchaseRecord[];
  suppliers: SupplierOption[];
  variants: VariantOption[];
}) {
  const [purchases, setPurchases] = useState<PurchaseRecord[]>(initialPurchases);
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const [variantId, setVariantId] = useState(variants[0]?.id ?? "");
  const [quantity, setQuantity] = useState("10");
  const [unitCost, setUnitCost] = useState(variants[0]?.buyPrice ?? "0");
  const [extraCost, setExtraCost] = useState("0");
  const [receiveNow, setReceiveNow] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/purchases");
    if (res.ok) {
      const data = (await res.json()) as { purchaseOrders: PurchaseRecord[] };
      setPurchases(data.purchaseOrders);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplierId,
        extraCost: Number(extraCost || 0),
        receiveNow,
        items: [
          {
            variantId,
            quantity: Number(quantity || 1),
            unitCost: Number(unitCost || 0),
          },
        ],
      }),
    });
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) {
      setError(data?.error ?? "خطا در ثبت فاکتور خرید.");
      return;
    }
    setNotice(
      receiveNow
        ? "فاکتور خرید ثبت و موجودی با میانگین موزون قیمت خرید به‌روزرسانی شد."
        : "پیش‌نویس فاکتور خرید ثبت شد."
    );
    await refresh();
  }

  async function handleReceive(id: string) {
    setError(null);
    const res = await fetch(`/api/purchases/${id}/receive`, { method: "POST" });
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) {
      setError(data?.error ?? "خطا در تایید ورود به انبار.");
      return;
    }
    setNotice("موجودی فاکتور وارد انبار شد.");
    await refresh();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h1 className="text-lg font-bold text-slate-900">ثبت خرید از تأمین‌کننده</h1>
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700">
            {notice}
          </div>
        )}
        <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-5">
          <select
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={variantId}
            onChange={(e) => {
              setVariantId(e.target.value);
              const found = variants.find((v) => v.id === e.target.value);
              if (found) setUnitCost(found.buyPrice);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.product.name} ({v.sku})
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="تعداد"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            value={unitCost}
            onChange={(e) => setUnitCost(e.target.value)}
            placeholder="قیمت خرید واحد (تومان)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            value={extraCost}
            onChange={(e) => setExtraCost(e.target.value)}
            placeholder="هزینه جانبی حمل (تومان)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="md:col-span-5 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={receiveNow}
                onChange={(e) => setReceiveNow(e.target.checked)}
              />
              ورود فوری به انبار و به‌روزرسانی قیمت خرید (میانگین موزون)
            </label>
            <button
              type="submit"
              disabled={!supplierId || !variantId}
              className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              ثبت فاکتور خرید
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          فاکتورهای خرید ({formatNumber(purchases.length)})
        </h2>
        <table className="w-full min-w-[640px] text-right text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500">
              <th className="py-2">تأمین‌کننده</th>
              <th className="py-2">اقلام</th>
              <th className="py-2">جمع کل</th>
              <th className="py-2">وضعیت</th>
              <th className="py-2">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {purchases.map((po) => (
              <tr key={po.id}>
                <td className="py-2.5 font-medium text-slate-900">{po.supplier.name}</td>
                <td className="py-2.5 text-xs text-slate-600">
                  {po.items.map((i) => `${i.variant.product.name} × ${i.quantity}`).join("، ")}
                </td>
                <td className="py-2.5 font-medium text-slate-900">
                  {formatToman(po.totalCost)}
                </td>
                <td className="py-2.5 text-xs">
                  {po.status === "RECEIVED" ? "وارد انبار شده" : "پیش‌نویس"}
                </td>
                <td className="py-2.5">
                  {po.status === "DRAFT" && (
                    <button
                      type="button"
                      onClick={() => handleReceive(po.id)}
                      className="rounded-lg bg-emerald-700 px-3 py-1 text-xs text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      تایید ورود به انبار
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
