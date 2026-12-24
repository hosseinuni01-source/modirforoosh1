import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { getFirstZodError } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

const reviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireSuperAdmin();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    await db.$transaction(async (tx) => {
      const payment = await tx.subscriptionPayment.findUnique({ where: { id } });
      if (!payment) {
        throw new Error("DOMAIN:درخواست پرداخت یافت نشد.");
      }

      await tx.subscriptionPayment.update({
        where: { id },
        data: {
          status: parsed.data.decision,
          reviewedByUserId: admin.id,
          reviewedAt: new Date(),
        },
      });

      if (parsed.data.decision === "APPROVED") {
        await tx.shop.update({
          where: { id: payment.shopId },
          data: {
            planTier: payment.requestedPlan,
            maxProducts: 100000,
            maxMonthlyOrders: 100000,
          },
        });
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
