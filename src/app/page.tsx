import Link from "next/link";
import { getSession } from "@/lib/auth";
import { LogoutButton } from "@/components/auth/LogoutButton";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          فاز ۱: دیتابیس چندفروشگاهی و احراز هویت فعال است
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            مدیرفروش
          </h1>
          <p className="text-sm leading-6 text-slate-600">
            پلتفرم مدیریت یکپارچه سفارش‌ها، موجودی انبار، مشتریان و سود خالص برای فروشگاه‌های آنلاین.
          </p>
        </div>

        {session ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-right space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">کاربر:</span>
              <span className="font-medium text-slate-900">{session.fullName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">نقش:</span>
              <span className="font-medium text-slate-900">
                {session.role === "SUPER_ADMIN" ? "مدیر کل سیستم" : "صاحب فروشگاه"}
              </span>
            </div>
            {session.shop && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">فروشگاه:</span>
                  <span className="font-medium text-slate-900">{session.shop.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">پلن فعال:</span>
                  <span className="inline-flex rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                    {session.shop.planTier}
                  </span>
                </div>
              </>
            )}
            <div className="pt-3 flex items-center justify-center gap-3">
              <LogoutButton />
              <Link
                href="/api/auth/me"
                className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
              >
                پروفایل API
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
            >
              ورود به حساب
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors"
            >
              ثبت‌نام فروشگاه
            </Link>
            <Link
              href="/api/health"
              className="inline-flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-2.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100 transition-colors"
            >
              وضعیت سلامت سرویس
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
