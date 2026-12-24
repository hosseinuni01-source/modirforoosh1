import { createHash, randomBytes } from "node:crypto";
import type { PlanTier } from "@prisma/client";

export function hashWebhookToken(rawToken: string): string {
  return createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function generateWebhookToken(): {
  rawToken: string;
  tokenHash: string;
  tokenPrefix: string;
} {
  const rawToken = `mf_wh_${randomBytes(24).toString("hex")}`;
  return {
    rawToken,
    tokenHash: hashWebhookToken(rawToken),
    tokenPrefix: rawToken.slice(0, 14),
  };
}

export function assertOrderQuota(params: {
  planTier: PlanTier;
  maxMonthlyOrders: number;
  currentMonthOrders: number;
}): void {
  if (params.planTier === "FREE" && params.currentMonthOrders >= params.maxMonthlyOrders) {
    throw new Error(
      `QUOTA:سقف ماهانه پلن رایگان (${params.maxMonthlyOrders} سفارش در ماه) پر شده است. برای ثبت سفارش بیشتر از بخش تنظیمات به پلن PRO ارتقا دهید.`
    );
  }
}

export function extractBearerOrHeaderToken(request: Request): string | null {
  const headerToken = request.headers.get("x-webhook-token")?.trim();
  if (headerToken) return headerToken;
  const auth = request.headers.get("authorization")?.trim();
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  return null;
}
