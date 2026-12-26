"use client";

import { useCallback, useId, useMemo, useRef, useState } from "react";
import type {
  AnalysisResult,
  RewriteMode,
  RewriteResult,
  RouterConfig,
  RouterPreference,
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
  targetGradeForReach,
} from "@/lib/regions";
import { SAMPLE_DRAFTS } from "@/lib/samples";
import { RegionSelector } from "./RegionSelector";
import { ThemeToggle } from "./ThemeToggle";

export interface OpenAIConfigStatus {
  configured: boolean;
  models: RouterConfig;
  variablesUrl: string | null;
}

interface ReadlineWorkbenchProps {
  initialStatus: OpenAIConfigStatus;
}

type ManuscriptTab = "edit" | "annotated" | "diff";

const CATEGORY_META: Record<
  IssueCategory,
  { label: string; shortLabel: string }
> = {
  verbose: { label: "Verbose phrasing", shortLabel: "Verbose" },
  jargon: { label: "Jargon & abstract terms", shortLabel: "Jargon" },
  sentence_length: { label: "Long sentence structure", shortLabel: "Long sentences" },
  audience_fit: { label: "Regional audience fit", shortLabel: "Audience fit" },
};

const REWRITE_MODE_LABELS: Record<RewriteMode, string> = {
  preserve_voice: "Preserve voice",
  campaign_direct: "Campaign direct",
  plain_civic: "Plain civic",
};

function predictAutoModel(
  models: RouterConfig,
  task: "analyze" | "rewrite",
  wordCount: number,
  gradeGap: number
): { tier: string; model: string } {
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

export function ReadlineWorkbench({ initialStatus }: ReadlineWorkbenchProps) {
  const draftId = useId();
  const routerSelectId = useId();
  const rewriteModeId = useId();

  const [status, setStatus] = useState<OpenAIConfigStatus>(initialStatus);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [regionId, setRegionId] = useState<string>(DEFAULT_REGION_ID);
  const [targetReach, setTargetReach] = useState<number>(80);
  const [draft, setDraft] = useState<string>(SAMPLE_DRAFTS[0].text);
  const [activeTab, setActiveTab] = useState<ManuscriptTab>("edit");

  const [routerPref, setRouterPref] = useState<RouterPreference>("auto");
  const [rewriteMode, setRewriteMode] = useState<RewriteMode>("preserve_voice");

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [rewrite, setRewrite] = useState<RewriteResult | null>(null);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(
    null
  );
  const [categoryFilter, setCategoryFilter] = useState<"all" | IssueCategory>(
    "all"
  );

  const [analyzing, setAnalyzing] = useState(false);
  const [rewriting, setRewriting] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    code?: string;
    variablesUrl?: string | null;
  } | null>(null);
  const [announcement, setAnnouncement] = useState<string>("");
  const [copiedRewrite, setCopiedRewrite] = useState(false);

  const cardRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const markRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const region = useMemo(
    () => getRegionById(regionId) ?? REGIONS[0],
    [regionId]
  );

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

  const predictedAnalyzeRoute = useMemo(() => {
    if (routerPref !== "auto") {
      return { tier: routerPref, model: status.models[routerPref] };
    }
    return predictAutoModel(
      status.models,
      "analyze",
      metrics.wordCount,
      Math.max(0, gradeGap)
    );
  }, [gradeGap, metrics.wordCount, routerPref, status.models]);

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
    return computeWordDiff(draft, rewrite.rewrittenText);
  }, [draft, rewrite]);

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

  const recheckStatus = useCallback(async () => {
    setCheckingStatus(true);
    try {
      const response = await fetch("/api/status", { cache: "no-store" });
      if (response.ok) {
        const nextStatus = (await response.json()) as OpenAIConfigStatus;
        setStatus(nextStatus);
        if (nextStatus.configured) {
          setErrorState(null);
          setAnnouncement("OpenAI API key detected on server.");
        }
      }
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  const handleLoadSample = (sampleId: string) => {
    const sample = SAMPLE_DRAFTS.find((s) => s.id === sampleId);
    if (!sample) return;
    setDraft(sample.text);
    setRegionId(sample.recommendedRegionId);
    setTargetReach(sample.recommendedReach);
    setAnalysis(null);
    setRewrite(null);
    setSelectedAnnotationId(null);
    setErrorState(null);
    setActiveTab("edit");
    setAnnouncement(`Loaded ${sample.label} sample draft.`);
  };

  const handleAnalyze = async () => {
    setErrorState(null);
    setAnalyzing(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: draft,
          regionId: region.id,
          targetReachPercent: targetReach,
          routerPreference: routerPref,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setErrorState({
          message: payload.error || `Analysis failed (HTTP ${response.status}).`,
          code: payload.code,
          variablesUrl: payload.variablesUrl ?? status.variablesUrl,
        });
        if (payload.code === "OPENAI_KEY_MISSING") {
          setStatus((prev) => ({ ...prev, configured: false }));
        }
        return;
      }

      const result = payload as AnalysisResult;
      setAnalysis(result);
      setCategoryFilter("all");
      setSelectedAnnotationId(result.annotations[0]?.id ?? null);
      setActiveTab("annotated");
      setStatus((prev) => ({ ...prev, configured: true }));
      setAnnouncement(
        `Analysis complete using ${result.routing.model}: ${result.annotations.length} highlights found.`
      );
    } catch {
      setErrorState({
        message: "Network request to /api/analyze failed.",
        code: "NETWORK_ERROR",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRewrite = async () => {
    setErrorState(null);
    setRewriting(true);
    try {
      const response = await fetch("/api/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: draft,
          regionId: region.id,
          targetReachPercent: targetReach,
          mode: rewriteMode,
          routerPreference: routerPref,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setErrorState({
          message: payload.error || `Rewrite failed (HTTP ${response.status}).`,
          code: payload.code,
          variablesUrl: payload.variablesUrl ?? status.variablesUrl,
        });
        if (payload.code === "OPENAI_KEY_MISSING") {
          setStatus((prev) => ({ ...prev, configured: false }));
        }
        return;
      }

      const result = payload as RewriteResult;
      setRewrite(result);
      setActiveTab("diff");
      setStatus((prev) => ({ ...prev, configured: true }));
      setAnnouncement(
        `Rewrite generated using ${result.routing.model}: grade moved from ${result.beforeMetrics.fleschKincaidGrade} to ${result.afterMetrics.fleschKincaidGrade}.`
      );
    } catch {
      setErrorState({
        message: "Network request to /api/rewrite failed.",
        code: "NETWORK_ERROR",
      });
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
      setErrorState({
        message:
          "Could not locate that exact phrase in the current draft. Re-run Analyze Copy after manual edits.",
      });
      return;
    }

    const { start, end } = spans[0];
    const nextDraft =
      draft.slice(0, start) + annotation.suggestion + draft.slice(end);
    setDraft(nextDraft);

    if (analysis) {
      const remaining = analysis.annotations.filter(
        (item) => item.id !== annotation.id
      );
      setAnalysis({ ...analysis, annotations: remaining });
      setSelectedAnnotationId(remaining[0]?.id ?? null);
    }
    setAnnouncement(`Applied suggestion for "${annotation.issueTitle}".`);
  };

  const handleAcceptRewrite = () => {
    if (!rewrite) return;
    setDraft(rewrite.rewrittenText);
    setAnalysis(null);
    setRewrite(null);
    setSelectedAnnotationId(null);
    setActiveTab("edit");
    setAnnouncement("Accepted rewrite into draft editor.");
  };

  const handleCopyRewrite = async () => {
    if (!rewrite) return;
    try {
      await navigator.clipboard.writeText(rewrite.rewrittenText);
      setCopiedRewrite(true);
      setAnnouncement("Copied rewritten text to clipboard.");
      setTimeout(() => setCopiedRewrite(false), 1800);
    } catch {
      setErrorState({ message: "Clipboard copy failed in this browser." });
    }
  };

  // Render annotated manuscript nodes cleanly from non-overlapping resolved spans
  const renderAnnotatedDraft = () => {
    if (!analysis) {
      return (
        <div className="manuscript-annotated">
          <p className="editorial-summary">
            Run <strong>Analyze Copy</strong> to highlight verbose phrasing,
            jargon, long sentences, and audience-fit friction for{" "}
            <strong>{region.name}</strong>.
          </p>
        </div>
      );
    }

    const segments: React.ReactNode[] = [];
    let cursor = 0;

    for (const span of resolvedSpans) {
      if (span.start > cursor) {
        segments.push(
          <span key={`plain-${cursor}`}>{draft.slice(cursor, span.start)}</span>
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
            aria-label={`${CATEGORY_META[annotation.category].label}: ${annotation.issueTitle}`}
            onClick={() => handleSelectHighlight(annotation.id, "manuscript")}
          >
            {draft.slice(span.start, span.end)}
          </button>
        </mark>
      );
      cursor = span.end;
    }

    if (cursor < draft.length) {
      segments.push(<span key={`plain-${cursor}`}>{draft.slice(cursor)}</span>);
    }

    return <div className="manuscript-annotated">{segments}</div>;
  };

  const gapStatusClass =
    metrics.wordCount === 0
      ? ""
      : gradeGap <= 0.6
        ? "metric-value--good"
        : "metric-value--warn";

  return (
    <div className="page-shell">
      <a href="#workbench-heading" className="skip-link visually-hidden">
        Skip to copy desk
      </a>

      <header className="masthead">
        <div className="brand-block">
          <h1 id="workbench-heading" tabIndex={-1} className="brand-title">
            Readline<span className="brand-tld">.</span>
          </h1>
          <p className="brand-subtitle">
            Regional reading-level copy desk for civic, political, and marketing drafts
          </p>
        </div>

        <div className="masthead-actions">
          <div className="status-indicator tabular" aria-live="polite">
            <span
              className={`status-dot ${status.configured ? "" : "status-dot--off"}`}
              aria-hidden="true"
            />
            <span>
              {status.configured
                ? `OpenAI ready (${predictedAnalyzeRoute.model})`
                : "OPENAI_API_KEY unset"}
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <div className="mobile-preview-strip" role="note">
        <span>
          <strong>Mobile preview:</strong> compact single-column review mode. Open
          on desktop for the side-by-side copy desk and diff workbench.
        </span>
      </div>

      {!status.configured && (
        <div className="alert-strip alert-strip--warn" role="status">
          <p className="alert-strip__copy">
            <span className="alert-strip__title">OpenAI key required:</span>
            <code>OPENAI_API_KEY</code> is unset on this server. AI analysis and
            rewrites fail fast with zero fallback until you add{" "}
            <code>OPENAI_API_KEY</code> in Railway Service Variables.
          </p>
          <div className="action-group">
            {status.variablesUrl && (
              <a
                href={status.variablesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-compact"
                style={{ textDecoration: "none" }}
              >
                Open Railway Variables
              </a>
            )}
            <button
              type="button"
              className="btn btn-compact"
              onClick={recheckStatus}
              disabled={checkingStatus}
            >
              {checkingStatus ? "Checking..." : "Recheck status"}
            </button>
          </div>
        </div>
      )}

      {errorState && (
        <div className="alert-strip" role="alert">
          <p className="alert-strip__copy">
            <span className="alert-strip__title">Request halted:</span>
            {errorState.message}
          </p>
          <div className="action-group">
            {errorState.variablesUrl && (
              <a
                href={errorState.variablesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-compact"
                style={{ textDecoration: "none" }}
              >
                Configure in Railway
              </a>
            )}
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => setErrorState(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main>
        <RegionSelector
          region={region}
          targetReach={targetReach}
          draftGrade={metrics.fleschKincaidGrade}
          onRegionChange={(nextId) => {
            setRegionId(nextId);
            setAnalysis(null);
            setRewrite(null);
            setSelectedAnnotationId(null);
          }}
          onTargetReachChange={(nextReach) => {
            setTargetReach(nextReach);
          }}
        />

        <div className="workbench-grid">
          {/* Left Pane: Manuscript, Live Readability Strip, Highlights, Rewrite Diff */}
          <section className="manuscript-column" aria-label="Manuscript editor">
            <div className="metrics-strip tabular">
              <div className="metric-cell">
                <span className="metric-label">Draft grade</span>
                <span className="metric-value">
                  {metrics.wordCount > 0
                    ? `Grade ${metrics.fleschKincaidGrade.toFixed(1)}`
                    : "--"}
                </span>
                <span className="metric-sub">
                  {metrics.wordCount} words · {metrics.avgWordsPerSentence} w/sent
                </span>
              </div>

              <div className="metric-cell">
                <span className="metric-label">Target grade</span>
                <span className="metric-value">Grade {targetGrade.toFixed(1)}</span>
                <span className="metric-sub">
                  {region.shortName} · {100 - targetReach}th pct
                </span>
              </div>

              <div className="metric-cell">
                <span className="metric-label">Est. local reach</span>
                <span className={`metric-value ${gapStatusClass}`}>
                  {metrics.wordCount > 0 ? `${estimatedReach}%` : "--"}
                </span>
                <span className="metric-sub">Target {targetReach}% of adults</span>
              </div>

              <div className="metric-cell">
                <span className="metric-label">Grade gap</span>
                <span className={`metric-value ${gapStatusClass}`}>
                  {metrics.wordCount === 0
                    ? "--"
                    : gradeGap > 0
                      ? `+${gradeGap.toFixed(1)}`
                      : gradeGap === 0
                        ? "0.0"
                        : gradeGap.toFixed(1)}
                </span>
                <span className="metric-sub">
                  {metrics.complexWordPercent}% complex words
                </span>
              </div>
            </div>

            <div className="toolbar-row">
              <div className="tab-group" role="tablist" aria-label="Manuscript view">
                <button
                  type="button"
                  role="tab"
                  className="tab-btn"
                  aria-selected={activeTab === "edit"}
                  onClick={() => setActiveTab("edit")}
                >
                  Edit Draft
                </button>
                <button
                  type="button"
                  role="tab"
                  className="tab-btn"
                  aria-selected={activeTab === "annotated"}
                  onClick={() => setActiveTab("annotated")}
                >
                  Annotated Copy{analysis ? ` (${analysis.annotations.length})` : ""}
                </button>
                <button
                  type="button"
                  role="tab"
                  className="tab-btn"
                  aria-selected={activeTab === "diff"}
                  onClick={() => setActiveTab("diff")}
                >
                  Rewrite Diff
                </button>
              </div>

              <div className="sample-bar">
                <span className="sample-bar-label">Samples:</span>
                {SAMPLE_DRAFTS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    className="btn btn-compact"
                    onClick={() => handleLoadSample(sample.id)}
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="manuscript-surface">
              {activeTab === "edit" && (
                <div>
                  <label htmlFor={draftId} className="visually-hidden">
                    Draft text to evaluate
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
                    placeholder="Paste your campaign mailer, op-ed, landing page, or civic notice here..."
                    rows={12}
                  />
                </div>
              )}

              {activeTab === "annotated" && renderAnnotatedDraft()}

              {activeTab === "diff" && (
                <div>
                  {!rewrite ? (
                    <div className="manuscript-annotated">
                      <p className="editorial-summary">
                        Generate a rewrite calibrated to{" "}
                        <strong>
                          {region.name} (Grade {targetGrade.toFixed(1)})
                        </strong>{" "}
                        to inspect a word-level redline diff and before/after
                        population reach.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div style={{ padding: "1rem 1.4rem 0" }}>
                        <table className="compare-table">
                          <caption className="visually-hidden">
                            Readability comparison before and after rewrite
                          </caption>
                          <thead>
                            <tr>
                              <th scope="col">Metric</th>
                              <th scope="col" className="numeric">
                                Original
                              </th>
                              <th scope="col" className="numeric">
                                Rewrite
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td>Reading grade (FK)</td>
                              <td className="numeric">
                                {rewrite.beforeMetrics.fleschKincaidGrade.toFixed(1)}
                              </td>
                              <td className="numeric">
                                <strong>
                                  {rewrite.afterMetrics.fleschKincaidGrade.toFixed(1)}
                                </strong>
                              </td>
                            </tr>
                            <tr>
                              <td>Est. adult reach ({region.shortName})</td>
                              <td className="numeric">{rewrite.beforeReach}%</td>
                              <td className="numeric">
                                <strong>{rewrite.afterReach}%</strong>
                              </td>
                            </tr>
                            <tr>
                              <td>Avg words per sentence</td>
                              <td className="numeric">
                                {rewrite.beforeMetrics.avgWordsPerSentence}
                              </td>
                              <td className="numeric">
                                {rewrite.afterMetrics.avgWordsPerSentence}
                              </td>
                            </tr>
                            <tr>
                              <td>Complex words (3+ syllables)</td>
                              <td className="numeric">
                                {rewrite.beforeMetrics.complexWordPercent}%
                              </td>
                              <td className="numeric">
                                {rewrite.afterMetrics.complexWordPercent}%
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      <div className="diff-box" aria-label="Word-level rewrite diff">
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

                      <div
                        className="action-strip"
                        style={{ padding: "0.85rem 1.4rem", borderTop: "1px solid var(--bs-rule)" }}
                      >
                        <div className="action-group">
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={handleAcceptRewrite}
                          >
                            Accept Rewrite into Draft
                          </button>
                          <button
                            type="button"
                            className="btn"
                            onClick={handleCopyRewrite}
                          >
                            {copiedRewrite ? "Copied" : "Copy Rewrite"}
                          </button>
                        </div>
                        <span className="annotation-meta tabular">
                          {rewrite.routing.model} · {rewrite.routing.latencyMs}ms
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="action-strip">
              <div className="action-group">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleAnalyze}
                  disabled={analyzing || rewriting || metrics.wordCount < 4}
                >
                  {analyzing ? "Analyzing with OpenAI..." : "Analyze Copy"}
                </button>

                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={handleRewrite}
                  disabled={analyzing || rewriting || metrics.wordCount < 4}
                >
                  {rewriting ? "Rewriting..." : "Rewrite for Audience"}
                </button>
              </div>

              <div className="action-group">
                <label htmlFor={rewriteModeId} className="router-select-wrap">
                  <span>Tone</span>
                  <select
                    id={rewriteModeId}
                    className="select-field"
                    value={rewriteMode}
                    onChange={(event) =>
                      setRewriteMode(event.target.value as RewriteMode)
                    }
                  >
                    {(Object.keys(REWRITE_MODE_LABELS) as RewriteMode[]).map(
                      (mode) => (
                        <option key={mode} value={mode}>
                          {REWRITE_MODE_LABELS[mode]}
                        </option>
                      )
                    )}
                  </select>
                </label>

                <label htmlFor={routerSelectId} className="router-select-wrap">
                  <span>Router</span>
                  <select
                    id={routerSelectId}
                    className="select-field"
                    value={routerPref}
                    onChange={(event) =>
                      setRouterPref(event.target.value as RouterPreference)
                    }
                  >
                    <option value="auto">
                      Auto ({predictedAnalyzeRoute.model})
                    </option>
                    <option value="fast">Fast ({status.models.fast})</option>
                    <option value="standard">
                      Standard ({status.models.standard})
                    </option>
                    <option value="deep">Deep ({status.models.deep})</option>
                  </select>
                </label>
              </div>
            </div>

            {(analyzing || rewriting) && (
              <div>
                <progress
                  className="progress-bar"
                  aria-label={
                    analyzing
                      ? "Analyzing text with OpenAI"
                      : "Generating audience rewrite with OpenAI"
                  }
                />
              </div>
            )}
          </section>

          {/* Right Pane: Editorial Feedback Inspector & Router Telemetry */}
          <aside className="inspector-column" aria-label="Editorial feedback desk">
            <div className="inspector-section">
              <div className="inspector-heading-row">
                <h2 className="inspector-title">Editorial Desk</h2>
                <span className="annotation-meta tabular">
                  {region.shortName} · Grade {targetGrade.toFixed(1)}
                </span>
              </div>

              {/* Router Decision & Telemetry */}
              <div className="router-meta-box">
                <div className="router-meta-top tabular">
                  <span>
                    Model Router:{" "}
                    <span className="router-model-name">
                      {analysis?.routing.model ??
                        rewrite?.routing.model ??
                        predictedAnalyzeRoute.model}
                    </span>
                  </span>
                  <span>
                    {analysis
                      ? `${analysis.routing.tier} · ${analysis.routing.latencyMs}ms`
                      : rewrite
                        ? `${rewrite.routing.tier} · ${rewrite.routing.latencyMs}ms`
                        : `${predictedAnalyzeRoute.tier} tier (auto)`}
                  </span>
                </div>
                <span style={{ color: "var(--bs-muted)" }}>
                  {analysis
                    ? analysis.routing.reasons.join(" · ")
                    : rewrite
                      ? rewrite.routing.reasons.join(" · ")
                      : `Routes short aligned copy to ${status.models.fast}, medium/rewrite drafts to ${status.models.standard}, and long or wide-gap drafts to ${status.models.deep}.`}
                </span>
              </div>

              {!analysis && !rewrite && (
                <div className="empty-desk">
                  <h3>Ready to inspect</h3>
                  <p>
                    Select a municipality, state, or country above and set the
                    share of local adults you want to reach. Click{" "}
                    <strong>Analyze Copy</strong> for inline span highlights and
                    reader-level critique, or <strong>Rewrite for Audience</strong>{" "}
                    for an automatic calibrated revision.
                  </p>
                </div>
              )}

              {analysis && (
                <>
                  <div>
                    <h3 style={{ fontSize: "0.95rem", marginBottom: "0.35rem" }}>
                      Assessment
                    </h3>
                    <p className="editorial-summary">{analysis.summary}</p>
                  </div>

                  <div className="reader-quote-box">
                    <strong style={{ display: "block", marginBottom: "0.25rem", fontFamily: "var(--bs-font-sans)", fontSize: "0.82rem" }}>
                      {100 - targetReach}th-percentile reader in {region.shortName}:
                    </strong>
                    {analysis.readerReaction}
                  </div>

                  {analysis.strengths.length > 0 && (
                    <div>
                      <h3 style={{ fontSize: "0.9rem", marginBottom: "0.35rem" }}>
                        What already works
                      </h3>
                      <ul
                        style={{
                          margin: 0,
                          paddingInlineStart: "1.2rem",
                          fontFamily: "var(--bs-font-serif)",
                          fontSize: "0.9rem",
                          display: "flex",
                          flexDirection: "column",
                          gap: "0.25rem",
                        }}
                      >
                        {analysis.strengths.map((strength, idx) => (
                          <li key={idx}>{strength}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="filter-row" role="group" aria-label="Filter annotations">
                    <button
                      type="button"
                      className={`filter-btn tabular ${
                        categoryFilter === "all" ? "filter-btn--active" : ""
                      }`}
                      onClick={() => setCategoryFilter("all")}
                    >
                      All ({analysis.annotations.length})
                    </button>
                    {(Object.keys(CATEGORY_META) as IssueCategory[]).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`filter-btn tabular ${
                          categoryFilter === cat ? "filter-btn--active" : ""
                        }`}
                        onClick={() => setCategoryFilter(cat)}
                      >
                        {CATEGORY_META[cat].shortLabel} ({categoryCounts[cat]})
                      </button>
                    ))}
                  </div>

                  {activeAnnotations.length === 0 ? (
                    <div className="empty-desk">
                      <p>No flagged spans in this category.</p>
                    </div>
                  ) : (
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
                            <div className="annotation-card__header">
                              <button
                                type="button"
                                className="annotation-card__select"
                                onClick={() =>
                                  handleSelectHighlight(item.id, "card")
                                }
                              >
                                {item.issueTitle}
                              </button>
                              <span className="annotation-meta">
                                {CATEGORY_META[item.category].shortLabel} ·{" "}
                                {item.severity}
                              </span>
                            </div>

                            <p className="annotation-quote">
                              &ldquo;{item.quote}&rdquo;
                            </p>

                            <p className="annotation-body">{item.explanation}</p>
                            <p
                              className="annotation-body"
                              style={{ color: "var(--bs-muted)", fontSize: "0.86rem" }}
                            >
                              <strong>Reader friction:</strong>{" "}
                              {item.readerPerspective}
                            </p>

                            <div className="annotation-suggestion">
                              <span className="annotation-meta">
                                Suggested replacement ({item.impactNote})
                              </span>
                              <p className="annotation-suggestion__text">
                                {item.suggestion}
                              </p>
                              <div>
                                <button
                                  type="button"
                                  className="btn btn-compact btn-primary"
                                  onClick={() => handleApplySuggestion(item)}
                                >
                                  Apply Suggestion
                                </button>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}

              {rewrite && (
                <div className="inspector-section" style={{ marginTop: "0.5rem" }}>
                  <h3 style={{ fontSize: "1rem" }}>Rewrite Notes</h3>
                  <p className="editorial-summary">{rewrite.toneAlignment}</p>
                  <ul
                    style={{
                      margin: 0,
                      paddingInlineStart: "1.2rem",
                      fontFamily: "var(--bs-font-serif)",
                      fontSize: "0.9rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.3rem",
                    }}
                  >
                    {rewrite.editorialNotes.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      <footer className="site-footer">
        <span>
          Readline · Regional literacy models calibrated from NCES PIAAC and U.S.
          Census ACS educational attainment benchmarks.
        </span>
        <span className="tabular">
          Strict server-side OpenAI routing · Zero fallback mode
        </span>
      </footer>

      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
