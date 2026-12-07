import { Suspense } from "react";
import type { Metadata } from "next";
import { CURATED_ARTWORKS, getHomeGalleryArtworks } from "@/lib/gallery-data";
import { SpatialRankingExperience } from "@/components/ranking/SpatialRankingExperience";
import {
  HomeProfileServer,
  TopRightProfileSkeleton,
} from "@/components/home/HomeProfileServer";

export const metadata: Metadata = {
  title: "Tháp Xếp hạng 3D — Đồ Họa TDC",
  description:
    "Tháp Xoắn ốc 3D tương tác tôn vinh các tác phẩm đồ họa sinh viên dẫn đầu bình chọn tại Triển lãm Đồ họa TDC.",
};

async function RankingStream() {
  const artworks = await getHomeGalleryArtworks();

  return (
    <SpatialRankingExperience
      artworks={artworks}
      profileSlot={
        <Suspense fallback={<TopRightProfileSkeleton />}>
          <HomeProfileServer />
        </Suspense>
      }
    />
  );
}

export default function RankingPage() {
  return (
    <Suspense
      fallback={
        <SpatialRankingExperience
          artworks={CURATED_ARTWORKS}
          profileSlot={<TopRightProfileSkeleton />}
        />
      }
    >
      <RankingStream />
    </Suspense>
  );
}
