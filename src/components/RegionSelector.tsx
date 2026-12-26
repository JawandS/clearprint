"use client";

import { useId, useMemo, useRef, useState } from "react";
import {
  describeGradeBand,
  getChildRegions,
  getGradeDistribution,
  getRegionHierarchy,
  type RegionProfile,
  searchRegions,
  targetGradeForReach,
} from "@/lib/regions";

interface RegionSelectorProps {
  region: RegionProfile;
  targetReach: number;
  draftGrade: number;
  onRegionChange: (regionId: string) => void;
  onTargetReachChange: (reach: number) => void;
}

const REACH_PRESETS = [
  { label: "50% Median", reach: 50 },
  { label: "75% Broad", reach: 75 },
  { label: "80% Campaign", reach: 80 },
  { label: "90% Universal", reach: 90 },
];

export function RegionSelector({
  region,
  targetReach,
  draftGrade,
  onRegionChange,
  onTargetReachChange,
}: RegionSelectorProps) {
  const searchId = useId();
  const sliderId = useId();
  const listId = useId();

  const [query, setQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hierarchy = useMemo(() => getRegionHierarchy(region.id), [region.id]);
  const children = useMemo(() => getChildRegions(region.id), [region.id]);
  const siblingRegions = useMemo(
    () =>
      children.length === 0 && region.parentId
        ? getChildRegions(region.parentId).filter((r) => r.id !== region.id)
        : [],
    [children.length, region.id, region.parentId]
  );

  const filteredRegions = useMemo(() => searchRegions(query).slice(0, 14), [query]);
  const targetGrade = useMemo(
    () => targetGradeForReach(region, targetReach),
    [region, targetReach]
  );
  const distribution = useMemo(() => getGradeDistribution(region), [region]);
  const readerPercentile = 100 - targetReach;

  const commitRegion = (id: string) => {
    onRegionChange(id);
    setQuery("");
    setDropdownOpen(false);
    setActiveIndex(0);
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen && (event.key === "ArrowDown" || event.key === "Enter")) {
      setDropdownOpen(true);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) =>
        filteredRegions.length ? (prev + 1) % filteredRegions.length : 0
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) =>
        filteredRegions.length
          ? (prev - 1 + filteredRegions.length) % filteredRegions.length
          : 0
      );
    } else if (event.key === "Enter" && dropdownOpen && filteredRegions[activeIndex]) {
      event.preventDefault();
      commitRegion(filteredRegions[activeIndex].id);
    } else if (event.key === "Escape") {
      setDropdownOpen(false);
    }
  };

  // Map grade [3..15] into SVG x coordinate [14..306]
  const gradeToX = (grade: number) => {
    const clamped = Math.min(Math.max(grade, 3), 15);
    return 14 + ((clamped - 3) / 12) * 292;
  };

  const targetX = gradeToX(targetGrade);
  const draftX = draftGrade > 0 ? gradeToX(draftGrade) : null;

  return (
    <section className="calibration-section" aria-label="Audience calibration">
      <div className="calibration-grid">
        {/* Column 1: Geographic Scope (Country -> State -> Municipality) */}
        <div className="calibration-cell">
          <div className="section-label">
            <span>Geographic scope</span>
            <span className="tabular">Pop. {region.populationLabel}</span>
          </div>

          <nav aria-label="Region hierarchy" className="breadcrumb-row">
            {hierarchy.map((item, idx) => {
              const isCurrent = item.id === region.id;
              return (
                <span key={item.id} style={{ display: "inline-flex", alignItems: "center" }}>
                  {idx > 0 && (
                    <span className="breadcrumb-sep" aria-hidden="true">
                      /
                    </span>
                  )}
                  <button
                    type="button"
                    className={`breadcrumb-btn ${isCurrent ? "breadcrumb-btn--current" : ""}`}
                    onClick={() => commitRegion(item.id)}
                    aria-current={isCurrent ? "location" : undefined}
                  >
                    {item.shortName}
                  </button>
                </span>
              );
            })}
          </nav>

          <div className="region-search-wrap">
            <label htmlFor={searchId} className="visually-hidden">
              Search country, state, county, or municipality
            </label>
            <input
              id={searchId}
              type="search"
              className="input-field"
              value={query}
              placeholder="Search city, county, state, or country..."
              role="combobox"
              aria-expanded={dropdownOpen}
              aria-controls={listId}
              aria-autocomplete="list"
              onFocus={() => {
                if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
                setDropdownOpen(true);
              }}
              onBlur={() => {
                blurTimerRef.current = setTimeout(() => setDropdownOpen(false), 160);
              }}
              onChange={(event) => {
                setQuery(event.target.value);
                setDropdownOpen(true);
                setActiveIndex(0);
              }}
              onKeyDown={handleSearchKeyDown}
            />

            {dropdownOpen && (
              <div id={listId} role="listbox" className="region-dropdown">
                {filteredRegions.length === 0 ? (
                  <div className="region-option">No matching regions found.</div>
                ) : (
                  filteredRegions.map((item, index) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={item.id === region.id}
                      className={`region-option ${index === activeIndex ? "region-option--active" : ""}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => commitRegion(item.id)}
                    >
                      <span>{item.name}</span>
                      <span className="region-option__meta tabular">
                        {item.level} · med. G{item.medianGrade.toFixed(1)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {children.length > 0 && (
            <div className="drilldown-row" aria-label="Zoom into subregions">
              {children.slice(0, 6).map((child) => (
                <button
                  key={child.id}
                  type="button"
                  className="drilldown-btn"
                  onClick={() => commitRegion(child.id)}
                >
                  + {child.shortName}
                </button>
              ))}
            </div>
          )}

          {children.length === 0 && siblingRegions.length > 0 && (
            <div className="drilldown-row" aria-label="Nearby regions">
              {siblingRegions.slice(0, 4).map((sibling) => (
                <button
                  key={sibling.id}
                  type="button"
                  className="drilldown-btn"
                  onClick={() => commitRegion(sibling.id)}
                >
                  {sibling.shortName}
                </button>
              ))}
            </div>
          )}

          <p className="region-context-note">{region.contextNote}</p>
        </div>

        {/* Column 2: Population Coverage / Percentile Target */}
        <div className="calibration-cell">
          <div className="section-label">
            <label htmlFor={sliderId}>Target population reach</label>
            <span className="tabular">{readerPercentile}th-percentile reader</span>
          </div>

          <div className="target-headline">
            <span className="target-grade-value tabular">
              Grade {targetGrade.toFixed(1)}
            </span>
            <span className="target-reach-meta tabular">
              Reaches {targetReach}% of adults
            </span>
          </div>

          <input
            id={sliderId}
            type="range"
            className="range-slider"
            min={50}
            max={95}
            step={5}
            value={targetReach}
            aria-valuetext={`Reach ${targetReach} percent of adults, target reading grade ${targetGrade.toFixed(1)}`}
            onChange={(event) => onTargetReachChange(Number(event.target.value))}
          />

          <div className="preset-row" role="group" aria-label="Reach presets">
            {REACH_PRESETS.map((preset) => (
              <button
                key={preset.reach}
                type="button"
                className={`preset-btn tabular ${targetReach === preset.reach ? "preset-btn--active" : ""}`}
                onClick={() => onTargetReachChange(preset.reach)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <p className="region-context-note">
            Band: <strong>{describeGradeBand(targetGrade)}</strong>. Median local
            adult reads at Grade {region.medianGrade.toFixed(1)} ({region.lowLiteracyShare}%
            at Grade 6 or below, {region.bachelorsPlusShare}% college degrees).
          </p>
        </div>

        {/* Column 3: Local Reading Distribution Chart */}
        <div className="calibration-cell">
          <div className="section-label">
            <span>Adult reading distribution</span>
            <span className="tabular">Grades 3 to 15+</span>
          </div>

          <figure className="dist-figure">
            <svg
              className="dist-svg"
              viewBox="0 0 320 96"
              role="img"
              aria-label={`Adult reading grade distribution for ${region.name}. Target grade ${targetGrade.toFixed(1)} covers ${targetReach} percent of adults.${draftGrade > 0 ? ` Current draft measures Grade ${draftGrade.toFixed(1)}.` : ""}`}
            >
              {/* Baseline */}
              <line
                x1="10"
                y1="76"
                x2="310"
                y2="76"
                stroke="var(--bs-rule-strong)"
                strokeWidth="1.5"
              />

              {/* Distribution bars */}
              {distribution.map((bucket) => {
                const x = gradeToX(bucket.grade);
                const barWidth = 17;
                const barHeight = Math.max(4, Math.round(bucket.density * 58));
                const covered = bucket.grade >= targetGrade - 0.5;
                return (
                  <g key={bucket.grade}>
                    <rect
                      x={x - barWidth / 2}
                      y={76 - barHeight}
                      width={barWidth}
                      height={barHeight}
                      fill={covered ? "var(--bs-accent)" : "var(--bs-rule)"}
                      opacity={covered ? 0.85 : 0.7}
                    />
                    {bucket.grade % 2 === 1 && (
                      <text
                        x={x}
                        y="90"
                        textAnchor="middle"
                        fontSize="9"
                        fill="var(--bs-muted)"
                        fontFamily="var(--bs-font-sans)"
                      >
                        {bucket.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Target line */}
              <line
                x1={targetX}
                y1="8"
                x2={targetX}
                y2="76"
                stroke="var(--bs-accent)"
                strokeWidth="2.5"
              />
              <text
                x={Math.min(Math.max(targetX, 34), 286)}
                y="12"
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                fill="var(--bs-accent)"
              >
                Target {targetGrade.toFixed(1)}
              </text>

              {/* Current Draft line */}
              {draftX !== null && (
                <>
                  <line
                    x1={draftX}
                    y1="16"
                    x2={draftX}
                    y2="76"
                    stroke="var(--bs-ink)"
                    strokeWidth="2"
                    strokeDasharray="3 2"
                  />
                  <text
                    x={Math.min(Math.max(draftX, 36), 284)}
                    y="25"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="800"
                    fill="var(--bs-ink)"
                  >
                    Draft {draftGrade.toFixed(1)}
                  </text>
                </>
              )}
            </svg>

            <figcaption className="dist-legend">
              <span className="dist-legend-item">
                <span className="dist-swatch dist-swatch--target" aria-hidden="true" />
                Target reach ({targetReach}%+)
              </span>
              {draftGrade > 0 && (
                <span className="dist-legend-item">
                  <span className="dist-swatch dist-swatch--draft" aria-hidden="true" />
                  Current draft (G{draftGrade.toFixed(1)})
                </span>
              )}
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
