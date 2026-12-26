"use client";

import { useId, useMemo } from "react";
import {
  estimatedReachForGrade,
  getGradeDistribution,
  type RegionProfile,
  targetGradeForReach,
} from "@/lib/regions";

interface DistributionScrubberProps {
  region: RegionProfile;
  targetReach: number;
  draftGrade: number;
  onTargetReachChange: (reach: number) => void;
}

const TICKS = [50, 65, 75, 80, 90, 95];

export function DistributionScrubber({
  region,
  targetReach,
  draftGrade,
  onTargetReachChange,
}: DistributionScrubberProps) {
  const sliderId = useId();
  const targetGrade = useMemo(
    () => targetGradeForReach(region, targetReach),
    [region, targetReach]
  );
  const distribution = useMemo(() => getGradeDistribution(region), [region]);

  const gradeToX = (grade: number) => {
    const clamped = Math.min(Math.max(grade, 3), 15);
    return 14 + ((clamped - 3) / 12) * 352;
  };

  const targetX = gradeToX(targetGrade);
  const draftX = draftGrade > 0 ? gradeToX(draftGrade) : null;

  const handleBarClick = (grade: number) => {
    const reach = estimatedReachForGrade(region, grade);
    const snapped = Math.min(95, Math.max(50, Math.round(reach / 5) * 5));
    onTargetReachChange(snapped);
  };

  return (
    <div className="scrubber-panel">
      <div className="scrubber-header">
        <div className="scrubber-title-group tabular">
          <label htmlFor={sliderId} className="scrubber-label">
            Target
          </label>
          <span className="scrubber-grade">G{targetGrade.toFixed(1)}</span>
          <span className="scrubber-reach">
            {targetReach}% of adults ({100 - targetReach}th pct)
          </span>
        </div>

        <div className="scrubber-legend">
          <span className="legend-dot-wrap">
            <span className="dist-swatch dist-swatch--target" aria-hidden="true" />
            Target
          </span>
          {draftGrade > 0 && (
            <span className="legend-dot-wrap">
              <span className="dist-swatch dist-swatch--draft" aria-hidden="true" />
              Draft
            </span>
          )}
        </div>
      </div>

      <svg
        className="scrubber-svg"
        viewBox="0 0 380 76"
        role="img"
        aria-label={`Reading grade distribution for ${region.name}. Target Grade ${targetGrade.toFixed(1)} reaches ${targetReach} percent of adults.`}
      >
        <line
          x1="10"
          y1="60"
          x2="370"
          y2="60"
          stroke="var(--bs-rule-strong)"
          strokeWidth="1.5"
        />

        {distribution.map((bucket) => {
          const x = gradeToX(bucket.grade);
          const barWidth = 21;
          const barHeight = Math.max(4, Math.round(bucket.density * 46));
          const covered = bucket.grade >= targetGrade - 0.45;
          return (
            <g
              key={bucket.grade}
              className="map-clickable"
              onClick={() => handleBarClick(bucket.grade)}
            >
              <title>Grade {bucket.label}</title>
              <rect
                x={x - barWidth / 2}
                y={60 - barHeight}
                width={barWidth}
                height={barHeight}
                fill={covered ? "var(--bs-accent)" : "var(--bs-rule)"}
                opacity={covered ? 0.85 : 0.65}
              />
              {bucket.grade % 2 === 1 && (
                <text
                  x={x}
                  y="73"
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

        <line
          x1={targetX}
          y1="6"
          x2={targetX}
          y2="60"
          stroke="var(--bs-accent)"
          strokeWidth="2.5"
        />

        {draftX !== null && (
          <line
            x1={draftX}
            y1="10"
            x2={draftX}
            y2="60"
            stroke="var(--bs-ink)"
            strokeWidth="2"
            strokeDasharray="3 2"
          />
        )}
      </svg>

      <div className="tick-slider-wrap">
        <input
          id={sliderId}
          type="range"
          className="range-slider"
          min={50}
          max={95}
          step={5}
          value={targetReach}
          aria-valuetext={`${targetReach}% adult reach, target grade ${targetGrade.toFixed(1)}`}
          onChange={(e) => onTargetReachChange(Number(e.target.value))}
        />
        <div className="tick-row tabular" role="group" aria-label="Reach presets">
          {TICKS.map((tick) => {
            const pct = ((tick - 50) / 45) * 100;
            const active = targetReach === tick;
            return (
              <button
                key={tick}
                type="button"
                className={`tick-mark ${active ? "tick-mark--active" : ""}`}
                style={{ left: `${pct}%` }}
                onClick={() => onTargetReachChange(tick)}
                aria-label={`Set reach to ${tick}%`}
              >
                <span className="tick-notch" aria-hidden="true" />
                <span>{tick}%</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
