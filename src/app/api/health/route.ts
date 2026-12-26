import { NextResponse } from "next/server";
import { getOpenAIConfigStatus } from "@/lib/openai-router";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = getOpenAIConfigStatus();
  return NextResponse.json(
    {
      ok: true,
      openaiConfigured: status.configured,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
