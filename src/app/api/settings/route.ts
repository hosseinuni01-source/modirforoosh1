import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { getFirstZodError } from "@/lib/validation/auth";

export const dynamic = "force-dynamic";

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(100),
  businessType: z.string().trim().max(80).optional().nullable(),
  leadTimeDays: z.coerce.number().int().min(1).max(90),
  safetyBufferDays: z.coerce.number().int().min(1).max(180),
});

export async function PATCH(request: Request) {
  try {
    const ctx = await requireShopContext();
    const body = await request.json().catch(() => null);
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const shop = await db.shop.update({
      where: { id: ctx.shopId },
      data: {
        name: parsed.data.name,
        businessType: parsed.data.businessType || null,
        leadTimeDays: parsed.data.leadTimeDays,
        safetyBufferDays: parsed.data.safetyBufferDays,
      },
      select: {
        id: true,
        name: true,
        businessType: true,
        leadTimeDays: true,
        safetyBufferDays: true,
      },
    });
    return NextResponse.json({ shop });
  } catch (error) {
    return handleApiError(error);
  }
}
