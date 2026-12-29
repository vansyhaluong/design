"use client";

import { EventAwards } from "@/components/shared/EventAwards";
import { authorCredit } from "@/lib/public-project";
import { ArtworkFormatBadge, quickVoteProps } from "@/components/shared/ArtworkVote";

import { rankingStatus } from "@/lib/events";
import { rankedEntries, rankingHref } from "@/lib/ranking";
import type { ExhibitionEvent } from "@/types/database";
import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Heart } from "lucide-react";
import type { GalleryArtwork } from "@/lib/gallery-data";

interface TopLeaderboardSectionProps {
  event: ExhibitionEvent | null;
  now: number | null;
  artworks: GalleryArtwork[];
  likedIds: Record<string, boolean>;
  getDisplayVotes?: (artwork: GalleryArtwork) => number;
  onToggleLike: (id: string) => void;
  onSelectArtwork: (id: string) => void;
}

export function TopLeaderboardSection({
  event,
  now: clientNowMs,
  artworks,
  likedIds,
  getDisplayVotes,
  onToggleLike,
  onSelectArtwork,
}: TopLeaderboardSectionProps) {
  const eventId = event?.id ?? "ALL";
  const topRanked = useMemo(() =>
    rankedEntries(artworks, eventId, getDisplayVotes, event?.award_results?.standings ?? event?.report_standings).slice(0, 5)
      .map(entry => ({ ...entry, isLiked: Boolean(likedIds[entry.artwork.id]) })),
    [artworks, eventId, likedIds, getDisplayVotes, event?.award_results, event?.report_standings]);
  if (!event && !topRanked.length) return null;

  const leader = topRanked[0];
  const runnersUp = topRanked.slice(1);
  const maxVotes = Math.max(leader?.votes ?? 0, 1);

  return (
    <section aria-labelledby="leaderboard-heading" className="mt-14">
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-4">
        <div className="min-w-0 flex-1 basis-52">
          <h2
            id="leaderboard-heading"
            className="text-[20px] font-bold tracking-[-0.015em] text-[#0d0c22]"
          >
            Top bình chọn
          </h2>
          <p className="mt-1 text-[13px] break-words text-[#6e6d7a]">
            {event?.name ?? "Tất cả sự kiện"} · {rankingStatus(event, clientNowMs)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {event && <EventAwards event={event} artworks={artworks}/>}
          <Link
            href={rankingHref(eventId)}
            className="inline-flex items-center gap-1 rounded-full bg-[#f3f3f6] px-3 py-1 text-[12px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#0d0c22] hover:text-white"
          >
            <span>Xem không gian 3D</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {!leader ? (
        <p className="rounded-xl bg-[#f3f3f6] p-6 text-center text-sm text-[#6e6d7a]">
          Sự kiện chưa có tác phẩm được duyệt
        </p>
      ) : (
      <div className={runnersUp.length ? "grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch" : ""}>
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
          className="group relative flex min-h-[280px] cursor-pointer flex-col justify-between overflow-hidden rounded-[12px] bg-[#f3f3f6] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] focus-visible:ring-offset-2 lg:col-span-5"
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
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1 text-[11.5px] font-semibold text-[#0d0c22] shadow-[0_2px_10px_rgba(15,23,42,0.10)] backdrop-blur-md">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#ea4c89]"
              />
              <span className="tabular-nums">{String(leader.rank).padStart(2, "0")}</span>
              <span className="font-normal text-[#6e6d7a]">{leader.rank === 1 ? "Dẫn đầu" : "Bình chọn"}</span>
            </span>
          </div>

          {/* Bottom Editorial Info + Quick Vote */}
          <div className="relative z-10 flex items-end justify-between gap-3 p-4 sm:p-5">
            <div className="min-w-0">
              <ArtworkFormatBadge artwork={leader.artwork} overlay />
              <p className="truncate text-[16px] font-semibold tracking-[-0.015em] text-white">
                {leader.artwork.title}
              </p>
              <div className="mt-1 flex items-center gap-1.5 text-[12px] font-normal text-white/80">
                <span className="truncate">{authorCredit(leader.artwork)}</span>
                {leader.artwork.studentClass && (
                  <>
                    <span aria-hidden="true" className="h-2.5 w-px shrink-0 bg-white/35" />
                    <span className="shrink-0">{leader.artwork.studentClass}</span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike(leader.artwork.id);
              }}
              {...quickVoteProps(leader, clientNowMs)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-semibold tabular-nums transition-all duration-200 active:scale-95 ${
                leader.isLiked
                  ? "bg-[#ea4c89] text-white shadow-[0_6px_16px_rgba(234,76,137,0.35)]"
                  : "bg-white/92 text-[#0d0c22] backdrop-blur-md hover:bg-white"
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  leader.isLiked
                    ? "fill-current text-white"
                    : "fill-[#ea4c89] text-[#ea4c89]"
                }`}
              />
              <span>{leader.votes}</span>
            </button>
          </div>
        </div>

        {/* #02 - #05 Clean Hairline Editorial Ranked Rows */}
        {!!runnersUp.length && <div className="flex flex-col justify-between divide-y divide-[#e7e7e9] border-y border-[#e7e7e9] lg:col-span-7">
          {runnersUp.map((entry) => {
            const rankNumber = String(entry.rank).padStart(2, "0");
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
                className="group flex cursor-pointer items-center gap-3 py-3.5 transition-colors duration-200 hover:bg-[#faf9fb] focus:outline-none focus-visible:bg-[#faf9fb] sm:gap-4 sm:px-2.5"
              >
                <span className="w-5 shrink-0 text-[13px] font-semibold text-[#beb9ca] tabular-nums transition-colors group-hover:text-[#0d0c22] sm:w-6">
                  {rankNumber}
                </span>

                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-[6px] bg-[#f3f3f6] sm:h-14 sm:w-14">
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
                  <ArtworkFormatBadge artwork={entry.artwork} />
                  <p className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-[#0d0c22] transition-colors group-hover:text-[#0d0c22]">
                    {entry.artwork.title}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[12px] font-normal text-[#98959f]">
                    <span className="truncate">{authorCredit(entry.artwork)}</span>
                    {entry.artwork.studentClass && (
                      <>
                        <span aria-hidden="true" className="h-2.5 w-px shrink-0 bg-[#d5d3dc]" />
                        <span className="shrink-0">{entry.artwork.studentClass}</span>
                      </>
                    )}
                  </div>
                  <div className="mt-2 h-[2px] w-full max-w-[200px] overflow-hidden rounded-full bg-[#e7e7e9]">
                    <div
                      style={{ width: `${barWidthPct}%` }}
                      className="h-full rounded-full bg-[#0d0c22] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLike(entry.artwork.id);
                  }}
                  {...quickVoteProps(entry, clientNowMs)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium tabular-nums transition-all duration-200 active:scale-95 ${
                    entry.isLiked
                      ? "bg-[#fdedf3] text-[#ea4c89] ring-1 ring-[#ea4c89]/25"
                      : "bg-[#f3f3f6] text-[#0d0c22] hover:bg-[#ecebf0]"
                  }`}
                >
                  <Heart
                    className={`h-3 w-3 ${
                      entry.isLiked
                        ? "fill-[#ea4c89] text-[#ea4c89]"
                        : "text-[#98959f]"
                    }`}
                  />
                  <span>{entry.votes}</span>
                </button>
              </div>
            );
          })}
        </div>}
      </div>
      )}
    </section>
  );
}
