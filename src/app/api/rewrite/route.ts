import { NextResponse } from "next/server";
import { z } from "zod";
import { isRequestUnlocked } from "@/lib/auth";
import { resolveRegionById } from "@/lib/geo-server";
import {
  OpenAIConfigError,
  OpenAIUpstreamError,
  rewriteCopyWithOpenAI,
} from "@/lib/openai-router";

export const dynamic = "force-dynamic";

const RewriteRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(20, "Paste at least 20 characters of text to rewrite.")
    .max(12000, "Draft exceeds the 12,000-character limit."),
  regionId: z.string().min(1),
  targetReachPercent: z.number().min(20).max(95),
  mode: z
    .enum(["preserve_voice", "campaign_direct", "plain_civic"])
    .default("preserve_voice"),
  routerPreference: z.enum(["auto", "fast", "standard", "deep"]).default("auto"),
});

export async function POST(request: Request) {
  if (!(await isRequestUnlocked())) {
    return NextResponse.json(
      {
        error: "Unlock with your passphrase to generate OpenAI rewrites.",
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

  const parsed = RewriteRequestSchema.safeParse(body);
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

  const wantsStream =
    request.headers.get("accept")?.includes("text/event-stream") ?? false;

  if (wantsStream) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (payload: unknown) => {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
          );
        };
        try {
          const result = await rewriteCopyWithOpenAI({
            text: parsed.data.text,
            region,
            targetReachPercent: parsed.data.targetReachPercent,
            mode: parsed.data.mode,
            routerPreference: parsed.data.routerPreference,
            onProgress: (progress) => send({ type: "progress", progress }),
          });
          send({ type: "done", result });
        } catch (err) {
          if (err instanceof OpenAIConfigError) {
            send({
              type: "error",
              error: err.message,
              code: err.code,
              status: err.status,
            });
          } else if (err instanceof OpenAIUpstreamError) {
            send({
              type: "error",
              error: err.message,
              code: err.code,
              status: err.status,
            });
          } else {
            send({
              type: "error",
              error: "Unexpected server failure during rewrite.",
              code: "INTERNAL_ERROR",
              status: 500,
            });
          }
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  }

  try {
    const result = await rewriteCopyWithOpenAI({
      text: parsed.data.text,
      region,
      targetReachPercent: parsed.data.targetReachPercent,
      mode: parsed.data.mode,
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
      { error: "Unexpected server failure during rewrite.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
