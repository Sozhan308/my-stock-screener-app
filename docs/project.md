---
title: Project & roadmap
layout: default
nav_order: 6
description: What is done, what is next, and the decision log behind the design.
---

# Project & roadmap

## Roadmap

### Done

| Area | Delivered |
|---|---|
| Data | Parquet OHLCV cache, incremental batched downloads, re-adjustment detection, hourly fallback for recent listings, late daily bars rebuilt from hourly |
| Detection | Daily VCP, Daily Power play, 4H VCP, 1H power play hint; shakeouts; pivot/stop/risk; entry zone; stages; setup score |
| Dashboard | Actionable / all setups / all stocks views, setup columns, setup-score and liquidity filters, F&O / 1H / SO tags, annotated chart, watchlist that ignores filters, RS default 60 |
| Local AI | Optional browser-only WebLLM setup review in the stock popup and natural-language screening; deterministic stages, scores, exports and alerts are unchanged |
| Alerts | Telegram digest from the nightly GitHub Actions job |
| Tooling | `journal-check`, `update-fno`, `notify`, tests for detector, store, API, digest and F&O parsing |

### Next

1. **Market regime gauge** — breadth (% of the universe above the 50/200-day averages), new highs vs new lows, Nifty trend, and the follow-through rate of recent breakouts, shown as *Healthy / Caution / Defensive* on the dashboard and in the digest. Historical entries showed that breakout success depends strongly on market conditions.
2. **Scan history** — store each scan run (and backfill from the git history of `output/*.csv`) to show "new today", days in base and stage changes.
3. **Review queue** — keyboard-driven review (next / previous / star / reject with reason), mini-chart grid, and remembering rejected setups until their stage changes.
4. **Trade-plan watchlist** — per-stock pivot, stop, risk, notes, status (watching / triggered / invalidated / bought) and performance since added; Telegram alerts on pivot breaks and stop hits.
5. **Exit / hold alerts** — rules from the trading journal: close below the 20 EMA (Daily/4H) on high volume, no follow-through within two bars, extension far above the pivot.

### Later

- **Sector / industry strength** — group RS ranking and a column/filter.
- **Backtesting** — walk-forward detection on history; forward returns, win rate and adverse excursion; tune presets and score weights.
- **Learning from reviews** — use star/reject decisions as labels to rank setups.

### Small fixes still open

- TradingView link opens the symbol page instead of the chart.
- 4H "MA200 rising" looks back 33 bars (~16 trading days) instead of 22 trading days.
- Daily XLSX exports are committed every night (repository growth).
- `jinja2` dependency is unused.
- Trend-template thresholds shown in the dashboard should come from the backend settings.

## Decision log

Each entry records the context, the decision and its consequences. Newest decisions first within a date.

### 2026-12-05

#### D18 — Browser-local AI as commentary, not a stage classifier
- **Context:** A small language model in the browser could make the dashboard easier to review and filter, but the stages and scores are deterministic geometry covered by tests and used by backtests, exports and alerts.
- **Decision:** Add WebLLM to the dashboard only, with two jobs: a structured review of the selected scan row and a natural-language screen that is converted into validated filters. The model is dynamically imported, runs in a Web Worker with WebGPU, and is cached by the browser. It never writes CSV/XLSX output, changes a stage or score, or runs in the nightly pipeline.
- **Consequences:** The feature is desktop Chrome/Edge only and downloads ~1.6–3.8 GB on first use depending on the selected model; unsupported browsers show a clear fallback. AI output is advisory and can be wrong, so it is not part of `journal-check` or backtests.

#### D19 — Selectable general instruct models, not finance fine-tunes
- **Context:** We checked the 173 WebLLM prebuilt models for a trading- or finance-specific option. None are finance-domain models; the closest are general instruction models. Finance fine-tunes such as FinGPT and FinLLaMA are not available as WebLLM builds and are weaker at the strict JSON/schema following the AI screen needs.
- **Decision:** Default to Qwen3.5 2B, keep Qwen2.5 1.5B for slow machines and Qwen3.5 4B for quality, and expose the choice in the AI screen and review. All are general instruct models; deterministic detectors remain the source of truth.
- **Consequences:** The default download grows from ~1.6 GB to ~2.2 GB, and users can opt down or up. No trading-specific model is used, so reviews stay grounded in the scan row rather than domain jargon.

#### D20 — Prior-trend gate before accepting a base
- **Context:** The rally rule alone (≥ 25% within ~3 months) also accepted a sharp V-bounce inside a long downtrend, or a tidy base inside a flat consolidation. Those charts showed up as Ready/Breakout even though the candles before the base were not trending.
- **Decision:** Judge the candles before the left-side high over a one-year lookback (six months on 4H): require a positive fitted slope, price above a rising long MA, and the base high within 25% of the prior high. If the gate fails, keep the base as *Forming* with the reason in `Setup Notes`; never mark it Ready or Breakout. Expose `Prior Trend`, `Prior Trend %`, `Long MA Slope %` and `Below Prior High %` in the scan output.
- **Consequences:** Fewer false actionables, especially low trend-score names and large caps coming out of a long base. The thresholds are conservative by design; review `All setups` for the rejected charts before loosening them.

### 2026-11-28

#### D1 — Detect the setup automatically instead of reviewing every trend-template chart
- **Context:** About 190 stocks pass the trend-template filter on a typical day; each had to be opened to check for a rally, a compression with two or three swings, and a breakout.
- **Decision:** Add a detector (`setups.py`) that finds the base, measures the contractions, marks pivot and stop, assigns a stage and a 0–100 setup score. The dashboard defaults to *Actionable setups* (Breakout, Ready, Recent breakout).
- **Consequences:** The review list drops to roughly 30–70 ranked stocks per day. Thresholds live in code presets and are documented in [setup detection](setup-detection.md).

#### D2 — Bar-based presets for several timeframes and setup types
- **Context:** A review of historical entries showed three kinds of setups: multi-week Daily bases, 4–10 day bases visible on 4H, and 1–6 day pauses after a sharp run ("power play"). The original spec (base 3 weeks – 12 months) only covered the first kind.
- **Decision:** One timeframe-agnostic algorithm with presets: Daily VCP (user spec: ≥ 25% rally within 3 months, base 3 weeks – 12 months, ≤ 20% deep), Daily Power play, 4H VCP, and a 1H power play shown as a hint only.
- **Consequences:** 19 of 24 historical entries flagged on Daily/4H, 21 of 24 when the 1H hint is checked through the entry day.

#### D3 — VCP rule: tighten from the deepest contraction, 10% tolerance, shakeouts allowed
- **Context:** The initial choice was a strict VCP (every pullback shallower than the previous one, rising lows). Real bases were rarely strictly shrinking (e.g. 5.7% → 7.9% → 6.9%), and shakeouts make the last leg deeper by design.
- **Decision:** Evaluate contractions from the deepest one onwards; each may be up to 1.1× the previous; a low that undercuts the previous low by ≤ 3% and is reclaimed within 3 bars is a shakeout and is exempt.
- **Consequences:** Recall on historical entries rose from 7/24 to 19/24 while messy bases are still rejected.

#### D4 — Breakout = close above pivot; volume is a warning, not a filter
- **Context:** Preferred confirmation is a close above the pivot on ≥ 1.5× average volume, but many valid breakouts are only discovered at the evening close and some confirm volume the next day.
- **Decision:** A close above the pivot sets the stage to *Breakout*; volume below 1.5× adds the ⚠ note and lowers the setup score (5 instead of 15 points).
- **Consequences:** Low-volume breakouts stay visible but rank below confirmed ones.

#### D5 — Pivot, stop and entry zone definitions
- **Decision:** Pivot = most recent confirmed swing high in the base; stop = lowest low since that pivot; entry zone = third of the base range the pivot sits in (Low cheat / Cheat / Handle). *Ready* requires the close to be at or below the pivot (within 5% on Daily, 3% on 4H / power play, 1.5% on 1H).
- **Consequences:** Matches the entry vocabulary used in the trading journal; detected pivots were within ~0.5% of hand-drawn levels in 9 historical cases.

#### D6 — RS filter default lowered to 60; trend-template RS rule stays at 70
- **Context:** The RS ≥ 70 filter alone would have hidden 4 of 24 historical entries.
- **Decision:** Dashboard and API default `min_rs` = 60; the ninth trend-template rule (`RS > threshold`) keeps 70, so a 9/9 score keeps its meaning.

#### D7 — Liquidity rule
- **Decision:** *Liquid* = 50-day average traded value ≥ ₹5 Cr and price ≥ ₹30. Shown as a column and a *Liquid only* toggle (on by default in the dashboard and the digest).

#### D8 — Local OHLCV cache with incremental, batched downloads
- **Context:** Sequential per-symbol downloads took several minutes and re-downloaded the same data for each scan.
- **Decision:** Parquet cache per symbol/interval under `data/cache/` (git-ignored), batched incremental Yahoo downloads, automatic full re-download when history was re-adjusted, `actions/cache` between nightly runs.
- **Consequences:** Full Daily + 4H update in about one minute. Enables replaying past dates (`journal-check`) and future backtesting.

#### D9 — Rebuild late daily bars from hourly bars
- **Context:** Yahoo often publishes the latest NSE daily bar late (prices empty, volume present), which made the evening scan a day behind for most stocks.
- **Decision:** At analysis time, sessions present in hourly bars but missing from daily bars are rebuilt from hourly bars; volume is scaled by the stock's own hourly/daily volume ratio (hourly bars capture ~75% of daily volume). The cache itself is not modified.

#### D10 — F&O as a tag, not a filter
- **Decision:** Keep a snapshot of NSE's lot-size file in `data/fno_lots.csv`, refresh it nightly on a best-effort basis (`minervini update-fno`), and show an **F&O** tag next to the symbol with the lot size on hover. No filter.

#### D11 — 1H power play as a hint only
- **Context:** Short intraday pauses can be caught on 1H, but they are hard to act on during working hours.
- **Decision:** Compute it in both scans and show it as a purple **1H** tag and in the digest; it does not change the stage, ranking or filters.

#### D12 — Annotated chart inside the app
- **Decision:** Use TradingView Lightweight Charts (Apache-2.0) in the stock popup with base lines, contraction zig-zag and depths, pivot/stop lines and shakeout/breakout markers. The chart endpoint recomputes the setup from the latest cached bars.

#### D13 — Telegram digest from GitHub Actions
- **Decision:** After the nightly scan, `minervini notify` sends breakouts, top Ready setups, 4H setups and watchlist alerts to Telegram. Credentials live only in repository secrets (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`); no server is needed. The step is best-effort so a Telegram outage never fails the scan.

#### D14 — Watchlist view ignores filters
- **Context:** The watchlist view only filtered the already-filtered table, so saved stocks vanished when they dropped below a filter.
- **Decision:** The watchlist view requests all stocks and shows every saved symbol with its current stage.

#### D15 — Personal trading data stays out of the repository
- **Context:** The repository is public.
- **Decision:** Journals, P/L and personal identifiers are never committed. `journal-check` reads a local CSV supplied by the user. Documentation reports only aggregate detection results.

#### D16 — Nightly scan on weekdays only
- **Decision:** Cron `30 12 * * 1-5` (18:00 IST, Monday–Friday).

#### D17 — Scan every NSE EQ stock; rate RS against liquid stocks only
- **Context:** The scan covered a fixed list of ~750 symbols, so setups in the rest of the market were never seen.
- **Decision:** `update-universe` writes every NSE EQ-series symbol (~2,400; BE/BZ series are excluded) to `nse_symbols.csv`, and the nightly job refreshes it. About half pass the liquidity filter (₹5 Cr traded value, price ≥ ₹30). Hourly bars (1H hint, 4H candles) are fetched only for liquid stocks, so illiquid stocks appear in the Daily view only. RS is a percentile within the liquid stocks (illiquid ones are rated against that same distribution), so thin microcaps do not shift the ratings of tradable stocks.
- **Consequence:** RS values changed versus the 750-stock list (the average liquid stock is now 50). The first run takes ~4–5 minutes; later runs 1–2 minutes.

### Earlier decisions (before 2026-11-28)

- Python + FastAPI backend, React + TypeScript (Vite) frontend, `uv`, Ruff, pytest, GitHub Actions.
- Yahoo Finance (`yfinance`) as the market-data source.
- Minervini trend template with 9 rules; candidate threshold 7/9; RS is a universe-relative percentile of weighted 3/6/9/12-month returns (not the IBD rating).
- Daily and 4H scans; 4H candles resampled from hourly bars.
- Watchlist stored server-side in SQLite and committed to the repository.
