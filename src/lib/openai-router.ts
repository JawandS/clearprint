import OpenAI from "openai";
import { z } from "zod";
import { getActiveOpenAIKey, maskApiKey } from "./auth";
import {
  analyzeReadability,
  type EditorialAnnotation,
  type ReadabilityMetrics,
} from "./readability";
import {
  describeGradeBand,
  estimatedReachForGrade,
  type RegionProfile,
  targetGradeForReach,
} from "./regions";

export type ModelTier = "fast" | "standard" | "deep";
export type RouterPreference = "auto" | ModelTier;
export type RewriteMode = "preserve_voice" | "campaign_direct" | "plain_civic";

export class OpenAIConfigError extends Error {
  readonly code = "OPENAI_KEY_MISSING";
  readonly status = 503;

  constructor(message: string) {
    super(message);
    this.name = "OpenAIConfigError";
  }
}

export class OpenAIUpstreamError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, status = 502, code = "OPENAI_UPSTREAM_ERROR") {
    super(message);
    this.name = "OpenAIUpstreamError";
    this.status = status;
    this.code = code;
  }
}

export interface RouterConfig {
  fast: string;
  standard: string;
  deep: string;
}

/** Empirical latency estimates (ms) from live Railway/OpenAI GPT-6 benchmarks. */
export const TIER_BENCHMARK_MS: Record<ModelTier, number> = {
  fast: 10000,
  standard: 13500,
  deep: 26000,
};

export interface StreamProgressEvent {
  phase: "routing" | "reasoning" | "streaming" | "finalizing";
  label: string;
  percent: number;
  model: string;
  tier: ModelTier;
  expectedMs: number;
  itemsFound?: number;
}

export function getRouterModels(): RouterConfig {
  return {
    fast: process.env.OPENAI_MODEL_FAST?.trim() || "gpt-6-luna",
    standard: process.env.OPENAI_MODEL_STANDARD?.trim() || "gpt-6.2-sol",
    deep: process.env.OPENAI_MODEL_DEEP?.trim() || "gpt-6.3-astra",
  };
}

export function getOpenAIConfigStatus(unlocked: boolean) {
  const active = getActiveOpenAIKey();
  return {
    unlocked,
    configured: Boolean(active.key),
    keySource: active.source,
    keyPreview: unlocked ? maskApiKey(active.key) : null,
    models: getRouterModels(),
  };
}

/**
 * Strictly requires an active OpenAI API key (saved via unlocked UI or server env).
 * Global rule: fail fast and early with zero fallback.
 */
function createOpenAIClient(): OpenAI {
  const { key } = getActiveOpenAIKey();
  if (!key) {
    throw new OpenAIConfigError(
      "OpenAI API key is not set. Click the key icon to save your OpenAI key."
    );
  }
  return new OpenAI({ apiKey: key });
}

export interface RoutingDecision {
  tier: ModelTier;
  model: string;
  overridden: boolean;
  reasoningEffort: "low" | null;
  reasons: string[];
}

function isReasoningModel(model: string): boolean {
  return /^(gpt-5|gpt-6|o1|o3|o4)/i.test(model);
}

export function selectModel(params: {
  task: "analyze" | "rewrite";
  wordCount: number;
  gradeGap: number;
  preference: RouterPreference;
}): RoutingDecision {
  const models = getRouterModels();
  const { task, wordCount, gradeGap, preference } = params;

  if (preference !== "auto") {
    const model = models[preference];
    return {
      tier: preference,
      model,
      overridden: true,
      reasoningEffort: isReasoningModel(model) ? "low" : null,
      reasons: [`Manual tier: ${preference} (${model}).`],
    };
  }

  const reasons: string[] = [];

  if (
    wordCount > 420 ||
    gradeGap >= 4.5 ||
    (task === "rewrite" && wordCount > 220 && gradeGap >= 3.0)
  ) {
    if (wordCount > 420) reasons.push(`Long draft (${wordCount} words)`);
    if (gradeGap >= 4.5) {
      reasons.push(`Wide grade gap (+${gradeGap.toFixed(1)})`);
    }
    if (task === "rewrite" && wordCount > 220 && gradeGap >= 3.0) {
      reasons.push("Multi-paragraph rewrite calibration");
    }
    const model = models.deep;
    return {
      tier: "deep",
      model,
      overridden: false,
      reasoningEffort: isReasoningModel(model) ? "low" : null,
      reasons,
    };
  }

  if (task === "rewrite" || wordCount > 130 || gradeGap >= 2.0) {
    if (task === "rewrite") reasons.push("Full rewrite");
    if (wordCount > 130) reasons.push(`Medium draft (${wordCount} words)`);
    if (gradeGap >= 2.0) {
      reasons.push(`Moderate grade gap (+${gradeGap.toFixed(1)})`);
    }
    const model = models.standard;
    return {
      tier: "standard",
      model,
      overridden: false,
      reasoningEffort: isReasoningModel(model) ? "low" : null,
      reasons,
    };
  }

  reasons.push(`Short draft (${wordCount} words)`);
  const model = models.fast;
  return {
    tier: "fast",
    model,
    overridden: false,
    reasoningEffort: isReasoningModel(model) ? "low" : null,
    reasons,
  };
}

const AnnotationSchema = z.object({
  id: z.string().min(1),
  quote: z.string().min(1),
  occurrence: z.number().int().min(1),
  category: z.enum(["verbose", "jargon", "sentence_length", "audience_fit"]),
  severity: z.enum(["high", "medium", "low"]),
  issueTitle: z.string().min(1),
  explanation: z.string().min(1),
  readerPerspective: z.string().min(1),
  suggestion: z.string().min(1),
  impactNote: z.string().min(1),
});

const AnalyzeResponseSchema = z.object({
  summary: z.string().min(1),
  readerReaction: z.string().min(1),
  strengths: z.array(z.string().min(1)).min(1).max(4),
  annotations: z.array(AnnotationSchema).max(16),
});

const RewriteResponseSchema = z.object({
  rewrittenText: z.string().min(1),
  editorialNotes: z.array(z.string().min(1)).min(1).max(5),
  toneAlignment: z.string().min(1),
});

const ANALYZE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "readerReaction", "strengths", "annotations"],
  properties: {
    summary: { type: "string" },
    readerReaction: { type: "string" },
    strengths: {
      type: "array",
      items: { type: "string" },
    },
    annotations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "id",
          "quote",
          "occurrence",
          "category",
          "severity",
          "issueTitle",
          "explanation",
          "readerPerspective",
          "suggestion",
          "impactNote",
        ],
        properties: {
          id: { type: "string" },
          quote: { type: "string" },
          occurrence: { type: "integer" },
          category: {
            type: "string",
            enum: ["verbose", "jargon", "sentence_length", "audience_fit"],
          },
          severity: {
            type: "string",
            enum: ["high", "medium", "low"],
          },
          issueTitle: { type: "string" },
          explanation: { type: "string" },
          readerPerspective: { type: "string" },
          suggestion: { type: "string" },
          impactNote: { type: "string" },
        },
      },
    },
  },
} as const;

const REWRITE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["rewrittenText", "editorialNotes", "toneAlignment"],
  properties: {
    rewrittenText: { type: "string" },
    editorialNotes: {
      type: "array",
      items: { type: "string" },
    },
    toneAlignment: { type: "string" },
  },
} as const;

export interface RoutingTelemetry extends RoutingDecision {
  latencyMs: number;
  promptTokens: number | null;
  completionTokens: number | null;
}

export interface AnalysisResult {
  summary: string;
  readerReaction: string;
  strengths: string[];
  annotations: EditorialAnnotation[];
  metrics: ReadabilityMetrics;
  targetGrade: number;
  estimatedReach: number;
  routing: RoutingTelemetry;
}

export interface RewriteResult {
  rewrittenText: string;
  editorialNotes: string[];
  toneAlignment: string;
  beforeMetrics: ReadabilityMetrics;
  afterMetrics: ReadabilityMetrics;
  beforeReach: number;
  afterReach: number;
  targetGrade: number;
  routing: RoutingTelemetry;
}

function normalizeOpenAIError(err: unknown): never {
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
  const message =
    err instanceof Error ? err.message : "Unexpected error calling OpenAI API.";
  throw new OpenAIUpstreamError(message, 502, "OPENAI_REQUEST_FAILED");
}

export async function analyzeCopyWithOpenAI(params: {
  text: string;
  region: RegionProfile;
  targetReachPercent: number;
  routerPreference: RouterPreference;
  onProgress?: (event: StreamProgressEvent) => void;
}): Promise<AnalysisResult> {
  const client = createOpenAIClient();
  const { text, region, targetReachPercent, routerPreference, onProgress } =
    params;

  const metrics = analyzeReadability(text);
  const targetGrade = targetGradeForReach(region, targetReachPercent);
  const estimatedReach = estimatedReachForGrade(
    region,
    metrics.fleschKincaidGrade
  );
  const readerPercentile = 100 - targetReachPercent;
  const gradeGap = Math.max(0, metrics.fleschKincaidGrade - targetGrade);

  const decision = selectModel({
    task: "analyze",
    wordCount: metrics.wordCount,
    gradeGap,
    preference: routerPreference,
  });
  const expectedMs = TIER_BENCHMARK_MS[decision.tier];

  onProgress?.({
    phase: "routing",
    label: `Routing to ${decision.model}`,
    percent: 8,
    model: decision.model,
    tier: decision.tier,
    expectedMs,
  });

  const systemPrompt = [
    "You are a concise copy editor calibrating text to a local adult reading level.",
    "STRICT BREVITY RULES (never violate):",
    "- `summary`: ONE short sentence, max 16 words. Direct verdict + top action.",
    "- `readerReaction`: ONE short sentence, max 20 words. Concrete friction for this local reader.",
    "- `strengths`: 1 to 2 short phrases, max 8 words each.",
    "- `annotations`: Return ONLY the top 3 to 5 highest-impact spans. Leave normal text unhighlighted so highlights stay scannable.",
    "- Each `quote` MUST be an exact, verbatim substring (2 to 9 words max, never a whole sentence unless unavoidable) copied character-for-character from the draft, non-overlapping and in order.",
    "- `issueTitle`: 2 to 4 words max (e.g. 'Bureaucratic opener', 'Policy jargon').",
    "- `explanation`: ONE crisp line, max 12 words.",
    "- `readerPerspective`: max 10 words.",
    "- `suggestion`: Clean drop-in replacement for `quote` that fits grammatically in context.",
    "- `impactNote`: 2 to 4 words (e.g. '-3 grades', 'Cuts jargon').",
  ].join("\n");

  const userPrompt = [
    `Region: ${region.name} (${region.level}, population ${region.populationLabel})`,
    `Local literacy context: ${region.contextNote}`,
    `Target population coverage: reach ${targetReachPercent}% of local adults (${readerPercentile}th-percentile reader).`,
    `Target reading grade: Grade ${targetGrade} (${describeGradeBand(targetGrade)}).`,
    `Draft metrics: Grade ${metrics.fleschKincaidGrade} (FK), ${metrics.wordCount} words, avg ${metrics.avgWordsPerSentence} words/sentence, ${metrics.complexWordPercent}% complex words, estimated local reach ${estimatedReach}%.`,
    "",
    "Draft to review:",
    '"""',
    text,
    '"""',
  ].join("\n");

  const startMs = Date.now();
  try {
    onProgress?.({
      phase: "reasoning",
      label: `Evaluating with ${decision.model}`,
      percent: 15,
      model: decision.model,
      tier: decision.tier,
      expectedMs,
    });

    const stream = await client.chat.completions.create({
      model: decision.model,
      stream: true,
      stream_options: { include_usage: true },
      ...(decision.reasoningEffort
        ? { reasoning_effort: decision.reasoningEffort }
        : !isReasoningModel(decision.model)
          ? { temperature: 0.25 }
          : {}),
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "editorial_readability_analysis",
          strict: true,
          schema: ANALYZE_JSON_SCHEMA,
        },
      },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    let content = "";
    let promptTokens: number | null = null;
    let completionTokens: number | null = null;
    let lastReportedPct = 15;
    let lastItems = 0;

    for await (const chunk of stream) {
      if (chunk.usage) {
        promptTokens = chunk.usage.prompt_tokens ?? null;
        completionTokens = chunk.usage.completion_tokens ?? null;
      }
      const delta = chunk.choices[0]?.delta?.content;
      if (!delta) continue;
      content += delta;

      if (onProgress) {
        const itemsFound = (content.match(/"issueTitle"\s*:/g) ?? []).length;
        let nextPct = Math.min(94, 48 + Math.round((content.length / 1400) * 44));
        let label = "Drafting verdict";

        if (itemsFound > 0) {
          label = `Flagging highlights (${itemsFound})`;
          nextPct = Math.min(95, Math.max(nextPct, 60 + itemsFound * 7));
        } else if (content.includes('"readerReaction"')) {
          label = "Modeling reader friction";
          nextPct = Math.max(nextPct, 55);
        }

        if (nextPct >= lastReportedPct + 3 || itemsFound !== lastItems) {
          lastReportedPct = Math.max(lastReportedPct, nextPct);
          lastItems = itemsFound;
          onProgress({
            phase: "streaming",
            label,
            percent: lastReportedPct,
            model: decision.model,
            tier: decision.tier,
            expectedMs,
            itemsFound,
          });
        }
      }
    }

    if (!content) {
      throw new OpenAIUpstreamError(
        "OpenAI returned an empty completion payload.",
        502,
        "OPENAI_EMPTY_RESPONSE"
      );
    }

    onProgress?.({
      phase: "finalizing",
      label: "Mapping highlights",
      percent: 98,
      model: decision.model,
      tier: decision.tier,
      expectedMs,
    });

    const parsed = AnalyzeResponseSchema.parse(JSON.parse(content));
    const latencyMs = Date.now() - startMs;

    return {
      summary: parsed.summary,
      readerReaction: parsed.readerReaction,
      strengths: parsed.strengths,
      annotations: parsed.annotations,
      metrics,
      targetGrade,
      estimatedReach,
      routing: {
        ...decision,
        latencyMs,
        promptTokens,
        completionTokens,
      },
    };
  } catch (err) {
    normalizeOpenAIError(err);
  }
}

const REWRITE_MODE_GUIDANCE: Record<RewriteMode, string> = {
  preserve_voice:
    "Keep the author's tone, cadence, and persuasive structure intact while lowering lexical and syntactic friction to hit the target reading grade.",
  campaign_direct:
    "Make the copy punchy, concrete, and persuasive for voters or customers in this region: active verbs, short impactful sentences, tangible stakes.",
  plain_civic:
    "Use clear, neutral, public-service plain language (similar to federal plain-language guidelines) focused on immediate comprehension and trust.",
};

export async function rewriteCopyWithOpenAI(params: {
  text: string;
  region: RegionProfile;
  targetReachPercent: number;
  mode: RewriteMode;
  routerPreference: RouterPreference;
  onProgress?: (event: StreamProgressEvent) => void;
}): Promise<RewriteResult> {
  const client = createOpenAIClient();
  const { text, region, targetReachPercent, mode, routerPreference, onProgress } =
    params;

  const beforeMetrics = analyzeReadability(text);
  const targetGrade = targetGradeForReach(region, targetReachPercent);
  const beforeReach = estimatedReachForGrade(
    region,
    beforeMetrics.fleschKincaidGrade
  );
  const readerPercentile = 100 - targetReachPercent;
  const gradeGap = Math.max(0, beforeMetrics.fleschKincaidGrade - targetGrade);

  const decision = selectModel({
    task: "rewrite",
    wordCount: beforeMetrics.wordCount,
    gradeGap,
    preference: routerPreference,
  });
  const expectedMs = TIER_BENCHMARK_MS[decision.tier];

  onProgress?.({
    phase: "routing",
    label: `Routing to ${decision.model}`,
    percent: 8,
    model: decision.model,
    tier: decision.tier,
    expectedMs,
  });

  const systemPrompt = [
    "You are an expert editorial rewriter specializing in calibrating political, civic, and marketing copy to regional adult reading levels.",
    "Rules:",
    "1. Preserve EVERY factual claim, policy detail, and core intent from the original text. Never invent facts, numbers, or promises.",
    "2. Calibrate sentence length and vocabulary tightly so the rewritten text lands close to the target Flesch-Kincaid grade level.",
    "3. Keep the rewrite natural, dignified, and persuasive for adult readers.",
    `4. Style directive: ${REWRITE_MODE_GUIDANCE[mode]}`,
    "5. Keep roughly similar paragraph structure unless splitting a dense block improves scannability.",
    "6. `toneAlignment`: ONE short sentence, max 14 words.",
    "7. `editorialNotes`: 2 to 3 crisp bullets, max 10 words each.",
  ].join("\n");

  const userPrompt = [
    `Region: ${region.name} (${region.level})`,
    `Local context: ${region.contextNote}`,
    `Target coverage: ${targetReachPercent}% of local adults (${readerPercentile}th-percentile reader).`,
    `Target grade level: Grade ${targetGrade} (${describeGradeBand(targetGrade)}).`,
    `Original measured grade: Grade ${beforeMetrics.fleschKincaidGrade} (${beforeMetrics.wordCount} words, ${beforeMetrics.avgWordsPerSentence} words/sentence).`,
    "",
    "Original draft:",
    '"""',
    text,
    '"""',
  ].join("\n");

  const startMs = Date.now();
  try {
    onProgress?.({
      phase: "reasoning",
      label: `Calibrating with ${decision.model}`,
      percent: 15,
      model: decision.model,
      tier: decision.tier,
      expectedMs,
    });

    const stream = await client.chat.completions.create({
      model: decision.model,
      stream: true,
      stream_options: { include_usage: true },
      ...(decision.reasoningEffort
        ? { reasoning_effort: decision.reasoningEffort }
        : !isReasoningModel(decision.model)
          ? { temperature: 0.35 }
          : {}),
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "editorial_readability_rewrite",
          strict: true,
          schema: REWRITE_JSON_SCHEMA,
        },
      },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    let content = "";
    let promptTokens: number | null = null;
    let completionTokens: number | null = null;
    let lastReportedPct = 15;
    const expectedChars = Math.max(450, text.length * 1.45);

    for await (const chunk of stream) {
      if (chunk.usage) {
        promptTokens = chunk.usage.prompt_tokens ?? null;
        completionTokens = chunk.usage.completion_tokens ?? null;
      }
      const delta = chunk.choices[0]?.delta?.content;
      if (!delta) continue;
      content += delta;

      if (onProgress) {
        const nextPct = Math.min(
          95,
          48 + Math.round((content.length / expectedChars) * 46)
        );
        const label = content.includes('"editorialNotes"')
          ? "Summarizing edits"
          : "Rewriting draft";
        if (nextPct >= lastReportedPct + 3) {
          lastReportedPct = Math.max(lastReportedPct, nextPct);
          onProgress({
            phase: "streaming",
            label,
            percent: lastReportedPct,
            model: decision.model,
            tier: decision.tier,
            expectedMs,
          });
        }
      }
    }

    if (!content) {
      throw new OpenAIUpstreamError(
        "OpenAI returned an empty rewrite payload.",
        502,
        "OPENAI_EMPTY_RESPONSE"
      );
    }

    onProgress?.({
      phase: "finalizing",
      label: "Computing diff",
      percent: 98,
      model: decision.model,
      tier: decision.tier,
      expectedMs,
    });

    const parsed = RewriteResponseSchema.parse(JSON.parse(content));
    const afterMetrics = analyzeReadability(parsed.rewrittenText);
    const afterReach = estimatedReachForGrade(
      region,
      afterMetrics.fleschKincaidGrade
    );
    const latencyMs = Date.now() - startMs;

    return {
      rewrittenText: parsed.rewrittenText,
      editorialNotes: parsed.editorialNotes,
      toneAlignment: parsed.toneAlignment,
      beforeMetrics,
      afterMetrics,
      beforeReach,
      afterReach,
      targetGrade,
      routing: {
        ...decision,
        latencyMs,
        promptTokens,
        completionTokens,
      },
    };
  } catch (err) {
    normalizeOpenAIError(err);
  }
}
