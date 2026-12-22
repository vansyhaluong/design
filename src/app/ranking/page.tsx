import { Suspense } from "react";
import type { Metadata } from "next";
import {
  getHomeGalleryArtworks,
  getPublicExhibitionEvents,
} from "@/lib/gallery-data";
import { SpatialRankingExperience } from "@/components/ranking/SpatialRankingExperience";
import {
  HomeProfileServer,
  TopRightProfileSkeleton,
} from "@/components/home/HomeProfileServer";

export const metadata: Metadata = {
  title: "Bảng Xếp hạng 3D — Trường Cao Đẳng Công Nghệ Thủ Đức",
  description:
    "Không gian 3D tương tác tôn vinh các tác phẩm đồ họa sinh viên dẫn đầu bình chọn tại Khoa Công nghệ Thông tin, Trường Cao Đẳng Công Nghệ Thủ Đức.",
};

async function RankingStream() {
  const [artworks, events] = await Promise.all([
    getHomeGalleryArtworks(),
    getPublicExhibitionEvents(),
  ]);

  return (
    <SpatialRankingExperience
      artworks={artworks}
      events={events}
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
      fallback={<div className="gallery-page gallery-surface grid h-dvh place-items-center" role="status">Đang tải bảng xếp hạng…</div>}
    >
      <RankingStream />
    </Suspense>
  );
}
