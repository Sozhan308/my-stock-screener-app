import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { ModelPicker } from "./ModelPicker";
import { streamReview } from "./llm/ai";
import {
  errorMessage,
  interruptGeneration,
  isWebGpuAvailable,
  useEngineState,
  type ModelId,
} from "./llm/engine";
import { API, type Stock, type Timeframe } from "./types";

type Props = {
  symbol: string;
  timeframe: Timeframe;
};

const reviewCache = new Map<string, string>();

function reviewKey(stock: Stock, timeframe: Timeframe, modelId: ModelId): string {
  return JSON.stringify([
    modelId,
    stock.Symbol,
    timeframe,
    stock.Stage,
    stock["Setup Score"],
    stock.Price,
    stock["RS Rating"],
    stock.Score,
    stock.Pivot,
    stock.Stop,
    stock["% From Pivot"],
    stock["Volume Dry-up"],
    stock["Base Start"],
    stock["Breakout Date"],
    stock["Setup Notes"],
  ]);
}

export function AiReview({ symbol, timeframe }: Props) {
  const [stock, setStock] = useState<Stock | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [review, setReview] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const engine = useEngineState();
  const supported = isWebGpuAvailable();
  const runningRef = useRef(false);

  runningRef.current = running;

  useEffect(() => {
    let cancelled = false;
    setStock(null);
    setFetchError(null);
    setReview("");
    setError(null);

    fetch(`${API}/stocks/${encodeURIComponent(symbol)}?timeframe=${timeframe}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`No ${timeframe} scan row for ${symbol}.`);
        return (await response.json()) as Stock;
      })
      .then((row) => {
        if (cancelled) return;
        setStock(row);
        const cached = reviewCache.get(reviewKey(row, timeframe, engine.modelId));
        if (cached) setReview(cached);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setFetchError(errorMessage(caught));
      });

    return () => {
      cancelled = true;
    };
  }, [symbol, timeframe, engine.modelId]);

  useEffect(() => {
    return () => {
      if (runningRef.current) interruptGeneration();
    };
  }, []);

  async function run(regenerate: boolean) {
    if (!stock || running) return;

    const key = reviewKey(stock, timeframe, engine.modelId);
    if (!regenerate) {
      const cached = reviewCache.get(key);
      if (cached) {
        setReview(cached);
        return;
      }
    }

    setRunning(true);
    setError(null);
    setReview("");
    try {
      const text = await streamReview(stock, timeframe, (token) => {
        setReview((current) => current + token);
      });
      if (text.trim()) {
        if (reviewCache.size >= 100) {
          const oldest = reviewCache.keys().next().value;
          if (oldest) reviewCache.delete(oldest);
        }
        reviewCache.set(key, text);
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="ai-review">
      <div className="ai-review-head">
        <div>
          <span className="eyebrow">LOCAL AI REVIEW</span>
          <h3>Second opinion, grounded in this row</h3>
        </div>
        <ModelPicker compact disabled={running} />
      </div>

      {fetchError && <p className="ai-error">{fetchError}</p>}
      {!stock && !fetchError && <p className="muted">Loading scan row…</p>}

      {stock && (
        <>
          <div className="ai-actions">
            {!running && (
              <button onClick={() => void run(review !== "")} disabled={!supported}>
                {review ? "Regenerate" : "Generate AI review"}
              </button>
            )}
            {running && <button onClick={interruptGeneration}>Stop</button>}
          </div>

          {!supported && (
            <p className="ai-error">AI review needs WebGPU. Use desktop Chrome or Edge.</p>
          )}
          {engine.status === "loading" && (
            <div className="ai-progress" aria-live="polite">
              <div className="ai-progress-track">
                <div
                  className="ai-progress-fill"
                  style={{ width: `${Math.round(engine.progress * 100)}%` }}
                />
              </div>
              <span>{engine.text || "Downloading model…"}</span>
            </div>
          )}
          {engine.status === "error" && engine.error && <p className="ai-error">{engine.error}</p>}
          {error && <p className="ai-error">{error}</p>}

          {running && !review && <p className="muted">Thinking locally…</p>}
          {review && <div className="ai-review-text">{review}</div>}

          {!running && !review && (
            <p className="muted">
              Uses only the numbers in this row — no news, no price predictions, no advice.
            </p>
          )}

          <p className="ai-disclaimer">
            Generated locally and can be wrong. Verify the chart, pivot and stop before acting.
          </p>
        </>
      )}
    </section>
  );
}
