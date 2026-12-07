"use client";

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Heart } from "lucide-react";
import type { GalleryArtwork } from "@/lib/gallery-data";

interface TopLeaderboardSectionProps {
  artworks: GalleryArtwork[];
  likedIds: Record<string, boolean>;
  onToggleLike: (id: string) => void;
  onSelectArtwork: (id: string) => void;
}

export function TopLeaderboardSection({
  artworks,
  likedIds,
  onToggleLike,
  onSelectArtwork,
}: TopLeaderboardSectionProps) {
  const topRanked = useMemo(() => {
    return [...artworks]
      .map((artwork) => ({
        artwork,
        votes: artwork.votesCount + (likedIds[artwork.id] ? 1 : 0),
        isLiked: Boolean(likedIds[artwork.id]),
      }))
      .sort((a, b) => b.votes - a.votes)
      .slice(0, 5);
  }, [artworks, likedIds]);

  if (topRanked.length === 0) return null;

  const leader = topRanked[0];
  const runnersUp = topRanked.slice(1);
  const maxVotes = Math.max(leader.votes, 1);

  return (
    <section aria-labelledby="leaderboard-heading" className="mt-14">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-4">
        <h2
          id="leaderboard-heading"
          className="text-[18.5px] font-semibold tracking-[-0.005em] text-[#23272F]"
        >
          Top bình chọn
        </h2>
        <div className="flex items-center gap-4">
          <span className="hidden text-[12px] font-normal text-[#98A0AE] sm:inline">
            5 tác phẩm dẫn đầu · Cập nhật trực tiếp
          </span>
          <Link
            href="/ranking"
            className="inline-flex items-center gap-1 rounded-full bg-[#F5F6F8] px-3 py-1 text-[12px] font-semibold text-[#1F242D] transition-colors hover:bg-[#181B22] hover:text-white"
          >
            <span>Xem không gian 3D</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* #1 Leading Artwork Showcase */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelectArtwork(leader.artwork.id)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelectArtwork(leader.artwork.id);
            }
          }}
          className="group relative flex min-h-[280px] cursor-pointer flex-col justify-between overflow-hidden rounded-[12px] bg-[#F5F6F8] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444] focus-visible:ring-offset-2 lg:col-span-5"
        >
          <Image
            src={leader.artwork.imageUrl}
            alt={leader.artwork.title}
            fill
            sizes="(max-width: 1024px) 92vw, 38vw"
            className={`object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] ${
              leader.artwork.id === "art-6" || leader.artwork.id === "art-2"
                ? "object-top"
                : "object-center"
            }`}
          />

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/10" />

          {/* Top Rank Pill */}
          <div className="relative z-10 flex items-center justify-between p-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1 text-[11.5px] font-semibold text-[#181B22] shadow-[0_2px_10px_rgba(15,23,42,0.10)] backdrop-blur-md">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#EF4444]"
              />
              <span className="tabular-nums">01</span>
              <span className="font-normal text-[#6B7280]">· Dẫn đầu</span>
            </span>
          </div>

          {/* Bottom Editorial Info + Quick Vote */}
          <div className="relative z-10 flex items-end justify-between gap-3 p-4 sm:p-5">
            <div className="min-w-0">
              <p className="truncate text-[16px] font-semibold tracking-[-0.015em] text-white">
                {leader.artwork.title}
              </p>
              <p className="mt-1 truncate text-[12px] font-normal text-white/80">
                {leader.artwork.studentName} · {leader.artwork.studentClass} ·{" "}
                {leader.artwork.category}
              </p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike(leader.artwork.id);
              }}
              aria-pressed={leader.isLiked}
              aria-label={`Bình chọn cho ${leader.artwork.title}`}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-semibold tabular-nums transition-all duration-200 active:scale-95 ${
                leader.isLiked
                  ? "bg-[#EF4444] text-white shadow-[0_6px_16px_rgba(239,68,68,0.35)]"
                  : "bg-white/92 text-[#181B22] backdrop-blur-md hover:bg-white"
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  leader.isLiked
                    ? "fill-current text-white"
                    : "fill-[#EF4444] text-[#EF4444]"
                }`}
              />
              <span>{leader.votes}</span>
            </button>
          </div>
        </div>

        {/* #02 - #05 Clean Hairline Editorial Ranked Rows */}
        <div className="flex flex-col justify-between divide-y divide-[#F1F2F5] border-y border-[#F1F2F5] lg:col-span-7">
          {runnersUp.map((entry, idx) => {
            const rankNumber = String(idx + 2).padStart(2, "0");
            const barWidthPct = Math.max(
              18,
              Math.round((entry.votes / maxVotes) * 100)
            );
            const isPortrait =
              entry.artwork.id === "art-6" || entry.artwork.id === "art-2";

            return (
              <div
                key={entry.artwork.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectArtwork(entry.artwork.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectArtwork(entry.artwork.id);
                  }
                }}
                className="group flex cursor-pointer items-center gap-4 py-3.5 transition-colors duration-200 hover:bg-[#FAFBFD] focus:outline-none focus-visible:bg-[#FAFBFD] sm:px-2.5"
              >
                <span className="w-6 shrink-0 text-[13px] font-semibold text-[#B4BAC6] tabular-nums transition-colors group-hover:text-[#1F242D]">
                  {rankNumber}
                </span>

                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[6px] bg-[#F5F6F8]">
                  <Image
                    src={entry.artwork.imageUrl}
                    alt={entry.artwork.title}
                    fill
                    sizes="64px"
                    className={`object-cover transition-transform duration-300 group-hover:scale-105 ${
                      isPortrait ? "object-top" : "object-center"
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-[#1F242D] transition-colors group-hover:text-[#111827]">
                    {entry.artwork.title}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] font-normal text-[#98A0AE]">
                    {entry.artwork.studentName} · {entry.artwork.studentClass} ·{" "}
                    {entry.artwork.category}
                  </p>
                  <div className="mt-2 h-[2px] w-full max-w-[200px] overflow-hidden rounded-full bg-[#F1F2F5]">
                    <div
                      style={{ width: `${barWidthPct}%` }}
                      className="h-full rounded-full bg-[#23272F] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLike(entry.artwork.id);
                  }}
                  aria-pressed={entry.isLiked}
                  aria-label={`Bình chọn cho ${entry.artwork.title}`}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium tabular-nums transition-all duration-200 active:scale-95 ${
                    entry.isLiked
                      ? "bg-[#FEF2F2] text-[#EF4444] ring-1 ring-[#EF4444]/25"
                      : "bg-[#F5F6F8] text-[#23272F] hover:bg-[#ECEEF2]"
                  }`}
                >
                  <Heart
                    className={`h-3 w-3 ${
                      entry.isLiked
                        ? "fill-[#EF4444] text-[#EF4444]"
                        : "text-[#98A0AE]"
                    }`}
                  />
                  <span>{entry.votes}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
