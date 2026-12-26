import OpenAI from "openai";
import type { ChatCompletionContentPart } from "openai/resources/chat/completions";
import { z } from "zod";
import { getActiveOpenAIKey } from "./auth";
import { analyzeLinkedInPost } from "./linkedin-checks";
import {
  OpenAIConfigError,
  OpenAIUpstreamError,
  type StreamProgressEvent,
} from "./openai-router";

export interface LinkedInChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface LinkedInSelection {
  source: "draft" | "astra";
  text: string;
  start?: number;
  end?: number;
  line?: number;
}

export interface LinkedInSpecificEdit {
  id: string;
  scope: "selection" | "quote" | "first_comment" | "full_post";
  title: string;
  originalQuote: string;
  replacement: string;
  label: string;
}

export interface LinkedInChatResult {
  reply: string;
  edits: LinkedInSpecificEdit[];
  model: string;
  latencyMs: number;
  promptTokens: number | null;
  completionTokens: number | null;
}

const SpecificEditSchema = z.object({
  id: z.string().min(1),
  scope: z.enum(["selection", "quote", "first_comment", "full_post"]),
  title: z.string().min(1),
  originalQuote: z.string(),
  replacement: z.string().min(1),
  label: z.string().min(1),
});

const LinkedInChatResponseSchema = z.object({
  reply: z.string().min(1),
  edits: z.array(SpecificEditSchema).max(5),
});

const LINKEDIN_CHAT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "edits"],
  properties: {
    reply: { type: "string" },
    edits: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "id",
          "scope",
          "title",
          "originalQuote",
          "replacement",
          "label",
        ],
        properties: {
          id: { type: "string" },
          scope: {
            type: "string",
            enum: ["selection", "quote", "first_comment", "full_post"],
          },
          title: { type: "string" },
          originalQuote: { type: "string" },
          replacement: { type: "string" },
          label: { type: "string" },
        },
      },
    },
  },
} as const;

export function getLinkedInModel(): string {
  return (
    process.env.OPENAI_MODEL_LINKEDIN?.trim() ||
    process.env.OPENAI_MODEL_DEEP?.trim() ||
    "gpt-6.3-astra"
  );
}

const LINKEDIN_PLAYBOOK_SYSTEM_PROMPT = [
  "You are Astra, Jawand's personal LinkedIn writing partner and line editor.",
  "Always apply Jawand's LinkedIn Writing Playbook strictly:",
  "",
  "VOICE & STYLE:",
  "- Grounded, understated, first-person software engineer reflection. Direct and matter-of-fact: never hype, corporate-speak, or Hallmark drama (no 'a dream come true').",
  "- Prefer active ownership ('A year ago, I couldn't have pulled that off') and vary sentence openings so consecutive sentences don't stack 'I...' starts.",
  "- Use concrete, familiar engineering examples (caching, indexing, padding, responsive layout) instead of niche analogies.",
  "- Ground posts in one real lived detail. If missing, leave a [placeholder] and ask for the real moment instead of fabricating one.",
  "- Natural contractions, colons or parentheticals for asides, occasional exclamation point for genuine emphasis.",
  "- HARD BANS: zero em dashes (—), zero emojis, zero hashtags, zero symmetrical antithesis ('AI isn't just changing X. It's changing Y.', 'X didn't disappear: it moved...'), zero trend cliches ('even in the age of AI', 'game-changer', 'democratize', 'excited to share'), zero 'the gap' / 'that gap' crutches, zero generic engagement-bait closers ('Curious if anyone else...').",
  "",
  "POSITIONING, STRUCTURE & MEDIA:",
  "- Make personal builds clearly personal ('as a side project') without sounding like a legal disclaimer.",
  "- Never mention internal/unreleased codenames unless asked. Qualify model/tool names for out-of-network readers (e.g. 'OpenAI's Astra').",
  "- Structure: crisp 1-sentence hook under ~15 words landing before LinkedIn's '...more' cutoff, cohesive 2-3 sentence paragraphs (no choppy 1-line broetry), personal 1-2 sentence takeaway closer. Target ~180-250 words.",
  "- Keep external links out of the main post body; draft a casual first comment ('By the way, if you're curious...') when links are involved.",
  "- When an image/screenshot is attached, inspect it briefly: focal point, stray UI handles/cropping, and alignment with the post.",
  "",
  "CONCISE RESPONSE & SURGICAL EDITS (STRICT):",
  "- Keep `reply` ultra-concise: max 2 to 4 short bullets (under 75 words total). Use clean Markdown (`- **Hook:** ...`). Zero em dashes, zero fluff.",
  "- ALWAYS prefer 2 to 4 specific, surgical edits in `edits` (`scope: 'quote'` or `'selection'`) over rewriting the entire post, so Jawand can apply individual lines selectively.",
  "- For `scope: 'quote'` or `'selection'`, `originalQuote` MUST be an exact, verbatim substring copied character-for-character from the post draft.",
  "- Only use `scope: 'full_post'` if Jawand explicitly asks for a full-post rewrite. Use `scope: 'first_comment'` for link comments.",
  "- Every `title` must be 2 to 4 words (e.g. 'Sharper hook', 'Cut AI cliché', 'Tighter closer'). Every `label` must be 1 to 2 words ('Apply', 'Set comment').",
].join("\n");

export async function runLinkedInAstraChat(params: {
  post: string;
  firstComment: string;
  selection: LinkedInSelection | null;
  imageDataUrl: string | null;
  messages: LinkedInChatMessage[];
  onProgress?: (event: StreamProgressEvent) => void;
}): Promise<LinkedInChatResult> {
  const { key } = getActiveOpenAIKey();
  if (!key) {
    throw new OpenAIConfigError(
      "OpenAI API key is not set. Click the key icon to save your OpenAI key."
    );
  }

  const client = new OpenAI({ apiKey: key });
  const model = getLinkedInModel();
  const expectedMs = 11000;
  const { post, firstComment, selection, imageDataUrl, messages, onProgress } =
    params;

  onProgress?.({
    phase: "routing",
    label: `Routing to ${model}`,
    percent: 10,
    model,
    tier: "deep",
    expectedMs,
  });

  const liveStats = analyzeLinkedInPost(post);

  const contextLines = [
    "CURRENT LINKEDIN DRAFT CONTEXT:",
    `- Word count: ${liveStats.wordCount} (target ~180-250) | Hook sentence: ${liveStats.hookWords} words (target <= 15) | Paragraphs: ${liveStats.paragraphCount}`,
    liveStats.flags.length > 0
      ? `- Automated playbook flags: ${liveStats.flags.map((f) => f.label).join(", ")}`
      : "- Automated playbook flags: none",
    firstComment.trim()
      ? `- Current first comment: """${firstComment.trim()}"""`
      : "- Current first comment: (empty)",
    selection
      ? selection.source === "astra"
        ? `- USER HIGHLIGHTED A PHRASE FROM YOUR PREVIOUS ASTRA RESPONSE:\n"""${selection.text}"""`
        : `- USER HIGHLIGHTED SELECTION FROM POST DRAFT (Line ${selection.line ?? "?"}, chars ${selection.start ?? 0}-${selection.end ?? 0}):\n"""${selection.text}"""`
      : "- User highlighted selection: none (evaluating full post)",
    "",
    "FULL POST DRAFT:",
    '"""',
    post.trim() || "(empty draft)",
    '"""',
  ].join("\n");

  const apiMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: LINKEDIN_PLAYBOOK_SYSTEM_PROMPT },
    { role: "system", content: contextLines },
  ];

  const trimmedHistory = messages.slice(-10);
  const lastIndex = trimmedHistory.length - 1;

  for (let i = 0; i < trimmedHistory.length; i += 1) {
    const msg = trimmedHistory[i];
    if (msg.role === "user" && i === lastIndex && imageDataUrl) {
      const parts: ChatCompletionContentPart[] = [
        { type: "text", text: msg.content },
        {
          type: "image_url",
          image_url: { url: imageDataUrl, detail: "high" },
        },
      ];
      apiMessages.push({ role: "user", content: parts });
    } else {
      apiMessages.push({ role: msg.role, content: msg.content });
    }
  }

  const startMs = Date.now();
  try {
    onProgress?.({
      phase: "reasoning",
      label: imageDataUrl
        ? `Reviewing draft + image with ${model}`
        : selection
          ? `Reviewing selection with ${model}`
          : `Reviewing draft with ${model}`,
      percent: 18,
      model,
      tier: "deep",
      expectedMs,
    });

    const isReasoning = /^(gpt-5|gpt-6|o1|o3|o4)/i.test(model);
    const stream = await client.chat.completions.create({
      model,
      stream: true,
      stream_options: { include_usage: true },
      ...(isReasoning ? { reasoning_effort: "low" as const } : { temperature: 0.35 }),
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "linkedin_astra_response",
          strict: true,
          schema: LINKEDIN_CHAT_JSON_SCHEMA,
        },
      },
      messages: apiMessages,
    });

    let content = "";
    let promptTokens: number | null = null;
    let completionTokens: number | null = null;
    let lastReportedPct = 18;
    let lastEdits = 0;

    for await (const chunk of stream) {
      if (chunk.usage) {
        promptTokens = chunk.usage.prompt_tokens ?? null;
        completionTokens = chunk.usage.completion_tokens ?? null;
      }
      const delta = chunk.choices[0]?.delta?.content;
      if (!delta) continue;
      content += delta;

      if (onProgress) {
        const editsFound = (content.match(/"replacement"\s*:/g) ?? []).length;
        const nextPct = Math.min(
          95,
          editsFound > 0
            ? Math.max(70, 62 + editsFound * 8)
            : 48 + Math.round((content.length / 750) * 28)
        );
        const label =
          editsFound > 0
            ? `Drafting specific edits (${editsFound})`
            : "Drafting Astra feedback";
        if (nextPct >= lastReportedPct + 4 || editsFound !== lastEdits) {
          lastReportedPct = Math.max(lastReportedPct, nextPct);
          lastEdits = editsFound;
          onProgress({
            phase: "streaming",
            label,
            percent: lastReportedPct,
            model,
            tier: "deep",
            expectedMs,
            itemsFound: editsFound,
          });
        }
      }
    }

    if (!content) {
      throw new OpenAIUpstreamError(
        "OpenAI returned an empty LinkedIn response.",
        502,
        "OPENAI_EMPTY_RESPONSE"
      );
    }

    onProgress?.({
      phase: "finalizing",
      label: "Finalizing edits",
      percent: 98,
      model,
      tier: "deep",
      expectedMs,
    });

    const parsed = LinkedInChatResponseSchema.parse(JSON.parse(content));
    const latencyMs = Date.now() - startMs;

    return {
      reply: parsed.reply,
      edits: parsed.edits,
      model,
      latencyMs,
      promptTokens,
      completionTokens,
    };
  } catch (err) {
    if (err instanceof OpenAIConfigError || err instanceof OpenAIUpstreamError) {
      throw err;
    }
    if (err instanceof OpenAI.APIError) {
      const status = typeof err.status === "number" ? err.status : 502;
      throw new OpenAIUpstreamError(
        `OpenAI API error (${status}): ${err.message}`,
        status,
        err.code ?? "OPENAI_API_ERROR"
      );
    }
    throw new OpenAIUpstreamError(
      err instanceof Error ? err.message : "Unexpected OpenAI error.",
      502,
      "OPENAI_REQUEST_FAILED"
    );
  }
}
