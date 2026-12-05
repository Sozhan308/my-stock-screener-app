from __future__ import annotations

from dataclasses import dataclass

import pandas as pd

from .models import Checklist


@dataclass(frozen=True)
class _Metrics:
    price: float
    ma50: float
    ma150: float
    ma200: float
    ma200_slope_pct: float
    ma200_rising: bool
    high_52w: float
    low_52w: float
    pct_above_52w_low: float
    pct_below_52w_high: float


def _metrics(
    timeframe_df: pd.DataFrame,
    daily_df: pd.DataFrame,
    slope_periods: int,
) -> _Metrics:
    current = timeframe_df.iloc[-1]
    daily = daily_df.iloc[-1]

    price = float(current["Close"])
    ma200 = float(current["MA200"])
    ma200_previous = float(timeframe_df["MA200"].iloc[-1 - slope_periods])
    high_52w = float(daily["52W_HIGH"])
    low_52w = float(daily["52W_LOW"])

    return _Metrics(
        price=price,
        ma50=float(current["MA50"]),
        ma150=float(current["MA150"]),
        ma200=ma200,
        ma200_slope_pct=(ma200 / ma200_previous - 1) * 100,
        ma200_rising=ma200 > ma200_previous,
        high_52w=high_52w,
        low_52w=low_52w,
        pct_above_52w_low=(price / low_52w - 1) * 100,
        pct_below_52w_high=(high_52w / price - 1) * 100,
    )


def _checklist(metrics: _Metrics, rs_rating: float, rs_threshold: float) -> Checklist:
    return Checklist(
        price_above_ma50=metrics.price > metrics.ma50,
        price_above_ma150=metrics.price > metrics.ma150,
        price_above_ma200=metrics.price > metrics.ma200,
        ma50_above_ma150=metrics.ma50 > metrics.ma150,
        ma150_above_ma200=metrics.ma150 > metrics.ma200,
        ma200_rising=metrics.ma200_rising,
        above_52w_low_25=metrics.pct_above_52w_low >= 25,
        within_25pct_52w_high=metrics.pct_below_52w_high <= 25,
        rs_above_threshold=rs_rating >= rs_threshold,
    )


def evaluate_checklist(
    timeframe_df: pd.DataFrame,
    daily_df: pd.DataFrame,
    rs_rating: float,
    rs_threshold: float = 70.0,
    slope_periods: int = 22,
) -> Checklist:
    metrics = _metrics(timeframe_df, daily_df, slope_periods)
    return _checklist(metrics, rs_rating, rs_threshold)


def build_result_frame(
    timeframe_df: pd.DataFrame,
    daily_df: pd.DataFrame,
    rs_rating: float,
    rs_threshold: float,
    slope_periods: int,
) -> dict:
    metrics = _metrics(timeframe_df, daily_df, slope_periods)
    return {
        "price": metrics.price,
        "ma50": metrics.ma50,
        "ma150": metrics.ma150,
        "ma200": metrics.ma200,
        "ma200_slope_pct": metrics.ma200_slope_pct,
        "high_52w": metrics.high_52w,
        "low_52w": metrics.low_52w,
        "pct_above_52w_low": metrics.pct_above_52w_low,
        "pct_below_52w_high": metrics.pct_below_52w_high,
        "checklist": _checklist(metrics, rs_rating, rs_threshold),
    }
