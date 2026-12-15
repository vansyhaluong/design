"use client";

import { useRef, type ReactNode } from "react";
import type { GalleryArtwork } from "@/lib/gallery-data";

export function CollectionFrame({ children, images, index, onSelect }: {
  children: ReactNode;
  images: NonNullable<GalleryArtwork["images"]>;
  index: number;
  onSelect: (index: number) => void;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  if (images.length < 2) return children;
  const active = images[index] ?? images[0];
  return (
    <div className="min-w-0">
      <div className="touch-pan-y touch-pinch-zoom"
        onTouchStart={event => {
          const t = event.touches[0];
          start.current = event.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchCancel={() => { start.current = null; }}
        onTouchEnd={event => {
          const origin = start.current;
          start.current = null;
          if (!origin) return;
          const t = event.changedTouches[0];
          const dx = t.clientX - origin.x;
          if (Math.abs(dx) < Math.max(42, Math.abs(t.clientY - origin.y) * 1.5)) return;
          onSelect((index + (dx < 0 ? -1 : 1) + images.length) % images.length);
        }}>
        {children}
      </div>
      <div aria-live="polite" className="mt-2 max-h-24 overflow-y-auto text-sm wrap-anywhere">
        <span className="mr-2 text-xs tabular-nums text-[#6e6d7a]">{index + 1} / {images.length}</span>
        <strong>{active.title}</strong>
        {active.caption && <p className="mt-1 whitespace-pre-line text-[#524b63]">{active.caption}</p>}
      </div>
    </div>
  );
}
