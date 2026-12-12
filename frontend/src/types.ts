export type Timeframe = "daily" | "4h";
export type View = "actionable" | "setups" | "all";
export type SortKey = "setupScore" | "risk" | "fromPivot" | "rs" | "trend";

export type Stock = {
  Symbol: string;
  Timeframe: string;
  Price: number;
  MA50: number;
  MA150: number;
  MA200: number;
  "MA200 slope %": number;
  "52W High": number;
  "52W Low": number;
  "% Above 52W Low": number;
  "% Below 52W High": number;
  "RS Rating": number;
  Score: number;
  TradingView: string;
  "P > MA50": boolean;
  "P > MA150": boolean;
  "P > MA200": boolean;
  "MA50 > MA150": boolean;
  "MA150 > MA200": boolean;
  "MA200 Rising": boolean;
  "25% Above 52W Low": boolean;
  "Within 25% 52W High": boolean;
  "RS > Threshold": boolean;
  Stage: string | null;
  Setup: string | null;
  "Setup Score": number | null;
  Pivot: number | null;
  Stop: number | null;
  "Risk %": number | null;
  "% From Pivot": number | null;
  "Entry Zone": string | null;
  "Base Start": string | null;
  "Base Bars": number | null;
  "Base Depth %": number | null;
  "Prior Rally %": number | null;
  "Prior Trend": string | null;
  "Prior Trend %": number | null;
  "Long MA Slope %": number | null;
  "Below Prior High %": number | null;
  Contractions: string | null;
  Shakeout: string | null;
  "Volume Dry-up": number | null;
  "Tightness %": number | null;
  "Breakout Date": string | null;
  "Breakout Volume x": number | null;
  "Setup Notes": string | null;
  "1H Stage": string | null;
  "1H Pivot": number | null;
  "1H % From Pivot": number | null;
  "1H Setup Score": number | null;
  "F&O": boolean | null;
  "Lot Size": number | null;
  "Avg Value (Cr)": number | null;
  Liquid: boolean | null;
};

export const API = "/api";

export const ACTIONABLE = ["Breakout", "Ready", "Recent breakout"];

export const STAGE_ORDER = [...ACTIONABLE, "Forming", "Extended", "Failed"];

// `first` is the direction of the first click: best value on top.
export const SORT_COLUMNS: Record<SortKey, { field: keyof Stock; first: "asc" | "desc" }> = {
  setupScore: { field: "Setup Score", first: "desc" },
  risk: { field: "Risk %", first: "asc" },
  fromPivot: { field: "% From Pivot", first: "desc" },
  rs: { field: "RS Rating", first: "desc" },
  trend: { field: "Score", first: "desc" },
};

export function contractionCount(value: string | null): number {
  if (!value) return 0;
  return value.split("/").filter((part) => part.trim() !== "").length;
}

export function numberOrNull(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
