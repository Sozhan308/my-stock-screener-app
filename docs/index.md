---
title: Home
layout: home
nav_order: 1
description: >-
  NSE Minervini Trend Template scanner with Daily and 4H setup detection,
  a FastAPI backend and a React dashboard.
---

# My Stock Screener

A Python + FastAPI + React/TypeScript application for screening NSE equities with a configurable implementation of the **Minervini Trend Template**, plus automatic detection of **rally → contraction (VCP / Power play) → breakout** setups.

The scanner analyzes Daily and 4H market data, keeps the stocks that satisfy the trend criteria, and classifies each stock's setup stage (**Forming**, **Ready**, **Breakout**, …) with a pivot, stop and setup score — so only actionable charts need a manual review.

{: .warning }
This project is for research and screening purposes only. It is **not** investment advice. Always verify market data and technical conditions independently before making any trading decision.

## What it does

Instead of opening every trend-template stock to look for a compression by eye, the scanner:

1. Refreshes daily and hourly OHLCV bars from Yahoo Finance into a local Parquet cache.
2. Runs the 9-rule Minervini Trend Template on every NSE EQ-series stock (~2,400).
3. Detects the base, measures each contraction, marks the pivot and stop, and scores the setup 0–100.
4. Ranks the results by stage, setup score, trend score and relative strength.
5. Publishes the results to a React dashboard with an annotated chart, and sends a Telegram digest.

On a typical day this narrows ~190 trend-template candidates down to roughly 30–70 ranked, actionable setups.

## Features

### Screening

- NSE equity screening across the full EQ-series universe
- Daily and 4H timeframes
- Minervini Trend Template checklist (9 rules, default threshold 7/9)
- Universe-relative Relative Strength (RS) ranking
- Moving-average analysis and 52-week high/low analysis
- Liquidity flag (average traded value ≥ ₹5 Cr and price ≥ ₹30)
- Configurable minimum score and RS threshold

### Setup detection

- Daily VCP and Daily Power play presets
- 4H VCP preset and a 1H power-play hint
- Shakeout (undercut and reclaim) detection
- Pivot, stop, risk %, contraction depths and entry zone
- 0–100 setup score and stage classification
- Annotated in-app chart: base, contractions, pivot, stop and breakout
- F&O tag with lot size
- Journal check: replay the detector on past trade dates

### Dashboard & automation

- Interactive React dashboard with stock search and filtering
- Optional browser-local AI review and natural-language screening (WebLLM, desktop Chrome/Edge)
- Candidate details, checklist and personal watchlist
- TradingView chart links
- CSV and Excel exports
- Local OHLCV cache with incremental, batched downloads
- Telegram evening digest
- Automated daily market-data refresh with GitHub Actions
- GitHub Actions CI

## Documentation map

| Guide | What it covers |
|---|---|
| [Getting started](getting-started.md) | Prerequisites, installation, running the backend and dashboard, configuration, troubleshooting |
| [User guide](user-guide.md) | The daily routine, every screen element, the annotated chart, the digest and the watchlist |
| [Setup detection](setup-detection.md) | How rally → contraction → breakout setups are detected: pipeline, presets, stages, scoring and validation |
| [Architecture](architecture.md) | Components, data flow, modules, data files, API, CLI and automation |
| [Project & roadmap](project.md) | What is done, what is next, and the decision log behind the design |

## Tech stack

| Layer | Tools |
|---|---|
| Backend | Python 3.12+, FastAPI, Pandas / NumPy, yfinance, PyArrow (Parquet cache), Typer, Rich |
| Frontend | React, TypeScript, Vite, Lucide React, TradingView Lightweight Charts |
| Tooling | uv, Ruff, Pytest, Make, GitHub Actions |

## Source code

The repository is at [github.com/Sozhan308/my-stock-screener-app](https://github.com/Sozhan308/my-stock-screener-app).

```text
src/minervini_scanner/   Python package (scanner, setups, API, CLI)
frontend/                React + TypeScript dashboard
docs/                    This documentation site
data/                    F&O list, watchlist and local OHLCV cache
output/                  Latest scan results (CSV + XLSX)
```

Ready to run it? Start with [Getting started](getting-started.md).
