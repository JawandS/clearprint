export interface ReadabilityMetrics {
  wordCount: number;
  sentenceCount: number;
  syllableCount: number;
  complexWordCount: number;
  complexWordPercent: number;
  avgWordsPerSentence: number;
  avgSyllablesPerWord: number;
  fleschKincaidGrade: number;
  fleschReadingEase: number;
  gunningFog: number;
  estimatedReadSeconds: number;
}

function countSyllablesInWord(rawWord: string): number {
  const word = rawWord.toLowerCase().replace(/[^a-z]/g, "");
  if (!word) return 0;
  if (word.length <= 3) return 1;

  let trimmed = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  trimmed = trimmed.replace(/^y/, "");
  const vowelGroups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, vowelGroups ? vowelGroups.length : 1);
}

export function analyzeReadability(text: string): ReadabilityMetrics {
  const cleaned = text.trim();
  if (!cleaned) {
    return {
      wordCount: 0,
      sentenceCount: 0,
      syllableCount: 0,
      complexWordCount: 0,
      complexWordPercent: 0,
      avgWordsPerSentence: 0,
      avgSyllablesPerWord: 0,
      fleschKincaidGrade: 0,
      fleschReadingEase: 0,
      gunningFog: 0,
      estimatedReadSeconds: 0,
    };
  }

  const words = cleaned.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? [];
  const wordCount = words.length;
  const sentences = cleaned
    .split(/(?:[.!?]+(?:\s|$)|\n{2,})/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const sentenceCount = Math.max(1, sentences.length);

  let syllableCount = 0;
  let complexWordCount = 0;

  for (const word of words) {
    const syllables = countSyllablesInWord(word);
    syllableCount += syllables;
    if (syllables >= 3 && !/^[A-Z]/.test(word)) {
      complexWordCount += 1;
    }
  }

  const safeWords = Math.max(1, wordCount);
  const avgWordsPerSentence = wordCount / sentenceCount;
  const avgSyllablesPerWord = syllableCount / safeWords;
  const complexWordPercent = (complexWordCount / safeWords) * 100;

  const fleschKincaidGrade = Math.max(
    1,
    Math.min(
      18,
      0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59
    )
  );
  const fleschReadingEase = Math.max(
    0,
    Math.min(
      100,
      206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord
    )
  );
  const gunningFog = Math.max(
    1,
    Math.min(18, 0.4 * (avgWordsPerSentence + complexWordPercent))
  );

  return {
    wordCount,
    sentenceCount,
    syllableCount,
    complexWordCount,
    complexWordPercent: Number(complexWordPercent.toFixed(1)),
    avgWordsPerSentence: Number(avgWordsPerSentence.toFixed(1)),
    avgSyllablesPerWord: Number(avgSyllablesPerWord.toFixed(2)),
    fleschKincaidGrade: Number(fleschKincaidGrade.toFixed(1)),
    fleschReadingEase: Number(fleschReadingEase.toFixed(0)),
    gunningFog: Number(gunningFog.toFixed(1)),
    estimatedReadSeconds: Math.max(1, Math.round((wordCount / 215) * 60)),
  };
}

export type IssueCategory =
  | "verbose"
  | "jargon"
  | "sentence_length"
  | "audience_fit";

export type IssueSeverity = "high" | "medium" | "low";

export interface EditorialAnnotation {
  id: string;
  quote: string;
  occurrence: number;
  category: IssueCategory;
  severity: IssueSeverity;
  issueTitle: string;
  explanation: string;
  readerPerspective: string;
  suggestion: string;
  impactNote: string;
}

export interface ResolvedSpan {
  annotation: EditorialAnnotation;
  start: number;
  end: number;
}

function findNthIndexOf(
  haystack: string,
  needle: string,
  occurrence: number
): number {
  if (!needle) return -1;
  let fromIndex = 0;
  let foundIndex = -1;
  const target = Math.max(1, occurrence);
  for (let i = 0; i < target; i += 1) {
    foundIndex = haystack.indexOf(needle, fromIndex);
    if (foundIndex === -1) break;
    fromIndex = foundIndex + needle.length;
  }
  if (foundIndex !== -1) return foundIndex;
  return haystack.indexOf(needle);
}

/**
 * Resolves exact character ranges for annotations without overlapping spans.
 */
export function resolveAnnotationSpans(
  text: string,
  annotations: EditorialAnnotation[]
): ResolvedSpan[] {
  const candidates: ResolvedSpan[] = [];
  const lowerText = text.toLowerCase();

  for (const annotation of annotations) {
    const quote = annotation.quote.trim();
    if (!quote) continue;

    let start = findNthIndexOf(text, quote, annotation.occurrence);
    if (start === -1) {
      start = findNthIndexOf(lowerText, quote.toLowerCase(), annotation.occurrence);
    }
    if (start === -1) continue;

    candidates.push({
      annotation,
      start,
      end: start + quote.length,
    });
  }

  // Sort by start offset, preferring higher severity and shorter tighter spans when tied
  const severityRank: Record<IssueSeverity, number> = {
    high: 0,
    medium: 1,
    low: 2,
  };
  candidates.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const sevDiff =
      severityRank[a.annotation.severity] - severityRank[b.annotation.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.end - a.start - (b.end - b.start);
  });

  const nonOverlapping: ResolvedSpan[] = [];
  let cursor = 0;
  for (const span of candidates) {
    if (span.start < cursor) continue;
    nonOverlapping.push(span);
    cursor = span.end;
  }

  return nonOverlapping;
}

export interface DiffToken {
  type: "equal" | "del" | "add";
  value: string;
}

/**
 * Clean word/whitespace-preserving LCS diff for editorial rewrite review.
 */
export function computeWordDiff(
  original: string,
  rewritten: string
): DiffToken[] {
  const a = original.match(/\S+|\s+/g) ?? [];
  const b = rewritten.match(/\S+|\s+/g) ?? [];

  // Guard very large inputs so diff stays snappy in the browser
  if (a.length * b.length > 250000) {
    return [
      { type: "del", value: original },
      { type: "add", value: rewritten },
    ];
  }

  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const rawTokens: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      rawTokens.push({ type: "equal", value: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawTokens.push({ type: "del", value: a[i] });
      i += 1;
    } else {
      rawTokens.push({ type: "add", value: b[j] });
      j += 1;
    }
  }
  while (i < m) {
    rawTokens.push({ type: "del", value: a[i] });
    i += 1;
  }
  while (j < n) {
    rawTokens.push({ type: "add", value: b[j] });
    j += 1;
  }

  // Merge contiguous tokens of the same type
  const merged: DiffToken[] = [];
  for (const token of rawTokens) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === token.type) {
      prev.value += token.value;
    } else {
      merged.push({ ...token });
    }
  }
  return merged;
}
