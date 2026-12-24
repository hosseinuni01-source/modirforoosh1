import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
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
            ایجاد فروشگاه جدید روی پلن رایگان (۳۰ محصول و ۵۰ سفارش ماهانه)
          </p>
        </div>
        <RegisterForm />
      </div>
    </main>
  );
}
