"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { MapFeatureItem, MapPayload } from "@/lib/geo-server";
import {
  getRegionById,
  getRegionHierarchy,
  type RegionProfile,
  STATE_ID_TO_FIPS,
} from "@/lib/regions";
import {
  ChevronDownIcon,
  CloseIcon,
  GlobeIcon,
  SearchIcon,
} from "./Icons";

interface RegionMapPickerProps {
  region: RegionProfile;
  onSelectRegion: (region: RegionProfile) => void;
}

const geoCache = new Map<string, MapPayload>();

async function fetchMapPayload(
  scope: "world" | "us" | "state",
  stateFips?: string
): Promise<MapPayload | null> {
  const key = scope === "state" ? `state:${stateFips}` : scope;
  if (geoCache.has(key)) return geoCache.get(key)!;

  const url =
    scope === "state" && stateFips
      ? `/api/geo?scope=state&stateFips=${encodeURIComponent(stateFips)}`
      : `/api/geo?scope=${scope}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = (await res.json()) as MapPayload;
  geoCache.set(key, data);
  return data;
}

async function fetchRegionProfile(id: string): Promise<RegionProfile | null> {
  const local = getRegionById(id);
  if (local) return local;
  const res = await fetch(`/api/regions?id=${encodeURIComponent(id)}`);
  if (!res.ok) return null;
  return (await res.json()) as RegionProfile;
}

export function RegionMapPicker({
  region,
  onSelectRegion,
}: RegionMapPickerProps) {
  const searchId = useId();
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<RegionProfile[]>([]);
  const [searching, setSearching] = useState(false);

  const [mapScope, setMapScope] = useState<"world" | "us" | "state">("us");
  const [activeStateFips, setActiveStateFips] = useState<string>("42");
  const [mapData, setMapData] = useState<MapPayload | null>(null);
  const [loadingMap, setLoadingMap] = useState(false);
  const [hovered, setHovered] = useState<MapFeatureItem | null>(null);

  const hierarchy = useMemo(() => {
    const chain = getRegionHierarchy(region.id);
    if (chain.length > 0) return chain;
    const parent = region.parentId ? getRegionHierarchy(region.parentId) : [];
    return [...parent, region];
  }, [region]);

  // Sync map view to current region when opening
  const openDrawer = () => {
    if (!open) {
      if (region.countryCode !== "US") {
        setMapScope("world");
      } else if (region.level === "municipality" && region.stateFips) {
        setActiveStateFips(region.stateFips);
        setMapScope("state");
      } else if (region.level === "state") {
        const fips = STATE_ID_TO_FIPS[region.id];
        if (fips) {
          setActiveStateFips(fips);
          setMapScope("state");
        } else {
          setMapScope("us");
        }
      } else {
        setMapScope("us");
      }
      setHovered(null);
    }
    setOpen((prev) => !prev);
  };

  // Fetch TopoJSON SVG payload when overlay is open or scope changes
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingMap(true);
    fetchMapPayload(mapScope, activeStateFips)
      .then((payload) => {
        if (!cancelled && payload) setMapData(payload);
      })
      .finally(() => {
        if (!cancelled) setLoadingMap(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, mapScope, activeStateFips]);

  // Live debounced search across all 3,231 US counties/cities + states + countries
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/regions?q=${encodeURIComponent(trimmed)}`
        );
        if (res.ok && !cancelled) {
          const data = (await res.json()) as { results: RegionProfile[] };
          setSearchResults(data.results);
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  // Close floating overlay on outside click or Escape (zero layout shift)
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selectById = useCallback(
    async (id: string, closeAfter: boolean) => {
      const profile = await fetchRegionProfile(id);
      if (profile) {
        onSelectRegion(profile);
        if (closeAfter) {
          setOpen(false);
          setQuery("");
        }
      }
    },
    [onSelectRegion]
  );

  const handleFeatureClick = async (feat: MapFeatureItem) => {
    if (!feat.regionId) return;

    if (mapScope === "world") {
      await selectById(feat.regionId, feat.regionId !== "us");
      if (feat.regionId === "us") {
        setMapScope("us");
      }
      return;
    }

    if (mapScope === "us" && feat.stateFips) {
      await selectById(feat.regionId, false);
      setActiveStateFips(feat.stateFips);
      setMapScope("state");
      return;
    }

    // County / independent city clicked inside a state
    await selectById(feat.regionId, true);
  };

  const activeParentStateId =
    region.level === "state"
      ? region.id
      : region.level === "municipality"
        ? region.parentId
        : null;

  return (
    <div ref={wrapperRef} className="region-picker">
      <div className="region-bar">
        <button
          type="button"
          className="region-trigger"
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={openDrawer}
        >
          <GlobeIcon size={17} />
          <span className="region-trigger__name">{region.shortName}</span>
          <span className="region-trigger__meta tabular">
            Med. G{region.medianGrade.toFixed(1)}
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
      </div>

      {/* Reserved-height breadcrumb row so zooming never shifts layout */}
      <nav className="mini-crumb" aria-label="Region scope">
        {hierarchy.map((item, idx) => {
          const isLast = idx === hierarchy.length - 1;
          return (
            <span key={item.id} className="mini-crumb__item">
              {idx > 0 && <span aria-hidden="true">/</span>}
              {isLast ? (
                <span className="mini-crumb__current">
                  {item.abbr ?? item.shortName}
                </span>
              ) : (
                <button
                  type="button"
                  className="mini-crumb__btn"
                  onClick={() => selectById(item.id, false)}
                >
                  {item.abbr ?? item.shortName}
                </button>
              )}
            </span>
          );
        })}
      </nav>

      {/* Floating overlay panel: zero layout shift on the copy desk below */}
      {open && (
        <div
          className="map-overlay"
          role="dialog"
          aria-label="Select region on map"
        >
          <div className="map-overlay__top">
            <div className="map-search">
              <SearchIcon size={15} className="map-search__icon" />
              <label htmlFor={searchId} className="visually-hidden">
                Search any US city, county, state, or country
              </label>
              <input
                id={searchId}
                type="search"
                className="map-search__input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any US county, city (e.g. Winchester, VA), state..."
                autoFocus
              />
            </div>

            <button
              type="button"
              className="icon-btn icon-btn--sm"
              aria-label="Close region map"
              onClick={() => setOpen(false)}
            >
              <CloseIcon size={15} />
            </button>
          </div>

          {query.trim() ? (
            <div className="map-search-results" role="listbox">
              {searching && searchResults.length === 0 ? (
                <p className="map-empty">Searching...</p>
              ) : searchResults.length === 0 ? (
                <p className="map-empty">No matching regions found.</p>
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
                    onClick={() => {
                      onSelectRegion(item);
                      setOpen(false);
                      setQuery("");
                    }}
                  >
                    <span className="map-result-row__name">{item.name}</span>
                    <span className="tabular map-result-row__meta">
                      {item.level === "municipality" ? "local" : item.level} · G
                      {item.medianGrade.toFixed(1)}
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : (
            <>
              <div className="map-nav-row">
                <div className="map-scope-tabs" role="group" aria-label="Zoom level">
                  <button
                    type="button"
                    className={`map-tab ${mapScope === "world" ? "map-tab--active" : ""}`}
                    onClick={() => setMapScope("world")}
                  >
                    World
                  </button>
                  <button
                    type="button"
                    className={`map-tab ${mapScope === "us" ? "map-tab--active" : ""}`}
                    onClick={() => setMapScope("us")}
                  >
                    US States
                  </button>
                  {mapScope === "state" && mapData?.title && (
                    <button
                      type="button"
                      className="map-tab map-tab--active"
                      onClick={() => {
                        if (mapData.stateId) selectById(mapData.stateId, true);
                      }}
                    >
                      {mapData.title} (all)
                    </button>
                  )}
                </div>

                {mapScope === "us" && (
                  <button
                    type="button"
                    className="map-quick-link"
                    onClick={() => selectById("us", true)}
                  >
                    Use National US
                  </button>
                )}
              </div>

              <div className="map-canvas-box">
                {loadingMap && !mapData ? (
                  <div className="map-loading">Loading map...</div>
                ) : mapData ? (
                  <svg
                    className="geo-svg"
                    viewBox={mapData.viewBox}
                    preserveAspectRatio="xMidYMid meet"
                    role="img"
                    aria-label={`${mapData.title} interactive map`}
                    onMouseLeave={() => setHovered(null)}
                  >
                    {mapData.features.map((feat) => {
                      const clickable = Boolean(feat.regionId);
                      const isSelected =
                        feat.regionId === region.id ||
                        (mapScope === "us" &&
                          feat.regionId === activeParentStateId) ||
                        (mapScope === "world" &&
                          ((feat.regionId === "us" &&
                            region.countryCode === "US") ||
                            (feat.regionId === "ca" &&
                              region.countryCode === "CA") ||
                            (feat.regionId === "uk" &&
                              region.countryCode === "GB") ||
                            (feat.regionId === "au" &&
                              region.countryCode === "AU")));

                      return (
                        <path
                          key={feat.id}
                          d={feat.d}
                          className={
                            !clickable
                              ? "geo-land"
                              : isSelected
                                ? "geo-region geo-region--active"
                                : "geo-region"
                          }
                          onMouseEnter={() => {
                            if (clickable) setHovered(feat);
                          }}
                          onClick={() => {
                            if (clickable) handleFeatureClick(feat);
                          }}
                        >
                          {clickable && (
                            <title>
                              {feat.name}
                              {feat.medianGrade
                                ? ` · Median G${feat.medianGrade.toFixed(1)}`
                                : ""}
                            </title>
                          )}
                        </path>
                      );
                    })}
                  </svg>
                ) : null}
              </div>

              <div className="map-status-footer tabular">
                {hovered ? (
                  <>
                    <strong>{hovered.name}</strong>
                    <span>
                      {hovered.medianGrade
                        ? `Med. G${hovered.medianGrade.toFixed(1)}`
                        : ""}
                      {mapScope === "us" ? " · click to inspect counties" : ""}
                    </span>
                  </>
                ) : (
                  <>
                    <strong>{region.name}</strong>
                    <span>
                      Med. G{region.medianGrade.toFixed(1)} ·{" "}
                      {region.lowLiteracyShare}% ≤G6
                    </span>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
