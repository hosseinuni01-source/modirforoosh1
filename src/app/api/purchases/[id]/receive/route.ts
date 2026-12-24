import { NextResponse } from "next/server";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { serializeBigInt } from "@/lib/format";
import { receivePurchaseOrderForShop } from "@/lib/services/orders";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireShopContext();
    const { id } = await context.params;
    const purchaseOrder = await receivePurchaseOrderForShop({
      shopId: ctx.shopId,
      purchaseOrderId: id,
      actorUserId: ctx.id,
    });
    return NextResponse.json(serializeBigInt({ purchaseOrder }));
  } catch (error) {
    return handleApiError(error);
  }
}
