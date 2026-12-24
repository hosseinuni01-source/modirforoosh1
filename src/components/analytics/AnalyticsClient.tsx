"use client";

import { useState } from "react";
import Link from "next/link";
import { formatNumber, formatToman } from "@/lib/format";

interface AnalyticsRow {
  variantId: string;
  sku: string;
  productName: string;
  variantTitle: string;
  unit: string;
  currentStock: number;
  minStock: number;
  soldUnits: number;
  revenue: string;
  salesVelocityPerDay: number;
  daysOfStockLeft: number | null;
  targetStock: number;
  suggestedReorderQty: number;
  needsReorder: boolean;
  explanationFa: string;
}

export function AnalyticsClient({
  initialDays,
  initialRows,
}: {
  initialDays: number;
  initialRows: AnalyticsRow[];
}) {
  const [days, setDays] = useState(initialDays);
  const [rows, setRows] = useState(initialRows);
  const [loading, setLoading] = useState(false);

  async function handlePeriodChange(nextDays: number) {
    setDays(nextDays);
    setLoading(true);
    try {
      const res = await fetch(`/api/analytics?days=${nextDays}`);
      if (res.ok) {
        const data = (await res.json()) as { rows: AnalyticsRow[] };
        setRows(data.rows);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              تحلیل سرعت فروش و پیشنهاد خرید مجدد (Reorder)
            </h1>
            <p className="text-xs text-slate-500">
              محاسبه شفاف بر پایه سرعت فروش بازه انتخابی و زمان تأمین + حاشیه امنیت فروشگاه
            </p>
          </div>
          <div className="flex gap-2">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handlePeriodChange(d)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                  days === d
                    ? "bg-slate-900 text-white"
                    : "border border-slate-300 bg-white text-slate-700"
                }`}
              >
                {d} روز اخیر
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="py-6 text-center text-sm text-slate-500">در حال محاسبه...</p>
        ) : (
          <table className="w-full min-w-[780px] text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2">کالا / SKU</th>
                <th className="py-2">فروش بازه</th>
                <th className="py-2">موجودی فعلی</th>
                <th className="py-2">روز باقی‌مانده</th>
                <th className="py-2">پیشنهاد خرید</th>
                <th className="py-2">توضیح محاسبه</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.variantId}>
                  <td className="py-3">
                    <div className="font-medium text-slate-900">
                      {row.productName} ({row.variantTitle})
                    </div>
                    <div className="font-mono text-xs text-slate-400">
                      {row.sku} • {formatToman(row.revenue)}
                    </div>
                  </td>
                  <td className="py-3">{formatNumber(row.soldUnits)}</td>
                  <td className="py-3">{formatNumber(row.currentStock)}</td>
                  <td className="py-3 text-xs">
                    {row.daysOfStockLeft !== null ? `${formatNumber(row.daysOfStockLeft)} روز` : "—"}
                  </td>
                  <td className="py-3">
                    {row.suggestedReorderQty > 0 ? (
                      <Link
                        href="/purchases"
                        className="inline-flex rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-200"
                      >
                        خرید {formatNumber(row.suggestedReorderQty)} {row.unit}
                      </Link>
                    ) : (
                      <span className="text-xs text-emerald-700">کافی</span>
                    )}
                  </td>
                  <td className="py-3 text-xs text-slate-600 max-w-sm">{row.explanationFa}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
