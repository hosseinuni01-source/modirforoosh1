import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { getFirstZodError } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

const adminShopPatchSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  planTier: z.enum(["FREE", "PRO"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin();
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = adminShopPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const data: {
      status?: "ACTIVE" | "SUSPENDED";
      planTier?: "FREE" | "PRO";
      maxProducts?: number;
      maxMonthlyOrders?: number;
    } = {};

    if (parsed.data.status) data.status = parsed.data.status;
    if (parsed.data.planTier) {
      data.planTier = parsed.data.planTier;
      if (parsed.data.planTier === "PRO") {
        data.maxProducts = 100000;
        data.maxMonthlyOrders = 100000;
      } else {
        data.maxProducts = 30;
        data.maxMonthlyOrders = 50;
      }
    }

    const shop = await db.shop.update({ where: { id }, data });
    return NextResponse.json({ shop });
  } catch (error) {
    return handleApiError(error);
  }
}
