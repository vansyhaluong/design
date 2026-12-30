"use client";

import Image from "next/image";
import { useState } from "react";

type Preview = { imageUrl: string; thumbUrl?: string };

// Match the 1440px gallery container, its padding and its column gaps.
// Lazy images can use their actual rendered width; keep a responsive fallback.
export const masonrySizes = "auto, (min-width: 1440px) 253px, (min-width: 1280px) calc((100vw - 176px) / 5), (min-width: 1024px) calc((100vw - 160px) / 5), (min-width: 640px) calc((100vw - 88px) / 3), calc((100vw - 52px) / 2)";
export const gridSizes = "auto, (min-width: 1440px) 322px, (min-width: 1024px) calc((100vw - 140px) / 4), (min-width: 768px) calc((100vw - 88px) / 3), (min-width: 640px) calc((100vw - 68px) / 2), calc(100vw - 32px)";

export function themePreviewSizes(count: number) {
  if (count === 1) return "(min-width: 1440px) 438px, (min-width: 1024px) 31vw, (min-width: 640px) 47vw, 86vw";
  if (count === 2) return "(min-width: 1440px) 218px, (min-width: 1024px) 16vw, (min-width: 640px) 24vw, 43vw";
  return "(min-width: 1440px) 145px, (min-width: 1024px) 11vw, (min-width: 640px) 16vw, 29vw";
}

type Props = {
  image: Preview;
  alt: string;
  sizes: string;
  className: string;
  priority?: boolean;
  lead?: boolean;
};

export function GalleryPreview({ image, alt, lead, sizes, ...props }: Props) {
  const [failed, setFailed] = useState<string>();
  const thumb = image.thumbUrl?.trim();
  const useThumb = thumb && thumb !== image.imageUrl && thumb !== failed;
  return (
    <Image
      {...props}
      loading={lead ? "eager" : undefined}
      fetchPriority={lead ? "high" : undefined}
      fill
      alt={alt}
      src={useThumb ? thumb : image.imageUrl}
      sizes={lead ? sizes.replace(/^auto, /, "") : sizes}
      onError={useThumb ? () => setFailed(thumb) : undefined}
    />
  );
}
