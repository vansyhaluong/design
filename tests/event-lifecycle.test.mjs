import test from "node:test";
import assert from "node:assert/strict";
import { homepageArtworks, showsHomepageArtworks, isOnDisplay, getEventPhase, lifecycleLabel, rankingStatus, receiving, validateSchedule, visibleBanners } from "../src/lib/events.ts";

const instant = day => Date.UTC(2027, 0, day);
const at = day => new Date(instant(day)).toISOString();
const event = {
  is_published: true, banner_enabled: true, image_url: "cover.webp",
  submission_starts_at: at(2), submission_ends_at: at(5),
  starts_at: at(7), ends_at: at(12),
  voting_starts_at: at(8), voting_ends_at: at(10),
};

test("home follows exhibition dates independently from voting and banner", () => {
  const auto = {...event, banner_enabled:false, homepage_artworks:null};
  assert.equal(showsHomepageArtworks(auto, instant(7)), true);
  assert.equal(showsHomepageArtworks(auto, instant(11)), true);
  assert.equal(showsHomepageArtworks(auto, instant(12)), false);
  assert.equal(showsHomepageArtworks({...auto,phase:"ENDED"}, null), false);
  assert.equal(showsHomepageArtworks({...auto,phase:"ACTIVE"}, null), true);
  assert.equal(showsHomepageArtworks({...auto,homepage_artworks:true}, instant(13)), true);
});

test("hidden works require a specific public event, with no early access", () => {
  const works = [{eventId:"a"}, {eventId:"b"}, {eventId:null}];
  const events = [{...event,id:"a",homepage_artworks:false}, {...event,id:"b"}];
  assert.deepEqual(homepageArtworks(works,events,"ALL",instant(8)), works.slice(1));
  assert.deepEqual(homepageArtworks(works,events,"ALL",instant(12)), works.slice(2));
  for (const time of [instant(8),instant(12)]) {
    assert.deepEqual(homepageArtworks(works,events,"a",time), [works[0]]);
  }
  const override = {...event,id:"a",homepage_artworks:true};
  for (const id of ["ALL","a"]) {
    assert.equal(homepageArtworks([works[0]],[override],id,instant(6)).length, 0);
    assert.equal(homepageArtworks([works[0]],[{...override,is_published:false}],id,instant(8)).length, 0);
  }
});

test("draft events cannot receive submissions or appear as banners", () => {
  const draft = {...event, is_published:false};
  assert.equal(lifecycleLabel(draft, instant(3)), "Bản nháp");
  assert.equal(receiving(draft, instant(3)), false);
  assert.deepEqual(visibleBanners([draft], instant(3), []), []);
});

test("each window includes opening but excludes closing time", () => {
  for (const [day, label] of [[1,"Sắp diễn ra"],[2,"Đang nhận bài"],[5,"Đang xét duyệt"],
    [7,"Đang trưng bày"],[8,"Đang bình chọn"],[10,"Đã đóng bình chọn"],[12,"Đã kết thúc"]]) {
    assert.equal(lifecycleLabel(event,instant(day)), label);
  }
  assert.equal(isOnDisplay(event, instant(7)-1), false);
  assert.equal(isOnDisplay(event, instant(7)), true);
  assert.equal(isOnDisplay({...event,is_published:false}, instant(7)), false);
  assert.equal(isOnDisplay(event, instant(13)), true);
  assert.equal(receiving(event, instant(5)-1), true);
  assert.equal(receiving(event, instant(5)), false);
  assert.equal(getEventPhase(event.starts_at,event.ends_at,instant(12)), "ENDED");
  assert.equal(rankingStatus(event,instant(7)), "Chưa mở bình chọn");
  assert.equal(rankingStatus(event,instant(9)), "Còn 24 giờ 0 phút");
  assert.equal(rankingStatus(event,instant(10)), "Đã đóng bình chọn");
});

test("reject invalid windows and keep existing overlapping events valid", () => {
  assert.equal(validateSchedule(event), null);
  for (const patch of [{submission_ends_at:at(2)}, {submission_ends_at:at(11)},
    {starts_at:at(12)}, {voting_starts_at:at(5)}, {voting_ends_at:at(13)}, {voting_ends_at:""}]) {
    assert.ok(validateSchedule({...event,...patch}));
  }
  const original = {...event,submission_starts_at:at(7),submission_ends_at:at(12),voting_starts_at:at(7),voting_ends_at:at(12)};
  assert.equal(validateSchedule(original), null);
  assert.equal(lifecycleLabel(original,instant(7)), "Nhận bài và bình chọn");
});
