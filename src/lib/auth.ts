import crypto from "crypto";
import fs from "fs";
import path from "path";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "clearprint_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 90; // 90 days
const KEY_FILE_PATH = path.join(
  process.env.CLEARPRINT_DATA_DIR?.trim() || "/tmp",
  ".clearprint-openai-key.enc"
);

declare global {
  var __clearprintRuntimeOpenAIKey: string | null | undefined;
}

function getPassphrase(): string {
  return (process.env.APP_PASSPHRASE?.trim() || "purple phoenix").toLowerCase();
}

function deriveSecretKey(purpose: string): Buffer {
  const seed = process.env.SESSION_SECRET?.trim() || getPassphrase();
  return crypto
    .createHash("sha256")
    .update(`clearprint:${purpose}:${seed}`)
    .digest();
}

export function verifyPassphrase(candidate: string): boolean {
  const normalized = candidate.trim().toLowerCase();
  const expected = getPassphrase();
  const a = crypto.createHash("sha256").update(normalized).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function createSessionToken(): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = Buffer.from(JSON.stringify({ v: 1, exp })).toString("base64url");
  const sig = crypto
    .createHmac("sha256", deriveSecretKey("session"))
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac("sha256", deriveSecretKey("session"))
    .update(payload)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { exp?: number };
    if (typeof parsed.exp !== "number") return false;
    return parsed.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export async function isRequestUnlocked(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

function encryptKey(plaintext: string): string {
  const key = deriveSecretKey("openai-key-at-rest");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    data: encrypted.toString("base64"),
  });
}

function decryptKey(raw: string): string | null {
  try {
    const parsed = JSON.parse(raw) as {
      iv: string;
      tag: string;
      data: string;
    };
    const key = deriveSecretKey("openai-key-at-rest");
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(parsed.iv, "base64")
    );
    decipher.setAuthTag(Buffer.from(parsed.tag, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(parsed.data, "base64")),
      decipher.final(),
    ]);
    const value = decrypted.toString("utf8").trim();
    return value || null;
  } catch {
    return null;
  }
}

function readRuntimeKeyFromDisk(): string | null {
  try {
    if (!fs.existsSync(KEY_FILE_PATH)) return null;
    const raw = fs.readFileSync(KEY_FILE_PATH, "utf8");
    return decryptKey(raw);
  } catch {
    return null;
  }
}

export function saveRuntimeOpenAIKey(apiKey: string): void {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    throw new Error("OpenAI API key cannot be empty.");
  }
  globalThis.__clearprintRuntimeOpenAIKey = cleaned;
  try {
    fs.writeFileSync(KEY_FILE_PATH, encryptKey(cleaned), {
      encoding: "utf8",
      mode: 0o600,
    });
  } catch {
    // In-memory store remains active for the running instance even if disk is read-only.
  }
}

export function clearRuntimeOpenAIKey(): void {
  globalThis.__clearprintRuntimeOpenAIKey = null;
  try {
    if (fs.existsSync(KEY_FILE_PATH)) {
      fs.unlinkSync(KEY_FILE_PATH);
    }
  } catch {
    // Ignore cleanup errors.
  }
}

export function getActiveOpenAIKey(): {
  key: string | null;
  source: "runtime" | "env" | null;
} {
  if (globalThis.__clearprintRuntimeOpenAIKey === undefined) {
    globalThis.__clearprintRuntimeOpenAIKey = readRuntimeKeyFromDisk();
  }
  if (globalThis.__clearprintRuntimeOpenAIKey) {
    return { key: globalThis.__clearprintRuntimeOpenAIKey, source: "runtime" };
  }
  const envKey = process.env.OPENAI_API_KEY?.trim();
  if (envKey) {
    return { key: envKey, source: "env" };
  }
  return { key: null, source: null };
}

export function maskApiKey(key: string | null): string | null {
  if (!key) return null;
  if (key.length <= 8) return "••••";
  return `${key.slice(0, 5)}••••${key.slice(-4)}`;
}
