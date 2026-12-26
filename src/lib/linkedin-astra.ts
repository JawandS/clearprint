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
  text: string;
  start: number;
  end: number;
  line: number;
}

export interface LinkedInProposedEdit {
  scope: "none" | "selection" | "full_post" | "first_comment";
  originalQuote: string;
  replacement: string;
  label: string;
}

export interface LinkedInChatResult {
  reply: string;
  proposedEdit: LinkedInProposedEdit | null;
  model: string;
  latencyMs: number;
  promptTokens: number | null;
  completionTokens: number | null;
}

const ProposedEditSchema = z.object({
  scope: z.enum(["none", "selection", "full_post", "first_comment"]),
  originalQuote: z.string(),
  replacement: z.string(),
  label: z.string(),
});

const LinkedInChatResponseSchema = z.object({
  reply: z.string().min(1),
  proposedEdit: ProposedEditSchema,
});

const LINKEDIN_CHAT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "proposedEdit"],
  properties: {
    reply: { type: "string" },
    proposedEdit: {
      type: "object",
      additionalProperties: false,
      required: ["scope", "originalQuote", "replacement", "label"],
      properties: {
        scope: {
          type: "string",
          enum: ["none", "selection", "full_post", "first_comment"],
        },
        originalQuote: { type: "string" },
        replacement: { type: "string" },
        label: { type: "string" },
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
  "- Ground posts in one real lived detail. If missing from a rough draft, leave a clear [placeholder] and ask Jawand for the real moment rather than fabricating one.",
  "- Natural contractions, colons or parentheticals for asides, occasional exclamation point for genuine emphasis.",
  "- HARD BANS: zero em dashes (—), zero emojis, zero hashtags, zero symmetrical antithesis ('AI isn't just changing X. It's changing Y.', 'X didn't disappear: it moved...'), zero trend cliches ('even in the age of AI', 'game-changer', 'democratize', 'excited to share'), zero 'the gap' / 'that gap' crutches, zero generic engagement-bait closers ('Curious if anyone else...').",
  "",
  "POSITIONING, STRUCTURE & MEDIA:",
  "- Make personal builds clearly personal ('as a side project') without sounding like a legal disclaimer.",
  "- Never mention internal/unreleased codenames unless asked. Briefly qualify model/tool names for out-of-network readers (e.g. 'OpenAI's Astra').",
  "- Structure: crisp 1-sentence hook under ~15 words landing before LinkedIn's '...more' cutoff, cohesive 2-3 sentence paragraphs (no choppy 1-line broetry), personal 1-2 sentence takeaway closer. Target ~180-250 words unless a technical workflow earns more.",
  "- Keep external links out of the main post body; draft a casual first comment ('By the way, if you're curious...') when links are involved.",
  "- When an image/screenshot is attached, inspect it carefully: verify one obvious focal point tied to the post, flag any stray editor selection handles, cropped edges, or visual clutter, and ensure the post references what the viewer actually sees.",
  "",
  "INTERACTION & OUTPUT FORMAT:",
  "- Keep `reply` concise, direct, and easy to scan (2 to 5 crisp sentences or short bullets max; never a wall of text; zero em dashes).",
  "- When the user highlighted a specific selection, focus tightly on that line/phrase in context of the full post.",
  "- When suggesting a concrete text edit, populate `proposedEdit` with:",
  "  - `scope`: 'selection' (if replacing ONLY the highlighted text), 'full_post' (if revising the whole post), 'first_comment' (if drafting the link comment), or 'none' (if purely answering/asking a question).",
  "  - `originalQuote`: exact verbatim substring from the post when `scope` is 'selection', else empty string.",
  "  - `replacement`: clean drop-in text following every playbook rule above (zero em dashes, emojis, or hashtags).",
  "  - `label`: short 2 to 4 word action button label (e.g. 'Replace selection', 'Update full post', 'Set 1st comment').",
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
  const expectedMs = 14000;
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
      ? `- USER HIGHLIGHTED SELECTION (Line ${selection.line}, chars ${selection.start}-${selection.end}):\n"""${selection.text}"""`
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

  // Add prior conversation turns (last 10 turns for tight context)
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

    for await (const chunk of stream) {
      if (chunk.usage) {
        promptTokens = chunk.usage.prompt_tokens ?? null;
        completionTokens = chunk.usage.completion_tokens ?? null;
      }
      const delta = chunk.choices[0]?.delta?.content;
      if (!delta) continue;
      content += delta;

      if (onProgress) {
        const hasEdit = content.includes('"proposedEdit"');
        const nextPct = Math.min(
          95,
          hasEdit
            ? Math.max(76, 52 + Math.round((content.length / 1100) * 42))
            : 48 + Math.round((content.length / 900) * 32)
        );
        const label = hasEdit ? "Preparing suggested edit" : "Drafting Astra feedback";
        if (nextPct >= lastReportedPct + 4) {
          lastReportedPct = Math.max(lastReportedPct, nextPct);
          onProgress({
            phase: "streaming",
            label,
            percent: lastReportedPct,
            model,
            tier: "deep",
            expectedMs,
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
      label: "Finalizing reply",
      percent: 98,
      model,
      tier: "deep",
      expectedMs,
    });

    const parsed = LinkedInChatResponseSchema.parse(JSON.parse(content));
    const latencyMs = Date.now() - startMs;

    const proposedEdit =
      parsed.proposedEdit.scope !== "none" &&
      parsed.proposedEdit.replacement.trim().length > 0
        ? parsed.proposedEdit
        : null;

    return {
      reply: parsed.reply,
      proposedEdit,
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
