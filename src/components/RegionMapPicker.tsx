"use client";

import { useId, useMemo, useState } from "react";
import {
  getChildRegions,
  getCountries,
  getRegionHierarchy,
  getUSStates,
  type RegionProfile,
  searchRegions,
} from "@/lib/regions";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  GlobeIcon,
  SearchIcon,
} from "./Icons";
import { InfoTip } from "./InfoTip";

interface RegionMapPickerProps {
  region: RegionProfile;
  onSelectRegion: (regionId: string) => void;
}

type MapScope = "world" | "us";

const WORLD_NODES: Array<{
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}> = [
  { id: "ca", label: "Canada", x: 38, y: 20, w: 120, h: 42 },
  { id: "us", label: "United States", x: 46, y: 70, w: 126, h: 48 },
  { id: "uk", label: "United Kingdom", x: 214, y: 40, w: 72, h: 44 },
  { id: "au", label: "Australia", x: 326, y: 128, w: 94, h: 46 },
];

export function RegionMapPicker({
  region,
  onSelectRegion,
}: RegionMapPickerProps) {
  const searchId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mapScope, setMapScope] = useState<MapScope>(
    region.countryCode === "US" ? "us" : "world"
  );

  const hierarchy = useMemo(() => getRegionHierarchy(region.id), [region.id]);
  const usStates = useMemo(() => getUSStates(), []);
  const countries = useMemo(() => getCountries(), []);

  const activeStateId = useMemo(() => {
    if (region.level === "state") return region.id;
    if (region.level === "municipality" && region.parentId) {
      return region.parentId;
    }
    return null;
  }, [region]);

  const localOptions = useMemo(() => {
    if (region.level === "municipality" && region.parentId) {
      return getChildRegions(region.parentId);
    }
    if (region.level === "state") {
      return getChildRegions(region.id);
    }
    if (region.level === "country" && region.id !== "us") {
      return getChildRegions(region.id);
    }
    return [];
  }, [region]);

  const searchResults = useMemo(
    () => (query.trim() ? searchRegions(query).slice(0, 8) : []),
    [query]
  );

  const pickRegion = (id: string, closeDrawer = false) => {
    onSelectRegion(id);
    if (id === "us" || id.startsWith("us-")) {
      setMapScope("us");
    }
    if (closeDrawer) {
      setOpen(false);
      setQuery("");
    }
  };

  return (
    <div className="region-picker">
      <div className="region-bar">
        <button
          type="button"
          className="region-trigger"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          <GlobeIcon size={17} />
          <span className="region-trigger__name">{region.shortName}</span>
          <span className="region-trigger__meta tabular">
            {region.populationLabel}
          </span>
          <ChevronDownIcon
            size={15}
            style={{
              transform: open ? "rotate(180deg)" : undefined,
              transition: "transform 140ms ease",
              marginInlineStart: "auto",
            }}
          />
        </button>

        <InfoTip label={`About ${region.name}`}>
          <strong>{region.name}</strong> ({region.populationLabel})
          <br />
          Median Grade {region.medianGrade.toFixed(1)} · {region.lowLiteracyShare}%
          at Grade 6 or below · {region.bachelorsPlusShare}% BA+
          <br />
          {region.contextNote}
        </InfoTip>
      </div>

      {/* Subtle zoom-out breadcrumb only when zoomed inside a country */}
      {hierarchy.length > 1 && (
        <nav className="mini-crumb" aria-label="Zoom out region">
          {hierarchy.slice(0, -1).map((ancestor, idx) => (
            <span key={ancestor.id} className="mini-crumb__item">
              {idx > 0 && <span aria-hidden="true">/</span>}
              <button
                type="button"
                className="mini-crumb__btn"
                onClick={() => pickRegion(ancestor.id, false)}
              >
                {ancestor.abbr ?? ancestor.shortName}
              </button>
            </span>
          ))}
        </nav>
      )}

      {open && (
        <div className="map-drawer" aria-label="Interactive region map">
          <div className="map-drawer__top">
            <div className="map-search">
              <SearchIcon size={15} className="map-search__icon" />
              <label htmlFor={searchId} className="visually-hidden">
                Search municipality, county, state, or country
              </label>
              <input
                id={searchId}
                type="search"
                className="map-search__input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search city, county, state, country..."
              />
            </div>

            <div className="map-scope-switch" role="group" aria-label="Map zoom">
              {mapScope === "us" ? (
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={() => setMapScope("world")}
                >
                  <ChevronLeftIcon size={14} />
                  World
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={() => {
                    setMapScope("us");
                    if (region.countryCode !== "US") pickRegion("us", false);
                  }}
                >
                  US Map
                </button>
              )}
              {mapScope === "us" && region.id !== "us" && (
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={() => pickRegion("us", false)}
                >
                  All US
                </button>
              )}
            </div>
          </div>

          {query.trim() ? (
            <div className="map-search-results" role="listbox">
              {searchResults.length === 0 ? (
                <p className="map-empty">No matching regions.</p>
              ) : (
                searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={item.id === region.id}
                    className={`map-result-row ${
                      item.id === region.id ? "map-result-row--active" : ""
                    }`}
                    onClick={() => pickRegion(item.id, true)}
                  >
                    <span>{item.name}</span>
                    <span className="tabular map-result-row__meta">
                      G{item.medianGrade.toFixed(1)}
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : mapScope === "world" ? (
            <div className="world-map-wrap">
              <svg
                className="world-map-svg"
                viewBox="0 0 460 195"
                role="img"
                aria-label="Selectable countries map"
              >
                {/* Minimal latitude/longitude grid */}
                <line x1="0" y1="65" x2="460" y2="65" stroke="var(--bs-rule)" strokeWidth="0.75" strokeDasharray="3 3" />
                <line x1="0" y1="130" x2="460" y2="130" stroke="var(--bs-rule)" strokeWidth="0.75" strokeDasharray="3 3" />
                <line x1="190" y1="0" x2="190" y2="195" stroke="var(--bs-rule)" strokeWidth="0.75" strokeDasharray="3 3" />
                <line x1="310" y1="0" x2="310" y2="195" stroke="var(--bs-rule)" strokeWidth="0.75" strokeDasharray="3 3" />

                {WORLD_NODES.map((node) => {
                  const profile = countries.find((c) => c.id === node.id);
                  if (!profile) return null;
                  const isActive =
                    region.id === node.id || region.countryCode === profile.countryCode;
                  return (
                    <g
                      key={node.id}
                      role="button"
                      tabIndex={0}
                      className="map-clickable"
                      aria-label={`Select ${profile.name}, median grade ${profile.medianGrade.toFixed(1)}`}
                      onClick={() => {
                        pickRegion(node.id, false);
                        if (node.id === "us") setMapScope("us");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          pickRegion(node.id, false);
                          if (node.id === "us") setMapScope("us");
                        }
                      }}
                    >
                      <rect
                        x={node.x}
                        y={node.y}
                        width={node.w}
                        height={node.h}
                        fill={isActive ? "var(--bs-accent)" : "var(--bs-surface)"}
                        stroke={isActive ? "var(--bs-ink)" : "var(--bs-control-line)"}
                        strokeWidth={isActive ? 2 : 1}
                      />
                      <text
                        x={node.x + node.w / 2}
                        y={node.y + node.h / 2 - 3}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="800"
                        fill={isActive ? "var(--bs-on-accent)" : "var(--bs-ink)"}
                      >
                        {profile.shortName}
                      </text>
                      <text
                        x={node.x + node.w / 2}
                        y={node.y + node.h / 2 + 12}
                        textAnchor="middle"
                        fontSize="9.5"
                        fill={isActive ? "var(--bs-on-accent)" : "var(--bs-muted)"}
                      >
                        G{profile.medianGrade.toFixed(1)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          ) : (
            <div className="us-tile-map" role="group" aria-label="United States map">
              {usStates.map((st) => {
                const isSelected =
                  region.id === st.id || activeStateId === st.id;
                const intensity = Math.min(
                  1,
                  Math.max(0.15, (st.medianGrade - 6.8) / 3.2)
                );
                return (
                  <button
                    key={st.id}
                    type="button"
                    className={`us-tile ${isSelected ? "us-tile--active" : ""}`}
                    style={{
                      gridColumn: (st.usTile?.col ?? 0) + 1,
                      gridRow: (st.usTile?.row ?? 0) + 1,
                      ["--tile-tone" as string]: intensity.toFixed(2),
                    }}
                    title={`${st.name}: median Grade ${st.medianGrade.toFixed(1)}`}
                    aria-label={`${st.name}, median grade ${st.medianGrade.toFixed(1)}`}
                    aria-pressed={isSelected}
                    onClick={() => pickRegion(st.id, false)}
                  >
                    {st.abbr}
                  </button>
                );
              })}
            </div>
          )}

          {/* Local municipalities / counties for the selected state or country */}
          {!query.trim() && localOptions.length > 0 && (
            <div className="local-strip">
              {localOptions.map((loc) => (
                <button
                  key={loc.id}
                  type="button"
                  className={`local-chip tabular ${
                    region.id === loc.id ? "local-chip--active" : ""
                  }`}
                  onClick={() => pickRegion(loc.id, true)}
                >
                  <span>{loc.shortName.replace(/, [A-Z]{2}$/, "")}</span>
                  <span className="local-chip__grade">
                    G{loc.medianGrade.toFixed(1)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
