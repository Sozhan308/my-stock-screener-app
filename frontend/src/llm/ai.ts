import type { Stock, Timeframe } from "../types";
import { completeChat, streamChat } from "./engine";
import { parseFilter, type NlFilter } from "./filters";
import { buildFilterMessages, buildReviewMessages } from "./prompts";

export async function generateFilter(query: string, timeframe: Timeframe): Promise<NlFilter> {
  const messages = buildFilterMessages(query, timeframe);
  const text = await completeChat(messages, {
    temperature: 0,
    maxTokens: 380,
    json: true,
  });
  try {
    return parseFilter(text);
  } catch {
    // JSON mode occasionally returns prose or an empty object; retry once without it.
    const retry = await completeChat(messages, {
      temperature: 0,
      maxTokens: 380,
      json: false,
    });
    return parseFilter(retry);
  }
}

export async function streamReview(
  stock: Stock,
  timeframe: Timeframe,
  onToken: (token: string) => void,
): Promise<string> {
  return streamChat(buildReviewMessages(stock, timeframe), onToken);
}
