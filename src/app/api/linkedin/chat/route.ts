import { NextResponse } from "next/server";
import { z } from "zod";
import { isRequestUnlocked } from "@/lib/auth";
import { runLinkedInAstraChat } from "@/lib/linkedin-astra";
import { OpenAIConfigError, OpenAIUpstreamError } from "@/lib/openai-router";

export const dynamic = "force-dynamic";

const LinkedInChatRequestSchema = z.object({
  post: z.string().max(12000),
  firstComment: z.string().max(4000).default(""),
  selection: z
    .object({
      source: z.enum(["draft", "astra"]).default("draft"),
      text: z.string().min(1).max(3000),
      start: z.number().int().min(0).optional(),
      end: z.number().int().min(0).optional(),
      line: z.number().int().min(1).optional(),
    })
    .nullable()
    .default(null),
  imageDataUrl: z
    .string()
    .max(5_500_000, "Attached image exceeds the 4 MB limit.")
    .refine(
      (val) => /^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(val),
      "Image must be a valid PNG, JPEG, WebP, or GIF data URL."
    )
    .nullable()
    .default(null),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(4000),
      })
    )
    .min(1, "Enter a message for Astra.")
    .max(30),
});

export async function POST(request: Request) {
  if (!(await isRequestUnlocked())) {
    return NextResponse.json(
      {
        error: "Unlock with your passphrase to chat with Astra.",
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

  const parsed = LinkedInChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid LinkedIn chat payload.",
        code: "VALIDATION_ERROR",
      },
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
          const result = await runLinkedInAstraChat({
            post: parsed.data.post,
            firstComment: parsed.data.firstComment,
            selection: parsed.data.selection,
            imageDataUrl: parsed.data.imageDataUrl,
            messages: parsed.data.messages,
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
              error: "Unexpected server failure in Astra chat.",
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
    const result = await runLinkedInAstraChat({
      post: parsed.data.post,
      firstComment: parsed.data.firstComment,
      selection: parsed.data.selection,
      imageDataUrl: parsed.data.imageDataUrl,
      messages: parsed.data.messages,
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
      { error: "Unexpected server failure in Astra chat.", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
