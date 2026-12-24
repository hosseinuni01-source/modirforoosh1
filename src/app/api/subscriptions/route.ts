import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { serializeBigInt } from "@/lib/format";
import { getFirstZodError } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

const subRequestSchema = z.object({
  amount: z.coerce.number().int().min(1000, "مبلغ معتبر نیست."),
  paymentReference: z.string().trim().min(4, "شماره پیگیری پرداخت الزامی است.").max(120),
  notes: z.string().trim().max(300).optional(),
});

export async function GET() {
  try {
    const ctx = await requireShopContext();
    const payments = await db.subscriptionPayment.findMany({
      where: { shopId: ctx.shopId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(serializeBigInt({ payments }));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireShopContext();
    const body = await request.json().catch(() => null);
    const parsed = subRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const payment = await db.subscriptionPayment.create({
      data: {
        shopId: ctx.shopId,
        requestedPlan: "PRO",
        amount: BigInt(parsed.data.amount),
        paymentReference: parsed.data.paymentReference,
        notes: parsed.data.notes || null,
        status: "PENDING",
      },
    });
    return NextResponse.json(serializeBigInt({ payment }), { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
