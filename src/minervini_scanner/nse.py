"""Downloading NSE reference files that reject requests without a browser user agent."""

from __future__ import annotations

import urllib.request


def fetch_nse_text(url: str, timeout: float = 30) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read().decode("utf-8", errors="replace")
