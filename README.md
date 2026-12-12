# My Stock Screener

A Python + FastAPI + React/TypeScript application for screening NSE equities with the **Minervini Trend Template** and automatic detection of **rally → contraction (VCP / Power play) → breakout** setups on Daily and 4H charts.

The scanner ranks stocks by setup stage, pivot, stop and setup score, so only actionable charts need a manual review.

📖 **[Full documentation →](https://sozhan308.github.io/my-stock-screener-app/)**

> This project is for research and screening purposes only. It is not investment advice.

## Documentation

The documentation site covers installation, the daily workflow, the detection algorithm and the architecture:

| Guide | What it covers |
|---|---|
| [Getting started](https://sozhan308.github.io/my-stock-screener-app/getting-started.html) | Install, run the backend and dashboard, configuration, troubleshooting |
| [User guide](https://sozhan308.github.io/my-stock-screener-app/user-guide.html) | Daily routine, dashboard, annotated chart, Telegram digest, watchlist |
| [Setup detection](https://sozhan308.github.io/my-stock-screener-app/setup-detection.html) | Detector pipeline, presets, stages, scoring and validation |
| [Architecture](https://sozhan308.github.io/my-stock-screener-app/architecture.html) | Components, data flow, modules, data files, API, CLI and automation |
| [Project & roadmap](https://sozhan308.github.io/my-stock-screener-app/project.html) | Roadmap and the design decision log |

The documentation source lives in [`docs/`](docs/) and is published with GitHub Pages. The `Deploy documentation` workflow builds it on every push to `docs/`; enable **Settings → Pages → Source: GitHub Actions** once.

## Features

- NSE equity screening across the full EQ-series universe (~2,400 stocks)
- Daily and 4H timeframes with the 9-rule Minervini Trend Template (default 7/9)
- VCP and Power play setup detection with pivot, stop, risk, entry zone and 0–100 setup score
- Prior-trend gate: a base must follow a rising long MA and a positive pre-base trend, not a downtrend bounce or flat range
- Shakeout detection and a 1H power-play hint
- Universe-relative RS ranking and liquidity flag
- React dashboard with an annotated chart, search, filters and watchlist
- Optional browser-local AI review and natural-language screening via WebLLM (desktop Chrome/Edge, no API keys)
- CSV / Excel exports and a Telegram evening digest
- Incremental local OHLCV cache and automated nightly scans via GitHub Actions

## Quick start

Prerequisites: Python 3.12+, [uv](https://docs.astral.sh/uv/), Node.js 20.19+ (or 22.12+) and npm.

```bash
git clone https://github.com/Sozhan308/my-stock-screener-app.git
cd my-stock-screener-app

uv sync --dev
(cd frontend && npm install)
```

**Terminal 1 — backend:**

```bash
uv run minervini api          # http://127.0.0.1:8000
```

**Terminal 2 — dashboard:**

```bash
cd frontend
npm run dev                   # http://localhost:5173
```

The nightly GitHub Actions job commits the latest scan results to `output/`, so the dashboard works without running a scan locally.

### Dev container (optional)

If you use VS Code or GitHub Codespaces, you can skip installing Python, uv and Node.js locally. Open the repository in the dev container (**Dev Containers: Reopen in Container**) and it provisions the toolchain, then runs `uv sync --dev` and `npm ci` inside the container automatically. Ports 8000 and 5173 are forwarded.

Start the backend and dashboard from the container terminal with the same commands as above:

```bash
uv run minervini api
npm --prefix frontend run dev
```

### Run a scan manually

```bash
uv run minervini update       # Daily + 4H
uv run minervini scan -t daily
uv run minervini scan -t 4h
```

### Local AI (optional)

The dashboard can run a small model entirely in the browser with [WebLLM](https://github.com/mlc-ai/web-llm):

- **AI review** in the stock popup explains the detected setup using only that row's numbers.
- **AI screen** turns a plain-English request into validated filters.

It requires desktop Chrome or Edge with WebGPU. The first use downloads about 1.6–3.8 GB depending on the selected model (default Qwen3.5 2B, ~2.2 GB; cached by the browser afterwards); stock data never leaves the browser. The AI screen has clickable example prompts and a model picker (fast, balanced, best quality). AI output is commentary only — it never changes stages, scores, CSV exports or alerts.

## Tech stack

- **Backend:** Python 3.12+, FastAPI, Pandas / NumPy, yfinance, PyArrow, Typer, Rich
- **Frontend:** React, TypeScript, Vite, TradingView Lightweight Charts
- **Tooling:** uv, Ruff, Pytest, Make, GitHub Actions

## Disclaimer

This software is a personal research and screening tool. It does not provide investment, financial or trading advice. Always independently verify market data and technical conditions before making any investment or trading decision.
