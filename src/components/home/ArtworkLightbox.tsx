"use client";

import { useEffect } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  MapPin,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import type { GalleryArtwork } from "@/lib/gallery-data";

interface ArtworkLightboxProps {
  artwork: GalleryArtwork | null;
  isLiked: boolean;
  onToggleLike: (id: string) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
}

export function ArtworkLightbox({
  artwork,
  isLiked,
  onToggleLike,
  onClose,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
}: ArtworkLightboxProps) {
  useEffect(() => {
    if (!artwork) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && hasPrev) onPrev();
      if (e.key === "ArrowRight" && hasNext) onNext();
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [artwork, onClose, onPrev, onNext, hasPrev, hasNext]);

  if (!artwork) return null;

  const displayVotes = artwork.votesCount + (isLiked ? 1 : 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={artwork.title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="gallery-surface fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs sm:p-8"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-[0_24px_80px_rgba(0,0,0,0.28)] md:flex-row">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng xem trước"
          className="absolute top-3.5 right-3.5 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#111827] shadow-sm backdrop-blur-xs transition-colors hover:bg-[#F3F4F6]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Image Stage */}
        <div className="relative flex min-h-[300px] flex-1 items-center justify-center bg-[#F9FAFB] p-4 sm:min-h-[460px] sm:p-8">
          <div className="relative h-[320px] w-full max-w-[540px] sm:h-[480px]">
            <Image
              src={artwork.imageUrl}
              alt={artwork.title}
              fill
              sizes="(max-width: 768px) 92vw, 600px"
              className="rounded-lg object-contain"
              priority
            />
          </div>

          {hasPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label="Tác phẩm trước"
              className="absolute top-1/2 left-3 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#111827] shadow-sm transition-transform hover:scale-105 hover:bg-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}

          {hasNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label="Tác phẩm tiếp theo"
              className="absolute top-1/2 right-3 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#111827] shadow-sm transition-transform hover:scale-105 hover:bg-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Details Panel */}
        <div className="flex w-full shrink-0 flex-col justify-between border-t border-[#F3F4F6] bg-white p-6 md:w-[320px] md:border-t-0 md:border-l">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 pr-8">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] px-2.5 py-1 text-[11.5px] font-medium text-[#111827]">
                <Sparkles className="h-3 w-3 text-[#E11D48]" />
                {artwork.category}
              </span>
              <span className="text-[11.5px] text-[#9CA3AF]">
                {artwork.dateLabel}
              </span>
            </div>

            <div>
              <h3 className="text-[20px] font-bold leading-snug tracking-[-0.02em] text-[#111827]">
                {artwork.title}
              </h3>
              <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#6B7280]">
                {artwork.description}
              </p>
            </div>

            <div className="space-y-2.5 rounded-xl bg-[#F9FAFB] p-3.5 text-[13px]">
              <div className="flex items-center gap-2.5 text-[#111827]">
                <UserRound className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                <span className="font-medium">{artwork.studentName}</span>
                {artwork.studentClass && (
                  <span className="text-[12px] text-[#9CA3AF]">
                    • {artwork.studentClass}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5 text-[#6B7280]">
                <MapPin className="h-4 w-4 shrink-0 text-[#9CA3AF]" />
                <span>{artwork.location}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-[#F3F4F6] pt-4">
            <div className="flex items-center gap-1.5 text-[13px] text-[#9CA3AF]">
              <Eye className="h-4 w-4" />
              <span>{artwork.viewsCount.toLocaleString("vi-VN")} lượt xem</span>
            </div>

            <button
              type="button"
              onClick={() => onToggleLike(artwork.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium transition-colors ${
                isLiked
                  ? "bg-[#E11D48] text-white"
                  : "bg-[#F3F4F6] text-[#111827] hover:bg-[#E5E7EB]"
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${isLiked ? "fill-current" : ""}`}
              />
              <span>{displayVotes}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
