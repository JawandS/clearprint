import { NextResponse } from "next/server";
import { getActiveOpenAIKey } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const active = getActiveOpenAIKey();
  return NextResponse.json(
    {
      ok: true,
      openaiConfigured: Boolean(active.key),
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
