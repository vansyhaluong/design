import test from "node:test";
import assert from "node:assert/strict";
import { loadProjectModule } from "./helpers/assistant.mjs";
const { createGeminiCircuit, quotaDelayMs } = await loadProjectModule("lib/assistant/gemini-circuit.ts");

const retryInfo = (retryDelay) => ({
  "@type": "type.googleapis.com/google.rpc.RetryInfo",
  retryDelay,
});

test("Only one probe is admitted, failed probes reopen and stale responses cannot change state", (t) => {
  let now = 1;
  t.mock.method(Date, "now", () => now);
  const begin = createGeminiCircuit();
  const start = () => begin(() => true);
  const staleSuccess = start();
  const staleFailure = start();
  for (let i = 0; i < 3; i++) start().failure();
  staleSuccess.success();
  now += 59_999;
  assert.equal(start(), "open");
  now++;
  assert.equal(
    begin(() => false),
    "limited",
  );
  const probe = start();
  for (let i = 0; i < 100; i++) assert.equal(start(), "open");
  probe.failure();
  now += 59_999;
  assert.equal(start(), "open");
  now++;
  start().success();
  staleFailure.failure(90_000);
  start().failure();
  start().success();
});

test("Only positive retry durations from Gemini RetryInfo override the default", () => {
  assert.equal(quotaDelayMs([{}, retryInfo("95.250s")]), 95_250);
  assert.equal(quotaDelayMs([retryInfo("0.000001s")]), 1);
  assert.equal(quotaDelayMs([{ retryDelay: "10s" }]), undefined);
  for (const delay of ["0s", "-1s", "2 minutes", "Infinitys", 42, null]) {
    assert.equal(quotaDelayMs([retryInfo(delay)]), undefined);
  }
});

// Exercise the installed SDK and route together, with no network access or real API key.
async function setup(t) {
  const route = await loadProjectModule(
    "app/api/exhibition-assistant/route.ts?" + encodeURIComponent(t.name),
  );
  const originalKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-key-for-local-mock-only";
  t.after(() => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  });
  let now = 1;
  t.mock.method(Date, "now", () => now);
  t.mock.method(console, "warn", () => {});
  // Avoid keeping the test process alive for the SDK's ten-second timeout.
  const timer = globalThis.setTimeout;
  t.mock.method(globalThis, "setTimeout", (...args) => timer(...args).unref());
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("offline");
  });
  const ask = (question = "Gợi ý đồ án", extra = {}) => {
    const body = JSON.stringify({ question, ...extra });
    return route.POST(
      new Request("https://example.test/api/exhibition-assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": String(Buffer.byteLength(body)),
        },
        body,
      }),
    );
  };
  return {
    ask,
    fetch: fetch.mock,
    advance(ms) {
      now += ms;
    },
  };
}

const ok = () =>
  Response.json({
    candidates: [
      {
        content: {
          parts: [{ functionCall: { name: "guide", args: { intent: "search", keywords: "web" } } }],
        },
      },
    ],
  });
const unavailable = () => Response.json({ error: { message: "unavailable" } }, { status: 503 });

test("The SDK receives one current question even if a caller includes history or context", async (t) => {
  const { ask, fetch } = await setup(t);
  fetch.mockImplementation(ok);
  const question = "Tìm dự án về thư viện";
  const privateMarker = "PREVIOUS_TURN_MUST_STAY_LOCAL";
  const response = await ask(question, {
    history: [privateMarker],
    context: { selected: privateMarker },
  });
  assert.equal(response.status, 200);
  const payload = JSON.parse(fetch.calls[0].arguments[1].body);
  assert.deepEqual(payload.contents, [{ role: "user", parts: [{ text: question }] }]);
  assert.ok(!JSON.stringify(payload).includes(privateMarker));
});

test("Timeout, network and upstream errors trigger fallback, concurrent users share one probe", async (t) => {
  const { ask, fetch, advance } = await setup(t);
  fetch.mockImplementationOnce(async () => {
    throw new DOMException("timeout", "AbortError");
  });
  assert.equal((await ask()).status, 204);
  assert.equal((await ask()).status, 204);
  fetch.mockImplementationOnce(unavailable);
  assert.equal((await ask()).status, 204);
  advance(59_999);
  const skipped = await Promise.all(Array.from({ length: 20 }, () => ask()));
  assert.ok(skipped.every((r) => r.status === 204));
  assert.equal(fetch.callCount(), 3);
  advance(1);
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  fetch.mockImplementation(async () => {
    await gate;
    return ok();
  });
  const probe = ask();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(fetch.callCount(), 4);
  assert.equal((await ask()).status, 204);
  release();
  assert.deepEqual(await (await probe).json(), { intent: "search", keywords: "web" });
  assert.equal((await ask()).status, 200);
  assert.equal(fetch.callCount(), 5);
});

test("Quota backoff honors the provider delay, then failed probe uses the default cooldown", async (t) => {
  const { ask, fetch, advance } = await setup(t);
  fetch.mockImplementationOnce(() =>
    Response.json(
      {
        error: { message: "quota", details: [retryInfo("85.5s")] },
      },
      { status: 429 },
    ),
  );
  assert.equal((await ask()).status, 204);
  advance(85_499);
  assert.equal((await ask()).status, 204);
  assert.equal(fetch.callCount(), 1);
  advance(1);
  assert.equal((await ask()).status, 204);
  assert.equal(fetch.callCount(), 2);
  advance(59_999);
  assert.equal((await ask()).status, 204);
  assert.equal(fetch.callCount(), 2);
  advance(1);
  fetch.mockImplementationOnce(ok);
  assert.equal((await ask()).status, 200);
});

test("Quota errors without a retry hint follow the normal three-failure threshold", async (t) => {
  const { ask, fetch, advance } = await setup(t);
  fetch.mockImplementation(() => Response.json({ error: { message: "quota" } }, { status: 429 }));
  for (let i = 0; i < 3; i++) assert.equal((await ask()).status, 204);
  advance(59_999);
  assert.equal((await ask()).status, 204);
  assert.equal(fetch.callCount(), 3);
  advance(1);
  fetch.mockImplementationOnce(ok);
  assert.equal((await ask()).status, 200);
});

test("User-specific fallbacks, local rate limiting and successful calls do not trip the breaker", async (t) => {
  const { ask, fetch, advance } = await setup(t);
  assert.equal((await ask("email abc@example.org")).status, 204);
  assert.equal(fetch.callCount(), 0);
  fetch.mockImplementation(unavailable);
  await ask();
  await ask();
  fetch.mockImplementationOnce(ok);
  assert.equal((await ask()).status, 200);
  await ask();
  await ask();
  fetch.mockImplementation(() => Response.json({ promptFeedback: { blockReason: "SAFETY" } }));
  for (let i = 0; i < 4; i++) assert.equal((await ask()).status, 204);
  fetch.mockImplementation(ok);
  assert.equal((await ask()).status, 200);
  for (let i = 0; i < 3; i++) assert.equal((await ask()).status, 429);
  assert.equal(fetch.callCount(), 10);
  advance(60_000);
  assert.equal((await ask()).status, 200);
});
