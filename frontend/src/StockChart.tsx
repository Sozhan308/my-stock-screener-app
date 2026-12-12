import { useEffect, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type LineWidth,
  type SeriesMarker,
  type Time,
} from "lightweight-charts";

export type ChartTimeframe = "daily" | "4h";

type ChartTime = string | number;

type Candle = {
  time: ChartTime;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

type Contraction = {
  highTime: ChartTime;
  high: number;
  lowTime: ChartTime;
  low: number;
  depthPct: number;
  shakeout: boolean;
};

type ChartData = {
  symbol: string;
  timeframe: ChartTimeframe;
  candles: Candle[];
  lines: Record<string, { time: ChartTime; value: number }[]>;
  setup: {
    stage: string;
    setupType: string | null;
    score: number;
    breakoutTime: ChartTime | null;
    notes: string[];
    base: null | {
      start: ChartTime;
      high: number;
      low: number;
      pivot: number;
      stop: number;
      contractions: Contraction[];
    };
  };
};

const LINE_COLORS: Record<string, string> = {
  EMA10: "#3b82f6",
  EMA20: "#ef4444",
  SMA50: "#38bdf8",
  SMA150: "#22c55e",
  SMA200: "#f97316",
};

const IST_TIME = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const IST_DAY = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
});

function order(time: ChartTime): number {
  return typeof time === "number" ? time : Date.parse(time) / 1000;
}

function validTime(time: ChartTime): boolean {
  return typeof time === "number" ? Number.isFinite(time) : !Number.isNaN(Date.parse(time));
}

/**
 * Sort by time and drop duplicate timestamps (last wins).
 *
 * A stale/corrupt cache can return several intraday bars for the same date on the daily
 * timeframe. lightweight-charts asserts on non-ascending or duplicate times, so the data is
 * cleaned here instead of letting a bad row crash the whole dashboard.
 */
function normalizePoints<T extends { time: ChartTime }>(points: T[]): T[] {
  const byTime = new Map<number, T>();
  for (const point of points) {
    if (validTime(point.time)) byTime.set(order(point.time), point);
  }
  return [...byTime.entries()].sort((a, b) => a[0] - b[0]).map(([, point]) => point);
}

function normalizeCandles(candles: Candle[]): Candle[] {
  return normalizePoints(
    candles.filter((candle) =>
      [candle.open, candle.high, candle.low, candle.close, candle.volume].every((value) =>
        Number.isFinite(value),
      ),
    ),
  );
}

function asTime(time: ChartTime): Time {
  return time as Time;
}

function volumeAverage(candles: Candle[], period = 50) {
  const points: { time: ChartTime; value: number }[] = [];
  let sum = 0;
  candles.forEach((candle, index) => {
    sum += candle.volume;
    if (index >= period) sum -= candles[index - period].volume;
    if (index >= period - 1) points.push({ time: candle.time, value: sum / period });
  });
  return points;
}

function drawChart(container: HTMLElement, data: ChartData) {
  const intraday = data.timeframe === "4h";
  const candlesData = normalizeCandles(data.candles);
  if (candlesData.length === 0) return null;

  const chart = createChart(container, {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: "#0f141b" },
      textColor: "#9aa5b1",
      fontSize: 11,
      panes: { separatorColor: "#29313b" },
    },
    grid: {
      vertLines: { color: "#161c24" },
      horzLines: { color: "#161c24" },
    },
    rightPriceScale: { borderColor: "#29313b" },
    timeScale: {
      borderColor: "#29313b",
      timeVisible: intraday,
      rightOffset: 6,
      // Intraday bars are UTC timestamps; label them in IST.
      tickMarkFormatter: intraday
        ? (time: Time, tickMarkType: number) => {
            const date = new Date((time as number) * 1000);
            return tickMarkType >= 3 ? IST_TIME.format(date).split(", ")[1] : IST_DAY.format(date);
          }
        : undefined,
    },
    localization: intraday
      ? { timeFormatter: (time: Time) => IST_TIME.format(new Date((time as number) * 1000)) }
      : undefined,
  });

  const addLine = (
    points: { time: ChartTime; value: number }[],
    options: { color: string; lineWidth?: LineWidth; lineStyle?: LineStyle },
    pane = 0,
  ) => {
    const clean = normalizePoints(points.filter((point) => Number.isFinite(point.value)));
    if (clean.length === 0) return;
    chart
      .addSeries(
        LineSeries,
        {
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
          ...options,
        },
        pane,
      )
      .setData(clean.map((p) => ({ time: asTime(p.time), value: p.value })));
  };

  const candles = chart.addSeries(CandlestickSeries, {
    upColor: "#26a69a",
    downColor: "#ef5350",
    wickUpColor: "#26a69a",
    wickDownColor: "#ef5350",
    borderVisible: false,
  });
  candles.setData(
    candlesData.map((c) => ({
      time: asTime(c.time),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    })),
  );

  for (const [name, points] of Object.entries(data.lines)) {
    addLine(points, { color: LINE_COLORS[name] ?? "#9aa5b1" });
  }

  const volume = chart.addSeries(
    HistogramSeries,
    { priceFormat: { type: "volume" }, priceLineVisible: false, lastValueVisible: false },
    1,
  );
  volume.setData(
    candlesData.map((c) => ({
      time: asTime(c.time),
      value: c.volume,
      color: c.close >= c.open ? "rgba(38,166,154,.55)" : "rgba(239,83,80,.55)",
    })),
  );
  addLine(volumeAverage(candlesData), { color: "#5b8def" }, 1);
  chart.panes()[1]?.setHeight(90);

  const base = data.setup.base;
  const markers: SeriesMarker<Time>[] = [];

  if (base) {
    const baseStart = order(base.start);
    const inBase = candlesData.filter((c) => order(c.time) >= baseStart);
    for (const level of [base.high, base.low]) {
      addLine(
        inBase.map((c) => ({ time: c.time, value: level })),
        { color: "rgba(242,201,76,.7)", lineStyle: LineStyle.Dashed },
      );
    }

    const swings = base.contractions.flatMap((c) => [
      { time: c.highTime, value: c.high },
      { time: c.lowTime, value: c.low },
    ]);
    const zigzag = swings.filter(
      (point, index) => index === 0 || order(point.time) > order(swings[index - 1].time),
    );
    addLine(zigzag, { color: "#f2c94c", lineWidth: 2 });

    candles.createPriceLine({
      price: base.pivot,
      color: "#57d675",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: "Pivot",
    });
    candles.createPriceLine({
      price: base.stop,
      color: "#f06a6a",
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: "Stop",
    });

    markers.push({
      time: asTime(base.start),
      position: "aboveBar",
      shape: "arrowDown",
      color: "#9aa5b1",
      text: "Base",
    });
    for (const c of base.contractions) {
      markers.push({
        time: asTime(c.lowTime),
        position: "belowBar",
        shape: c.shakeout ? "arrowUp" : "circle",
        color: c.shakeout ? "#e3a943" : "#f2c94c",
        text: `${c.shakeout ? "SO " : ""}-${c.depthPct.toFixed(1)}%`,
      });
    }
  }

  if (data.setup.breakoutTime != null) {
    markers.push({
      time: asTime(data.setup.breakoutTime),
      position: "belowBar",
      shape: "arrowUp",
      color: "#57d675",
      text: "Breakout",
    });
  }

  markers.sort((a, b) => order(a.time as ChartTime) - order(b.time as ChartTime));
  createSeriesMarkers(candles, markers);
  // Open zoomed on the base (plus some lead-in); older history stays reachable by scrolling.
  const total = candlesData.length;
  const baseIndex = base ? candlesData.findIndex((c) => c.time === base.start) : -1;
  const visible = baseIndex >= 0 ? Math.max(60, Math.round((total - baseIndex) * 1.6)) : 120;
  chart.timeScale().setVisibleLogicalRange({
    from: Math.max(0, total - visible),
    to: total - 1 + 6,
  });
  return chart;
}

export function StockChart({
  symbol,
  timeframe,
}: {
  symbol: string;
  timeframe: ChartTimeframe;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<ChartData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    const controller = new AbortController();
    setData(null);
    setError(null);
    fetch(`/api/chart/${encodeURIComponent(symbol)}?timeframe=${timeframe}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error((await response.json()).detail ?? "Chart failed");
        return response.json() as Promise<ChartData>;
      })
      .then((json) => {
        if (!ignore) setData(json);
      })
      .catch((err: Error) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
      controller.abort();
    };
  }, [symbol, timeframe]);

  useEffect(() => {
    if (!data || !container.current) return;
    const chart = drawChart(container.current, data);
    return chart ? () => chart.remove() : undefined;
  }, [data]);

  const empty = data != null && data.candles.length === 0;

  return (
    <div className="chart-wrap">
      <div className="chart-legend">
        {Object.entries(LINE_COLORS).map(([name, color]) => (
          <span key={name}>
            <i style={{ background: color }} />
            {name}
          </span>
        ))}
        <span><i style={{ background: "#f2c94c" }} />Pullbacks</span>
        <span><i className="dashed" style={{ borderColor: "#f2c94c" }} />Base</span>
        <span><i className="dashed" style={{ borderColor: "#57d675" }} />Pivot</span>
        <span><i className="dashed" style={{ borderColor: "#f06a6a" }} />Stop</span>
      </div>
      {error ? (
        <div className="chart-status">{error}</div>
      ) : !data ? (
        <div className="chart-status">Loading chart…</div>
      ) : empty ? (
        <div className="chart-status">No chart data for this symbol.</div>
      ) : null}
      <div ref={container} className="chart-canvas" />
    </div>
  );
}
