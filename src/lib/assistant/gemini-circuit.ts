import type { ErrorDetails } from "@google/generative-ai";
import { failureThreshold, cooldownMs } from "@/lib/assistant/config.server";

export interface GeminiAttempt {
  success(): void;
  failure(retryDelay?: number): void;
}

// The SDK exposes google.rpc.RetryInfo in the error body, without HTTP headers.
export function quotaDelayMs(details?: ErrorDetails[]) {
  if (!Array.isArray(details)) return;
  const delay = details.find(
    (d) => d?.["@type"] === "type.googleapis.com/google.rpc.RetryInfo",
  )?.retryDelay;
  if (typeof delay !== "string" || !/^\d{1,12}(?:\.\d{1,9})?s$/.test(delay)) return;
  const ms = Math.ceil(Number(delay.slice(0, -1)) * 1000);
  return ms > 0 ? ms : undefined;
}

// Per server instance. No background timer or synthetic request is needed.
export function createGeminiCircuit() {
  let failures = 0;
  let retryAt = 0;
  let generation = 0;

  return function begin(allow: () => boolean): GeminiAttempt | "open" | "limited" {
    if (Date.now() < retryAt) return "open";
    if (!allow()) return "limited";

    const probe = retryAt !== 0;
    if (probe) retryAt = Infinity; // Reserve the single probe before the first await.
    const startedIn = generation;
    return {
      success() {
        if (startedIn !== generation) return;
        failures = 0;
        retryAt = 0;
      },
      failure(retryDelay?: number) {
        if (startedIn !== generation) return;
        failures++;
        // A provider-specified quota delay applies immediately, even on the first 429.
        if (!probe && retryDelay === undefined && failures < failureThreshold) return;
        retryAt = Date.now() + (retryDelay ?? cooldownMs);
        generation++; // Ignore late results from calls sent before this outage.
      },
    };
  };
}
