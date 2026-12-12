import { useSyncExternalStore } from "react";
import type {
  ChatCompletionMessageParam,
  InitProgressReport,
  MLCEngineInterface,
} from "@mlc-ai/web-llm";

export const AI_MODELS = [
  {
    id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    label: "Qwen2.5 1.5B",
    size: "~1.6 GB",
    note: "Fastest",
  },
  {
    id: "Qwen3.5-2B-q4f16_1-MLC",
    label: "Qwen3.5 2B",
    size: "~2.2 GB",
    note: "Balanced",
  },
  {
    id: "Qwen3.5-4B-q4f16_1-MLC",
    label: "Qwen3.5 4B",
    size: "~3.8 GB",
    note: "Best quality",
  },
] as const;

export type ModelId = (typeof AI_MODELS)[number]["id"];

/**
 * Qwen3.5 2B is the best size/quality compromise for grounded reviews and strict JSON
 * filtering. The 1.5B model stays available for slow machines, and the 4B model for people
 * who want the strongest local answers.
 */
export const DEFAULT_MODEL_ID: ModelId = "Qwen3.5-2B-q4f16_1-MLC";

const MODEL_STORAGE_KEY = "minervini.ai.model";

export type EngineStatus = "idle" | "loading" | "ready" | "error";

export type EngineState = {
  status: EngineStatus;
  progress: number;
  text: string;
  error: string | null;
  modelId: ModelId;
};

function storedModelId(): ModelId {
  if (typeof window === "undefined") return DEFAULT_MODEL_ID;
  try {
    const saved = window.localStorage.getItem(MODEL_STORAGE_KEY);
    if (saved && AI_MODELS.some((model) => model.id === saved)) {
      return saved as ModelId;
    }
  } catch {
    // localStorage can be unavailable (private mode); fall back to the default.
  }
  return DEFAULT_MODEL_ID;
}

let state: EngineState = {
  status: "idle",
  progress: 0,
  text: "",
  error: null,
  modelId: storedModelId(),
};

const listeners = new Set<() => void>();

let engine: MLCEngineInterface | null = null;
let enginePromise: Promise<MLCEngineInterface> | null = null;
let worker: Worker | null = null;
let loadedModelId: ModelId | null = null;
let loadToken = 0;

function notify() {
  for (const listener of listeners) listener();
}

function setState(next: Partial<EngineState>) {
  state = { ...state, ...next };
  notify();
}

function subscribeEngineState(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getEngineState() {
  return state;
}

export function useEngineState(): EngineState {
  return useSyncExternalStore(subscribeEngineState, getEngineState, getEngineState);
}

export function modelLabel(modelId: ModelId): string {
  return AI_MODELS.find((model) => model.id === modelId)?.label ?? modelId;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function isWebGpuAvailable(): boolean {
  return (
    typeof navigator !== "undefined" &&
    "gpu" in navigator &&
    Boolean((navigator as Navigator & { gpu?: unknown }).gpu)
  );
}

/** Free the current model so the next request loads the selected one. */
async function releaseEngine(): Promise<void> {
  loadToken += 1;
  const active = engine;
  const activeWorker = worker;
  engine = null;
  enginePromise = null;
  worker = null;
  loadedModelId = null;
  if (active) {
    try {
      await active.unload();
    } catch {
      // The worker is terminated below regardless.
    }
  }
  activeWorker?.terminate();
}

export function setModelId(modelId: ModelId): void {
  if (state.modelId === modelId) return;
  try {
    window.localStorage.setItem(MODEL_STORAGE_KEY, modelId);
  } catch {
    // Persisting the choice is best-effort.
  }
  state = { ...state, modelId, status: "idle", progress: 0, text: "", error: null };
  notify();
  void releaseEngine();
}

export async function loadEngine(): Promise<MLCEngineInterface> {
  const modelId = state.modelId;
  if (engine && loadedModelId === modelId) return engine;
  if (enginePromise && loadedModelId === modelId) return enginePromise;

  if (!isWebGpuAvailable()) {
    const message = "WebGPU is not available in this browser. Use desktop Chrome or Edge.";
    setState({ status: "error", progress: 0, text: "", error: message });
    throw new Error(message);
  }

  const token = ++loadToken;
  loadedModelId = modelId;
  setState({ status: "loading", progress: 0, text: "Starting the local model…", error: null });

  enginePromise = (async () => {
    // The package is intentionally imported only when the user asks for AI help, so the
    // dashboard's initial bundle stays small.
    const { CreateWebWorkerMLCEngine } = await import("@mlc-ai/web-llm");
    if (token !== loadToken) {
      throw new Error("The selected model changed before it finished loading.");
    }

    const createdWorker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker = createdWorker;
    const created = await CreateWebWorkerMLCEngine(createdWorker, modelId, {
      initProgressCallback: (report: InitProgressReport) => {
        if (token === loadToken) {
          setState({
            status: "loading",
            progress: report.progress,
            text: report.text,
            error: null,
          });
        }
      },
    });

    if (token !== loadToken) {
      createdWorker.terminate();
      throw new Error("The selected model changed before it finished loading.");
    }

    engine = created;
    setState({ status: "ready", progress: 1, text: "Model ready", error: null });
    return created;
  })().catch((error: unknown) => {
    if (token === loadToken) {
      enginePromise = null;
      setState({ status: "error", progress: 0, text: "", error: errorMessage(error) });
    }
    throw error;
  });

  return enginePromise;
}

function thinkingOptions(): { extra_body?: { enable_thinking: boolean } } {
  // Qwen3/Qwen3.5 think by default. These tasks want direct answers, and WebLLM can
  // suppress the thinking block at the prompt level.
  return state.modelId.startsWith("Qwen3")
    ? { extra_body: { enable_thinking: false } }
    : {};
}

export async function streamChat(
  messages: ChatCompletionMessageParam[],
  onToken: (token: string) => void,
): Promise<string> {
  const current = await loadEngine();
  const chunks = await current.chat.completions.create({
    messages,
    stream: true,
    temperature: 0.2,
    max_tokens: 520,
    ...thinkingOptions(),
  });

  let text = "";
  for await (const chunk of chunks) {
    const token = chunk.choices[0]?.delta?.content ?? "";
    if (token) {
      text += token;
      onToken(token);
    }
  }
  return text;
}

type CompleteOptions = {
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
};

export async function completeChat(
  messages: ChatCompletionMessageParam[],
  { temperature = 0, maxTokens = 420, json = false }: CompleteOptions = {},
): Promise<string> {
  const current = await loadEngine();
  const base = { messages, temperature, max_tokens: maxTokens, ...thinkingOptions() };

  if (json) {
    try {
      const response = await current.chat.completions.create({
        ...base,
        response_format: { type: "json_object" },
      });
      return response.choices[0]?.message?.content ?? "";
    } catch {
      // Not every model/build supports JSON mode; retry with a plain completion below.
    }
  }

  const response = await current.chat.completions.create(base);
  return response.choices[0]?.message?.content ?? "";
}

export function interruptGeneration(): void {
  if (engine) void engine.interruptGenerate();
}
