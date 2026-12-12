import { SORT_COLUMNS, STAGE_ORDER, type SortKey, type Timeframe } from "../types";

export type NlFilter = {
  timeframe: Timeframe | null;
  stages: string[];
  setups: string[];
  entryZones: string[];
  shakeoutOnly: boolean;
  fnoOnly: boolean;
  liquidOnly: boolean | null;
  minTrendScore: number | null;
  minRs: number | null;
  minSetupScore: number | null;
  maxFromPivot: number | null;
  maxRisk: number | null;
  maxVolumeDryup: number | null;
  minContractions: number | null;
  minPriorRally: number | null;
  search: string | null;
  sort: SortKey | null;
  sortDir: "asc" | "desc" | null;
};

const STAGE_VALUES = [...STAGE_ORDER, "No base"];

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function aliasMap(
  values: readonly string[],
  extra: Record<string, string> = {},
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const value of values) map[normalizeKey(value)] = value;
  for (const [key, value] of Object.entries(extra)) map[normalizeKey(key)] = value;
  return map;
}

const STAGE_ALIASES = aliasMap(STAGE_VALUES, {
  "ready to breakout": "Ready",
  "near pivot": "Ready",
  "breaking out": "Breakout",
  "recently broke out": "Recent breakout",
  "no setup": "No base",
  none: "No base",
});

const SETUP_ALIASES = aliasMap(["VCP", "Power play"], {
  powerplay: "Power play",
  power: "Power play",
  "vcp setup": "VCP",
});

const ENTRY_ALIASES = aliasMap(["Low cheat", "Cheat", "Handle"], {
  lowcheat: "Low cheat",
});

const SORT_ALIASES = aliasMap(["setupScore", "risk", "fromPivot", "rs", "trend"], {
  "setup score": "setupScore",
  setupscore: "setupScore",
  pivot: "fromPivot",
  "from pivot": "fromPivot",
  "rs rating": "rs",
  "trend score": "trend",
});

const TIMEFRAME_ALIASES: Record<string, Timeframe> = {
  daily: "daily",
  day: "daily",
  "1d": "daily",
  "4h": "4h",
  "4hr": "4h",
  "4hour": "4h",
  fourhour: "4h",
  intraday: "4h",
  hourly: "4h",
};

function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") return value.split(/\s*(?:,|\/|\||\bor\b)\s*/i);
  return [];
}

function parseEnumArray(value: unknown, aliases: Record<string, string>): string[] {
  const seen = new Set<string>();
  for (const item of asArray(value)) {
    if (typeof item !== "string") continue;
    const match = aliases[normalizeKey(item)];
    if (match) seen.add(match);
  }
  return [...seen];
}

function parseEnum(value: unknown, aliases: Record<string, string>): string | null {
  if (typeof value !== "string") return null;
  return aliases[normalizeKey(value)] ?? null;
}

function parseNumber(
  value: unknown,
  min: number,
  max: number,
  integer = false,
): number | null {
  let parsed: number;
  if (typeof value === "number") {
    parsed = value;
  } else if (typeof value === "string") {
    parsed = Number(value.replace(/[,%×\s]/g, "").replace(/x$/i, ""));
  } else {
    return null;
  }
  if (!Number.isFinite(parsed)) return null;
  parsed = Math.min(max, Math.max(min, parsed));
  return integer ? Math.round(parsed) : parsed;
}

function parseBool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    return ["true", "yes", "1", "only", "required"].includes(value.trim().toLowerCase());
  }
  return false;
}

function parseOptionalBool(value: unknown): boolean | null {
  return value === undefined || value === null ? null : parseBool(value);
}

function parseTimeframe(value: unknown): Timeframe | null {
  if (typeof value !== "string") return null;
  return TIMEFRAME_ALIASES[normalizeKey(value)] ?? null;
}

function parseSortDir(value: unknown): "asc" | "desc" | null {
  if (typeof value !== "string") return null;
  const key = normalizeKey(value);
  if (["asc", "ascending", "up", "lowest"].includes(key)) return "asc";
  if (["desc", "descending", "down", "highest"].includes(key)) return "desc";
  return null;
}

export function coerceFilter(raw: Record<string, unknown>): NlFilter {
  const search =
    typeof raw.search === "string" && raw.search.trim() !== ""
      ? raw.search.trim().slice(0, 30)
      : null;

  return {
    timeframe: parseTimeframe(raw.timeframe),
    stages: parseEnumArray(raw.stages ?? raw.stage, STAGE_ALIASES),
    setups: parseEnumArray(raw.setups ?? raw.setup, SETUP_ALIASES),
    entryZones: parseEnumArray(raw.entryZones ?? raw.entryZone ?? raw.entry, ENTRY_ALIASES),
    shakeoutOnly: parseBool(raw.shakeoutOnly ?? raw.shakeout),
    fnoOnly: parseBool(raw.fnoOnly ?? raw.fno),
    liquidOnly: parseOptionalBool(raw.liquidOnly ?? raw.liquid),
    minTrendScore: parseNumber(raw.minTrendScore ?? raw.trendScore, 0, 9, true),
    minRs: parseNumber(raw.minRs ?? raw.rs, 0, 100),
    minSetupScore: parseNumber(raw.minSetupScore ?? raw.setupScore, 0, 100),
    maxFromPivot: parseNumber(raw.maxFromPivot ?? raw.fromPivot, 0, 100),
    maxRisk: parseNumber(raw.maxRisk ?? raw.risk, 0, 100),
    maxVolumeDryup: parseNumber(raw.maxVolumeDryup ?? raw.volumeDryup ?? raw.dryup, 0, 10),
    minContractions: parseNumber(raw.minContractions ?? raw.contractions, 0, 10, true),
    minPriorRally: parseNumber(raw.minPriorRally ?? raw.priorRally, 0, 1000),
    search,
    sort: parseEnum(raw.sort, SORT_ALIASES) as SortKey | null,
    sortDir: parseSortDir(raw.sortDir ?? raw.direction),
  };
}

function extractJson(text: string): string {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("The model did not return valid filters. Try rephrasing the request.");
  }
  return cleaned.slice(start, end + 1);
}

export function parseFilter(text: string): NlFilter {
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJson(text));
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("The model did not return")) {
      throw error;
    }
    throw new Error("The model returned malformed filters. Try rephrasing the request.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("The model returned malformed filters. Try rephrasing the request.");
  }
  return coerceFilter(parsed as Record<string, unknown>);
}

export function describeFilter(filter: NlFilter): string[] {
  const parts: string[] = [];
  if (filter.timeframe) parts.push(filter.timeframe === "daily" ? "Daily" : "4H");
  if (filter.stages.length) parts.push(`Stage: ${filter.stages.join(", ")}`);
  if (filter.setups.length) parts.push(`Setup: ${filter.setups.join(", ")}`);
  if (filter.entryZones.length) parts.push(`Entry: ${filter.entryZones.join(", ")}`);
  if (filter.shakeoutOnly) parts.push("Shakeout only");
  if (filter.fnoOnly) parts.push("F&O only");
  if (filter.liquidOnly === true) parts.push("Liquid only");
  if (filter.liquidOnly === false) parts.push("Include illiquid");
  if (filter.minTrendScore != null) parts.push(`Trend ≥ ${filter.minTrendScore}/9`);
  if (filter.minRs != null) parts.push(`RS ≥ ${filter.minRs}`);
  if (filter.minSetupScore != null) parts.push(`Setup score ≥ ${filter.minSetupScore}`);
  if (filter.maxFromPivot != null) parts.push(`Within ${filter.maxFromPivot}% of pivot`);
  if (filter.maxRisk != null) parts.push(`Risk ≤ ${filter.maxRisk}%`);
  if (filter.maxVolumeDryup != null) parts.push(`Dry-up ≤ ${filter.maxVolumeDryup}×`);
  if (filter.minContractions != null) parts.push(`${filter.minContractions}+ contractions`);
  if (filter.minPriorRally != null) parts.push(`Prior rally ≥ ${filter.minPriorRally}%`);
  if (filter.search) parts.push(`Symbol: ${filter.search}`);
  if (filter.sort) {
    const label = {
      setupScore: "setup score",
      risk: "risk",
      fromPivot: "distance from pivot",
      rs: "RS",
      trend: "trend",
    }[filter.sort];
    const direction = filter.sortDir ?? SORT_COLUMNS[filter.sort].first;
    parts.push(`Sort: ${label} ${direction === "asc" ? "↑" : "↓"}`);
  }
  return parts;
}
