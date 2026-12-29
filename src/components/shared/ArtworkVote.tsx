import { projectLabel } from "@/lib/public-project";
import { Globe, Images, Smartphone } from "lucide-react";
import { getEventPhase } from "@/lib/events";
import type { GalleryArtwork } from "@/lib/gallery-data";
import type { EventPhase } from "@/types/database";

export function collectionSize(artwork: GalleryArtwork) {
  const count = artwork.images?.length ?? 0;
  return !artwork.project && artwork.mediaType !== "VIDEO" && count > 1 ? count : 0;
}

export function artworkFormatLabel(artwork: GalleryArtwork) {
  if (artwork.project) return projectLabel(artwork.project.kind);
  if (artwork.mediaType === "VIDEO") return "Video YouTube";
  return collectionSize(artwork) ? "Bộ sưu tập" : "Ảnh đơn";
}

export function votePhase(artwork: GalleryArtwork, now: number | null) {
  return artwork.eventStartsAt && artwork.eventEndsAt
    ? getEventPhase(artwork.eventStartsAt, artwork.eventEndsAt, now)
    : "ACTIVE";
}

export function voteLabel(
  artwork: GalleryArtwork,
  liked: boolean,
  phase: EventPhase,
  defaultLabel = "Bình chọn",
) {
  if (phase === "ENDED") return "Đã đóng bình chọn";
  if (phase === "UPCOMING") return "Chưa mở bình chọn";
  if (artwork.project) return liked ? "Đã bình chọn dự án" : "Bình chọn dự án";
  if (collectionSize(artwork)) return liked ? "Đã bình chọn cả bộ" : "Bình chọn cả bộ";
  return liked ? "Đã bình chọn" : defaultLabel;
}

export function quickVoteProps(
  { artwork, isLiked }: { artwork: GalleryArtwork; isLiked: boolean },
  now: number | null,
  pending = false,
) {
  const phase = votePhase(artwork, now);
  const action = phase === "ACTIVE" && isLiked
    ? artwork.project ? "Hủy bình chọn dự án" : collectionSize(artwork) ? "Hủy bình chọn cả bộ" : "Hủy bình chọn"
    : voteLabel(artwork, isLiked, phase);
  const label = `${action} · ${artwork.title}`;
  return {
    "aria-pressed": isLiked,
    "aria-label": label,
    title: label,
    disabled: phase !== "ACTIVE" || pending,
  };
}

export function ArtworkFormatBadge({ artwork, overlay = false }: {
  artwork: GalleryArtwork;
  overlay?: boolean;
}) {
  const count = collectionSize(artwork);
  if (!count && !artwork.project) return null;
  const Icon = !artwork.project ? Images : artwork.project.kind === "WEBSITE" ? Globe : Smartphone;
  return (
    <span className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-semibold leading-none ${
      overlay ? "bg-black/60 text-white" : "bg-[#fdedf3] text-[#922955]"
    }`}>
      <Icon aria-hidden size={13} />
      {artwork.project ? projectLabel(artwork.project.kind) : `Bộ sưu tập · ${count} ảnh`}
    </span>
  );
}

export function VoteScopeNote({ artwork, dark = false }: { artwork: GalleryArtwork; dark?: boolean }) {
  if (!artwork.project && !collectionSize(artwork)) return null;
  return (
    <p className={`mt-2 text-center text-xs leading-relaxed ${dark ? "text-white/70" : "text-[#6e6d7a]"}`}>
      {artwork.project ? "Mỗi phiếu được tính cho toàn bộ dự án." : "Mỗi phiếu được tính cho cả bộ sưu tập."}
    </p>
  );
}
