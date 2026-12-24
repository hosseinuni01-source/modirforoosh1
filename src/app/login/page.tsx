import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getSession();
  if (session) {
    redirect(session.role === "SUPER_ADMIN" ? "/admin" : "/");
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-6">
        <div className="space-y-1.5 text-center">
          <Link href="/" className="text-xl font-bold text-slate-900">
            مدیرفروش
          </Link>
          <p className="text-sm text-slate-500">
            ورود به پنل مدیریت سفارش‌ها، موجودی و سود خالص
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
