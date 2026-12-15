import assert from "node:assert/strict";
import test from "node:test";
import { coverPreviews, readSelection, themeKey, themeName } from "../src/lib/themes.ts";

test("Vietnamese names match across accents, case and spacing", () => {
  assert.equal(themeKey("Đồ Họa"), themeKey("do-hoa"));
  assert.equal(themeName("  Minh   họa  "), "Minh họa");
  for (const name of ["Khác", " ", "---", "x".repeat(81)]) {
    assert.throws(() => themeName(name));
  }
});

test("an author can suggest a theme alone or alongside up to two existing themes", () => {
  const select = (theme_ids, theme_suggestion) =>
    readSelection({ theme_ids, theme_suggestion }, true);
  assert.equal(select([], "  Gốm  ").theme_suggestion, "Gốm");
  assert.equal(select(["a", "b"], "Gốm").theme_ids.length, 2);
  assert.equal(select(["a", "b", "c"]).theme_suggestion, null);
  assert.throws(() => select([]));
  assert.throws(() => select(["a", "a"]));
  assert.throws(() => select(["a", "b", "c"], "Gốm"));
  assert.throws(() => readSelection(select([], "Gốm"), false));
});

test("custom covers preserve order and fall back when artwork becomes unavailable", () => {
  const library = new Map([["id", "art.webp"]]);
  const automatic = ["1", "1", "2", "3", "4"];
  const upload = "https://example.org/cover.webp";
  assert.deepEqual(coverPreviews([upload, "id"], library, automatic), [upload, "art.webp"]);
  assert.deepEqual(coverPreviews(["missing"], library, automatic), ["1", "2", "3"]);
});
