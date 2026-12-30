// Keep the provider budget and timeout out of the browser's conversation logic.
export const geminiTimeoutMs = 10_000;
export const failureThreshold = 3;
export const cooldownMs = 60_000;
export const requestBudget = {
  windowMs: 60_000,
  perInstance: 40,
  perIp: 10,
  maxBodyBytes: 2048,
} as const;
