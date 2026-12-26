"use client";

import { useId, useMemo, useRef, useState } from "react";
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
import { AccessDialog, type AccessStatus } from "./AccessDialog";
import { DistributionScrubber } from "./DistributionScrubber";
import {
  CheckIcon,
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
import { RegionMapPicker } from "./RegionMapPicker";
import { ThemeToggle } from "./ThemeToggle";

interface ClearprintWorkbenchProps {
  initialStatus: AccessStatus;
}

type ManuscriptTab = "edit" | "annotated" | "diff";

const CATEGORY_META: Record<IssueCategory, string> = {
  verbose: "Verbose",
  jargon: "Jargon",
  sentence_length: "Length",
  audience_fit: "Fit",
};

const REWRITE_MODE_LABELS: Record<RewriteMode, string> = {
  preserve_voice: "Voice",
  campaign_direct: "Campaign",
  plain_civic: "Civic",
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

export function ClearprintWorkbench({
  initialStatus,
}: ClearprintWorkbenchProps) {
  const draftId = useId();
  const sampleId = useId();
  const toneId = useId();
  const routerId = useId();

  const [access, setAccess] = useState<AccessStatus>(initialStatus);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogReason, setDialogReason] = useState<string | null>(null);

  const [regionId, setRegionId] = useState<string>(DEFAULT_REGION_ID);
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
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<
    string | null
  >(null);
  const [categoryFilter, setCategoryFilter] = useState<"all" | IssueCategory>(
    "all"
  );

  const [analyzing, setAnalyzing] = useState(false);
  const [rewriting, setRewriting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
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

  const openAccessModal = (reason: string | null = null) => {
    setDialogReason(reason);
    setDialogOpen(true);
  };

  const handleSampleChange = (sampleIdValue: string) => {
    setSelectedSample(sampleIdValue);
    const sample = SAMPLE_DRAFTS.find((s) => s.id === sampleIdValue);
    if (!sample) return;
    setDraft(sample.text);
    setRegionId(sample.recommendedRegionId);
    setTargetReach(sample.recommendedReach);
    setAnalysis(null);
    setRewrite(null);
    setSelectedAnnotationId(null);
    setErrorMessage(null);
    setActiveTab("edit");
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
        if (payload.code === "PASSPHRASE_REQUIRED") {
          setAccess((prev) => ({ ...prev, unlocked: false }));
          openAccessModal(payload.error);
          return;
        }
        if (payload.code === "OPENAI_KEY_MISSING") {
          setAccess((prev) => ({ ...prev, configured: false }));
          openAccessModal(payload.error);
          return;
        }
        setErrorMessage(payload.error || `Request failed (HTTP ${response.status}).`);
        return;
      }

      const result = payload as AnalysisResult;
      setAnalysis(result);
      setCategoryFilter("all");
      setSelectedAnnotationId(result.annotations[0]?.id ?? null);
      setActiveTab("annotated");
      setAnnouncement(`${result.annotations.length} highlights found.`);
    } catch {
      setErrorMessage("Network error calling /api/analyze.");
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
        if (payload.code === "PASSPHRASE_REQUIRED") {
          setAccess((prev) => ({ ...prev, unlocked: false }));
          openAccessModal(payload.error);
          return;
        }
        if (payload.code === "OPENAI_KEY_MISSING") {
          setAccess((prev) => ({ ...prev, configured: false }));
          openAccessModal(payload.error);
          return;
        }
        setErrorMessage(payload.error || `Rewrite failed (HTTP ${response.status}).`);
        return;
      }

      const result = payload as RewriteResult;
      setRewrite(result);
      setActiveTab("diff");
      setAnnouncement(
        `Rewrite ready: Grade ${result.afterMetrics.fleschKincaidGrade}.`
      );
    } catch {
      setErrorMessage("Network error calling /api/rewrite.");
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
    setAnnouncement(`Applied suggestion for ${annotation.issueTitle}.`);
  };

  const handleAcceptRewrite = () => {
    if (!rewrite) return;
    setDraft(rewrite.rewrittenText);
    setAnalysis(null);
    setRewrite(null);
    setSelectedAnnotationId(null);
    setActiveTab("edit");
    setAnnouncement("Rewrite applied to draft.");
  };

  const handleCopyRewrite = async () => {
    if (!rewrite) return;
    try {
      await navigator.clipboard.writeText(rewrite.rewrittenText);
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
            Calibrate copy to local adult reading-level distributions.
            <br />
            Literacy curves modeled from NCES PIAAC and U.S. Census ACS
            attainment benchmarks. Strict OpenAI routing with zero fallback.
          </InfoTip>
        </div>

        <div className="masthead-actions">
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

      {errorMessage && (
        <div className="alert-strip" role="alert">
          <p className="alert-strip__copy">{errorMessage}</p>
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

      <main>
        <section className="calibration-bar" aria-label="Audience target">
          <RegionMapPicker
            region={region}
            onSelectRegion={(nextId) => {
              setRegionId(nextId);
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
          {/* Left Column: Simplified Metrics + Manuscript + Action Bar */}
          <section className="manuscript-column" aria-label="Draft workspace">
            <div className="metrics-strip tabular">
              <div className="metric-cell">
                <div className="metric-head">
                  <span className="metric-label">Draft</span>
                  <InfoTip label="Draft readability details">
                    Flesch-Kincaid Grade {metrics.fleschKincaidGrade.toFixed(1)} ·
                    Gunning Fog {metrics.gunningFog.toFixed(1)}
                    <br />
                    {metrics.wordCount} words · {metrics.avgWordsPerSentence}{" "}
                    words/sentence · {metrics.complexWordPercent}% complex words
                  </InfoTip>
                </div>
                <span className="metric-value">
                  {metrics.wordCount > 0
                    ? `G${metrics.fleschKincaidGrade.toFixed(1)}`
                    : "--"}
                </span>
              </div>

              <div className="metric-cell">
                <div className="metric-head">
                  <span className="metric-label">Reach</span>
                  <InfoTip label="Estimated local reach details">
                    Estimated share of adults in {region.shortName} reading
                    comfortably at G{metrics.fleschKincaidGrade.toFixed(1)}{" "}
                    (target {targetReach}%).
                  </InfoTip>
                </div>
                <span className={`metric-value ${gapToneClass}`}>
                  {metrics.wordCount > 0 ? `${estimatedReach}%` : "--"}
                </span>
              </div>

              <div className="metric-cell">
                <div className="metric-head">
                  <span className="metric-label">Gap</span>
                  <InfoTip label="Grade gap details">
                    Draft G{metrics.fleschKincaidGrade.toFixed(1)} minus target G
                    {targetGrade.toFixed(1)}.
                  </InfoTip>
                </div>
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
                  Diff
                </button>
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
              {activeTab === "edit" && (
                <div>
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
                    rows={11}
                  />
                </div>
              )}

              {activeTab === "annotated" && renderAnnotatedDraft()}

              {activeTab === "diff" && (
                <div>
                  {!rewrite ? (
                    <div className="manuscript-empty">
                      Run <strong>Rewrite</strong> to compare before and after.
                    </div>
                  ) : (
                    <>
                      <div className="diff-summary tabular">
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
                        <div className="action-group" style={{ marginInlineStart: "auto" }}>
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
                            className="icon-btn"
                            aria-label="Copy rewritten text"
                            onClick={handleCopyRewrite}
                          >
                            {copiedRewrite ? (
                              <CheckIcon size={16} />
                            ) : (
                              <CopyIcon size={16} />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="diff-box" aria-label="Rewrite diff">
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
                  <ScanIcon size={16} />
                  {analyzing ? "Analyzing..." : "Analyze"}
                </button>

                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={handleRewrite}
                  disabled={analyzing || rewriting || metrics.wordCount < 4}
                >
                  <RewriteIcon size={16} />
                  {rewriting ? "Rewriting..." : "Rewrite"}
                </button>
              </div>

              <div className="action-group">
                <label htmlFor={toneId} className="visually-hidden">
                  Rewrite tone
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
                  Model router tier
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

                <InfoTip label="Model routing rules">
                  <strong>Auto router:</strong> short aligned drafts use{" "}
                  <code>{access.models.fast}</code>; rewrites and medium drafts
                  use <code>{access.models.standard}</code>; long or wide-gap
                  drafts use <code>{access.models.deep}</code>.
                </InfoTip>
              </div>
            </div>

            {(analyzing || rewriting) && (
              <progress
                className="progress-bar"
                aria-label={analyzing ? "Analyzing copy" : "Rewriting copy"}
              />
            )}
          </section>

          {/* Right Column: Quiet, High-Signal Feedback Desk */}
          <aside className="inspector-column" aria-label="Feedback">
            <div className="inspector-head">
              <h2 className="inspector-title">Feedback</h2>
              {(analysis || rewrite) && (
                <span className="inspector-meta tabular">
                  {(analysis ?? rewrite)?.routing.model} ·{" "}
                  {(analysis ?? rewrite)?.routing.latencyMs}ms
                </span>
              )}
            </div>

            {!analysis && !rewrite && (
              <p className="inspector-quiet">
                Run <strong>Analyze</strong> for span highlights or{" "}
                <strong>Rewrite</strong> for a calibrated draft.
              </p>
            )}

            {analysis && (
              <>
                <p className="editorial-summary">{analysis.summary}</p>

                <div className="reader-quote-box">
                  <span className="reader-quote-label tabular">
                    {100 - targetReach}th pct · {region.shortName}
                  </span>
                  {analysis.readerReaction}
                </div>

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
                  {(Object.keys(CATEGORY_META) as IssueCategory[]).map((cat) => (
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
                  ))}
                </div>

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
                            onClick={() => handleSelectHighlight(item.id, "card")}
                          >
                            {item.issueTitle}
                          </button>
                          <span className="annotation-meta">
                            {CATEGORY_META[item.category]}
                          </span>
                        </div>

                        <p className="annotation-quote">&ldquo;{item.quote}&rdquo;</p>
                        <p className="annotation-body">{item.explanation}</p>

                        <div className="annotation-suggestion">
                          <p className="annotation-suggestion__text">
                            {item.suggestion}
                          </p>
                          <button
                            type="button"
                            className="btn btn-compact btn-primary"
                            onClick={() => handleApplySuggestion(item)}
                          >
                            Apply
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            {rewrite && (
              <div className="rewrite-notes">
                <h3 className="rewrite-notes__title">Changes</h3>
                <p className="editorial-summary">{rewrite.toneAlignment}</p>
                <ul className="rewrite-notes__list">
                  {rewrite.editorialNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </main>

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
