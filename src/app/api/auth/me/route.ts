import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "ابتدا وارد حساب کاربری خود شوید." },
      { status: 401 }
    );
  }
  return NextResponse.json({ user: session }, { status: 200 });
}
