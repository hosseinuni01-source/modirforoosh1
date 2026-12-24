"use client";

import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatNumber, formatToman } from "@/lib/format";

interface DashboardProps {
  stats: {
    grossRevenue: string;
    netProfit: string;
    orderCount: number;
    customerCount: number;
    totalStock: number;
    pendingFulfillment: number;
  };
  salesSeries: Array<{ date: string; sales: number }>;
  financeBreakdown: Array<{ name: string; amount: number }>;
  topProducts: Array<{ name: string; sold: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    totalAmount: string;
    fulfillmentStatus: string;
  }>;
  lowStockItems: Array<{
    id: string;
    sku: string;
    productName: string;
    stock: number;
    minStock: number;
  }>;
}

export function DashboardClient({
  stats,
  salesSeries,
  financeBreakdown,
  topProducts,
  recentOrders,
  lowStockItems,
}: DashboardProps) {
  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs text-slate-500">مجموع فروش</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatToman(stats.grossRevenue)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
          <div className="text-xs text-emerald-800">سود خالص واقعی</div>
          <div className="mt-1 text-xl font-bold text-emerald-900">
            {formatToman(stats.netProfit)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs text-slate-500">تعداد سفارش‌ها</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatNumber(stats.orderCount)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs text-slate-500">تعداد مشتریان</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatNumber(stats.customerCount)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs text-slate-500">موجودی کل انبار</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatNumber(stats.totalStock)}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
          <div className="text-xs text-amber-800">در انتظار ارسال</div>
          <div className="mt-1 text-xl font-bold text-amber-900">
            {formatNumber(stats.pendingFulfillment)}
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-bold text-slate-900">روند فروش اخیر (تومان)</h2>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesSeries}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => formatToman(Number(value ?? 0))} />
                <Area
                  type="monotone"
                  dataKey="sales"
                  name="فروش"
                  stroke="#0f766e"
                  fill="#99f6e4"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-bold text-slate-900">مقایسه درآمد، COGS و هزینه‌ها</h2>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financeBreakdown}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => formatToman(Number(value ?? 0))} />
                <Legend />
                <Bar dataKey="amount" name="مبلغ (تومان)" fill="#1e293b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-sm font-bold text-slate-900">محصولات پرفروش (تعداد)</h2>
          <div className="h-56 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topProducts} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="name" type="category" width={95} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="sold" name="تعداد فروش" fill="#059669" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">سفارش‌های اخیر</h2>
            <Link href="/orders" className="text-xs text-emerald-700 hover:underline">
              مشاهده همه
            </Link>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {recentOrders.map((o) => (
              <div key={o.id} className="flex items-center justify-between py-2">
                <div>
                  <div className="font-mono font-semibold text-slate-800">{o.orderNumber}</div>
                  <div className="text-slate-500">{o.customerName}</div>
                </div>
                <div className="text-left font-medium text-slate-900">
                  {formatToman(o.totalAmount)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">هشدار کم‌موجودی</h2>
            <Link href="/analytics" className="text-xs text-emerald-700 hover:underline">
              پیشنهاد خرید مجدد
            </Link>
          </div>
          {lowStockItems.length === 0 ? (
            <p className="text-xs text-slate-500">همه کالاها موجودی مطمئن دارند.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {lowStockItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2">
                  <div>
                    <div className="font-medium text-slate-800">{item.productName}</div>
                    <div className="font-mono text-slate-400">{item.sku}</div>
                  </div>
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                    {formatNumber(item.stock)} / {formatNumber(item.minStock)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
