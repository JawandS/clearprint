import OpenAI from "openai";
import { z } from "zod";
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

export function getRouterModels(): RouterConfig {
  return {
    fast: process.env.OPENAI_MODEL_FAST?.trim() || "gpt-4.1-mini",
    standard: process.env.OPENAI_MODEL_STANDARD?.trim() || "gpt-4.1",
    deep: process.env.OPENAI_MODEL_DEEP?.trim() || "gpt-5",
  };
}

export function getOpenAIConfigStatus() {
  const configured = Boolean(process.env.OPENAI_API_KEY?.trim());
  const variablesUrl =
    process.env.RAILWAY_VARIABLES_URL?.trim() ||
    (process.env.RAILWAY_PROJECT_ID && process.env.RAILWAY_SERVICE_ID
      ? `https://railway.com/project/${process.env.RAILWAY_PROJECT_ID}/service/${process.env.RAILWAY_SERVICE_ID}/variables`
      : null);

  return {
    configured,
    models: getRouterModels(),
    variablesUrl,
  };
}

/**
 * Strictly requires OPENAI_API_KEY on the server.
 * Global rule: fail fast and early with zero fallback.
 */
function createOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new OpenAIConfigError(
      "OPENAI_API_KEY is missing on the server. Add OPENAI_API_KEY in Railway Service Variables and redeploy."
    );
  }
  return new OpenAI({ apiKey });
}

export interface RoutingDecision {
  tier: ModelTier;
  model: string;
  overridden: boolean;
  reasoningEffort: "low" | null;
  reasons: string[];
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
      reasons: [`Manual tier override: ${preference} (${model}).`],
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
      reasons.push(`Large reading-level gap (+${gradeGap.toFixed(1)} grades)`);
    }
    if (task === "rewrite" && wordCount > 220 && gradeGap >= 3.0) {
      reasons.push("Substantial multi-paragraph rewrite calibration");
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
    if (task === "rewrite") reasons.push("Full rewrite requires voice preservation");
    if (wordCount > 130) reasons.push(`Medium draft (${wordCount} words)`);
    if (gradeGap >= 2.0) {
      reasons.push(`Moderate reading-level gap (+${gradeGap.toFixed(1)} grades)`);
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

  reasons.push(`Concise draft (${wordCount} words) with close grade alignment`);
  const model = models.fast;
  return {
    tier: "fast",
    model,
    overridden: false,
    reasoningEffort: isReasoningModel(model) ? "low" : null,
    reasons,
  };
}

function isReasoningModel(model: string): boolean {
  return /^(gpt-5|o1|o3|o4)/i.test(model);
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
}): Promise<AnalysisResult> {
  const client = createOpenAIClient();
  const { text, region, targetReachPercent, routerPreference } = params;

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

  const systemPrompt = [
    "You are an expert civic, political, and marketing copy editor specializing in regional reading-level calibration.",
    "Your job is to inspect a draft against a specific geographic population and reading-grade target, then return surgical inline annotations.",
    "Rules:",
    "1. Every annotation `quote` MUST be an EXACT, verbatim substring copied character-for-character from the user's draft (never paraphrase or alter punctuation inside `quote`).",
    "2. Prefer short, high-impact phrases or single dense clauses (2 to 18 words) rather than highlighting whole paragraphs, so highlights stay scannable.",
    "3. Keep `annotations` ordered as they appear in the draft and avoid overlapping quotes.",
    "4. Provide 4 to 10 annotations when there are meaningful issues, or fewer if the text already fits the target cleanly.",
    "5. Write in direct, plain, non-preachy editorial prose. Never use antithesis cliches like 'clarity, not noise'. Never invent statistics.",
    "6. `readerPerspective` must vividly and respectfully explain how an adult reader at the target percentile in this specific region experiences that phrase (e.g., where they pause, misread, or tune out).",
    "7. `suggestion` must be a drop-in replacement that can directly substitute for `quote` in context without breaking grammar.",
  ].join("\n");

  const userPrompt = [
    `Region: ${region.name} (${region.level}, population ${region.populationLabel})`,
    `Local literacy context: ${region.contextNote}`,
    `Target population coverage: reach ${targetReachPercent}% of local adults (the ${readerPercentile}th-percentile reader).`,
    `Target reading grade: Grade ${targetGrade} (${describeGradeBand(targetGrade)}).`,
    `Draft measured metrics: Grade ${metrics.fleschKincaidGrade} (Flesch-Kincaid), ${metrics.wordCount} words, avg ${metrics.avgWordsPerSentence} words/sentence, ${metrics.complexWordPercent}% complex words, estimated local reach ${estimatedReach}%.`,
    "",
    "Draft to review:",
    '"""',
    text,
    '"""',
  ].join("\n");

  const startMs = Date.now();
  try {
    const completion = await client.chat.completions.create({
      model: decision.model,
      ...(decision.reasoningEffort
        ? { reasoning_effort: decision.reasoningEffort }
        : { temperature: 0.25 }),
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

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      throw new OpenAIUpstreamError(
        "OpenAI returned an empty completion payload.",
        502,
        "OPENAI_EMPTY_RESPONSE"
      );
    }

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
        promptTokens: completion.usage?.prompt_tokens ?? null,
        completionTokens: completion.usage?.completion_tokens ?? null,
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
}): Promise<RewriteResult> {
  const client = createOpenAIClient();
  const { text, region, targetReachPercent, mode, routerPreference } = params;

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

  const systemPrompt = [
    "You are an expert editorial rewriter specializing in calibrating political, civic, and marketing copy to regional adult reading levels.",
    "Rules:",
    "1. Preserve EVERY factual claim, policy detail, and core intent from the original text. Never invent facts, numbers, or promises.",
    "2. Calibrate sentence length and vocabulary tightly so the rewritten text lands close to the target Flesch-Kincaid grade level.",
    "3. Keep the rewrite natural, dignified, and persuasive for adult readers. Plain language should respect adult intelligence.",
    `4. Style directive: ${REWRITE_MODE_GUIDANCE[mode]}`,
    "5. Keep roughly similar paragraph structure unless splitting a dense block clearly improves scannability.",
    "6. In `editorialNotes`, list 3 to 4 specific edits you made.",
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
    const completion = await client.chat.completions.create({
      model: decision.model,
      ...(decision.reasoningEffort
        ? { reasoning_effort: decision.reasoningEffort }
        : { temperature: 0.35 }),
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

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      throw new OpenAIUpstreamError(
        "OpenAI returned an empty rewrite payload.",
        502,
        "OPENAI_EMPTY_RESPONSE"
      );
    }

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
        promptTokens: completion.usage?.prompt_tokens ?? null,
        completionTokens: completion.usage?.completion_tokens ?? null,
      },
    };
  } catch (err) {
    normalizeOpenAIError(err);
  }
}
