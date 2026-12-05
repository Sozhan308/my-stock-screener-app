#!/usr/bin/env bash
set -euo pipefail

echo "==> Installing Python dependencies"
uv sync --dev --frozen

echo "==> Installing frontend dependencies"
(cd frontend && npm ci)

echo "==> Done"
echo "    Backend:   uv run minervini api"
echo "    Dashboard: npm --prefix frontend run dev"
