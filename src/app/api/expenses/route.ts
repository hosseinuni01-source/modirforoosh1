import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { serializeBigInt } from "@/lib/format";
import { expenseSchema } from "@/lib/validation/operations";
import { getFirstZodError } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireShopContext();
    const expenses = await db.expense.findMany({
      where: { shopId: ctx.shopId },
      orderBy: { incurredAt: "desc" },
    });
    return NextResponse.json(serializeBigInt({ expenses }));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireShopContext();
    const body = await request.json().catch(() => null);
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const incurredAt = parsed.data.incurredAt ? new Date(parsed.data.incurredAt) : new Date();
    const expense = await db.expense.create({
      data: {
        shopId: ctx.shopId,
        category: parsed.data.category,
        title: parsed.data.title,
        amount: BigInt(parsed.data.amount),
        incurredAt: Number.isNaN(incurredAt.getTime()) ? new Date() : incurredAt,
        notes: parsed.data.notes || null,
      },
    });
    return NextResponse.json(serializeBigInt({ expense }), { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
