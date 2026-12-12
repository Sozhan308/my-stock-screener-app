import { useState, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { ModelPicker } from "./ModelPicker";
import { generateFilter } from "./llm/ai";
import {
  errorMessage,
  isWebGpuAvailable,
  modelLabel,
  useEngineState,
} from "./llm/engine";
import type { NlFilter } from "./llm/filters";
import type { Timeframe } from "./types";

type Props = {
  timeframe: Timeframe;
  onApply: (filter: NlFilter) => void;
};

const EXAMPLES = [
  {
    label: "Tight VCPs",
    prompt: "tight VCPs within 2% of pivot with volume dry-up below 0.7 and F&O only",
  },
  {
    label: "Low-risk breakouts",
    prompt: "recent breakouts with a prior rally above 30% and risk under 5%, best setup score first",
  },
  {
    label: "4H power plays",
    prompt: "liquid power plays that are still forming on the 4h",
  },
  {
    label: "Shakeouts",
    prompt: "ready stocks with shakeouts and at least 3 contractions",
  },
  {
    label: "Closest to pivot",
    prompt: "ready stocks closest to pivot",
  },
  {
    label: "High RS",
    prompt: "breakouts with RS above 80 and a setup score above 70",
  },
];

export function AiFilter({ timeframe, onApply }: Props) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const engine = useEngineState();
  const supported = isWebGpuAvailable();
  const loadingModel = engine.status === "loading";
  const disabled = busy || !supported;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = query.trim();
    if (!text || disabled) return;

    setBusy(true);
    setError(null);
    try {
      onApply(await generateFilter(text, timeframe));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ai-filter-card">
      <div className="ai-filter-head">
        <div className="ai-title">
          <Sparkles size={15} />
          <span>AI screen</span>
          <span className="ai-badge">local · {modelLabel(engine.modelId)}</span>
        </div>
        <span className="ai-hint">Describe the stocks you want in plain English.</span>
      </div>

      <form className="ai-filter-form" onSubmit={submit}>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder='e.g. "tight VCPs within 2% of pivot, dry-up below 0.7, F&O only"'
          aria-label="Describe the stock screen"
        />
        <button type="submit" disabled={disabled || query.trim() === ""}>
          {busy ? (loadingModel ? "Loading model…" : "Thinking…") : "Apply"}
        </button>
      </form>

      <div className="ai-suggestions">
        <span className="ai-suggestions-label">Try</span>
        {EXAMPLES.map((example) => (
          <button
            key={example.label}
            type="button"
            className="ai-suggestion"
            title={example.prompt}
            onClick={() => setQuery(example.prompt)}
          >
            {example.label}
          </button>
        ))}
      </div>

      <div className="ai-model-row">
        <ModelPicker disabled={busy} />
        <span className="ai-hint">Larger models are slower but follow the filters better.</span>
      </div>

      {loadingModel && (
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

      {!supported && (
        <p className="ai-error">AI screening needs WebGPU. Use desktop Chrome or Edge.</p>
      )}
      {engine.status === "error" && engine.error && <p className="ai-error">{engine.error}</p>}
      {error && <p className="ai-error">{error}</p>}

      <p className="ai-disclaimer">
        The model runs locally; stock data never leaves the browser. First use downloads about
        1.6–3.8 GB depending on the model and is cached afterwards.
      </p>
    </section>
  );
}
