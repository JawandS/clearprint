import { NextResponse } from "next/server";
import { z } from "zod";
import { isRequestUnlocked } from "@/lib/auth";
import {
  analyzeCopyWithOpenAI,
  OpenAIConfigError,
  OpenAIUpstreamError,
} from "@/lib/openai-router";
import { resolveRegionById } from "@/lib/geo-server";

export const dynamic = "force-dynamic";

const AnalyzeRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(20, "Paste at least 20 characters of text to analyze.")
    .max(12000, "Draft exceeds the 12,000-character limit."),
  regionId: z.string().min(1),
  targetReachPercent: z.number().min(20).max(95),
  routerPreference: z.enum(["auto", "fast", "standard", "deep"]).default("auto"),
});

export async function POST(request: Request) {
  if (!(await isRequestUnlocked())) {
    return NextResponse.json(
      {
        error: "Unlock with your passphrase to run OpenAI analysis.",
        code: "PASSPHRASE_REQUIRED",
      },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid request payload.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  const region = resolveRegionById(parsed.data.regionId);
  if (!region) {
    return NextResponse.json(
      { error: `Unknown region: ${parsed.data.regionId}`, code: "UNKNOWN_REGION" },
      { status: 400 }
    );
  }

  try {
    const result = await analyzeCopyWithOpenAI({
      text: parsed.data.text,
      region,
      targetReachPercent: parsed.data.targetReachPercent,
      routerPreference: parsed.data.routerPreference,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof OpenAIConfigError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    if (err instanceof OpenAIUpstreamError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Unexpected server failure during analysis.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
