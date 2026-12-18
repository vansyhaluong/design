import assert from "node:assert/strict";
import test from "node:test";
import { visibleBanners } from "../src/lib/events.ts";

const now = Date.parse("2026-12-17T12:00:00Z");
const active = {
  id: "1", starts_at: "2026-12-01T00:00:00Z", ends_at: "2026-12-20T00:00:00Z",
  image_url: "one.webp", banner_enabled: true,
};
const upcoming = { ...active, id: "2", image_url: "two.webp", starts_at: "2026-12-18T12:00:00Z" };

test("several events can be promoted, even before opening", () => {
  assert.deepEqual(visibleBanners([active, upcoming], now, []), [active, upcoming]);
  assert.deepEqual(visibleBanners([active, upcoming], now, ["one.webp"]), [upcoming]);
});

test("fallback when disabled, missing, failed or at the exact end time", () => {
  assert.deepEqual(visibleBanners([
    { ...active, banner_enabled: false },
    { ...active, image_url: null },
    { ...active, ends_at: new Date(now).toISOString() },
    { ...active, ends_at: "invalid" },
    upcoming,
  ], now, ["two.webp"]), []);
});
