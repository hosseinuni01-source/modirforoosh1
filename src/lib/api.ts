import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth";

export function handleApiError(error: unknown, fallback = "خطایی در سرور رخ داد.") {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.statusCode });
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  ) {
    return NextResponse.json(
      { error: "رکوردی با این مشخصات یکتا قبلاً ثبت شده است." },
      { status: 409 }
    );
  }
  if (error instanceof Error && error.message.startsWith("QUOTA:")) {
    return NextResponse.json(
      { error: error.message.replace("QUOTA:", "").trim(), upgradeRequired: true },
      { status: 403 }
    );
  }
  if (error instanceof Error && error.message.startsWith("DOMAIN:")) {
    return NextResponse.json(
      { error: error.message.replace("DOMAIN:", "").trim() },
      { status: 400 }
    );
  }
  return NextResponse.json({ error: fallback }, { status: 500 });
}
