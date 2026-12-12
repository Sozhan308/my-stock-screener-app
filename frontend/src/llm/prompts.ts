import type { ChatCompletionMessageParam } from "@mlc-ai/web-llm";
import type { Stock, Timeframe } from "../types";

const REVIEW_SYSTEM_PROMPT = `You are a disciplined technical-analysis reviewer for a Minervini-style NSE stock scanner. You receive one stock's precomputed scan row as JSON. Use only the values in that JSON. Do not invent prices, dates, news, fundamentals or indicators, and do not calculate new levels. If a value is null, say it is unavailable. You are not a financial adviser: do not give buy/sell advice or price targets.

Write a concise review in this exact structure:
Setup: one sentence naming the stage, setup type and timeframe.
Confirmation: 2-3 short bullets of what already supports the setup.
Invalidation: state the pivot and stop from the JSON, and the risk % if present.
Risks: 1-2 short bullets grounded in the row (for example low breakout volume, a wide or deep base, a weak prior trend or a base far below its prior high, extension, liquidity, or a conflicting 1H hint).
Check before acting: 2-3 short bullets.

Keep the whole answer under 180 words. Do not repeat the JSON.`;

const FILTER_SYSTEM_PROMPT = `You convert a natural-language stock-screening request into a JSON filter for a Minervini NSE scanner. Return ONLY one JSON object, with no markdown fences or explanation. Use only the keys below and omit keys that were not requested.

Keys and allowed values:
- timeframe: "daily" or "4h"
- stages: array of "Breakout", "Ready", "Recent breakout", "Forming", "Extended", "Failed", "No base"
- setups: array of "VCP", "Power play"
- entryZones: array of "Low cheat", "Cheat", "Handle"
- shakeoutOnly: boolean
- fnoOnly: boolean
- liquidOnly: boolean
- minTrendScore: number 0-9 (trend-template score)
- minRs: number 0-100
- minSetupScore: number 0-100
- maxFromPivot: number 0-100 (absolute distance from the pivot, in percent)
- maxRisk: number 0-100 (percent from pivot to stop)
- maxVolumeDryup: number 0-10 (10-bar / 50-bar volume ratio; lower is tighter)
- minContractions: integer 0-10
- minPriorRally: number 0-1000 (percent rally before the base)
- search: string (symbol)
- sort: "setupScore", "risk", "fromPivot", "rs", or "trend"
- sortDir: "asc" or "desc"

Interpretation rules:
- "ready", "near pivot" or "ready to breakout" means stages ["Ready"].
- "breakout" alone means ["Breakout"]; "recent breakout" means ["Recent breakout"].
- "within X% of pivot" means maxFromPivot X.
- Use only thresholds the user states. Never invent a numeric threshold.
- If no stage is requested, omit stages.
- If the user asks for liquid stocks, set liquidOnly true; if they explicitly want illiquid stocks, set false.
- For "best", "strongest" or "highest quality", use sort "setupScore" with sortDir "desc".
- For "closest to pivot", use sort "fromPivot" with sortDir "desc".
- For "lowest risk", use sort "risk" with sortDir "asc".

Examples:
Request: "tight VCPs within 2% of pivot with volume dry-up below 0.7 and F&O"
Output: {"stages":["Ready"],"setups":["VCP"],"maxFromPivot":2,"maxVolumeDryup":0.7,"fnoOnly":true}

Request: "recent breakouts with a prior rally above 30% and risk under 5%, best setup score first"
Output: {"stages":["Breakout","Recent breakout"],"minPriorRally":30,"maxRisk":5,"sort":"setupScore","sortDir":"desc"}

Request: "liquid power plays that are still forming on the 4h"
Output: {"timeframe":"4h","stages":["Forming"],"setups":["Power play"],"liquidOnly":true}

Request: "ready stocks with shakeouts and at least 3 contractions"
Output: {"stages":["Ready"],"shakeoutOnly":true,"minContractions":3}

Request: "RELIANCE"
Output: {"search":"RELIANCE"}`;

function reviewPayload(stock: Stock, timeframe: Timeframe) {
  return {
    symbol: stock.Symbol,
    timeframe,
    price: stock.Price,
    trendScore: stock.Score,
    rsRating: stock["RS Rating"],
    pctBelow52wHigh: stock["% Below 52W High"],
    pctAbove52wLow: stock["% Above 52W Low"],
    ma200SlopePct: stock["MA200 slope %"],
    checklist: {
      priceAboveMa50: stock["P > MA50"],
      priceAboveMa150: stock["P > MA150"],
      priceAboveMa200: stock["P > MA200"],
      ma50AboveMa150: stock["MA50 > MA150"],
      ma150AboveMa200: stock["MA150 > MA200"],
      ma200Rising: stock["MA200 Rising"],
      above52wLow25: stock["25% Above 52W Low"],
      within25pct52wHigh: stock["Within 25% 52W High"],
      rsAboveThreshold: stock["RS > Threshold"],
    },
    setup: stock.Setup,
    stage: stock.Stage,
    setupScore: stock["Setup Score"],
    pivot: stock.Pivot,
    stop: stock.Stop,
    riskPct: stock["Risk %"],
    pctFromPivot: stock["% From Pivot"],
    entryZone: stock["Entry Zone"],
    baseStart: stock["Base Start"],
    baseBars: stock["Base Bars"],
    baseDepthPct: stock["Base Depth %"],
    priorRallyPct: stock["Prior Rally %"],
    priorTrend: stock["Prior Trend"],
    priorTrendPct: stock["Prior Trend %"],
    longMaSlopePct: stock["Long MA Slope %"],
    belowPriorHighPct: stock["Below Prior High %"],
    contractions: stock.Contractions,
    shakeout: stock.Shakeout,
    volumeDryup: stock["Volume Dry-up"],
    tightnessPct: stock["Tightness %"],
    breakoutDate: stock["Breakout Date"],
    breakoutVolumeX: stock["Breakout Volume x"],
    setupNotes: stock["Setup Notes"],
    hourlyStage: stock["1H Stage"],
    hourlyPivot: stock["1H Pivot"],
    hourlyPctFromPivot: stock["1H % From Pivot"],
    liquid: stock.Liquid,
    avgValueCr: stock["Avg Value (Cr)"],
    fno: stock["F&O"],
  };
}

export function buildReviewMessages(
  stock: Stock,
  timeframe: Timeframe,
): ChatCompletionMessageParam[] {
  return [
    { role: "system", content: REVIEW_SYSTEM_PROMPT },
    {
      role: "user",
      content: `Timeframe: ${timeframe}\nScan row:\n${JSON.stringify(
        reviewPayload(stock, timeframe),
        null,
        2,
      )}`,
    },
  ];
}

export function buildFilterMessages(
  query: string,
  timeframe: Timeframe,
): ChatCompletionMessageParam[] {
  return [
    { role: "system", content: FILTER_SYSTEM_PROMPT },
    {
      role: "user",
      content: `Current timeframe: ${timeframe}\nRequest: ${query}`,
    },
  ];
}
