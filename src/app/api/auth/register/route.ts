import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { getFirstZodError, registerSchema } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2002"
  );
}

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

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: getFirstZodError(parsed.error) },
      { status: 400 }
    );
  }

  const { fullName, email, password, shopName, businessType } = parsed.data;

  try {
    const existing = await db.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "این ایمیل قبلاً ثبت شده است." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(password);
    const created = await db.$transaction(async (tx) => {
      const shop = await tx.shop.create({
        data: {
          name: shopName,
          businessType: businessType || null,
          planTier: "FREE",
          status: "ACTIVE",
          maxProducts: 30,
          maxMonthlyOrders: 50,
          currency: "تومان",
        },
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
      });

      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullName,
          role: "SHOP_OWNER",
          shopId: shop.id,
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          shopId: true,
        },
      });

      return { ...user, shop };
    });

    await createSession({
      userId: created.id,
      role: created.role,
      shopId: created.shopId,
    });

    return NextResponse.json(
      { user: created, redirectTo: "/" },
      { status: 201 }
    );
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return NextResponse.json(
        { error: "این ایمیل قبلاً ثبت شده است." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "خطایی در ثبت‌نام رخ داد. وضعیت دیتابیس را بررسی کنید." },
      { status: 500 }
    );
  }
}
