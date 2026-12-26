import type { LinkedInSpecificEdit } from "./linkedin-astra";
import type { AnalysisResult, RewriteResult } from "./openai-router";
import type { RegionProfile } from "./regions";

export interface SavedLinkedInTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  selectionPreview?: string | null;
  hadImage?: boolean;
  edits?: LinkedInSpecificEdit[];
  appliedIds?: string[];
  model?: string;
  latencyMs?: number;
}

export interface HistoryEntry {
  id: string;
  createdAt: number;
  kind: "analyze" | "rewrite" | "linkedin";
  region: RegionProfile;
  targetReach: number;
  draft: string;
  firstComment?: string;
  linkedInTurns?: SavedLinkedInTurn[];
  snippet: string;
  draftGrade: number;
  targetGrade: number;
  estimatedReach: number;
  model: string;
  analysis?: AnalysisResult | null;
  rewrite?: RewriteResult | null;
}

const STORAGE_KEY = "clearprint_history_v1";
const MAX_ENTRIES = 25;

export function loadHistory(): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_ENTRIES))
    );
  } catch {
    // Ignore quota errors cleanly.
  }
}

export function makeSnippet(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 68 ? `${clean.slice(0, 68)}…` : clean;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
