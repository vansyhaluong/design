"use client";

import Link from "next/link";
import { ProjectOverview } from "@/components/shared/ProjectOverview";
import { ArtworkFormatBadge, VoteScopeNote, voteLabel, votePhase } from "@/components/shared/ArtworkVote";

import { CollectionFrame } from "@/components/shared/CollectionFrame";
import { DownloadImage } from "@/components/shared/DownloadImage";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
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
  const detailLink = (
    <Link
      href={`/artwork/${encodeURIComponent(artwork.slug)}`}
      prefetch={false}
      className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#f3f3f6] px-3 text-[13px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#e8e7ee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89]"
    >
      Xem chi tiết
      <ArrowRight aria-hidden className="size-4 text-[#ea4c89]" />
    </Link>
  );
  const durationLabel = formatVideoDuration(artwork.youtubeDurationSec);
  const watchOnYouTubeUrl =
    artwork.youtubeUrl ||
    (artwork.youtubeVideoId
      ? `https://www.youtube.com/watch?v=${artwork.youtubeVideoId}`
      : null);

  // =========================================================================
  // VIDEO MODE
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
        className="gallery-controls gallery-surface fixed inset-0 z-50 flex items-center justify-center bg-black/48 p-2.5 backdrop-blur-xs sm:p-4 md:p-6"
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

        {/* Reserve the header and keep the full 16:9 player visible in landscape. */}
        <div className="relative flex max-h-[92dvh] w-full max-w-[min(832px,calc((92dvh_-_84px)*16/9))] flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_24px_80px_rgba(13,12,34,0.24)] ring-1 ring-[#e7e7e9]">
          {/* Compact Header: Title + Nav & Close */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#e7e7e9] px-3 py-2.5 sm:gap-3 sm:px-5">
            <h2
              id="lightbox-artwork-title"
              className="max-h-[25dvh] min-w-0 flex-1 overflow-y-auto wrap-anywhere text-left text-[16px] font-bold leading-[1.3] tracking-[-0.02em] text-[#0d0c22] sm:text-[18px] landscape:[@media(max-height:600px)]:max-h-[3lh] landscape:[@media(max-height:600px)]:text-[14px]"
            >
              {artwork.title}
            </h2>

            <div className="flex shrink-0 items-center gap-1.5">
              {/* Short landscape screens fit the player but not the author row. */}
              <div className="hidden landscape:[@media(max-height:600px)]:flex">
                {detailLink}
              </div>
              {hasPrev && (
                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Tác phẩm trước"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors duration-150 hover:bg-[#e8e7ee] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] xl:hidden"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}
              {hasNext && (
                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Tác phẩm tiếp theo"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors duration-150 hover:bg-[#e8e7ee] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] xl:hidden"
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
          <div className="min-w-0 flex-1 overflow-y-auto overscroll-y-contain">
            {/* Full-Bleed 16:9 Video Player */}
            <div className="relative aspect-video w-full overflow-hidden bg-[#f3f3f6]">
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

            {/* Compact Info & Actions Below Player */}
            <div className="min-w-0 px-3.5 py-3 sm:px-5">
              {/* Author Row + Action Pills */}
              <div className="flex min-w-0 flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-3">
                {/* Author Avatar + Name & Subline + Detail Link */}
                <div className="flex min-w-0 items-center justify-between gap-2 md:justify-start md:gap-2.5">
                  <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                    <div
                      aria-hidden="true"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3f3f6] text-[12px] font-bold text-[#0d0c22] ring-1 ring-black/[0.06] sm:h-9 sm:w-9 sm:text-[12.5px]"
                    >
                      {authorInitials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold leading-tight text-[#0d0c22]">
                        {artwork.studentName}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] leading-tight text-[#6e6d7a]">
                        {artwork.studentClass && (
                          <span className="break-words">{artwork.studentClass}</span>
                        )}
                        {artwork.studentClass && (
                          <span
                            aria-hidden="true"
                            className="h-3 w-px shrink-0 bg-[#d5d3dc]"
                          />
                        )}
                        <span className="break-words">{artwork.category}</span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 landscape:[@media(max-height:600px)]:hidden">
                    {detailLink}
                  </div>
                </div>

                {/* Action Pills: Vote + Watch on YouTube */}
                <div className="flex w-full flex-wrap items-center gap-2 md:w-auto md:justify-end">
                  <button
                    type="button"
                    disabled={isVoteClosed || isVoting}
                    onClick={() => onToggleLike(artwork.id)}
                    aria-pressed={isLiked}
                    className={`inline-flex min-h-10 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-3 py-1.5 text-center text-[13.5px] font-semibold leading-tight tabular-nums transition-[background-color,color,transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:transform-none sm:min-h-9 sm:px-4 md:flex-initial ${
                      isVoteClosed
                        ? "cursor-not-allowed bg-[#f3f3f6] text-[#6e6d7a]"
                        : isLiked
                          ? "cursor-pointer bg-[#be2860] text-white hover:bg-[#a62154] active:scale-[0.98]"
                          : "cursor-pointer bg-[#0d0c22] text-white hover:bg-[#3a3546] active:scale-[0.98]"
                    } disabled:opacity-75`}
                  >
                    <span className="inline-flex min-w-0 items-center justify-center gap-1.5">
                      {isVoting ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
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
                      <span className="min-w-0 break-words">
                        {voteLabel(artwork, isLiked, eventPhase)}
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-2">
                      <span
                        className={`h-3.5 w-px shrink-0 ${
                          isVoteClosed ? "bg-[#d5d3dc]" : "bg-white/25"
                        }`}
                      />
                      <span>{displayVotes}</span>
                    </span>
                  </button>

                  {watchOnYouTubeUrl && (
                    <a
                      href={watchOnYouTubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#f3f3f6] px-3.5 text-[13px] font-semibold text-[#0d0c22] transition-colors duration-150 hover:bg-[#e8e7ee] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] sm:min-h-9"
                    >
                      <span>YouTube</span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#6e6d7a]" />
                    </a>
                  )}
                </div>
              </div>

              {voteErrorMsg && (
                <p className="mt-2.5 rounded-xl bg-[#fdedf3] px-3 py-1.5 text-[13px] font-medium text-[#922955]">
                  {voteErrorMsg}
                </p>
              )}

              {/* Compact Flat Metadata & Description */}
              <div className="mt-2.5 border-t border-[#e7e7e9] pt-2.5">
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12.5px] font-medium text-[#524b63]">
                  {artwork.eventName && (
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[#0d0c22]">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#ea4c89]" />
                      <span className="break-words">{artwork.eventName}</span>
                    </span>
                  )}
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6e6d7a]" />
                    <span className="break-words">
                      {artwork.location}
                      {artwork.exhibitCode ? ` (${artwork.exhibitCode})` : ""}
                    </span>
                  </span>
                  {isPlayingVideo && durationLabel && (
                    <span className="inline-flex items-center gap-1.5 tabular-nums text-[#0d0c22]">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[#6e6d7a]" />
                      <span>{durationLabel}</span>
                    </span>
                  )}
                  {isLiked && !isVoteClosed && (
                    <span className="font-semibold text-[#ea4c89]">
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
                  <p className="mt-1.5 wrap-anywhere text-[13px] leading-[1.55] text-[#3a3546]">
                    {artwork.description}
                  </p>
                )}
              </div>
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
        <p className="rounded-lg bg-[#fdedf3] px-3 py-1.5 text-[12.5px] font-medium text-[#922955]">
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
      className={`flex min-h-10 w-full items-center justify-center gap-2 rounded-full px-3 py-2 text-[14px] font-semibold leading-tight tabular-nums transition-[background-color,color,transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89] motion-reduce:transition-none motion-reduce:transform-none sm:min-h-11 sm:px-5 ${
        isVoteClosed
          ? "cursor-not-allowed bg-[#f3f3f6] text-[#6e6d7a]"
          : isLiked
            ? "cursor-pointer bg-[#be2860] text-white hover:bg-[#a62154] active:scale-[0.98]"
            : "cursor-pointer bg-[#0d0c22] text-white hover:bg-[#3a3546] active:scale-[0.98]"
      } disabled:opacity-75`}
    >
      <span className="inline-flex min-w-0 items-center justify-center gap-2">
        {isVoting ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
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
        <span className="min-w-0 break-words">
          {voteLabel(artwork, isLiked, eventPhase)}
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-2">
        <span
          className={`h-3.5 w-px shrink-0 ${
            isVoteClosed ? "bg-[#d5d3dc]" : "bg-white/25"
          }`}
        />
        <span>{displayVotes}</span>
      </span>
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
      className="gallery-controls gallery-surface fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2.5 backdrop-blur-xs sm:p-5 md:p-6"
    >
      <div
        className={`relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_24px_80px_rgba(0,0,0,0.28)] ring-1 ring-[#e7e7e9] md:grid md:grid-rows-[auto_minmax(0,1fr)_auto] ${
          artwork.project?.kind === "APP"
            ? "max-w-[752px] md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_320px]"
            : artwork.project?.kind === "WEBSITE"
              ? "max-w-5xl md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_328px]"
              : "max-w-[860px] md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_328px]"
        }`}
      >
        {/* Header: Pinned top bar on mobile; anchored above info panel on desktop */}
        <div className="flex shrink-0 items-center justify-between gap-1.5 border-b border-[#e7e7e9] bg-white px-2.5 py-2 sm:gap-2 sm:px-4 md:col-start-2 md:row-start-1 md:border-l md:px-4 md:py-2.5 lg:px-5">
          {detailLink}

          <div className="flex shrink-0 items-center gap-1.5">
            {(hasMultipleImages || hasPrev) && (
              <button
                type="button"
                onClick={() => move(-1)}
                aria-label={hasMultipleImages ? "Ảnh trước" : "Tác phẩm trước"}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors hover:bg-[#e8e7ee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89] md:hidden"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            {(hasMultipleImages || hasNext) && (
              <button
                type="button"
                onClick={() => move(1)}
                aria-label={hasMultipleImages ? "Ảnh tiếp theo" : "Tác phẩm tiếp theo"}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors hover:bg-[#e8e7ee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89] md:hidden"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Đóng xem trước"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors duration-150 hover:bg-[#e8e7ee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Single Scroll Region on Mobile; dissolves into CSS grid cells on desktop */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain md:contents">
          {/* Image Stage */}
          <div className="relative flex min-w-0 shrink-0 justify-center border-b border-[#e7e7e9] bg-[#faf9fb] p-3 text-[#0d0c22] sm:p-4 md:col-start-1 md:row-start-1 md:row-span-3 md:min-h-0 md:overflow-y-auto md:overscroll-y-contain md:border-b-0 md:p-4">
            <div className="my-auto flex w-full min-w-0 flex-col">
              <CollectionFrame
                label={artwork.project ? "Ảnh giao diện" : undefined}
                images={collectionImages}
                index={imageIndex}
                onSelect={index => setImageCursor({ artworkId: artwork.id, index })}
              >
                <div
                  className={`download-stage relative w-full ${
                    artwork.project?.kind === "APP"
                      ? hasMultipleImages
                        ? "h-[min(46dvh,340px)] sm:h-[min(50dvh,380px)] md:h-[min(56dvh,450px)]"
                        : "h-[min(56dvh,420px)] sm:h-[min(60dvh,460px)] md:h-[min(66dvh,560px)]"
                      : artwork.project?.kind === "WEBSITE"
                        ? hasMultipleImages
                          ? "h-[230px] sm:h-[300px] md:h-[min(48dvh,390px)]"
                          : "h-[240px] sm:h-[320px] md:h-[min(54dvh,440px)]"
                        : hasMultipleImages
                          ? "h-[240px] sm:h-[320px] md:h-[min(52dvh,420px)]"
                          : "h-[260px] sm:h-[360px] md:h-[min(64dvh,520px)]"
                  }`}
                >
                  <Image
                    src={activeImage?.imageUrl || artwork.imageUrl}
                    alt={activeImage?.title || artwork.title}
                    fill
                    sizes={
                      artwork.project?.kind === "APP"
                        ? "(max-width: 768px) 92vw, 432px"
                        : artwork.project?.kind === "WEBSITE"
                          ? "(max-width: 768px) 92vw, 696px"
                          : "(max-width: 768px) 92vw, 532px"
                    }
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
                className="hidden md:flex absolute top-1/2 left-2.5 h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#0d0c22] shadow-sm ring-1 ring-[#e7e7e9] backdrop-blur-xs transition-[background-color,transform] duration-150 hover:scale-105 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89] motion-reduce:transition-none"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}

            {(hasMultipleImages || hasNext) && (
              <button
                type="button"
                onClick={() => move(1)}
                aria-label={hasMultipleImages ? "Ảnh tiếp theo" : "Tác phẩm tiếp theo"}
                className="hidden md:flex absolute top-1/2 right-2.5 h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[#0d0c22] shadow-sm ring-1 ring-[#e7e7e9] backdrop-blur-xs transition-[background-color,transform] duration-150 hover:scale-105 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89] motion-reduce:transition-none"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Details Panel */}
          <div className="min-w-0 space-y-3.5 border-[#e7e7e9] bg-white px-3.5 py-3.5 sm:px-5 sm:py-4 md:col-start-2 md:row-start-2 md:min-h-0 md:overflow-y-auto md:overscroll-y-contain md:border-l md:px-4 md:py-3.5 lg:px-5">
            <div className="min-w-0">
              <ArtworkFormatBadge artwork={artwork} />
              <h2
                id="lightbox-artwork-title"
                className="not-first:mt-1.5 wrap-anywhere text-[18px] font-bold leading-snug tracking-[-0.02em] text-[#0d0c22] sm:text-[19px]"
              >
                {artwork.title}
              </h2>
              {artwork.description && (
                <p className="mt-1.5 wrap-anywhere text-[13.5px] leading-relaxed text-[#6e6d7a]">
                  {artwork.description}
                </p>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-[#e7e7e9] bg-[#f3f3f6]/60 p-3 text-[12.5px]">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-[#e7e7e9] pb-2">
                <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold text-[#0d0c22] ring-1 ring-[#e7e7e9]">
                  <Sparkles className="h-3 w-3 shrink-0 text-[#ea4c89]" />
                  <span className="break-words">{artwork.category}</span>
                </span>
                <span className="text-[12px] text-[#6e6d7a]">
                  {artwork.dateLabel}
                </span>
              </div>

              <div className="flex items-start gap-2 text-[#0d0c22]">
                <UserRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6e6d7a]" />
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="break-words font-medium">
                    {artwork.studentName}{!!artwork.project?.teammates.length && " · Đại diện"}
                  </span>
                  {artwork.studentClass && (
                    <>
                      <span
                        aria-hidden="true"
                        className="h-3 w-px shrink-0 bg-[#d5d3dc]"
                      />
                      <span className="text-[12px] text-[#6e6d7a]">
                        {artwork.studentClass}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <ProjectOverview project={artwork.project} />

              {artwork.eventName && (
                <div className="flex items-start gap-2 text-[#524b63]">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ea4c89]" />
                  <span className="min-w-0 break-words font-medium">
                    {artwork.eventName}
                  </span>
                </div>
              )}

              <div className="flex items-start gap-2 text-[#6e6d7a]">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6e6d7a]" />
                <span className="min-w-0 break-words">
                  {artwork.location}
                  {artwork.exhibitCode ? ` (${artwork.exhibitCode})` : ""}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer: Pinned bottom bar on mobile; anchored below info panel on desktop */}
        <div className="shrink-0 space-y-2 border-t border-[#e7e7e9] bg-white px-3.5 py-2.5 sm:px-5 sm:py-3 md:col-start-2 md:row-start-3 md:border-l md:px-4 md:py-3 lg:px-5">
          {voteStatusLine}
          {voteActionButton}
          <VoteScopeNote artwork={artwork} />
        </div>
      </div>
    </div>
  );
}
