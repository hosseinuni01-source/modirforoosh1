import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireShopContext } from "@/lib/auth";
import { handleApiError } from "@/lib/api";
import { generateWebhookToken } from "@/lib/domain/webhook";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const ctx = await requireShopContext();
    const { rawToken, tokenHash, tokenPrefix } = generateWebhookToken();
    await db.shop.update({
      where: { id: ctx.shopId },
      data: {
        webhookTokenHash: tokenHash,
        webhookTokenPrefix: tokenPrefix,
      },
    });
    return NextResponse.json({ rawToken, tokenPrefix });
  } catch (error) {
    return handleApiError(error);
  }
}
