import assert from "node:assert/strict";
import test from "node:test";
import { loadProjectModule } from "./helpers/assistant.mjs";

const { galleryThemes } = await loadProjectModule("lib/gallery-bento.ts");
const theme = { id: "t", name: "Thiết kế", covers: [] };
const photo = { id: "a", themeIds: ["t"], imageUrl: "cover.webp", thumbUrl: "thumb.webp" };
const video = { id: "v", themeIds: ["t"], imageUrl: "video.jpg", mediaType: "VIDEO" };

test("theme previews preserve full image URLs and prefer photos to video posters", () => {
  const [result] = galleryThemes([theme], [video, photo]);
  assert.deepEqual(result.thumbnails.map(t => [t.imageUrl, t.thumbUrl]), [
    ["cover.webp", "thumb.webp"], ["video.jpg", undefined],
  ]);
});

test("a curated theme cover keeps its own source, order and artwork thumbnail", () => {
  const upload = "https://example.org/theme.webp";
  const [result] = galleryThemes([{ ...theme, covers: [upload, "a", "a"] }], [photo, video]);
  assert.deepEqual(result.thumbnails.map(t => [t.imageUrl, t.thumbUrl]), [
    [upload, undefined], ["cover.webp", "thumb.webp"],
  ]);
});
