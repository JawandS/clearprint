import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import countiesAlbersTopo from "us-atlas/counties-albers-10m.json";
import statesAlbersTopo from "us-atlas/states-albers-10m.json";
import worldCountriesTopo from "world-atlas/countries-110m.json";
import {
  getRegionById,
  REGIONS,
  type RegionProfile,
  STATE_FIPS_TO_ID,
} from "./regions";

interface GeoFeatureProps {
  name?: string;
}

export interface MapFeatureItem {
  id: string;
  name: string;
  shortName: string;
  d: string;
  regionId: string | null;
  stateFips?: string;
  abbr?: string;
  medianGrade: number | null;
}

export interface MapPayload {
  scope: "world" | "us" | "state";
  viewBox: string;
  title: string;
  stateId?: string;
  stateFips?: string;
  features: MapFeatureItem[];
}

const WORLD_ISO_TO_REGION: Record<string, string> = {
  "840": "us",
  "124": "ca",
  "826": "uk",
  "036": "au",
};

let cachedAllRegions: RegionProfile[] | null = null;
let cachedById: Map<string, RegionProfile> | null = null;
let cachedWorldMap: MapPayload | null = null;
let cachedUSMap: MapPayload | null = null;
const cachedStateMaps = new Map<string, MapPayload>();

function ensureCountyIndex() {
  if (cachedAllRegions && cachedById) return;

  const byId = new Map<string, RegionProfile>();
  for (const r of REGIONS) {
    byId.set(r.id, r);
  }

  const topo = countiesAlbersTopo as unknown as Topology<{
    counties: GeometryCollection<GeoFeatureProps>;
  }>;
  const fc = feature(topo, topo.objects.counties);

  const all: RegionProfile[] = [...REGIONS];

  for (const feat of fc.features) {
    const rawFips = String(feat.id ?? "").padStart(5, "0");
    if (rawFips.length !== 5) continue;
    const id = `us-fips-${rawFips}`;
    if (byId.has(id)) continue;

    const stateFips = rawFips.slice(0, 2);
    const stateId = STATE_FIPS_TO_ID[stateFips];
    if (!stateId) continue;
    const state = byId.get(stateId);
    if (!state) continue;

    const rawName = String(feat.properties?.name ?? "").trim();
    if (!rawName) continue;

    const abbr = state.abbr ?? "";
    const displayName = abbr ? `${rawName}, ${abbr}` : `${rawName}, ${state.name}`;

    const profile: RegionProfile = {
      id,
      fips: rawFips,
      stateFips,
      name: displayName,
      shortName: displayName,
      level: "municipality",
      parentId: state.id,
      countryCode: "US",
      populationLabel: `${abbr || state.name} local`,
      medianGrade: state.medianGrade,
      stdDevGrade: state.stdDevGrade,
      lowLiteracyShare: state.lowLiteracyShare,
      bachelorsPlusShare: state.bachelorsPlusShare,
      contextNote: `Local jurisdiction in ${state.name} (state adult literacy baseline).`,
      keywords: [rawName.toLowerCase(), state.name.toLowerCase(), abbr.toLowerCase()],
    };

    byId.set(id, profile);
    all.push(profile);
  }

  cachedById = byId;
  cachedAllRegions = all;
}

export function resolveRegionById(id: string): RegionProfile | undefined {
  ensureCountyIndex();
  return cachedById?.get(id);
}

export function searchAllRegions(query: string, limit = 14): RegionProfile[] {
  ensureCountyIndex();
  const all = cachedAllRegions ?? REGIONS;
  const q = query.trim().toLowerCase();
  if (!q) return REGIONS.slice(0, limit);

  const tokens = q.split(/[\s,]+/).filter(Boolean);
  const scored: Array<{ region: RegionProfile; score: number }> = [];

  for (const region of all) {
    const parent = region.parentId ? cachedById?.get(region.parentId) : null;
    const nameLower = region.name.toLowerCase();
    const shortLower = region.shortName.toLowerCase();
    const hay = `${nameLower} ${shortLower} ${region.abbr?.toLowerCase() ?? ""} ${parent?.name.toLowerCase() ?? ""} ${region.keywords.join(" ")}`;

    if (!tokens.every((t) => hay.includes(t))) continue;

    let score = 0;
    if (shortLower === q || nameLower === q) score += 100;
    else if (shortLower.startsWith(q) || nameLower.startsWith(q)) score += 60;
    else if (tokens.length > 0 && shortLower.startsWith(tokens[0])) score += 35;

    // Prefer curated records and higher-level matches slightly on ties
    if (REGIONS.some((r) => r.id === region.id)) score += 15;
    if (region.level === "country") score += 8;
    else if (region.level === "state") score += 5;

    scored.push({ region, score });
  }

  scored.sort((a, b) => b.score - a.score || a.region.name.localeCompare(b.region.name));
  return scored.slice(0, limit).map((s) => s.region);
}

export function getWorldMapPayload(): MapPayload {
  if (cachedWorldMap) return cachedWorldMap;

  const topo = worldCountriesTopo as unknown as Topology<{
    countries: GeometryCollection<GeoFeatureProps>;
  }>;
  const fc = feature(topo, topo.objects.countries);

  // Exclude Antarctica (010) for cleaner broadsheet framing
  const filtered = {
    ...fc,
    features: fc.features.filter((f) => String(f.id) !== "010"),
  };

  const projection = geoNaturalEarth1().fitExtent(
    [
      [10, 8],
      [550, 252],
    ],
    filtered
  );
  const pathGen = geoPath(projection);

  const features: MapFeatureItem[] = [];
  for (const feat of filtered.features) {
    const d = pathGen(feat);
    if (!d) continue;
    const isoId = String(feat.id ?? "").padStart(3, "0");
    const regionId = WORLD_ISO_TO_REGION[isoId] ?? null;
    const profile = regionId ? getRegionById(regionId) : undefined;
    features.push({
      id: isoId,
      name: profile?.name ?? String(feat.properties?.name ?? ""),
      shortName: profile?.shortName ?? String(feat.properties?.name ?? ""),
      d,
      regionId,
      medianGrade: profile?.medianGrade ?? null,
    });
  }

  cachedWorldMap = {
    scope: "world",
    viewBox: "0 0 560 260",
    title: "World",
    features,
  };
  return cachedWorldMap;
}

export function getUSMapPayload(): MapPayload {
  if (cachedUSMap) return cachedUSMap;

  const topo = statesAlbersTopo as unknown as Topology<{
    states: GeometryCollection<GeoFeatureProps>;
  }>;
  const fc = feature(topo, topo.objects.states);
  const pathGen = geoPath();

  const features: MapFeatureItem[] = [];
  for (const feat of fc.features) {
    const fips = String(feat.id ?? "").padStart(2, "0");
    const regionId = STATE_FIPS_TO_ID[fips];
    if (!regionId) continue;
    const profile = getRegionById(regionId);
    if (!profile) continue;
    const d = pathGen(feat);
    if (!d) continue;
    features.push({
      id: fips,
      stateFips: fips,
      abbr: profile.abbr,
      name: profile.name,
      shortName: profile.shortName,
      d,
      regionId: profile.id,
      medianGrade: profile.medianGrade,
    });
  }

  cachedUSMap = {
    scope: "us",
    viewBox: "0 0 975 610",
    title: "United States",
    features,
  };
  return cachedUSMap;
}

export function getStateCountiesMapPayload(stateFipsRaw: string): MapPayload | null {
  const stateFips = stateFipsRaw.padStart(2, "0");
  if (cachedStateMaps.has(stateFips)) {
    return cachedStateMaps.get(stateFips)!;
  }

  ensureCountyIndex();
  const stateId = STATE_FIPS_TO_ID[stateFips];
  if (!stateId) return null;
  const stateProfile = getRegionById(stateId);
  if (!stateProfile) return null;

  const topo = countiesAlbersTopo as unknown as Topology<{
    counties: GeometryCollection<GeoFeatureProps>;
  }>;
  const fc = feature(topo, topo.objects.counties);
  const pathGen = geoPath();

  const stateFeatures = fc.features.filter((f) =>
    String(f.id ?? "").padStart(5, "0").startsWith(stateFips)
  );
  if (stateFeatures.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const items: MapFeatureItem[] = [];
  for (const feat of stateFeatures) {
    const fips = String(feat.id ?? "").padStart(5, "0");
    const d = pathGen(feat);
    if (!d) continue;
    const [[x0, y0], [x1, y1]] = pathGen.bounds(feat);
    if (Number.isFinite(x0) && Number.isFinite(y0)) {
      if (x0 < minX) minX = x0;
      if (y0 < minY) minY = y0;
      if (x1 > maxX) maxX = x1;
      if (y1 > maxY) maxY = y1;
    }

    const regionId = `us-fips-${fips}`;
    const profile = cachedById?.get(regionId);
    const fallbackName = String(feat.properties?.name ?? fips);

    items.push({
      id: fips,
      stateFips,
      name: profile?.name ?? `${fallbackName}, ${stateProfile.abbr ?? ""}`,
      shortName: profile?.shortName ?? fallbackName,
      d,
      regionId,
      medianGrade: profile?.medianGrade ?? stateProfile.medianGrade,
    });
  }

  const width = Math.max(10, maxX - minX);
  const height = Math.max(10, maxY - minY);
  const padX = width * 0.06;
  const padY = height * 0.08;
  const viewBox = `${(minX - padX).toFixed(1)} ${(minY - padY).toFixed(1)} ${(width + padX * 2).toFixed(1)} ${(height + padY * 2).toFixed(1)}`;

  const payload: MapPayload = {
    scope: "state",
    viewBox,
    title: stateProfile.name,
    stateId: stateProfile.id,
    stateFips,
    features: items,
  };
  cachedStateMaps.set(stateFips, payload);
  return payload;
}
