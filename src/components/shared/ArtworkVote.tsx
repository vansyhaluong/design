import { Images } from "lucide-react";
import { getEventPhase } from "@/lib/events";
import type { GalleryArtwork } from "@/lib/gallery-data";
import type { EventPhase } from "@/types/database";

export function collectionSize(artwork: GalleryArtwork) {
  const count = artwork.images?.length ?? 0;
  return artwork.mediaType !== "VIDEO" && count > 1 ? count : 0;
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
    ? collectionSize(artwork) ? "Hủy bình chọn cả bộ" : "Hủy bình chọn"
    : voteLabel(artwork, isLiked, phase);
  const label = `${action} · ${artwork.title}`;
  return {
    "aria-pressed": isLiked,
    "aria-label": label,
    title: label,
    disabled: phase !== "ACTIVE" || pending,
  };
}

export function CollectionBadge({ artwork, overlay = false }: {
  artwork: GalleryArtwork;
  overlay?: boolean;
}) {
  const count = collectionSize(artwork);
  if (!count) return null;
  return (
    <span className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-semibold leading-none ${
      overlay ? "bg-black/60 text-white" : "bg-[#fdedf3] text-[#922955]"
    }`}>
      <Images aria-hidden size={13} />
      Bộ sưu tập · {count} ảnh
    </span>
  );
}

export function CollectionVoteNote({ artwork, dark = false }: { artwork: GalleryArtwork; dark?: boolean }) {
  if (!collectionSize(artwork)) return null;
  return (
    <p className={`mt-2 text-center text-xs leading-relaxed ${dark ? "text-white/70" : "text-[#6e6d7a]"}`}>
      Mỗi phiếu được tính cho cả bộ sưu tập.
    </p>
  );
}
