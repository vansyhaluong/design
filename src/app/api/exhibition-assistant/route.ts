import { maxQuestionLength } from "@/lib/assistant/config";
import { requestBudget } from "@/lib/assistant/config.server";
import { sensitive } from "@/lib/assistant/privacy";
import { createGeminiCircuit } from "@/lib/assistant/gemini-circuit";
import { geminiPlan } from "@/lib/assistant/gemini";

const beginGeminiCall = createGeminiCircuit();

// Only requests admitted to Gemini consume the per-instance budget.
const requests = new Map<string, number>();
let resetAt = 0;
let remaining = 0;
function allow(request: Request) {
  const now = Date.now();
  if (now >= resetAt) {
    requests.clear();
    resetAt = now + requestBudget.windowMs;
    remaining = requestBudget.perInstance;
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  const count = requests.get(ip) ?? 0;
  if (remaining <= 0 || count >= requestBudget.perIp) return false;
  requests.set(ip, count + 1);
  remaining--;
  return true;
}

export async function POST(request: Request) {
  const started = Date.now();
  const key = process.env.GEMINI_API_KEY?.trim();
  // Do not log SDK error messages, request bodies, model output or visitor identifiers.
  function fallback(reason: string, upstreamStatus?: number) {
    console.warn("[exhibition-assistant] fallback", {
      reason,
      elapsedMs: Date.now() - started,
      ...(upstreamStatus !== undefined && { upstreamStatus }),
    });
    return new Response(null, { status: reason === "local_rate_limit" ? 429 : 204 });
  }
  if (!key || key.length < 20) return fallback("missing_or_invalid_key");
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    !request.headers.get("content-type")?.startsWith("application/json") ||
    Number(request.headers.get("content-length") ?? Infinity) > requestBudget.maxBodyBytes
  ) {
    return new Response(null, { status: 400 });
  }
  const body = await request.json().catch(() => null);
  const text = body?.question;
  if (typeof text !== "string" || !text.trim() || text.length > maxQuestionLength || sensitive(text))
    return new Response(null, { status: 204 });
  const attempt = beginGeminiCall(() => allow(request));
  if (attempt === "open") return new Response(null, { status: 204 });
  if (attempt === "limited") return fallback("local_rate_limit");

  const result = await geminiPlan(key, text, attempt);
  return "plan" in result ? Response.json(result.plan) : fallback(result.reason, result.upstreamStatus);
}
