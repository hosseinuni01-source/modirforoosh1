import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          زیرساخت پایه فعال است
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          مدیرفروش
        </h1>
        <p className="text-sm leading-6 text-slate-600">
          پلتفرم مدیریت یکپارچه سفارش‌ها، موجودی انبار و سود خالص فروشگاه‌های آنلاین.
          فاز صفر با موفقیت راه‌اندازی شده است.
        </p>
        <div className="pt-2">
          <Link
            href="/api/health"
            className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
          >
            بررسی سلامت سرویس و دیتابیس
          </Link>
        </div>
      </div>
    </main>
  );
}
