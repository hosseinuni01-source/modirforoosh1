import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireShopContext();
    const { id } = await context.params;
    const deleted = await db.expense.deleteMany({
      where: { id, shopId: ctx.shopId },
    });
    if (deleted.count === 0) {
      return NextResponse.json({ error: "هزینه یافت نشد." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
