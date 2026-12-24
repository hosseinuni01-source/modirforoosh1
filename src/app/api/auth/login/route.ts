import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSession, verifyPassword } from "@/lib/auth";
import { getFirstZodError, loginSchema } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "ساختار درخواست نامعتبر است." },
      { status: 400 }
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: getFirstZodError(parsed.error) },
      { status: 400 }
    );
  }

  const { email, password } = parsed.data;

  try {
    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        role: true,
        shopId: true,
        shop: {
          select: {
            id: true,
            name: true,
            businessType: true,
            currency: true,
            planTier: true,
            status: true,
            maxProducts: true,
            maxMonthlyOrders: true,
            leadTimeDays: true,
            safetyBufferDays: true,
            webhookTokenPrefix: true,
          },
        },
      },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "ایمیل یا رمز عبور نادرست است." },
        { status: 401 }
      );
    }

    if (user.role === "SHOP_OWNER") {
      if (!user.shop || user.shop.status === "SUSPENDED") {
        return NextResponse.json(
          { error: "فروشگاه شما موقتاً غیرفعال یا مسدود شده است." },
          { status: 403 }
        );
      }
    }

    await createSession({
      userId: user.id,
      role: user.role,
      shopId: user.shopId,
    });

    const redirectTo = user.role === "SUPER_ADMIN" ? "/admin" : "/";
    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          shopId: user.shopId,
          shop: user.shop,
        },
        redirectTo,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "خطایی در ورود رخ داد. وضعیت دیتابیس را بررسی کنید." },
      { status: 500 }
    );
  }
}
