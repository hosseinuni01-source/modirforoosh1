import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { serializeBigInt } from "@/lib/format";
import { calculateFinanceSummary } from "@/lib/domain/finance";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireShopContext();
    const [orders, expenses] = await Promise.all([
      db.order.findMany({
        where: { shopId: ctx.shopId },
        include: {
          customer: { select: { fullName: true, phone: true } },
          items: { select: { quantity: true, unitCostPriceSnapshot: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.expense.findMany({
        where: { shopId: ctx.shopId },
        orderBy: { incurredAt: "desc" },
      }),
    ]);

    const summary = calculateFinanceSummary(orders, expenses);
    const receivables = orders.filter(
      (o) => o.fulfillmentStatus !== "CANCELLED" && o.totalAmount > o.paidAmount
    );

    return NextResponse.json(serializeBigInt({ summary, expenses, receivables }));
  } catch (error) {
    return handleApiError(error);
  }
}
