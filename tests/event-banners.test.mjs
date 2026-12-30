import assert from "node:assert/strict";
import test from "node:test";
import { homepageArtworks, publicEventAt, visibleBanners } from "../src/lib/events.ts";

const now = Date.parse("2026-12-17T12:00:00Z");
const active = {
  id: "1", starts_at: "2026-12-01T00:00:00Z", ends_at: "2026-12-20T00:00:00Z",
  image_url: "one.webp", banner_enabled: true,
};
const upcoming = { ...active, id: "2", image_url: "two.webp", starts_at: "2026-12-18T12:00:00Z" };

test("one cached event row follows submission, opening, voting and closing boundaries", () => {
  const raw = Object.freeze({
    ...upcoming, is_published: true, homepage_artworks: null,
    submission_starts_at: active.starts_at, submission_ends_at: upcoming.starts_at,
    voting_starts_at: upcoming.starts_at, voting_ends_at: upcoming.ends_at,
  });
  const works = [{ eventId: raw.id }];
  const before = publicEventAt(raw, now);
  const opened = publicEventAt(raw, Date.parse(raw.starts_at));
  const ended = publicEventAt(raw, Date.parse(raw.ends_at));
  assert.equal(before.submissionPhase, "ACTIVE");
  assert.equal(before.votingPhase, "UPCOMING");
  assert.equal(opened.submissionPhase, "ENDED");
  assert.equal(opened.votingPhase, "ACTIVE");
  assert.equal(ended.votingPhase, "ENDED");
  assert.equal(opened.banner_enabled, true);
  assert.equal(ended.banner_enabled, false);
  assert.deepEqual(homepageArtworks(works, [before], "ALL", null), []);
  assert.deepEqual(homepageArtworks(works, [opened], "ALL", null), works);
  assert.deepEqual(homepageArtworks(works, [ended], "ALL", null), []);
  assert.deepEqual(homepageArtworks(works, [ended], raw.id, null), works);
});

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
