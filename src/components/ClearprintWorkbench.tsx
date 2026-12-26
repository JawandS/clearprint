"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  formatRelativeTime,
  type HistoryEntry,
  loadHistory,
  makeSnippet,
  type SavedLinkedInTurn,
  saveHistory,
} from "@/lib/history";
import type {
  AnalysisResult,
  ModelTier,
  RewriteMode,
  RewriteResult,
  RouterConfig,
  RouterPreference,
  StreamProgressEvent,
} from "@/lib/openai-router";
import {
  analyzeReadability,
  computeWordDiff,
  type EditorialAnnotation,
  type IssueCategory,
  resolveAnnotationSpans,
} from "@/lib/readability";
import {
  DEFAULT_REGION_ID,
  estimatedReachForGrade,
  getRegionById,
  REGIONS,
  type RegionProfile,
  targetGradeForReach,
} from "@/lib/regions";
import { SAMPLE_DRAFTS } from "@/lib/samples";
import { AccessDialog, type AccessStatus } from "./AccessDialog";
import { DistributionScrubber } from "./DistributionScrubber";
import {
  CheckIcon,
  ClockIcon,
  CloseIcon,
  CopyIcon,
  KeyIcon,
  LockIcon,
  MonitorIcon,
  RewriteIcon,
  ScanIcon,
  TrashIcon,
} from "./Icons";
import { InfoTip } from "./InfoTip";
import { LinkedInWorkspace } from "./LinkedInWorkspace";
import { RegionMapPicker } from "./RegionMapPicker";
import { ThemeToggle } from "./ThemeToggle";

interface ClearprintWorkbenchProps {
  initialStatus: AccessStatus;
}

type AppMode = "readability" | "linkedin";
type ManuscriptTab = "edit" | "annotated" | "diff";
type RewriteViewMode = "clean" | "compare" | "redline";

interface ProgressState {
  active: boolean;
  percent: number;
  label: string;
  elapsedMs: number;
  done: boolean;
}

const CATEGORY_META: Record<IssueCategory, string> = {
  verbose: "Verbose",
  jargon: "Jargon",
  sentence_length: "Length",
  audience_fit: "Fit",
};

const REWRITE_MODE_LABELS: Record<RewriteMode, string> = {
  preserve_voice: "Keep My Tone",
  campaign_direct: "Persuasive / Campaign",
  plain_civic: "Plain Civic Standard",
};

const BENCHMARK_MS: Record<ModelTier, number> = {
  fast: 10000,
  standard: 13500,
  deep: 26000,
};

function predictAutoModel(
  models: RouterConfig,
  task: "analyze" | "rewrite",
  wordCount: number,
  gradeGap: number
): { tier: ModelTier; model: string } {
  if (
    wordCount > 420 ||
    gradeGap >= 4.5 ||
    (task === "rewrite" && wordCount > 220 && gradeGap >= 3.0)
  ) {
    return { tier: "deep", model: models.deep };
  }
  if (task === "rewrite" || wordCount > 130 || gradeGap >= 2.0) {
    return { tier: "standard", model: models.standard };
  }
  return { tier: "fast", model: models.fast };
}

export function ClearprintWorkbench({
  initialStatus,
}: ClearprintWorkbenchProps) {
  const draftId = useId();
  const sampleId = useId();
  const toneId = useId();
  const routerId = useId();

  const [appMode, setAppMode] = useState<AppMode>("readability");
  const [linkedInPost, setLinkedInPost] = useState<string>("");
  const [linkedInComment, setLinkedInComment] = useState<string>("");
  const [linkedInTurns, setLinkedInTurns] = useState<SavedLinkedInTurn[]>([]);
  const [linkedInSessionId, setLinkedInSessionId] = useState<string | null>(null);

  const [access, setAccess] = useState<AccessStatus>(initialStatus);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogReason, setDialogReason] = useState<string | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const historyWrapRef = useRef<HTMLDivElement | null>(null);

  const [region, setRegion] = useState<RegionProfile>(
    () => getRegionById(DEFAULT_REGION_ID) ?? REGIONS[0]
  );
  const [targetReach, setTargetReach] = useState<number>(80);
  const [draft, setDraft] = useState<string>(SAMPLE_DRAFTS[0].text);
  const [selectedSample, setSelectedSample] = useState<string>(
    SAMPLE_DRAFTS[0].id
  );
  const [activeTab, setActiveTab] = useState<ManuscriptTab>("edit");

  const [routerPref, setRouterPref] = useState<RouterPreference>("auto");
  const [rewriteMode, setRewriteMode] = useState<RewriteMode>("preserve_voice");

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [rewrite, setRewrite] = useState<RewriteResult | null>(null);
  const [rewriteDraft, setRewriteDraft] = useState<string>("");
  const [rewriteView, setRewriteView] = useState<RewriteViewMode>("clean");
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<
    string | null
  >(null);
  const [categoryFilter, setCategoryFilter] = useState<"all" | IssueCategory>(
    "all"
  );

  const [analyzing, setAnalyzing] = useState(false);
  const [rewriting, setRewriting] = useState(false);
  const [progress, setProgress] = useState<ProgressState>({
    active: false,
    percent: 0,
    label: "",
    elapsedMs: 0,
    done: false,
  });

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>("");
  const [copiedRewrite, setCopiedRewrite] = useState(false);

  const cardRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const markRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Load saved analysis history on mount
  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  // Close history overlay on outside click / Escape
  useEffect(() => {
    if (!historyOpen) return;
    const onDown = (event: PointerEvent) => {
      if (
        historyWrapRef.current &&
        !historyWrapRef.current.contains(event.target as Node)
      ) {
        setHistoryOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHistoryOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [historyOpen]);

  const metrics = useMemo(() => analyzeReadability(draft), [draft]);
  const targetGrade = useMemo(
    () => targetGradeForReach(region, targetReach),
    [region, targetReach]
  );
  const estimatedReach = useMemo(
    () =>
      metrics.wordCount > 0
        ? estimatedReachForGrade(region, metrics.fleschKincaidGrade)
        : 0,
    [metrics.fleschKincaidGrade, metrics.wordCount, region]
  );
  const gradeGap = useMemo(
    () =>
      metrics.wordCount > 0
        ? Number((metrics.fleschKincaidGrade - targetGrade).toFixed(1))
        : 0,
    [metrics.fleschKincaidGrade, metrics.wordCount, targetGrade]
  );

  const predictedRoute = useMemo(() => {
    if (routerPref !== "auto") {
      return { tier: routerPref, model: access.models[routerPref] };
    }
    return predictAutoModel(
      access.models,
      "analyze",
      metrics.wordCount,
      Math.max(0, gradeGap)
    );
  }, [access.models, gradeGap, metrics.wordCount, routerPref]);

  const activeAnnotations = useMemo(() => {
    if (!analysis) return [];
    if (categoryFilter === "all") return analysis.annotations;
    return analysis.annotations.filter((a) => a.category === categoryFilter);
  }, [analysis, categoryFilter]);

  const resolvedSpans = useMemo(
    () => resolveAnnotationSpans(draft, activeAnnotations),
    [activeAnnotations, draft]
  );

  const diffTokens = useMemo(() => {
    if (!rewrite) return [];
    return computeWordDiff(draft, rewriteDraft || rewrite.rewrittenText);
  }, [draft, rewrite, rewriteDraft]);

  const categoryCounts = useMemo(() => {
    const counts: Record<IssueCategory, number> = {
      verbose: 0,
      jargon: 0,
      sentence_length: 0,
      audience_fit: 0,
    };
    if (!analysis) return counts;
    for (const item of analysis.annotations) {
      counts[item.category] += 1;
    }
    return counts;
  }, [analysis]);

  const pushHistory = useCallback(
    (entry: Omit<HistoryEntry, "id" | "createdAt">) => {
      setHistory((prev) => {
        const next: HistoryEntry[] = [
          {
            ...entry,
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            createdAt: Date.now(),
          },
          ...prev,
        ].slice(0, 25);
        saveHistory(next);
        return next;
      });
    },
    []
  );

  const deleteHistoryItem = (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveHistory(next);
      return next;
    });
  };

  const clearAllHistory = () => {
    setHistory([]);
    saveHistory([]);
  };

  const upsertLinkedInHistory = useCallback(
    (meta: {
      post: string;
      firstComment: string;
      turns: SavedLinkedInTurn[];
      wordCount: number;
      model: string;
    }) => {
      const id =
        linkedInSessionId ??
        `li-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      if (!linkedInSessionId) setLinkedInSessionId(id);

      setHistory((prev) => {
        const entry: HistoryEntry = {
          id,
          createdAt: Date.now(),
          kind: "linkedin",
          region,
          targetReach: 80,
          draft: meta.post,
          firstComment: meta.firstComment,
          linkedInTurns: meta.turns,
          snippet: makeSnippet(meta.post || "LinkedIn draft"),
          draftGrade: 0,
          targetGrade: 0,
          estimatedReach: meta.wordCount,
          model: meta.model,
        };
        const withoutCurrent = prev.filter((item) => item.id !== id);
        const next = [entry, ...withoutCurrent].slice(0, 25);
        saveHistory(next);
        return next;
      });
    },
    [linkedInSessionId, region]
  );

  const restoreHistoryEntry = (entry: HistoryEntry) => {
    if (entry.kind === "linkedin") {
      setAppMode("linkedin");
      setLinkedInPost(entry.draft);
      setLinkedInComment(entry.firstComment ?? "");
      setLinkedInTurns(entry.linkedInTurns ?? []);
      setLinkedInSessionId(entry.id);
      setHistoryOpen(false);
      setAnnouncement("Restored LinkedIn draft and Astra chat.");
      return;
    }
    setAppMode("readability");
    setRegion(entry.region);
    setTargetReach(entry.targetReach);
    setDraft(entry.draft);
    setSelectedSample("");
    setAnalysis(entry.analysis ?? null);
    setRewrite(entry.rewrite ?? null);
    setRewriteDraft(entry.rewrite?.rewrittenText ?? "");
    setRewriteView("clean");
    setCategoryFilter("all");
    setSelectedAnnotationId(entry.analysis?.annotations[0]?.id ?? null);
    setActiveTab(
      entry.kind === "rewrite" && entry.rewrite
        ? "diff"
        : entry.analysis
          ? "annotated"
          : "edit"
    );
    setHistoryOpen(false);
    setAnnouncement(`Restored ${entry.region.shortName} analysis.`);
  };

  const openAccessModal = (reason: string | null = null) => {
    setDialogReason(reason);
    setDialogOpen(true);
  };

  const handleSampleChange = (sampleIdValue: string) => {
    setSelectedSample(sampleIdValue);
    const sample = SAMPLE_DRAFTS.find((s) => s.id === sampleIdValue);
    if (!sample) return;
    setDraft(sample.text);
    const nextRegion = getRegionById(sample.recommendedRegionId);
    if (nextRegion) setRegion(nextRegion);
    setTargetReach(sample.recommendedReach);
    setAnalysis(null);
    setRewrite(null);
    setSelectedAnnotationId(null);
    setErrorMessage(null);
    setActiveTab("edit");
  };

  /**
   * Streams SSE progress events from /api/analyze or /api/rewrite while smoothly
   * pacing the reasoning phase using real benchmark durations.
   */
  const runStreamedRequest = async <T,>(
    endpoint: string,
    payload: Record<string, unknown>,
    initialRoute: { tier: ModelTier; model: string },
    initialLabel: string
  ): Promise<T | null> => {
    const startedAt = Date.now();
    let expectedMs = BENCHMARK_MS[initialRoute.tier];
    let serverFloorPct = 8;
    let currentLabel = initialLabel;

    setProgress({
      active: true,
      percent: 8,
      label: initialLabel,
      elapsedMs: 0,
      done: false,
    });

    const ticker = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      // Smoothly advance during reasoning up to 46% before streaming tokens take over
      const timeProgress =
        12 + Math.round(34 * (1 - Math.exp(-elapsed / (expectedMs * 0.52))));
      setProgress((prev) => {
        if (!prev.active) return prev;
        return {
          ...prev,
          elapsedMs: elapsed,
          percent: Math.max(prev.percent, serverFloorPct, Math.min(46, timeProgress)),
          label: currentLabel,
        };
      });
    }, 120);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify(payload),
      });

      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || !contentType.includes("text/event-stream") || !response.body) {
        const errData = await response.json().catch(() => ({}));
        if (errData.code === "PASSPHRASE_REQUIRED") {
          setAccess((prev) => ({ ...prev, unlocked: false }));
          openAccessModal(errData.error);
          return null;
        }
        if (errData.code === "OPENAI_KEY_MISSING") {
          setAccess((prev) => ({ ...prev, configured: false }));
          openAccessModal(errData.error);
          return null;
        }
        setErrorMessage(errData.error || `Request failed (HTTP ${response.status}).`);
        return null;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalResult: T | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const line = frame
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!line) continue;
          const event = JSON.parse(line.slice(6)) as
            | { type: "progress"; progress: StreamProgressEvent }
            | { type: "done"; result: T }
            | { type: "error"; error: string; code?: string };

          if (event.type === "progress") {
            expectedMs = event.progress.expectedMs || expectedMs;
            serverFloorPct = Math.max(serverFloorPct, event.progress.percent);
            currentLabel = event.progress.label;
            setProgress({
              active: true,
              percent: serverFloorPct,
              label: currentLabel,
              elapsedMs: Date.now() - startedAt,
              done: false,
            });
          } else if (event.type === "error") {
            if (event.code === "OPENAI_KEY_MISSING") {
              setAccess((prev) => ({ ...prev, configured: false }));
              openAccessModal(event.error);
            } else {
              setErrorMessage(event.error);
            }
            return null;
          } else if (event.type === "done") {
            finalResult = event.result;
          }
        }
      }

      if (finalResult) {
        setProgress({
          active: false,
          percent: 100,
          label: "Complete",
          elapsedMs: Date.now() - startedAt,
          done: true,
        });
        window.setTimeout(() => {
          setProgress((prev) => (prev.done ? { ...prev, done: false, percent: 0 } : prev));
        }, 900);
      }
      return finalResult;
    } catch {
      setErrorMessage(`Network error calling ${endpoint}.`);
      return null;
    } finally {
      window.clearInterval(ticker);
      setProgress((prev) => (prev.active ? { ...prev, active: false } : prev));
    }
  };

  const handleAnalyze = async () => {
    setErrorMessage(null);
    if (!access.unlocked) {
      openAccessModal("Enter passphrase to unlock OpenAI.");
      return;
    }
    if (!access.configured) {
      openAccessModal("Save your OpenAI API key to run analysis.");
      return;
    }

    setAnalyzing(true);
    try {
      const result = await runStreamedRequest<AnalysisResult>(
        "/api/analyze",
        {
          text: draft,
          regionId: region.id,
          targetReachPercent: targetReach,
          routerPreference: routerPref,
        },
        predictedRoute,
        `Evaluating with ${predictedRoute.model}`
      );
      if (!result) return;

      setAnalysis(result);
      setCategoryFilter("all");
      setSelectedAnnotationId(result.annotations[0]?.id ?? null);
      setActiveTab("annotated");
      pushHistory({
        kind: "analyze",
        region,
        targetReach,
        draft,
        snippet: makeSnippet(draft),
        draftGrade: result.metrics.fleschKincaidGrade,
        targetGrade: result.targetGrade,
        estimatedReach: result.estimatedReach,
        model: result.routing.model,
        analysis: result,
        rewrite,
      });
      setAnnouncement(`${result.annotations.length} highlights found.`);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRewrite = async () => {
    setErrorMessage(null);
    if (!access.unlocked) {
      openAccessModal("Enter passphrase to unlock OpenAI.");
      return;
    }
    if (!access.configured) {
      openAccessModal("Save your OpenAI API key to generate rewrites.");
      return;
    }

    const rewriteRoute =
      routerPref !== "auto"
        ? { tier: routerPref, model: access.models[routerPref] }
        : predictAutoModel(
            access.models,
            "rewrite",
            metrics.wordCount,
            Math.max(0, gradeGap)
          );

    setRewriting(true);
    try {
      const result = await runStreamedRequest<RewriteResult>(
        "/api/rewrite",
        {
          text: draft,
          regionId: region.id,
          targetReachPercent: targetReach,
          mode: rewriteMode,
          routerPreference: routerPref,
        },
        rewriteRoute,
        `Rewriting with ${rewriteRoute.model}`
      );
      if (!result) return;

      setRewrite(result);
      setRewriteDraft(result.rewrittenText);
      setRewriteView("clean");
      setActiveTab("diff");
      pushHistory({
        kind: "rewrite",
        region,
        targetReach,
        draft,
        snippet: makeSnippet(draft),
        draftGrade: result.beforeMetrics.fleschKincaidGrade,
        targetGrade: result.targetGrade,
        estimatedReach: result.afterReach,
        model: result.routing.model,
        analysis,
        rewrite: result,
      });
      setAnnouncement(
        `Rewrite ready: Grade ${result.afterMetrics.fleschKincaidGrade}.`
      );
    } finally {
      setRewriting(false);
    }
  };

  const handleSelectHighlight = (id: string, source: "manuscript" | "card") => {
    setSelectedAnnotationId(id);
    if (source === "manuscript") {
      cardRefs.current[id]?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    } else {
      if (activeTab !== "annotated") setActiveTab("annotated");
      requestAnimationFrame(() => {
        markRefs.current[id]?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      });
    }
  };

  const handleApplySuggestion = (annotation: EditorialAnnotation) => {
    const spans = resolveAnnotationSpans(draft, [annotation]);
    if (spans.length === 0) {
      setErrorMessage("Phrase changed since last scan. Re-run Analyze.");
      return;
    }
    const { start, end } = spans[0];
    setDraft(draft.slice(0, start) + annotation.suggestion + draft.slice(end));
    if (analysis) {
      const remaining = analysis.annotations.filter(
        (item) => item.id !== annotation.id
      );
      setAnalysis({ ...analysis, annotations: remaining });
      setSelectedAnnotationId(remaining[0]?.id ?? null);
    }
    setAnnouncement(`Applied ${annotation.issueTitle}.`);
  };

  const handleAcceptRewrite = () => {
    if (!rewrite) return;
    setDraft(rewriteDraft || rewrite.rewrittenText);
    setAnalysis(null);
    setRewrite(null);
    setRewriteDraft("");
    setSelectedAnnotationId(null);
    setActiveTab("edit");
    setAnnouncement("Rewrite applied to draft.");
  };

  const handleCopyRewrite = async () => {
    if (!rewrite) return;
    try {
      await navigator.clipboard.writeText(rewriteDraft || rewrite.rewrittenText);
      setCopiedRewrite(true);
      setTimeout(() => setCopiedRewrite(false), 1600);
    } catch {
      setErrorMessage("Clipboard copy failed.");
    }
  };

  const renderAnnotatedDraft = () => {
    if (!analysis) {
      return (
        <div className="manuscript-empty">
          Run <strong>Analyze</strong> to highlight friction spans.
        </div>
      );
    }

    const segments: React.ReactNode[] = [];
    let cursor = 0;

    for (const span of resolvedSpans) {
      if (span.start > cursor) {
        segments.push(
          <span key={`p-${cursor}`}>{draft.slice(cursor, span.start)}</span>
        );
      }
      const { annotation } = span;
      const isActive = annotation.id === selectedAnnotationId;
      segments.push(
        <mark key={annotation.id} className="hl-mark">
          <button
            ref={(el) => {
              markRefs.current[annotation.id] = el;
            }}
            type="button"
            className={`hl-trigger hl-trigger--${annotation.category} ${
              isActive ? "hl-trigger--active" : ""
            }`}
            aria-pressed={isActive}
            aria-label={`${CATEGORY_META[annotation.category]}: ${annotation.issueTitle}`}
            onClick={() => handleSelectHighlight(annotation.id, "manuscript")}
          >
            {draft.slice(span.start, span.end)}
          </button>
        </mark>
      );
      cursor = span.end;
    }

    if (cursor < draft.length) {
      segments.push(<span key={`p-${cursor}`}>{draft.slice(cursor)}</span>);
    }

    return <div className="manuscript-annotated">{segments}</div>;
  };

  const isApiReady = access.unlocked && access.configured;
  const busy = analyzing || rewriting;
  const gapToneClass =
    metrics.wordCount === 0
      ? ""
      : gradeGap <= 0.6
        ? "metric-value--good"
        : "metric-value--warn";

  return (
    <div className="page-shell">
      <a href="#workbench-heading" className="skip-link visually-hidden">
        Skip to editor
      </a>

      <header className="masthead">
        <div className="brand-block">
          <h1 id="workbench-heading" tabIndex={-1} className="brand-title">
            Clearprint<span className="brand-tld">.</span>
          </h1>
          <InfoTip label="About Clearprint">
            {appMode === "linkedin"
              ? "LinkedIn editorial studio powered by OpenAI's Astra with your writing playbook, line-selection chat, and image inspection."
              : "Tests drafts against local adult reading levels (NCES PIAAC + U.S. Census ACS)."}
          </InfoTip>
        </div>

        <div className="mode-switch" role="tablist" aria-label="Workspace mode">
          <button
            type="button"
            role="tab"
            className="mode-switch__btn"
            aria-selected={appMode === "readability"}
            onClick={() => setAppMode("readability")}
          >
            Readability
          </button>
          <button
            type="button"
            role="tab"
            className="mode-switch__btn"
            aria-selected={appMode === "linkedin"}
            onClick={() => setAppMode("linkedin")}
          >
            LinkedIn
          </button>
        </div>

        <div className="masthead-actions">
          <div ref={historyWrapRef} className="history-wrap">
            <button
              type="button"
              className="icon-btn"
              aria-label={`Analysis history (${history.length} saved)`}
              aria-expanded={historyOpen}
              aria-haspopup="dialog"
              onClick={() => setHistoryOpen((prev) => !prev)}
            >
              <ClockIcon size={18} />
              {history.length > 0 && (
                <span className="corner-count tabular" aria-hidden="true">
                  {history.length > 9 ? "9+" : history.length}
                </span>
              )}
            </button>

            {historyOpen && (
              <div
                className="history-overlay"
                role="dialog"
                aria-label="Saved analyses"
              >
                <div className="history-overlay__head">
                  <span className="history-overlay__title">History</span>
                  <div className="action-group">
                    {history.length > 0 && (
                      <button
                        type="button"
                        className="map-quick-link"
                        onClick={clearAllHistory}
                      >
                        Clear all
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm"
                      aria-label="Close history"
                      onClick={() => setHistoryOpen(false)}
                    >
                      <CloseIcon size={14} />
                    </button>
                  </div>
                </div>

                {history.length === 0 ? (
                  <p className="history-empty">No saved runs yet.</p>
                ) : (
                  <ul className="history-list">
                    {history.map((entry) => (
                      <li key={entry.id} className="history-item">
                        <button
                          type="button"
                          className="history-item__btn"
                          onClick={() => restoreHistoryEntry(entry)}
                        >
                          <div className="history-item__top tabular">
                            <strong>
                              {entry.kind === "linkedin"
                                ? "LinkedIn Post"
                                : entry.region.shortName}
                            </strong>
                            <span>
                              {entry.kind === "linkedin"
                                ? `${entry.linkedInTurns?.length ?? 0} msgs · ${formatRelativeTime(entry.createdAt)}`
                                : `G${entry.draftGrade.toFixed(1)} · ${entry.estimatedReach}% · ${formatRelativeTime(entry.createdAt)}`}
                            </span>
                          </div>
                          <span className="history-item__snippet">
                            {entry.snippet}
                          </span>
                          <span className="history-item__meta tabular">
                            {entry.kind === "linkedin"
                              ? "LinkedIn"
                              : entry.kind === "rewrite"
                                ? "Rewrite"
                                : "Analyze"}{" "}
                            · {entry.model}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--sm history-item__del"
                          aria-label="Delete history entry"
                          onClick={() => deleteHistoryItem(entry.id)}
                        >
                          <TrashIcon size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="icon-btn icon-btn--status"
            aria-label={
              isApiReady
                ? "API unlocked and OpenAI key active"
                : !access.unlocked
                  ? "Unlock with passphrase and configure OpenAI key"
                  : "Set OpenAI API key"
            }
            onClick={() => openAccessModal(null)}
          >
            {access.unlocked ? <KeyIcon size={18} /> : <LockIcon size={18} />}
            <span
              className={`corner-dot ${isApiReady ? "corner-dot--ok" : "corner-dot--warn"}`}
              aria-hidden="true"
            />
          </button>

          <ThemeToggle />
        </div>
      </header>

      <div className="mobile-preview-strip" role="note">
        <MonitorIcon size={15} />
        <span>Mobile preview · desktop opens side-by-side copy desk</span>
      </div>

      <main className="main-shell">
        {appMode === "linkedin" ? (
          <LinkedInWorkspace
            access={access}
            post={linkedInPost}
            firstComment={linkedInComment}
            turns={linkedInTurns}
            onPostChange={setLinkedInPost}
            onFirstCommentChange={setLinkedInComment}
            onTurnsChange={setLinkedInTurns}
            onClearSession={() => {
              setLinkedInPost("");
              setLinkedInComment("");
              setLinkedInTurns([]);
              setLinkedInSessionId(null);
            }}
            onOpenAccess={(reason) => openAccessModal(reason)}
            onAccessPatch={(patch) =>
              setAccess((prev) => ({ ...prev, ...patch }))
            }
            onError={(msg) => setErrorMessage(msg)}
            onSaveHistory={upsertLinkedInHistory}
            onAnnounce={setAnnouncement}
          />
        ) : (
          <>
        <section className="calibration-bar" aria-label="Audience target">
          <RegionMapPicker
            region={region}
            onSelectRegion={(nextRegion) => {
              setRegion(nextRegion);
              setAnalysis(null);
              setRewrite(null);
              setSelectedAnnotationId(null);
            }}
          />
          <DistributionScrubber
            region={region}
            targetReach={targetReach}
            draftGrade={metrics.fleschKincaidGrade}
            onTargetReachChange={setTargetReach}
          />
        </section>

        <div className="workbench-grid">
          {/* Left Column: Metrics + Scrollable Manuscript + Fixed Progress Bar + Actions */}
          <section className="manuscript-column" aria-label="Draft workspace">
            <div className="metrics-strip tabular">
              <div
                className="metric-cell"
                title={`${metrics.wordCount} words · ${metrics.avgWordsPerSentence} words/sentence · ${metrics.complexWordPercent}% complex words`}
              >
                <span className="metric-label">Draft</span>
                <span className="metric-value">
                  {metrics.wordCount > 0
                    ? `G${metrics.fleschKincaidGrade.toFixed(1)}`
                    : "--"}
                </span>
              </div>

              <div className="metric-cell">
                <span className="metric-label">Reach</span>
                <span className={`metric-value ${gapToneClass}`}>
                  {metrics.wordCount > 0 ? `${estimatedReach}%` : "--"}
                </span>
              </div>

              <div className="metric-cell">
                <span className="metric-label">Gap</span>
                <span className={`metric-value ${gapToneClass}`}>
                  {metrics.wordCount === 0
                    ? "--"
                    : gradeGap > 0
                      ? `+${gradeGap.toFixed(1)}`
                      : gradeGap.toFixed(1)}
                </span>
              </div>
            </div>

            <div className="toolbar-row">
              <div className="toolbar-left">
                <div className="tab-group" role="tablist" aria-label="View mode">
                  <button
                    type="button"
                    role="tab"
                    className="tab-btn"
                    aria-selected={activeTab === "edit"}
                    onClick={() => setActiveTab("edit")}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    role="tab"
                    className="tab-btn tabular"
                    aria-selected={activeTab === "annotated"}
                    onClick={() => setActiveTab("annotated")}
                  >
                    Highlights{analysis ? ` (${analysis.annotations.length})` : ""}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    className="tab-btn"
                    aria-selected={activeTab === "diff"}
                    onClick={() => setActiveTab("diff")}
                  >
                    Rewrite
                  </button>
                </div>

                <InfoTip label="View modes explained">
                  <strong>Edit:</strong> write or paste draft text.
                  <br />
                  <strong>Highlights:</strong> click flagged spans to inspect and
                  apply inline fixes.
                  <br />
                  <strong>Rewrite:</strong> read, tweak, or compare the AI
                  rewrite side by side.
                </InfoTip>
              </div>

              <div className="toolbar-right">
                <label htmlFor={sampleId} className="visually-hidden">
                  Load sample draft
                </label>
                <select
                  id={sampleId}
                  className="select-field select-field--compact"
                  value={selectedSample}
                  onChange={(e) => handleSampleChange(e.target.value)}
                >
                  <option value="" disabled>
                    Sample...
                  </option>
                  {SAMPLE_DRAFTS.map((sample) => (
                    <option key={sample.id} value={sample.id}>
                      {sample.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Clear draft text"
                  onClick={() => {
                    setDraft("");
                    setSelectedSample("");
                    setAnalysis(null);
                    setRewrite(null);
                    setSelectedAnnotationId(null);
                    setActiveTab("edit");
                  }}
                >
                  <TrashIcon size={16} />
                </button>
              </div>
            </div>

            <div className="manuscript-surface">
              <div className="manuscript-scroll">
                {activeTab === "edit" && (
                  <>
                    <label htmlFor={draftId} className="visually-hidden">
                      Draft text
                    </label>
                    <textarea
                      id={draftId}
                      className="manuscript-textarea"
                      value={draft}
                      onChange={(event) => {
                        setDraft(event.target.value);
                        if (analysis) setAnalysis(null);
                        if (rewrite) setRewrite(null);
                      }}
                      placeholder="Paste text to evaluate..."
                    />
                  </>
                )}

                {activeTab === "annotated" && renderAnnotatedDraft()}

                {activeTab === "diff" && (
                  <div className="rewrite-pane">
                    {!rewrite ? (
                      <div className="manuscript-empty">
                        Run <strong>Rewrite</strong> to generate a calibrated
                        version.
                      </div>
                    ) : (
                      <>
                        <div className="diff-summary tabular">
                          <div className="rewrite-stats">
                            <span>
                              G{rewrite.beforeMetrics.fleschKincaidGrade.toFixed(1)}{" "}
                              →{" "}
                              <strong>
                                G{rewrite.afterMetrics.fleschKincaidGrade.toFixed(1)}
                              </strong>
                            </span>
                            <span>
                              {rewrite.beforeReach}% →{" "}
                              <strong>{rewrite.afterReach}%</strong> reach
                            </span>
                          </div>

                          <div
                            className="rewrite-mode-tabs"
                            role="group"
                            aria-label="Rewrite view"
                          >
                            {(
                              [
                                ["clean", "Clean"],
                                ["compare", "Compare"],
                                ["redline", "Redline"],
                              ] as const
                            ).map(([mode, label]) => (
                              <button
                                key={mode}
                                type="button"
                                className={`rewrite-mode-btn ${
                                  rewriteView === mode
                                    ? "rewrite-mode-btn--active"
                                    : ""
                                }`}
                                onClick={() => setRewriteView(mode)}
                              >
                                {label}
                              </button>
                            ))}
                          </div>

                          <div
                            className="action-group"
                            style={{ marginInlineStart: "auto" }}
                          >
                            <button
                              type="button"
                              className="btn btn-primary btn-compact"
                              onClick={handleAcceptRewrite}
                            >
                              <CheckIcon size={15} />
                              Apply
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn--sm"
                              aria-label="Copy rewritten text"
                              onClick={handleCopyRewrite}
                            >
                              {copiedRewrite ? (
                                <CheckIcon size={15} />
                              ) : (
                                <CopyIcon size={15} />
                              )}
                            </button>
                          </div>
                        </div>

                        {rewriteView === "clean" && (
                          <textarea
                            className="manuscript-textarea"
                            aria-label="Rewritten draft"
                            value={rewriteDraft}
                            onChange={(e) => setRewriteDraft(e.target.value)}
                          />
                        )}

                        {rewriteView === "compare" && (
                          <div className="compare-split">
                            <div className="compare-col compare-col--orig">
                              <span className="compare-col__label tabular">
                                Original · G
                                {rewrite.beforeMetrics.fleschKincaidGrade.toFixed(1)}
                              </span>
                              <div className="compare-col__text">{draft}</div>
                            </div>
                            <div className="compare-col">
                              <span className="compare-col__label compare-col__label--new tabular">
                                Rewrite · G
                                {rewrite.afterMetrics.fleschKincaidGrade.toFixed(1)}
                              </span>
                              <div className="compare-col__text">
                                {rewriteDraft}
                              </div>
                            </div>
                          </div>
                        )}

                        {rewriteView === "redline" && (
                          <div className="diff-box" aria-label="Rewrite redline">
                            {diffTokens.map((token, idx) => {
                              if (token.type === "del") {
                                return (
                                  <del key={idx} className="diff-del">
                                    {token.value}
                                  </del>
                                );
                              }
                              if (token.type === "add") {
                                return (
                                  <ins key={idx} className="diff-add">
                                    {token.value}
                                  </ins>
                                );
                              }
                              return <span key={idx}>{token.value}</span>;
                            })}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Reserved 36px zero-layout-shift Determinate Progress & Status Bar */}
              <div
                className={`desk-status-bar tabular ${
                  progress.active || progress.done ? "desk-status-bar--running" : ""
                }`}
                role={progress.active ? "progressbar" : undefined}
                aria-valuenow={progress.active ? progress.percent : undefined}
                aria-valuemin={progress.active ? 0 : undefined}
                aria-valuemax={progress.active ? 100 : undefined}
                aria-label={progress.active ? progress.label : undefined}
              >
                <div
                  className="desk-status-bar__fill"
                  style={{
                    width:
                      progress.active || progress.done
                        ? `${progress.percent}%`
                        : "0%",
                  }}
                  aria-hidden="true"
                />
                <div className="desk-status-bar__content">
                  {progress.active || progress.done ? (
                    <>
                      <span className="desk-status-bar__stage">
                        {progress.label}
                      </span>
                      <span className="desk-status-bar__nums">
                        {progress.percent}% ·{" "}
                        {(progress.elapsedMs / 1000).toFixed(1)}s
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {metrics.wordCount} words · {metrics.estimatedReadSeconds}s
                        read
                      </span>
                      <span>
                        {routerPref === "auto"
                          ? `Auto · ${predictedRoute.model}`
                          : access.models[routerPref]}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="action-strip">
              <div className="action-group">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleAnalyze}
                  disabled={busy || metrics.wordCount < 4}
                >
                  <ScanIcon size={16} />
                  {analyzing ? "Analyzing..." : "Analyze"}
                </button>

                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={handleRewrite}
                  disabled={busy || metrics.wordCount < 4}
                >
                  <RewriteIcon size={16} />
                  {rewriting ? "Rewriting..." : "Rewrite"}
                </button>
              </div>

              <div className="action-group">
                <label htmlFor={toneId} className="visually-hidden">
                  Rewrite style
                </label>
                <select
                  id={toneId}
                  className="select-field select-field--compact"
                  value={rewriteMode}
                  onChange={(e) => setRewriteMode(e.target.value as RewriteMode)}
                >
                  {(Object.keys(REWRITE_MODE_LABELS) as RewriteMode[]).map(
                    (mode) => (
                      <option key={mode} value={mode}>
                        {REWRITE_MODE_LABELS[mode]}
                      </option>
                    )
                  )}
                </select>

                <label htmlFor={routerId} className="visually-hidden">
                  OpenAI model router
                </label>
                <select
                  id={routerId}
                  className="select-field select-field--compact"
                  value={routerPref}
                  onChange={(e) =>
                    setRouterPref(e.target.value as RouterPreference)
                  }
                >
                  <option value="auto">Auto · {predictedRoute.model}</option>
                  <option value="fast">Fast · {access.models.fast}</option>
                  <option value="standard">
                    Standard · {access.models.standard}
                  </option>
                  <option value="deep">Deep · {access.models.deep}</option>
                </select>

                <InfoTip label="Rewrite styles and model router">
                  <strong>Keep My Tone:</strong> preserves style, lowers friction.
                  <br />
                  <strong>Persuasive:</strong> direct, action-driven phrasing.
                  <br />
                  <strong>Plain Civic:</strong> neutral public-service clarity.
                  <br />
                  <strong>Router:</strong> picks <code>{access.models.fast}</code>,{" "}
                  <code>{access.models.standard}</code>, or{" "}
                  <code>{access.models.deep}</code> by length and grade gap.
                </InfoTip>
              </div>
            </div>
          </section>

          {/* Right Column: Concise, Viewport-Fitted, Independently Scrollable Feedback */}
          <aside className="inspector-column" aria-label="Feedback">
            <div className="inspector-head">
              <h2 className="inspector-title">Feedback</h2>
              {(analysis || rewrite) && (
                <span className="inspector-meta tabular">
                  {(analysis ?? rewrite)?.routing.model} ·{" "}
                  {(((analysis ?? rewrite)?.routing.latencyMs ?? 0) / 1000).toFixed(1)}s
                </span>
              )}
            </div>

            {!analysis && !rewrite ? (
              <p className="inspector-quiet">
                Run <strong>Analyze</strong> for surgical highlights or{" "}
                <strong>Rewrite</strong> for a calibrated draft.
              </p>
            ) : (
              <>
                {analysis && (
                  <div className="inspector-verdict">
                    <p className="verdict-line">{analysis.summary}</p>
                    <p className="verdict-reader">
                      <span className="verdict-reader__tag tabular">
                        {100 - targetReach}th pct:
                      </span>{" "}
                      {analysis.readerReaction}
                    </p>

                    <div className="filter-row" role="group" aria-label="Filter issues">
                      <button
                        type="button"
                        className={`filter-btn tabular ${
                          categoryFilter === "all" ? "filter-btn--active" : ""
                        }`}
                        onClick={() => setCategoryFilter("all")}
                      >
                        All ({analysis.annotations.length})
                      </button>
                      {(Object.keys(CATEGORY_META) as IssueCategory[]).map((cat) =>
                        categoryCounts[cat] > 0 ? (
                          <button
                            key={cat}
                            type="button"
                            className={`filter-btn tabular ${
                              categoryFilter === cat ? "filter-btn--active" : ""
                            }`}
                            onClick={() => setCategoryFilter(cat)}
                          >
                            {CATEGORY_META[cat]} ({categoryCounts[cat]})
                          </button>
                        ) : null
                      )}
                    </div>
                  </div>
                )}

                <div className="inspector-scroll">
                  {analysis && (
                    <ul className="annotation-list">
                      {activeAnnotations.map((item) => {
                        const isSelected = item.id === selectedAnnotationId;
                        return (
                          <li
                            key={item.id}
                            ref={(el) => {
                              cardRefs.current[item.id] = el;
                            }}
                            className={`annotation-card annotation-card--${item.category} ${
                              isSelected ? "annotation-card--active" : ""
                            }`}
                          >
                            <div className="annotation-card__top">
                              <button
                                type="button"
                                className="annotation-card__select"
                                aria-expanded={isSelected}
                                onClick={() =>
                                  handleSelectHighlight(item.id, "card")
                                }
                              >
                                <span className="annotation-card__title">
                                  {item.issueTitle}
                                </span>
                                <span className="annotation-meta">
                                  {CATEGORY_META[item.category]}
                                </span>
                              </button>
                            </div>

                            {isSelected ? (
                              <div className="annotation-detail">
                                <p className="annotation-body">
                                  {item.explanation}
                                </p>
                                <div className="annotation-swap">
                                  <span className="annotation-swap__from">
                                    {item.quote}
                                  </span>
                                  <span className="annotation-swap__to">
                                    → {item.suggestion}
                                  </span>
                                </div>
                                <div className="annotation-actions">
                                  <button
                                    type="button"
                                    className="btn btn-compact btn-primary"
                                    onClick={() => handleApplySuggestion(item)}
                                  >
                                    Apply
                                  </button>
                                  <span className="annotation-meta">
                                    {item.impactNote}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="annotation-compact-row">
                                <span className="annotation-compact-swap">
                                  {item.suggestion}
                                </span>
                                <button
                                  type="button"
                                  className="btn btn-compact"
                                  onClick={() => handleApplySuggestion(item)}
                                >
                                  Apply
                                </button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {rewrite && (
                    <div className="rewrite-notes">
                      <h3 className="rewrite-notes__title">Rewrite Notes</h3>
                      <p className="verdict-line">{rewrite.toneAlignment}</p>
                      <ul className="rewrite-notes__list">
                        {rewrite.editorialNotes.map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
          </>
        )}
      </main>

      {errorMessage && (
        <div className="toast-alert" role="alert">
          <p className="toast-alert__copy">{errorMessage}</p>
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            aria-label="Dismiss error"
            onClick={() => setErrorMessage(null)}
          >
            <CloseIcon size={15} />
          </button>
        </div>
      )}

      <AccessDialog
        open={dialogOpen}
        status={access}
        reason={dialogReason}
        onClose={() => {
          setDialogOpen(false);
          setDialogReason(null);
        }}
        onStatusUpdated={(next) => {
          setAccess(next);
          setErrorMessage(null);
        }}
      />

      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
