export interface LinkedInFlag {
  id: string;
  label: string;
  detail: string;
}

export interface LinkedInMetrics {
  wordCount: number;
  hookWords: number;
  hookChars: number;
  paragraphCount: number;
  flags: LinkedInFlag[];
}

const BANNED_PHRASES: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\beven in the age of ai\b/i, label: "Cliché: 'even in the age of AI'" },
  { pattern: /\bgame[- ]changer\b/i, label: "Cliché: 'game-changer'" },
  { pattern: /\bdemocratiz(?:e|ing|ation)\b/i, label: "Cliché: 'democratize'" },
  { pattern: /\bexcited to share\b/i, label: "Cliché: 'excited to share'" },
  { pattern: /\b(?:the|that|functional) gap\b/i, label: "Crutch phrase: 'gap'" },
  { pattern: /\bcurious if anyone else\b/i, label: "Generic engagement-bait closer" },
  { pattern: /\ba dream come true\b/i, label: "Overly dramatic phrasing" },
  { pattern: /\bisn['’]t just [^.!?]+\.\s*it['’]s\b/i, label: "Symmetrical antithesis opener" },
];

const EMOJI_REGEX = /\p{Extended_Pictographic}/u;

export function analyzeLinkedInPost(text: string): LinkedInMetrics {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      wordCount: 0,
      hookWords: 0,
      hookChars: 0,
      paragraphCount: 0,
      flags: [],
    };
  }

  const words = trimmed.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? [];
  const paragraphs = trimmed
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const firstLine = trimmed.split(/\n/)[0]?.trim() ?? "";
  const firstSentence = firstLine.split(/(?<=[.!?])\s+/)[0] ?? firstLine;
  const hookWords = (
    firstSentence.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []
  ).length;

  const flags: LinkedInFlag[] = [];

  if (trimmed.includes("—")) {
    flags.push({
      id: "em-dash",
      label: "Em dash",
      detail: "Replace em dashes (—) with colons or parentheses.",
    });
  }

  if (/(^|\s)#[A-Za-z0-9_]+/.test(trimmed)) {
    flags.push({
      id: "hashtags",
      label: "Hashtags",
      detail: "Remove hashtags from the post body.",
    });
  }

  if (EMOJI_REGEX.test(trimmed)) {
    flags.push({
      id: "emoji",
      label: "Emoji",
      detail: "Remove emojis to keep the register grounded.",
    });
  }

  if (/https?:\/\/\S+/i.test(trimmed)) {
    flags.push({
      id: "body-link",
      label: "Link in body",
      detail: "Move external links into the first comment for reach.",
    });
  }

  if (hookWords > 16) {
    flags.push({
      id: "long-hook",
      label: `Long hook (${hookWords}w)`,
      detail: "Tighten the opening sentence under ~15 words before '...more'.",
    });
  }

  // Check consecutive "I ..." sentence starts
  const sentences = trimmed
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  let stackedI = 0;
  for (let i = 1; i < sentences.length; i += 1) {
    if (/^I['’]?\b/.test(sentences[i]) && /^I['’]?\b/.test(sentences[i - 1])) {
      stackedI += 1;
    }
  }
  if (stackedI >= 2) {
    flags.push({
      id: "stacked-i",
      label: "Stacked 'I' starts",
      detail: "Vary consecutive sentence openings to break repetitive rhythm.",
    });
  }

  // Check choppy broetry (4+ single-sentence short lines in a row)
  const lines = trimmed
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length >= 6 && words.length / lines.length < 13) {
    flags.push({
      id: "broetry",
      label: "Choppy line pacing",
      detail: "Group related ideas into cohesive 2 to 3 sentence paragraphs.",
    });
  }

  for (const rule of BANNED_PHRASES) {
    if (rule.pattern.test(trimmed)) {
      flags.push({
        id: `slop-${rule.label}`,
        label: rule.label,
        detail: "Flagged by your LinkedIn anti-AI-slop rules.",
      });
    }
  }

  return {
    wordCount: words.length,
    hookWords,
    hookChars: firstLine.length,
    paragraphCount: paragraphs.length,
    flags,
  };
}
