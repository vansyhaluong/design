"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { GalleryArtwork } from "@/lib/gallery-data";

export function useArtworkVoting(artworks: GalleryArtwork[]) {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [voteCounts, setVoteCounts] = useState<Record<string, number>>({});
  const [votingIds, setVotingIds] = useState<Record<string, boolean>>({});
  const [voteErrorMsg, setVoteErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/votes/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: { authenticated?: boolean; likedArtworkIds?: string[] } | null
        ) => {
          if (!active || !json) return;
          setAuthenticated(Boolean(json.authenticated));
          const map: Record<string, boolean> = {};
          for (const id of json.likedArtworkIds ?? []) {
            map[id] = true;
          }
          setLikedIds(map);
        }
      )
      .catch(() => {
        // Ignore offline errors
      });

    return () => {
      active = false;
    };
  }, []);

  const getDisplayVotes = useCallback(
    (artwork: GalleryArtwork): number => {
      if (typeof voteCounts[artwork.id] === "number") {
        return voteCounts[artwork.id];
      }
      return artwork.votesCount;
    },
    [voteCounts]
  );

  const toggleVote = useCallback(
    async (artworkId: string) => {
      setVoteErrorMsg(null);
      const target = artworks.find((a) => a.id === artworkId);

      if (!authenticated) {
        const nextUrl =
          typeof window !== "undefined"
            ? window.location.pathname + window.location.search
            : "/";
        router.push(`/login?next=${encodeURIComponent(nextUrl)}`);
        return;
      }

      if (target && !target.isRealDbRecord) {
        setVoteErrorMsg(
          "Đây là dữ liệu mẫu hiển thị tạm. Vui lòng nạp tác phẩm vào Supabase trong /admin để lưu bình chọn thật."
        );
        return;
      }

      setVotingIds((prev) => ({ ...prev, [artworkId]: true }));
      try {
        const res = await fetch(
          `/api/artworks/${encodeURIComponent(artworkId)}/vote`,
          { method: "POST" }
        );
        const json = (await res.json()) as {
          isLiked?: boolean;
          voteCount?: number;
          error?: string;
          code?: string;
        };

        if (res.status === 401 || json.code === "AUTH_REQUIRED") {
          const nextUrl =
            typeof window !== "undefined"
              ? window.location.pathname + window.location.search
              : "/";
          router.push(`/login?next=${encodeURIComponent(nextUrl)}`);
          return;
        }

        if (!res.ok) {
          setVoteErrorMsg(json.error || "Không thể cập nhật lượt bình chọn.");
          return;
        }

        if (typeof json.isLiked === "boolean") {
          setLikedIds((prev) => ({ ...prev, [artworkId]: json.isLiked! }));
        }
        if (typeof json.voteCount === "number") {
          setVoteCounts((prev) => ({ ...prev, [artworkId]: json.voteCount! }));
          return true;
        }
      } catch {
        setVoteErrorMsg("Lỗi kết nối khi lưu bình chọn. Vui lòng thử lại.");
      } finally {
        setVotingIds((prev) => {
          const next = { ...prev };
          delete next[artworkId];
          return next;
        });
      }
    },
    [artworks, authenticated, router]
  );

  return {
    authenticated,
    likedIds,
    votingIds,
    voteErrorMsg,
    clearVoteError: () => setVoteErrorMsg(null),
    getDisplayVotes,
    toggleVote,
  };
}
