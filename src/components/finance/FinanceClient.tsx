"use client";

import { useState } from "react";
import { formatToman } from "@/lib/format";

interface SummaryData {
  grossRevenue: string;
  cogs: string;
  grossProfit: string;
  totalExpenses: string;
  netProfit: string;
  totalPaid: string;
  totalReceivables: string;
}

interface ExpenseItem {
  id: string;
  category: string;
  title: string;
  amount: string;
  incurredAt: string;
}

interface ReceivableItem {
  id: string;
  orderNumber: string;
  totalAmount: string;
  paidAmount: string;
  customer: { fullName: string };
}

const EXPENSE_LABELS: Record<string, string> = {
  PACKAGING: "بسته‌بندی",
  SHIPPING: "حمل و ارسال",
  ADS: "تبلیغات",
  RENT: "اجاره",
  SALARY: "حقوق",
  OTHER: "سایر",
};

export function FinanceClient({
  initialSummary,
  initialExpenses,
  initialReceivables,
}: {
  initialSummary: SummaryData;
  initialExpenses: ExpenseItem[];
  initialReceivables: ReceivableItem[];
}) {
  const [summary, setSummary] = useState(initialSummary);
  const [expenses, setExpenses] = useState(initialExpenses);
  const [receivables, setReceivables] = useState(initialReceivables);
  const [category, setCategory] = useState("PACKAGING");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch("/api/finance/summary");
    if (res.ok) {
      const data = (await res.json()) as {
        summary: SummaryData;
        expenses: ExpenseItem[];
        receivables: ReceivableItem[];
      };
      setSummary(data.summary);
      setExpenses(data.expenses);
      setReceivables(data.receivables);
    }
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, title, amount: Number(amount || 0) }),
    });
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) {
      setError(data?.error ?? "خطا در ثبت هزینه.");
      return;
    }
    setTitle("");
    setAmount("");
    await refresh();
  }

  async function handleDeleteExpense(id: string) {
    await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    await refresh();
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs text-slate-500">درآمد فروش (بدون لغوشده‌ها)</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatToman(summary.grossRevenue)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs text-slate-500">بهای تمام‌شده کالا (COGS اسنپ‌شات)</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatToman(summary.cogs)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs text-slate-500">سود ناخالص</div>
          <div className="mt-1 text-xl font-bold text-emerald-700">
            {formatToman(summary.grossProfit)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs text-slate-500">مجموع هزینه‌های جانبی</div>
          <div className="mt-1 text-xl font-bold text-rose-700">
            {formatToman(summary.totalExpenses)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
          <div className="text-xs text-emerald-800">سود خالص واقعی</div>
          <div className="mt-1 text-xl font-bold text-emerald-900">
            {formatToman(summary.netProfit)}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
          <div className="text-xs text-amber-800">مطالبات پرداخت‌نشده</div>
          <div className="mt-1 text-xl font-bold text-amber-900">
            {formatToman(summary.totalReceivables)}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">ثبت هزینه جانبی</h2>
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}
        <form onSubmit={handleAddExpense} className="grid gap-3 sm:grid-cols-4">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {Object.entries(EXPENSE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="شرح هزینه"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="مبلغ (تومان)"
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer"
          >
            ثبت هزینه
          </button>
        </form>

        <div className="overflow-x-auto pt-2">
          <table className="w-full min-w-[520px] text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2">دسته</th>
                <th className="py-2">عنوان</th>
                <th className="py-2">مبلغ</th>
                <th className="py-2">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expenses.map((exp) => (
                <tr key={exp.id}>
                  <td className="py-2 text-xs text-slate-600">
                    {EXPENSE_LABELS[exp.category] ?? exp.category}
                  </td>
                  <td className="py-2 font-medium text-slate-900">{exp.title}</td>
                  <td className="py-2 text-rose-700">{formatToman(exp.amount)}</td>
                  <td className="py-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteExpense(exp.id)}
                      className="text-xs text-rose-600 hover:underline cursor-pointer"
                    >
                      حذف
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {receivables.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
          <h2 className="mb-3 text-base font-bold text-slate-900">پیگیری مطالبات پرداخت‌نشده</h2>
          <table className="w-full min-w-[520px] text-right text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2">سفارش</th>
                <th className="py-2">مشتری</th>
                <th className="py-2">مبلغ کل</th>
                <th className="py-2">دریافت‌شده</th>
                <th className="py-2">مانده</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {receivables.map((r) => {
                const remain = BigInt(r.totalAmount) - BigInt(r.paidAmount);
                return (
                  <tr key={r.id}>
                    <td className="py-2 font-mono text-xs">{r.orderNumber}</td>
                    <td className="py-2">{r.customer.fullName}</td>
                    <td className="py-2">{formatToman(r.totalAmount)}</td>
                    <td className="py-2 text-emerald-700">{formatToman(r.paidAmount)}</td>
                    <td className="py-2 font-semibold text-amber-700">{formatToman(remain)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
