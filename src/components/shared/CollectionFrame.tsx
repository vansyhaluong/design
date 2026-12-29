"use client";

import Image from "next/image";
import { useEffect, useRef, type ReactNode } from "react";
import type { GalleryArtwork } from "@/lib/gallery-data";

export function CollectionFrame({ children, images, index, onSelect, label }: {
  label?: string;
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
          onSelect((index + (dx < 0 ? 1 : -1) + images.length) % images.length);
        }}>
        {children}
      </div>
      {(active.title || active.caption) && (
        <div aria-live="polite" className="mt-2 max-h-20 overflow-y-auto text-sm wrap-anywhere">
          <strong>{active.title}</strong>
          {active.caption && <p className="mt-1 whitespace-pre-line text-[#524b63]">{active.caption}</p>}
        </div>
      )}
      <ImageStrip label={label} images={images} index={index} onSelect={onSelect} />
    </div>
  );
}

export function ImageStrip({ images, index, onSelect, label = "Cùng bộ sưu tập" }: {
  images: { imageUrl: string; thumbUrl?: string; title?: string | null }[];
  index: number;
  onSelect: (index: number) => void;
  label?: string;
}) {
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const button = selected.current;
    const rail = button?.parentElement;
    if (!rail || !button) return;
    rail.scrollLeft = button.offsetLeft - (rail.clientWidth - button.offsetWidth) / 2;
  }, [index]);

  return (
    <section aria-label={label} className="mt-4 min-w-0 border-t border-[#e7e7e9] pt-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#0d0c22]">{label}</h3>
        <span aria-live="polite" className="text-xs tabular-nums text-[#6e6d7a]">
          {index + 1} / {images.length}
        </span>
      </div>
      <div className="relative flex gap-2 overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:thin]">
        {images.map((image, i) => (
          <button
            key={`${image.imageUrl}-${i}`}
            type="button"
            ref={i === index ? selected : undefined}
            aria-pressed={i === index}
            aria-label={`Ảnh ${i + 1}: ${image.title || label}`}
            title={image.title || `Ảnh ${i + 1}`}
            onClick={() => onSelect(i)}
            className={`relative h-16 w-20 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-[#f3f3f6] ring-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89] sm:h-[68px] sm:w-24 sm:shrink sm:min-w-14 ${i === index ? "ring-[#ea4c89]" : "ring-transparent hover:ring-[#ea4c89]/50"}`}
          >
            <Image src={image.thumbUrl || image.imageUrl} alt="" fill sizes="96px" className="object-cover" />
          </button>
        ))}
      </div>
    </section>
  );
}
