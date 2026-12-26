import { NextResponse } from "next/server";
import { isRequestUnlocked } from "@/lib/auth";
import { getOpenAIConfigStatus } from "@/lib/openai-router";

export const dynamic = "force-dynamic";

export async function GET() {
  const unlocked = await isRequestUnlocked();
  return NextResponse.json(getOpenAIConfigStatus(unlocked), {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
