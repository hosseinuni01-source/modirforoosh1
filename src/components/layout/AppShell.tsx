import Link from "next/link";
import { LogoutButton } from "@/components/auth/LogoutButton";

export type NavKey =
  | "home"
  | "orders"
  | "products"
  | "customers"
  | "suppliers"
  | "purchases"
  | "analytics"
  | "finance"
  | "settings";

interface AppShellProps {
  shopName: string;
  userName: string;
  planTier: string;
  active: NavKey;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ key: NavKey; href: string; label: string }> = [
  { key: "home", href: "/", label: "داشبورد" },
  { key: "orders", href: "/orders", label: "سفارش‌ها" },
  { key: "products", href: "/products", label: "محصولات و موجودی" },
  { key: "customers", href: "/customers", label: "مشتریان" },
  { key: "suppliers", href: "/suppliers", label: "تأمین‌کنندگان" },
  { key: "purchases", href: "/purchases", label: "خرید انبار" },
  { key: "analytics", href: "/analytics", label: "تحلیل و خرید مجدد" },
  { key: "finance", href: "/finance", label: "امور مالی" },
  { key: "settings", href: "/settings", label: "تنظیمات و وب‌هوک" },
];

export function AppShell({
  shopName,
  userName,
  planTier,
  active,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white sticky top-0 z-20">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-lg font-bold text-slate-900">
              مدیرفروش
            </Link>
            <span className="text-slate-300">|</span>
            <span className="text-sm font-medium text-slate-700">{shopName}</span>
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                planTier === "PRO"
                  ? "bg-indigo-50 text-indigo-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {planTier}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline">{userName}</span>
            <LogoutButton />
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {NAV_ITEMS.map((item) => {
            const isActive = item.key === active;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
