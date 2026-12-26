import { NextResponse } from "next/server";
import { z } from "zod";
import {
  clearRuntimeOpenAIKey,
  createSessionToken,
  getActiveOpenAIKey,
  getSessionCookieOptions,
  isRequestUnlocked,
  maskApiKey,
  saveRuntimeOpenAIKey,
  SESSION_COOKIE_NAME,
  verifyPassphrase,
} from "@/lib/auth";
import { getRouterModels } from "@/lib/openai-router";

export const dynamic = "force-dynamic";

const SessionPostSchema = z.object({
  passphrase: z.string().optional(),
  openaiApiKey: z.string().optional(),
  clearKey: z.boolean().optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = SessionPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request fields.", code: "VALIDATION_ERROR" },
      { status: 400 }
    );
  }

  const alreadyUnlocked = await isRequestUnlocked();
  const passphraseProvided = Boolean(parsed.data.passphrase?.trim());

  let newlyUnlocked = false;
  if (passphraseProvided) {
    if (!verifyPassphrase(parsed.data.passphrase!)) {
      return NextResponse.json(
        { error: "Incorrect passphrase.", code: "INVALID_PASSPHRASE" },
        { status: 401 }
      );
    }
    newlyUnlocked = true;
  } else if (!alreadyUnlocked) {
    return NextResponse.json(
      { error: "Enter passphrase to unlock.", code: "PASSPHRASE_REQUIRED" },
      { status: 401 }
    );
  }

  if (parsed.data.clearKey) {
    clearRuntimeOpenAIKey();
  } else if (parsed.data.openaiApiKey?.trim()) {
    const candidate = parsed.data.openaiApiKey.trim();
    if (!candidate.startsWith("sk-") || candidate.length < 20) {
      return NextResponse.json(
        {
          error: "OpenAI API key must start with sk- and look valid.",
          code: "INVALID_KEY_FORMAT",
        },
        { status: 400 }
      );
    }
    saveRuntimeOpenAIKey(candidate);
  }

  const active = getActiveOpenAIKey();
  const response = NextResponse.json(
    {
      unlocked: true,
      configured: Boolean(active.key),
      keySource: active.source,
      keyPreview: maskApiKey(active.key),
      models: getRouterModels(),
    },
    { status: 200 }
  );

  if (newlyUnlocked) {
    const cookieOpts = getSessionCookieOptions();
    response.cookies.set(cookieOpts.name, createSessionToken(), {
      httpOnly: cookieOpts.httpOnly,
      sameSite: cookieOpts.sameSite,
      secure: cookieOpts.secure,
      path: cookieOpts.path,
      maxAge: cookieOpts.maxAge,
    });
  }

  return response;
}

export async function DELETE() {
  const active = getActiveOpenAIKey();
  const response = NextResponse.json(
    {
      unlocked: false,
      configured: Boolean(active.key),
      keySource: active.source,
      keyPreview: null,
      models: getRouterModels(),
    },
    { status: 200 }
  );
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
