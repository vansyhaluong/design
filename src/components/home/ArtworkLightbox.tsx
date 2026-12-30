"use client";

import Link from "next/link";
import { ProjectOverview } from "@/components/shared/ProjectOverview";
import { ArtworkFormatBadge, VoteScopeNote, voteLabel, votePhase } from "@/components/shared/ArtworkVote";

import { CollectionFrame } from "@/components/shared/CollectionFrame";
import { DownloadImage } from "@/components/shared/DownloadImage";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  Heart,
  Loader2,
  MapPin,
  Play,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { formatVideoDuration } from "@/lib/youtube";
import { useClientNow } from "@/hooks/useClientNow";
import type { GalleryArtwork } from "@/lib/gallery-data";

function getAuthorInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface ArtworkLightboxProps {
  artwork: GalleryArtwork | null;
  initialImageIndex?: number;
  isLiked: boolean;
  displayVotesOverride?: number;
  isVoting?: boolean;
  voteErrorMsg?: string | null;
  onToggleLike: (id: string) => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
}

export function ArtworkLightbox({
  artwork,
  initialImageIndex = 0,
  isLiked,
  displayVotesOverride,
  isVoting = false,
  voteErrorMsg = null,
  onToggleLike,
  onClose,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
}: ArtworkLightboxProps) {
  const clientNowMs = useClientNow(15000);
  const [playback, setPlayback] = useState({
    artworkId: artwork?.id ?? null,
    playing: false,
  });
  const [imageCursor, setImageCursor] = useState({
    artworkId: artwork?.id ?? null,
    index: initialImageIndex,
  });
  if ((artwork?.id ?? null) !== playback.artworkId) {
    setPlayback({ artworkId: artwork?.id ?? null, playing: false });
  }
  if ((artwork?.id ?? null) !== imageCursor.artworkId) {
    setImageCursor({ artworkId: artwork?.id ?? null, index: initialImageIndex });
  }
  const isPlayingVideo =
    playback.artworkId === (artwork?.id ?? null) && playback.playing;
  const imageIndex =
    imageCursor.artworkId === (artwork?.id ?? null) ? imageCursor.index : 0;
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const isVideo = Boolean(
    artwork && artwork.mediaType === "VIDEO" && artwork.youtubeVideoId
  );
  const collectionImages =
    artwork?.images && artwork.images.length > 0
      ? artwork.images
      : artwork
        ? [{ imageUrl: artwork.imageUrl, thumbUrl: artwork.imageUrl }]
        : [];
  const activeImage =
    collectionImages[Math.min(imageIndex, Math.max(collectionImages.length - 1, 0))] ??
    null;

  const imageCount = isVideo ? 0 : collectionImages.length;
  const hasMultipleImages = imageCount > 1;
  const move = useCallback((step: -1 | 1) => {
    if (hasMultipleImages) {
      setImageCursor(cursor => ({
        ...cursor,
        index: (cursor.index + step + imageCount) % imageCount,
      }));
    } else if (step < 0 && hasPrev) onPrev();
    else if (step > 0 && hasNext) onNext();
  }, [hasMultipleImages, imageCount, hasPrev, hasNext, onPrev, onNext]);

  // Warm preconnect to youtube-nocookie when video modal opens
  useEffect(() => {
    if (!isVideo || typeof document === "undefined") return;
    const href = "https://www.youtube-nocookie.com";
    if (document.querySelector(`link[rel="preconnect"][href="${href}"]`)) {
      return;
    }
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = href;
    document.head.appendChild(link);
  }, [isVideo]);

  // Focus lifecycle, scroll lock, and keyboard navigation
  useEffect(() => {
    if (!artwork) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const raf = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    function handleKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        move(e.key === "ArrowRight" ? 1 : -1);
      }
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [artwork, onClose, move]);

  if (!artwork) return null;

  const displayVotes =
    typeof displayVotesOverride === "number"
      ? displayVotesOverride
      : artwork.votesCount;

  const eventPhase = votePhase(artwork, clientNowMs);

  const isVoteClosed = eventPhase !== "ACTIVE";
  const durationLabel = formatVideoDuration(artwork.youtubeDurationSec);
  const watchOnYouTubeUrl =
    artwork.youtubeUrl ||
    (artwork.youtubeVideoId
      ? `https://www.youtube.com/watch?v=${artwork.youtubeVideoId}`
      : null);

  // =========================================================================
  // VIDEO MODE — YOUTUBE-STYLE SINGLE WATCH CARD (UNIFIED LIGHT THEME)
  // =========================================================================
  if (isVideo && artwork.youtubeVideoId) {
    const embedSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
      artwork.youtubeVideoId
    )}?autoplay=1&rel=0&playsinline=1&iv_load_policy=3`;
    const authorInitials = getAuthorInitials(artwork.studentName);

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lightbox-artwork-title"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="gallery-controls gallery-surface fixed inset-0 z-50 flex items-center justify-center bg-black/48 p-2.5 backdrop-blur-xs sm:p-5 md:p-7"
      >
        {/* External Desktop Prev / Next Arrows */}
        {hasPrev && (
          <button
            type="button"
            onClick={onPrev}
            aria-label="Tác phẩm trước"
            className="hidden xl:flex fixed left-6 top-1/2 z-30 h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#0d0c22] shadow-[0_8px_24px_rgba(13,12,34,0.16)] transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] motion-reduce:transition-none motion-reduce:transform-none"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        {hasNext && (
          <button
            type="button"
            onClick={onNext}
            aria-label="Tác phẩm tiếp theo"
            className="hidden xl:flex fixed right-6 top-1/2 z-30 h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#0d0c22] shadow-[0_8px_24px_rgba(13,12,34,0.16)] transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] motion-reduce:transition-none motion-reduce:transform-none"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}

        {/* Unified Light YouTube Watch Card */}
        <div className="relative flex max-h-[92dvh] w-full max-w-[880px] flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_24px_80px_rgba(13,12,34,0.24)]">
          {/* Top Minimal Bar: Category + Compact Nav & Close */}
          <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-3.5 pb-2.5 sm:px-6 sm:pt-4 sm:pb-3">
            <span className="truncate text-[13px] font-semibold text-[#6e6d7a]">
              {artwork.category}
            </span>

            <div className="flex shrink-0 items-center gap-1.5">
              {hasPrev && (
                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Tác phẩm trước"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors duration-150 hover:bg-[#e8e7ee] xl:hidden"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
              {hasNext && (
                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Tác phẩm tiếp theo"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors duration-150 hover:bg-[#e8e7ee] xl:hidden"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Đóng xem video"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors duration-150 hover:bg-[#e8e7ee] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Watch Body */}
          <div className="min-w-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pb-5 sm:px-6 sm:pb-6">
            {/* 16:9 Rounded Video Player */}
            <div className="relative aspect-video w-full overflow-hidden rounded-[12px] bg-[#f3f3f6] ring-1 ring-black/[0.06]">
              {isPlayingVideo ? (
                <iframe
                  key={artwork.youtubeVideoId}
                  src={embedSrc}
                  title={artwork.title}
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setPlayback({
                      artworkId: artwork.id,
                      playing: true,
                    })
                  }
                  aria-label={`Phát video: ${artwork.title}`}
                  className="group relative block h-full w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ea4c89]"
                >
                  <Image
                    src={artwork.imageUrl}
                    alt={artwork.title}
                    fill
                    priority
                    sizes="(max-width: 920px) 100vw, 840px"
                    className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:transform-none"
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(13,12,34,0.04)_0%,rgba(13,12,34,0.26)_100%)]"
                  />

                  <span className="absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#0d0c22] shadow-[0_12px_32px_rgba(13,12,34,0.28)] transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-108 group-hover:bg-[#ea4c89] group-hover:text-white motion-reduce:transition-none motion-reduce:transform-none sm:h-16 sm:w-16">
                    <Play className="ml-0.5 h-5 w-5 fill-current sm:ml-1 sm:h-6 sm:w-6" />
                  </span>

                  {durationLabel && (
                    <span className="pointer-events-none absolute right-3 bottom-3 rounded-[6px] bg-[#0d0c22]/85 px-2 py-0.5 text-[12px] font-semibold tabular-nums text-white backdrop-blur-xs">
                      {durationLabel}
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* Video Title Directly Below Player (YouTube Watch Hierarchy) */}
            <h2
              id="lightbox-artwork-title"
              className="mt-3 text-[17.5px] font-bold leading-[1.3] tracking-[-0.02em] text-[#0d0c22] sm:mt-3.5 sm:text-[21px]"
            >
              {artwork.title}
            </h2>

            {/* Author Channel Row + Action Pills (YouTube Watch Action Bar) */}
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              {/* Author Avatar + Name & Subline */}
              <div className="flex min-w-0 items-center gap-3">
                <div
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f3f3f6] text-[13px] font-bold text-[#0d0c22] ring-1 ring-black/[0.06]"
                >
                  {authorInitials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold leading-tight text-[#0d0c22]">
                    {artwork.studentName}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12.5px] text-[#6e6d7a]">
                    {artwork.studentClass && <span>{artwork.studentClass}</span>}
                    {artwork.studentClass && (
                      <span
                        aria-hidden="true"
                        className="h-3 w-px bg-[#d5d3dc]"
                      />
                    )}
                    <span className="truncate">{artwork.category}</span>
                  </div>
                </div>
              </div>

              {/* Action Pills: Vote + Watch on YouTube */}
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <button
                  type="button"
                  disabled={isVoteClosed || isVoting}
                  onClick={() => onToggleLike(artwork.id)}
                  aria-pressed={isLiked}
                  className={`inline-flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[13.5px] font-semibold tabular-nums transition-[background-color,color,transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:transform-none sm:flex-initial ${
                    isVoteClosed
                      ? "cursor-not-allowed bg-[#f3f3f6] text-[#6e6d7a]"
                      : isLiked
                        ? "cursor-pointer bg-[#be2860] text-white hover:bg-[#a62154] active:scale-[0.98]"
                        : "cursor-pointer bg-[#0d0c22] text-white hover:bg-[#3a3546] active:scale-[0.98]"
                  } disabled:opacity-75`}
                >
                  {isVoting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Heart
                      className={`h-4 w-4 shrink-0 ${
                        isVoteClosed
                          ? "text-[#6e6d7a]"
                          : isLiked
                            ? "fill-white text-white"
                            : "fill-[#ea4c89] text-[#ea4c89]"
                      }`}
                    />
                  )}
                  <span>
                    {voteLabel(artwork, isLiked, eventPhase)}
                  </span>
                  <span
                    className={`h-3.5 w-px ${
                      isVoteClosed ? "bg-[#d5d3dc]" : "bg-white/25"
                    }`}
                  />
                  <span>{displayVotes}</span>
                </button>

                {watchOnYouTubeUrl && (
                  <a
                    href={watchOnYouTubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#f3f3f6] px-4 text-[13px] font-semibold text-[#0d0c22] transition-colors duration-150 hover:bg-[#e8e7ee] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]"
                  >
                    <span>YouTube</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#6e6d7a]" />
                  </a>
                )}
              </div>
            </div>

            {voteErrorMsg && (
              <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2 text-[13px] font-medium text-rose-700">
                {voteErrorMsg}
              </p>
            )}

            {/* YouTube-Style Soft Description Card */}
            <div className="mt-3.5 rounded-[12px] bg-[#f3f3f6] px-4 py-3.5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] font-semibold text-[#0d0c22]">
                {artwork.eventName && (
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#ea4c89]" />
                    <span>{artwork.eventName}</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#6e6d7a]" />
                  <span>
                    {artwork.location}
                    {artwork.exhibitCode ? ` (${artwork.exhibitCode})` : ""}
                  </span>
                </span>
                {durationLabel && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-[#6e6d7a]" />
                    <span>{durationLabel}</span>
                  </span>
                )}
                {isLiked && !isVoteClosed && (
                  <span className="text-[#ea4c89]">
                    Cảm ơn bạn đã ủng hộ
                  </span>
                )}
                {eventPhase === "ENDED" && (
                  <span className="text-[#6e6d7a]">
                    Sự kiện đã kết thúc bình chọn
                  </span>
                )}
                {eventPhase === "UPCOMING" && (
                  <span className="text-[#524b63]">
                    Sự kiện sắp mở bình chọn
                  </span>
                )}
              </div>

              {artwork.description && (
                <p className="mt-2 text-[13.5px] leading-[1.6] text-[#3a3546]">
                  {artwork.description}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STATIC IMAGE MODE — RESPONSIVE GALLERY SPLIT (MOBILE-OPTIMIZED SHEET)
  // =========================================================================
  const voteStatusLine = (
    <>
      {(artwork.viewsCount > 0 ||
        (isLiked && !isVoteClosed && !artwork.project && !hasMultipleImages) ||
        eventPhase === "ENDED" ||
        eventPhase === "UPCOMING") && (
        <div className="flex items-center justify-between gap-2 text-[12.5px] text-[#6e6d7a]">
          {artwork.viewsCount > 0 ? (
            <div className="flex items-center gap-1.5 tabular-nums">
              <Eye className="h-3.5 w-3.5" />
              <span>
                {artwork.viewsCount.toLocaleString("vi-VN")} lượt xem
              </span>
            </div>
          ) : (
            <span />
          )}
          {isLiked && !isVoteClosed && !artwork.project && !hasMultipleImages && (
            <span className="font-medium text-[#ea4c89]">
              Cảm ơn bạn đã ủng hộ
            </span>
          )}
          {eventPhase === "ENDED" && (
            <span className="inline-flex items-center gap-1 font-medium text-[#6e6d7a]">
              <Clock className="h-3.5 w-3.5" />
              Đã hết hạn
            </span>
          )}
          {eventPhase === "UPCOMING" && (
            <span className="inline-flex items-center gap-1 font-medium text-[#524b63]">
              <Clock className="h-3.5 w-3.5" />
              Sắp mở
            </span>
          )}
        </div>
      )}

      {voteErrorMsg && (
        <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-[12.5px] font-medium text-rose-700">
          {voteErrorMsg}
        </p>
      )}
    </>
  );

  const voteActionButton = (
    <button
      type="button"
      disabled={isVoteClosed || isVoting}
      onClick={() => onToggleLike(artwork.id)}
      aria-pressed={isLiked}
      className={`flex h-11 w-full items-center justify-center gap-2 rounded-full px-3 text-[14px] sm:px-5 font-semibold tabular-nums transition-[background-color,color,transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:transform-none ${
        isVoteClosed
          ? "cursor-not-allowed bg-[#f3f3f6] text-[#6e6d7a]"
          : isLiked
            ? "cursor-pointer bg-[#be2860] text-white hover:bg-[#a62154] active:scale-[0.98]"
            : "cursor-pointer bg-[#0d0c22] text-white hover:bg-[#3a3546] active:scale-[0.98]"
      } disabled:opacity-75`}
    >
      {isVoting ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Heart
          className={`h-4 w-4 shrink-0 ${
            isVoteClosed
              ? "text-[#6e6d7a]"
              : isLiked
                ? "fill-white text-white"
                : "fill-[#ea4c89] text-[#ea4c89]"
          }`}
        />
      )}
      <span>
        {voteLabel(artwork, isLiked, eventPhase)}
      </span>
      <span
        className={`h-3.5 w-px ${
          isVoteClosed ? "bg-[#d5d3dc]" : "bg-white/25"
        }`}
      />
      <span>{displayVotes}</span>
    </button>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-artwork-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="gallery-controls gallery-surface fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2.5 backdrop-blur-xs sm:p-6 md:p-8"
    >
      <div className="relative flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_24px_80px_rgba(0,0,0,0.28)] md:flex-row">
        {/* Mobile Pinned Top Bar (Category + Prev/Next + Close — Never overlaps image) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#e7e7e9] bg-white px-4 py-2.5 md:hidden">
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate rounded-full bg-[#f3f3f6] px-2.5 py-1 text-[12px] font-semibold text-[#0d0c22]">
            <Sparkles className="h-3 w-3 shrink-0 text-[#ea4c89]" />
            <span className="truncate">{artwork.category}</span>
          </span>

          <div className="flex shrink-0 items-center gap-1.5">
            {(hasMultipleImages || hasPrev) && (
              <button
                type="button"
                onClick={() => move(-1)}
                aria-label={hasMultipleImages ? "Ảnh trước" : "Tác phẩm trước"}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors hover:bg-[#e8e7ee]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            {(hasMultipleImages || hasNext) && (
              <button
                type="button"
                onClick={() => move(1)}
                aria-label={hasMultipleImages ? "Ảnh tiếp theo" : "Tác phẩm tiếp theo"}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors hover:bg-[#e8e7ee]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng xem trước"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors hover:bg-[#e8e7ee]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Đóng xem trước"
          className="hidden md:flex absolute top-3.5 right-3.5 z-20 h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#0d0c22] shadow-sm backdrop-blur-xs transition-colors duration-150 hover:bg-[#f3f3f6]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Scrollable Content Region on Mobile; 2-Column Split on Desktop */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-y-contain md:flex-row md:overflow-hidden">
          {/* Image Stage */}
          <div className="relative flex shrink-0 items-center justify-center bg-[#faf9fb] p-3.5 sm:p-6 min-w-0 md:flex-1 md:overflow-y-auto md:p-8">
            <div className="my-auto flex min-w-0 w-full max-w-[540px] flex-col">
            <CollectionFrame label={artwork.project ? "Ảnh giao diện" : undefined} images={collectionImages} index={imageIndex}
                onSelect={index => setImageCursor({ artworkId: artwork.id, index })}>
                <div className="download-stage relative h-[250px] w-full sm:h-[340px] md:h-[min(48dvh,480px)]">
              <Image
                src={activeImage?.imageUrl || artwork.imageUrl}
                alt={activeImage?.title || artwork.title}
                fill
                sizes="(max-width: 768px) 92vw, 600px"
                className="rounded-lg object-contain"
                priority
              />
              <DownloadImage artwork={artwork} index={imageIndex} />
            </div>
            </CollectionFrame>
            </div>

            {(hasMultipleImages || hasPrev) && (
              <button
                type="button"
                onClick={() => move(-1)}
                aria-label={hasMultipleImages ? "Ảnh trước" : "Tác phẩm trước"}
                className="hidden md:flex absolute top-1/2 left-3 -translate-y-1/2 h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#0d0c22] shadow-sm transition-[background-color,transform] duration-150 hover:scale-105 hover:bg-white motion-reduce:transition-none"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}

            {(hasMultipleImages || hasNext) && (
              <button
                type="button"
                onClick={() => move(1)}
                aria-label={hasMultipleImages ? "Ảnh tiếp theo" : "Tác phẩm tiếp theo"}
                className="hidden md:flex absolute top-1/2 right-3 -translate-y-1/2 h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#0d0c22] shadow-sm transition-[background-color,transform] duration-150 hover:scale-105 hover:bg-white motion-reduce:transition-none"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Details Panel */}
          <div className="flex w-full flex-col justify-between bg-white md:w-[350px] md:shrink-0 md:border-l md:border-[#f3f3f6]">
            <div className="space-y-4 p-4 sm:p-6 md:flex-1 md:space-y-5 md:overflow-y-auto md:overscroll-y-contain">
              {/* Desktop Category & Date Row */}
              <div className="hidden flex-wrap items-center gap-2 pr-8 md:flex">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#f3f3f6] px-2.5 py-1 text-[13px] font-medium text-[#0d0c22]">
                  <Sparkles className="h-3 w-3 text-[#ea4c89]" />
                  {artwork.category}
                </span>
                <span className="text-[13px] text-[#6e6d7a]">
                  {artwork.dateLabel}
                </span>
              </div>

              <div>
                <ArtworkFormatBadge artwork={artwork} />
                <h2
                  id="lightbox-artwork-title"
                  className="not-first:mt-2 text-[18px] font-bold leading-snug tracking-[-0.02em] text-[#0d0c22] sm:text-[20px]"
                >
                  {artwork.title}
                </h2>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#6e6d7a] sm:mt-2.5 sm:text-[14px]">
                  {artwork.description}
                </p>
              </div>

              <div className="space-y-2.5 rounded-xl bg-[#faf9fb] p-3.5 text-[13px]">
                <div className="flex items-center gap-2 text-[#0d0c22]">
                  <UserRound className="h-4 w-4 shrink-0 text-[#6e6d7a]" />
                  <span className="truncate font-medium">
                    {artwork.studentName}{!!artwork.project?.teammates.length && " · Đại diện"}
                  </span>
                  {artwork.studentClass && (
                    <>
                      <span
                        aria-hidden="true"
                        className="h-3 w-px shrink-0 bg-[#d5d3dc]"
                      />
                      <span className="shrink-0 text-[12.5px] text-[#6e6d7a]">
                        {artwork.studentClass}
                      </span>
                    </>
                  )}
                </div>

                <ProjectOverview project={artwork.project} />
                {artwork.project && <Link href={`/artwork/${encodeURIComponent(artwork.slug)}`}
                  className="inline-flex min-h-9 items-center gap-1 font-medium text-[#524b63] underline underline-offset-4">
                  Xem chi tiết dự án
                </Link>}
                {artwork.eventName && (
                  <div className="flex items-center gap-2 text-[#524b63]">
                    <Clock className="h-4 w-4 shrink-0 text-[#ea4c89]" />
                    <span className="truncate font-medium">
                      {artwork.eventName}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2 text-[#6e6d7a]">
                  <MapPin className="h-4 w-4 shrink-0 text-[#6e6d7a]" />
                  <span className="truncate">
                    {artwork.location}
                    {artwork.exhibitCode ? ` (${artwork.exhibitCode})` : ""}
                  </span>
                </div>
              </div>
            </div>

            {/* Desktop Anchored Vote Footer */}
            <div className="hidden shrink-0 space-y-2.5 border-t border-[#e7e7e9] bg-white px-6 py-4 md:block">
              {voteStatusLine}
              {voteActionButton}
              <VoteScopeNote artwork={artwork} />
            </div>
          </div>
        </div>

        {/* Mobile Pinned Bottom Vote Bar — Always reachable, never clipped */}
        <div className="shrink-0 space-y-2 border-t border-[#e7e7e9] bg-white px-4 py-3 md:hidden">
          {voteStatusLine}
          {voteActionButton}
          <VoteScopeNote artwork={artwork} />
        </div>
      </div>
    </div>
  );
}
