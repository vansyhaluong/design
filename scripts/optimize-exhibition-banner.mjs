// Run with node scripts/optimize-exhibition-banner.mjs when the WebP sources change.
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const asset = name => fileURLToPath(new URL(`../public/images/exhibition/${name}`, import.meta.url));

// Keep full height. Omit only the sides outside the rounded windows at both
// breakpoints. Align the remaining pixels to the CSS background-position.
for (const [name, quality, width, anchor] of [
  ["poster", 76],
  ["mondrian", 72, 583, 0.12],
  ["mobius", 66],
  ["wave", 72, 640, 0.27],
]) {
  const source = sharp(asset(`${name}.webp`));
  if (width) {
    const original = await source.metadata();
    const left = Math.round((original.width - width) * anchor);
    source.extract({ left, top: 0, width, height: original.height });
  }
  await source.avif({ quality, effort: 6, chromaSubsampling: "4:2:0" })
    .toFile(asset(`${name}.avif`));
}
