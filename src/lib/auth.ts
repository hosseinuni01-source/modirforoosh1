import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { PlanTier, ShopStatus, UserRole } from "@prisma/client";
import { db } from "@/lib/db";
export { hashPassword, verifyPassword } from "@/lib/password";

const SESSION_COOKIE_NAME = "mf_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

interface SessionTokenPayload {
  userId: string;
  role: UserRole;
  shopId: string | null;
  exp: number;
}

export interface SessionShop {
  id: string;
  name: string;
  businessType: string | null;
  currency: string;
  planTier: PlanTier;
  status: ShopStatus;
  maxProducts: number;
  maxMonthlyOrders: number;
  leadTimeDays: number;
  safetyBufferDays: number;
  webhookTokenPrefix: string | null;
}

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  shopId: string | null;
  shop: SessionShop | null;
}

export interface ShopSessionContext extends SessionUser {
  shopId: string;
  shop: SessionShop;
}

export class AuthError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
  }
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set to at least 16 characters in production.");
  }
  return "modirforoosh-local-dev-session-secret-change-in-env";
}

function signPayload(encodedPayload: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
}

function encodeToken(payload: SessionTokenPayload): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = signPayload(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

function decodeToken(token: string): SessionTokenPayload | null {
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0) {
    return null;
  }
  const encodedPayload = token.slice(0, dotIndex);
  const signature = token.slice(dotIndex + 1);
  if (!encodedPayload || !signature) {
    return null;
  }

  let expected: string;
  try {
    expected = signPayload(encodedPayload);
  } catch {
    return null;
  }

  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as Partial<SessionTokenPayload>;

    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.exp !== "number" ||
      (parsed.role !== "SUPER_ADMIN" && parsed.role !== "SHOP_OWNER") ||
      (parsed.shopId !== null && typeof parsed.shopId !== "string")
    ) {
      return null;
    }

    if (Date.now() > parsed.exp) {
      return null;
    }

    return {
      userId: parsed.userId,
      role: parsed.role,
      shopId: parsed.shopId,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

function shouldUseSecureCookie(): boolean {
  if (process.env.COOKIE_SECURE === "false") {
    return false;
  }
  if (process.env.COOKIE_SECURE === "true") {
    return true;
  }
  return process.env.NODE_ENV === "production";
}

export async function createSession(input: {
  userId: string;
  role: UserRole;
  shopId: string | null;
}): Promise<void> {
  const payload: SessionTokenPayload = {
    userId: input.userId,
    role: input.role,
    shopId: input.shopId,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  const token = encodeToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  const payload = decodeToken(token);
  if (!payload) {
    return null;
  }

  try {
    const user = await db.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        shopId: true,
        shop: {
          select: {
            id: true,
            name: true,
            businessType: true,
            currency: true,
            planTier: true,
            status: true,
            maxProducts: true,
            maxMonthlyOrders: true,
            leadTimeDays: true,
            safetyBufferDays: true,
            webhookTokenPrefix: true,
          },
        },
      },
    });
    if (!user) {
      return null;
    }
    return user;
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) {
    throw new AuthError(401, "ابتدا وارد حساب کاربری خود شوید.");
  }
  return session;
}

export async function requireShopContext(): Promise<ShopSessionContext> {
  const session = await requireAuth();
  if (session.role !== "SHOP_OWNER" || !session.shopId || !session.shop) {
    throw new AuthError(403, "دسترسی فقط برای صاحبان فروشگاه مجاز است.");
  }
  if (session.shop.status === "SUSPENDED") {
    throw new AuthError(403, "فروشگاه شما موقتاً غیرفعال یا مسدود شده است.");
  }
  return {
    ...session,
    shopId: session.shopId,
    shop: session.shop,
  };
}

export async function requireSuperAdmin(): Promise<SessionUser> {
  const session = await requireAuth();
  if (session.role !== "SUPER_ADMIN") {
    throw new AuthError(403, "این بخش فقط در اختیار مدیر کل سیستم است.");
  }
  return session;
}
