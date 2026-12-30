"use client";

import { GalleryPreview } from "./GalleryPreview";
import type { ArtworkAspect, GalleryArtwork } from "@/lib/gallery-data";

interface ExhibitionKineticRibbonProps {
  artworks: GalleryArtwork[];
  onSelectArtwork: (id: string) => void;
}

function getFilmstripSizeClass(aspect: ArtworkAspect): string {
  switch (aspect) {
    case "wide":
      return "h-[114px] w-[170px] sm:h-[124px] sm:w-[186px]";
    case "landscape":
      return "h-[118px] w-[156px] sm:h-[128px] sm:w-[170px]";
    case "square":
    case "compact":
      return "h-[126px] w-[126px] sm:h-[138px] sm:w-[138px]";
    case "tall":
    case "portrait":
    default:
      return "h-[138px] w-[108px] sm:h-[152px] sm:w-[118px]";
  }
}

export function ExhibitionKineticRibbon({
  artworks,
  onSelectArtwork,
}: ExhibitionKineticRibbonProps) {
  if (artworks.length === 0) return null;

  const artworkLoop = [...artworks, ...artworks];

  return (
    <section
      aria-label="Dải tác phẩm trưng bày Đồ Họa TDC"
      className="mt-14"
    >
      <div className="ribbon-art-wrap ribbon-fade-mask overflow-hidden py-4">
        <div className="ribbon-track-right items-center gap-4 sm:gap-5">
          {artworkLoop.map((item, idx) => {
            const isPortraitSubject =
              item.id === "art-6" || item.id === "art-2";

            return (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => onSelectArtwork(item.id)}
                aria-label={`Xem tác phẩm ${item.title} — ${item.studentName}`}
                className={`ribbon-art-card group relative shrink-0 overflow-hidden rounded-[8px] bg-[#f3f3f6] text-left transition-all duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] hover:z-10 hover:-translate-y-1.5 hover:scale-[1.04] hover:shadow-[0_14px_28px_rgba(15,23,42,0.16)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] focus-visible:ring-offset-2 ${getFilmstripSizeClass(
                  item.aspect
                )}`}
              >
                <GalleryPreview
                  image={item}
                  alt={item.title}
                  sizes="auto, 190px"
                  className={`object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] ${
                    isPortraitSubject ? "object-top" : "object-center"
                  }`}
                />

                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/72 via-black/25 to-transparent px-2.5 py-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                  <p className="truncate text-[11.5px] font-medium leading-tight text-white">
                    {item.title}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] font-normal leading-tight text-white/80">
                    {item.studentName}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
