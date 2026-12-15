"use client";

import { CollectionFrame } from "@/components/shared/CollectionFrame";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  ExternalLink,
  Heart,
  Loader2,
  MapPin,
  Maximize2,
  Play,
  Share2,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { getEventPhase } from "@/lib/events";
import { formatVideoDuration } from "@/lib/youtube";
import { useClientNow } from "@/hooks/useClientNow";
import { useArtworkVoting } from "@/hooks/useArtworkVoting";
import type { GalleryArtwork } from "@/lib/gallery-data";

interface ArtworkDetailViewProps {
  artwork: GalleryArtwork;
  relatedArtworks: GalleryArtwork[];
  rankedArtworks: GalleryArtwork[];
  currentRank: number | null;
  totalInRanking: number;
  profileSlot: ReactNode;
}

function getAuthorInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ArtworkDetailView({
  artwork,
  relatedArtworks,
  rankedArtworks,
  currentRank,
  totalInRanking,
  profileSlot,
}: ArtworkDetailViewProps) {
  const clientNowMs = useClientNow();
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const [isFullImageOpen, setIsFullImageOpen] = useState(false);
  const [imageCursor, setImageCursor] = useState({
    artworkId: artwork.id,
    index: 0,
  });
  if (imageCursor.artworkId !== artwork.id) {
    setImageCursor({ artworkId: artwork.id, index: 0 });
  }
  const imageIndex = imageCursor.artworkId === artwork.id ? imageCursor.index : 0;
  const [isRankingOpen, setIsRankingOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const votingPool = useMemo(() => {
    const map = new Map<string, GalleryArtwork>();
    for (const item of [artwork, ...relatedArtworks, ...rankedArtworks]) {
      map.set(item.id, item);
    }
    return Array.from(map.values());
  }, [artwork, relatedArtworks, rankedArtworks]);

  const { likedIds, votingIds, voteErrorMsg, getDisplayVotes, toggleVote } =
    useArtworkVoting(votingPool);

  const liveTopTen = useMemo(() => {
    return [...rankedArtworks]
      .map((item) => ({
        artwork: item,
        votes: getDisplayVotes(item),
        isLiked: Boolean(likedIds[item.id]),
      }))
      .sort((a, b) => b.votes - a.votes)
      .slice(0, 10)
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
  }, [rankedArtworks, likedIds, getDisplayVotes]);

  const isCurrentInTopTen = liveTopTen.some(
    (entry) => entry.artwork.id === artwork.id
  );

  // Escape & body scroll lock for ranking drawer / fullscreen image
  useEffect(() => {
    if (!isRankingOpen && !isFullImageOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsRankingOpen(false);
        setIsFullImageOpen(false);
      }
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isRankingOpen, isFullImageOpen]);

  const isLiked = Boolean(likedIds[artwork.id]);
  const isVoting = Boolean(votingIds[artwork.id]);
  const displayVotes = getDisplayVotes(artwork);

  const eventPhase =
    artwork.eventStartsAt && artwork.eventEndsAt
      ? getEventPhase(artwork.eventStartsAt, artwork.eventEndsAt, clientNowMs)
      : "ACTIVE";

  const isVoteClosed = eventPhase !== "ACTIVE";
  const isVideo = Boolean(
    artwork.mediaType === "VIDEO" && artwork.youtubeVideoId
  );
  const collectionImages =
    artwork.images && artwork.images.length > 0
      ? artwork.images
      : [{ imageUrl: artwork.imageUrl, thumbUrl: artwork.imageUrl }];
  const activeImage =
    collectionImages[Math.min(imageIndex, collectionImages.length - 1)] ??
    collectionImages[0];

  const durationLabel = formatVideoDuration(artwork.youtubeDurationSec);
  const watchOnYouTubeUrl =
    artwork.youtubeUrl ||
    (artwork.youtubeVideoId
      ? `https://www.youtube.com/watch?v=${artwork.youtubeVideoId}`
      : null);
  const authorInitials = getAuthorInitials(artwork.studentName);

  const embedSrc = artwork.youtubeVideoId
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
        artwork.youtubeVideoId
      )}?autoplay=1&rel=0&playsinline=1&iv_load_policy=3`
    : null;

  async function handleShare() {
    if (typeof window === "undefined") return;
    const shareUrl = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({
          title: artwork.title,
          text: `${artwork.title} — ${artwork.studentName}`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy if user dismissed native share sheet
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div className="gallery-surface min-h-screen bg-white text-[#0d0c22]">
      {/* Sticky Minimal Gallery Header */}
      <header className="sticky top-0 z-40 border-b border-[#e7e7e9] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Link
              href="/"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#f3f3f6] px-3.5 text-[13px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#e8e7ee]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Triển lãm</span>
            </Link>

            <span
              aria-hidden="true"
              className="hidden h-4 w-px bg-[#e7e7e9] md:block"
            />

            <Link
              href="/"
              className="hidden min-w-0 items-center gap-2 transition-opacity hover:opacity-80 md:inline-flex"
            >
              <Image
                src="/images/logo-fit-tdc.png"
                alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
                width={28}
                height={28}
                className="h-7 w-7 shrink-0 object-contain"
              />
              <span className="brand-title truncate text-[18px] font-bold leading-none text-[#0d0c22]">
                Trường Cao Đẳng Công Nghệ Thủ Đức
              </span>
            </Link>
          </div>

          <div className="shrink-0">{profileSlot}</div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1200px] px-4 pt-5 pb-16 sm:px-6 sm:pt-8 lg:px-8 lg:pt-10">
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* Left Column: Primary Artwork Media Stage */}
          <div className={isVideo ? "lg:col-span-8" : "lg:col-span-7"}>
            {isVideo && embedSrc ? (
              <div className="overflow-hidden rounded-[18px] bg-[#faf9fb] p-3 ring-1 ring-black/[0.06] sm:p-4">
                <div className="relative aspect-video w-full overflow-hidden rounded-[12px] bg-[#ecebf0]">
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
                      onClick={() => setIsPlayingVideo(true)}
                      aria-label={`Phát video: ${artwork.title}`}
                      className="group relative block h-full w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ea4c89]"
                    >
                      <Image
                        src={artwork.imageUrl}
                        alt={artwork.title}
                        fill
                        priority
                        sizes="(max-width: 1024px) 100vw, 760px"
                        className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:transform-none"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(13,12,34,0.04)_0%,rgba(13,12,34,0.28)_100%)]"
                      />
                      <span className="absolute top-1/2 left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#0d0c22] shadow-[0_12px_32px_rgba(13,12,34,0.28)] transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-108 group-hover:bg-[#ea4c89] group-hover:text-white motion-reduce:transition-none motion-reduce:transform-none">
                        <Play className="ml-1 h-6 w-6 fill-current" />
                      </span>
                      {durationLabel && (
                        <span className="pointer-events-none absolute right-3 bottom-3 rounded-[6px] bg-[#0d0c22]/85 px-2 py-0.5 text-[12px] font-semibold tabular-nums text-white backdrop-blur-xs">
                          {durationLabel}
                        </span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-[20px] bg-[#faf9fb] p-4 ring-1 ring-black/[0.05] sm:p-7">
                <CollectionFrame images={collectionImages} index={imageIndex}
                onSelect={index => setImageCursor({ artworkId: artwork.id, index })}>
                <div className="group relative">
                <button
                  type="button"
                  onClick={() => setIsFullImageOpen(true)}
                  aria-label="Phóng to toàn màn hình tác phẩm"
                  className="relative block aspect-[4/5] w-full max-h-[640px] cursor-zoom-in overflow-hidden rounded-[12px] bg-[#f3f3f6]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] sm:aspect-[4/4]"
                >
                  <Image
                    src={activeImage.imageUrl}
                    alt={artwork.title}
                    fill
                    priority
                    sizes="(max-width: 1024px) 96vw, 680px"
                    className="object-contain p-1 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.015] motion-reduce:transition-none motion-reduce:transform-none"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setIsFullImageOpen(true)}
                  aria-label="Xem ảnh cỡ lớn"
                  className="absolute right-6 bottom-6 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white/92 px-3.5 text-[12px] font-semibold text-[#0d0c22] shadow-[0_6px_20px_rgba(13,12,34,0.12)] ring-1 ring-black/[0.06] backdrop-blur-xs transition-colors hover:bg-white sm:right-9 sm:bottom-9"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-[#524b63]" />
                  <span>Xem cỡ lớn</span>
                </button>
                </div>
                </CollectionFrame>
              {collectionImages.length > 1 && (
                  <div className="mt-3 flex shrink-0 gap-2 overflow-x-auto p-1">
                    {collectionImages.map((image, index) => {
                      const isActive =
                        index ===
                        Math.min(imageIndex, collectionImages.length - 1);
                      return (
                        <button
                          key={`${image.imageUrl}-${index}`}
                          type="button"
                          onClick={() =>
                            setImageCursor({ artworkId: artwork.id, index })
                          }
                          aria-label={`Xem ảnh ${index + 1} trong bộ sưu tập`}
                          aria-pressed={isActive}
                          className={`relative h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-[#f3f3f6] ring-2 ${
                            isActive ? "ring-[#ea4c89]" : "ring-transparent"
                          }`}
                        >
                          <Image
                            src={image.thumbUrl || image.imageUrl}
                            alt=""
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Exhibition Placard, Voting & Specs */}
          <aside
            className={`${
              isVideo ? "lg:col-span-4" : "lg:col-span-5"
            } flex flex-col gap-5 lg:sticky lg:top-24`}
          >
            {/* Category + Exhibit Code */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f3f6] px-3 py-1 text-[12.5px] font-semibold text-[#0d0c22]">
                <Sparkles className="h-3.5 w-3.5 text-[#ea4c89]" />
                <span>{artwork.category}</span>
              </span>

              {artwork.exhibitCode && (
                <span className="rounded-full bg-[#0d0c22] px-2.5 py-1 font-mono text-[11.5px] font-semibold text-white">
                  {artwork.exhibitCode}
                </span>
              )}
            </div>

            {/* Artwork Title */}
            <div>
              <h1 className="text-[24px] font-bold leading-[1.24] tracking-[-0.02em] text-[#0d0c22] sm:text-[28px]">
                {artwork.title}
              </h1>

              {/* Author Row */}
              <div className="mt-4 flex items-center gap-3">
                <div
                  aria-hidden="true"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f3f3f6] text-[13.5px] font-bold text-[#0d0c22] ring-1 ring-black/[0.06]"
                >
                  {authorInitials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold text-[#0d0c22]">
                    {artwork.studentName}
                  </p>
                  <p className="mt-0.5 truncate text-[13px] text-[#6e6d7a]">
                    {artwork.studentClass || "Sinh viên Khoa CNTT"}
                  </p>
                </div>
              </div>
            </div>

            {/* Primary Vote Card — Immediate Above-the-Fold Action for QR Visitors */}
            <div className="space-y-3 rounded-[18px] border border-[#e7e7e9] bg-white p-4 shadow-[0_6px_24px_rgba(13,12,34,0.04)]">
              <button
                type="button"
                disabled={isVoteClosed || isVoting}
                onClick={() => void toggleVote(artwork.id)}
                aria-pressed={isLiked}
                className={`flex h-12 w-full items-center justify-center gap-2.5 rounded-full px-5 text-[15px] font-semibold tabular-nums transition-[background-color,color,transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:transform-none ${
                  isVoteClosed
                    ? "cursor-not-allowed bg-[#f3f3f6] text-[#6e6d7a]"
                    : isLiked
                      ? "cursor-pointer bg-[#ea4c89] text-white shadow-[0_8px_22px_rgba(234,76,137,0.32)] hover:bg-[#d93b78] active:scale-[0.98]"
                      : "cursor-pointer bg-[#0d0c22] text-white hover:bg-[#3a3546] active:scale-[0.98]"
                } disabled:opacity-75`}
              >
                {isVoting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Heart
                    className={`h-4 w-4 ${
                      isVoteClosed
                        ? "text-[#6e6d7a]"
                        : isLiked
                          ? "fill-white text-white"
                          : "fill-[#ea4c89] text-[#ea4c89]"
                    }`}
                  />
                )}
                <span>
                  {eventPhase === "ENDED"
                    ? "Đã đóng bình chọn"
                    : eventPhase === "UPCOMING"
                      ? "Chưa mở bình chọn"
                      : isLiked
                        ? "Đã bình chọn"
                        : "Bình chọn tác phẩm"}
                </span>
                <span
                  className={`h-4 w-px ${
                    isVoteClosed ? "bg-[#d5d3dc]" : "bg-white/25"
                  }`}
                />
                <span>{displayVotes}</span>
              </button>

              {isLiked && !isVoteClosed && (
                <p className="text-center text-[13px] font-medium text-[#ea4c89]">
                  Cảm ơn bạn đã bình chọn cho tác phẩm này
                </p>
              )}

              {eventPhase === "ENDED" && (
                <p className="flex items-center justify-center gap-1.5 text-[13px] text-[#6e6d7a]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Sự kiện đã kết thúc thời gian bình chọn</span>
                </p>
              )}

              {eventPhase === "UPCOMING" && (
                <p className="flex items-center justify-center gap-1.5 text-[13px] text-[#524b63]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Sự kiện sắp mở cổng bình chọn</span>
                </p>
              )}

              {voteErrorMsg && (
                <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-center text-[13px] font-medium text-rose-700 ring-1 ring-rose-200/70">
                  <p>{voteErrorMsg}</p>
                  {voteErrorMsg.toLowerCase().includes("đăng nhập") && (
                    <Link
                      href={`/login?next=${encodeURIComponent(
                        `/artwork/${artwork.slug}`
                      )}`}
                      className="mt-2 inline-flex h-8 items-center justify-center rounded-full bg-[#0d0c22] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#3a3546]"
                    >
                      Đăng nhập Google ngay
                    </Link>
                  )}
                </div>
              )}

              {/* Quick Secondary Actions */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 sm:gap-2">
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#f3f3f6] px-2.5 text-[12px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#e8e7ee] sm:px-3.5 sm:text-[12.5px]"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#ea4c89]" />
                      <span>Đã sao chép</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5 shrink-0 text-[#524b63]" />
                      <span>Chia sẻ</span>
                    </>
                  )}
                </button>

                {watchOnYouTubeUrl && (
                  <a
                    href={watchOnYouTubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#f3f3f6] px-2.5 text-[12px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#e8e7ee] sm:px-3.5 sm:text-[12.5px]"
                  >
                    <span>YouTube</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#524b63]" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setIsRankingOpen(true)}
                  className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#f3f3f6] px-2.5 text-[12px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#e8e7ee] sm:px-3.5 sm:text-[12.5px]"
                >
                  <Trophy className="h-3.5 w-3.5 shrink-0 text-[#ea4c89]" />
                  <span>Xếp hạng</span>
                </button>
              </div>
            </div>

            {/* Concept Description */}
            {artwork.description && (
              <div className="rounded-[16px] bg-[#faf9fb] p-4 ring-1 ring-black/[0.04]">
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#6e6d7a]">
                  Giới thiệu tác phẩm
                </h2>
                <p className="mt-2 text-[14px] leading-[1.68] text-[#3a3546]">
                  {artwork.description}
                </p>
              </div>
            )}

            {/* Exhibition Metadata Table (Zero Middle Dots) */}
            <dl className="space-y-3 border-t border-[#e7e7e9] pt-4 text-[13.5px]">
              {artwork.eventName && (
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-[#6e6d7a]">Sự kiện</dt>
                  <dd className="text-right font-semibold text-[#0d0c22]">
                    {artwork.eventName}
                  </dd>
                </div>
              )}

              <div className="flex items-baseline justify-between gap-4">
                <dt className="inline-flex shrink-0 items-center gap-1.5 text-[#6e6d7a]">
                  <MapPin className="h-3.5 w-3.5 text-[#ea4c89]" />
                  <span>Vị trí trưng bày</span>
                </dt>
                <dd className="text-right font-semibold text-[#0d0c22]">
                  {artwork.location}
                  {artwork.exhibitCode ? ` (${artwork.exhibitCode})` : ""}
                </dd>
              </div>

              <div className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-[#6e6d7a]">Định dạng</dt>
                <dd className="text-right font-semibold text-[#0d0c22]">
                  {isVideo ? "Video YouTube" : "Tác phẩm đồ họa"}
                </dd>
              </div>

              {durationLabel && (
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-[#6e6d7a]">Thời lượng</dt>
                  <dd className="text-right font-semibold tabular-nums text-[#0d0c22]">
                    {durationLabel}
                  </dd>
                </div>
              )}
            </dl>
          </aside>
        </div>

        {/* Related Exhibition Artworks */}
        {relatedArtworks.length > 0 && (
          <section
            aria-labelledby="related-artworks-heading"
            className="mt-14 border-t border-[#e7e7e9] pt-10"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2
                id="related-artworks-heading"
                className="text-[19px] font-bold tracking-[-0.015em] text-[#0d0c22]"
              >
                Tác phẩm khác trong triển lãm
              </h2>
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#524b63] transition-colors hover:text-[#0d0c22]"
              >
                <span>Xem tất cả</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
              {relatedArtworks.map((item) => {
                const itemIsVideo = item.mediaType === "VIDEO";
                const itemVotes = getDisplayVotes(item);
                const itemDuration = itemIsVideo
                  ? formatVideoDuration(item.youtubeDurationSec)
                  : null;

                return (
                  <Link
                    key={item.id}
                    href={`/artwork/${encodeURIComponent(item.slug)}`}
                    className="group block focus:outline-none"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[12px] bg-[#f3f3f6] ring-1 ring-black/[0.05]">
                      <Image
                        src={item.imageUrl}
                        alt={item.title}
                        fill
                        sizes="(max-width: 640px) 46vw, (max-width: 1024px) 24vw, 280px"
                        className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:transform-none"
                      />
                      {itemIsVideo && (
                        <>
                          <span className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#0d0c22] shadow-md transition-transform duration-200 group-hover:scale-105 group-hover:bg-[#ea4c89] group-hover:text-white">
                            <Play className="ml-0.5 h-4 w-4 fill-current" />
                          </span>
                          {itemDuration && (
                            <span className="absolute right-2 bottom-2 rounded bg-[#0d0c22]/85 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                              {itemDuration}
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    <h3 className="mt-2.5 line-clamp-1 text-[13.5px] font-semibold text-[#0d0c22] transition-colors group-hover:text-[#ea4c89]">
                      {item.title}
                    </h3>

                    <div className="mt-1 flex items-center justify-between gap-2 text-[12px] text-[#6e6d7a]">
                      <span className="truncate">{item.studentName}</span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums text-[#0d0c22]">
                        <Heart className="h-3 w-3 fill-[#ea4c89] text-[#ea4c89]" />
                        {itemVotes}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Right Slide-Over Top 10 Ranking Drawer (Same UX as /ranking) */}
      {isRankingOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bảng xếp hạng Top 10"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsRankingOpen(false);
          }}
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
        >
          <div className="flex h-full w-full max-w-md flex-col overflow-hidden border-l border-[#e7e7e9] bg-white text-[#0d0c22] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[#ecebf0] px-5 py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 shrink-0 text-[#ea4c89]" />
                  <h2 className="truncate text-[15.5px] font-bold tracking-[-0.01em] text-[#0d0c22]">
                    Bảng xếp hạng trực tiếp
                  </h2>
                </div>
                <p className="mt-0.5 truncate text-[12px] text-[#6e6d7a]">
                  Top {liveTopTen.length} tác phẩm dẫn đầu
                  {artwork.eventName ? ` — ${artwork.eventName}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRankingOpen(false)}
                aria-label="Đóng bảng xếp hạng"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors hover:bg-[#e8e7ee]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!isCurrentInTopTen && currentRank !== null && (
              <div className="shrink-0 border-b border-[#ecebf0] bg-[#faf9fb] px-5 py-3">
                <div className="flex items-center justify-between gap-3 text-[12.5px]">
                  <span className="font-medium text-[#524b63]">
                    Tác phẩm bạn đang xem
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 font-semibold tabular-nums text-[#0d0c22] ring-1 ring-black/[0.06]">
                    <span>
                      Hạng #{currentRank} / {totalInRanking}
                    </span>
                    <span className="h-3 w-px bg-[#d5d3dc]" />
                    <Heart className="h-3 w-3 fill-[#ea4c89] text-[#ea4c89]" />
                    <span>{displayVotes}</span>
                  </span>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto overscroll-y-contain p-3.5">
              <div className="space-y-1.5">
                {liveTopTen.map((entry) => {
                  const isCurrent = entry.artwork.id === artwork.id;
                  const entryVoting = Boolean(votingIds[entry.artwork.id]);
                  const entryPhase =
                    entry.artwork.eventStartsAt && entry.artwork.eventEndsAt
                      ? getEventPhase(
                          entry.artwork.eventStartsAt,
                          entry.artwork.eventEndsAt,
                          clientNowMs
                        )
                      : "ACTIVE";
                  const entryVoteClosed = entryPhase !== "ACTIVE";

                  return (
                    <div
                      key={entry.artwork.id}
                      className={`flex items-center gap-3 rounded-2xl p-2.5 transition-colors ${
                        isCurrent
                          ? "bg-[#fdedf3]/75 ring-1 ring-[#ea4c89]/30"
                          : "hover:bg-[#faf9fb]"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold tabular-nums ${
                          entry.rank === 1
                            ? "bg-[#ea4c89] text-white"
                            : entry.rank <= 3
                              ? "bg-[#0d0c22] text-white"
                              : "bg-[#f3f3f6] text-[#524b63]"
                        }`}
                      >
                        {String(entry.rank).padStart(2, "0")}
                      </span>

                      <Link
                        href={`/artwork/${encodeURIComponent(entry.artwork.slug)}`}
                        onClick={() => setIsRankingOpen(false)}
                        className="flex min-w-0 flex-1 items-center gap-3 focus:outline-none"
                      >
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#f3f3f6] ring-1 ring-black/[0.06]">
                          <Image
                            src={entry.artwork.imageUrl}
                            alt={entry.artwork.title}
                            fill
                            sizes="56px"
                            className="object-cover"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-[13.5px] font-semibold text-[#0d0c22]">
                              {entry.artwork.title}
                            </p>
                            {isCurrent && (
                              <span className="shrink-0 rounded-full bg-[#ea4c89] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                Đang xem
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-[#6e6d7a]">
                            <span className="truncate">
                              {entry.artwork.studentName}
                            </span>
                            {entry.artwork.studentClass && (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="h-2.5 w-px shrink-0 bg-[#d5d3dc]"
                                />
                                <span className="shrink-0">
                                  {entry.artwork.studentClass}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </Link>

                      <button
                        type="button"
                        disabled={entryVoteClosed || entryVoting}
                        onClick={() => void toggleVote(entry.artwork.id)}
                        aria-pressed={entry.isLiked}
                        aria-label={`Bình chọn cho ${entry.artwork.title}`}
                        className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold tabular-nums transition-colors ${
                          entryVoteClosed
                            ? "cursor-not-allowed bg-[#f3f3f6] text-[#98959f]"
                            : entry.isLiked
                              ? "cursor-pointer bg-[#ea4c89] text-white"
                              : "cursor-pointer bg-[#f3f3f6] text-[#0d0c22] hover:bg-[#e8e7ee]"
                        }`}
                      >
                        {entryVoting ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Heart
                            className={`h-3 w-3 ${
                              entry.isLiked
                                ? "fill-white text-white"
                                : "fill-[#ea4c89] text-[#ea4c89]"
                            }`}
                          />
                        )}
                        <span>{entry.votes}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox for Static Artwork Images */}
      {isFullImageOpen && !isVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Xem toàn màn hình ${artwork.title}`}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsFullImageOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060318]/88 p-4 backdrop-blur-sm sm:p-8"
        >
          <button
            type="button"
            onClick={() => setIsFullImageOpen(false)}
            aria-label="Đóng xem toàn màn hình"
            className="fixed top-4 right-4 z-50 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#0d0c22] shadow-lg transition-colors hover:bg-white"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="relative h-[86dvh] w-full max-w-[1120px]">
            <Image
              src={activeImage.imageUrl}
              alt={artwork.title}
              fill
              sizes="100vw"
              className="object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
