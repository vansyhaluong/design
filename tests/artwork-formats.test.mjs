import assert from "node:assert/strict";
import test from "node:test";
import { readImagePlan } from "../src/lib/artwork-collection-limits.ts";

function plan(mode, items) {
  const data = new FormData();
  data.set("media_type", mode);
  if (items) data.set("image_plan", JSON.stringify(items));
  return readImagePlan(data);
}
const photos = Array.from({ length: 9 }, (_, i) => ({ kind: "new", key: "n" + i }));

test("empty image lists report the requirement for each format", () => {
  assert.throws(() => plan("IMAGE", []), { message: "Vui lòng chọn ảnh tác phẩm." });
  assert.throws(() => plan("COLLECTION", []), { message: "Bộ sưu tập cần ít nhất 2 ảnh." });
  assert.throws(() => plan("PROJECT", []), { message: "Dự án cần ít nhất một ảnh giao diện." });
  // Omitting the plan on an edit keeps the original image.
  assert.equal(plan("IMAGE"), null);
});

test("one image and collections have different limits", () => {
  assert.equal(plan("IMAGE", photos.slice(0, 1)).length, 1);
  assert.throws(() => plan("IMAGE", photos.slice(0, 2)));
  assert.throws(() => plan("COLLECTION"));
  assert.throws(() => plan("COLLECTION", photos.slice(0, 1)));
  for (const n of [2, 8]) assert.equal(plan("COLLECTION", photos.slice(0, n)).length, n);
  assert.throws(() => plan("COLLECTION", photos));
});

test("cover order and individual captions survive an edit", () => {
  const saved = { kind: "existing", id: crypto.randomUUID(), title: "  Bìa  ", caption: "  Mực  " };
  const items = plan("COLLECTION", [saved, photos[0]]);
  assert.equal(items[0].id, saved.id);
  assert.equal(items[0].title, "Bìa");
  assert.equal(items[0].caption, "Mực");
  assert.equal(items[1].key, photos[0].key);
  assert.throws(() => plan("COLLECTION", [saved, saved]));
  assert.throws(() => plan("COLLECTION", [photos[0], photos[0]]));
  assert.throws(() => plan("COLLECTION", [saved, { ...photos[0], title: "x".repeat(101) }]));
  assert.throws(() => plan("COLLECTION", [saved, { ...photos[0], caption: "x".repeat(301) }]));
});
