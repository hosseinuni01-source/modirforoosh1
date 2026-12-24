import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const timestamp = new Date().toISOString();
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json(
      { status: "ok", db: "connected", timestamp },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { status: "error", db: "disconnected", timestamp },
      { status: 503 }
    );
  }
}
