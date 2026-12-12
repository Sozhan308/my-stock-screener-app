import { AI_MODELS, setModelId, useEngineState, type ModelId } from "./llm/engine";

type Props = {
  disabled?: boolean;
  compact?: boolean;
};

export function ModelPicker({ disabled = false, compact = false }: Props) {
  const engine = useEngineState();

  return (
    <label className={`model-picker${compact ? " compact" : ""}`}>
      <span>Model</span>
      <select
        value={engine.modelId}
        onChange={(event) => setModelId(event.target.value as ModelId)}
        disabled={disabled || engine.status === "loading"}
        title="Runs locally. Larger models download more data but follow the filter schema better."
      >
        {AI_MODELS.map((model) => (
          <option key={model.id} value={model.id}>
            {model.label} · {model.note} · {model.size}
          </option>
        ))}
      </select>
    </label>
  );
}
