import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, ImageOff } from "lucide-react";
import { getPublicArtworkBySlug, getPublicExhibitionEvents } from "@/lib/gallery-data";
import { ArtworkDetailView } from "@/components/artwork/ArtworkDetailView";
import {
  HomeProfileServer,
  TopRightProfileSkeleton,
} from "@/components/home/HomeProfileServer";

interface ArtworkDetailPageProps {
  params: Promise<{ slug: string }>;
}

export const metadata: Metadata = {
  title: "Chi tiết tác phẩm — Trường Cao Đẳng Công Nghệ Thủ Đức",
  description:
    "Xem chi tiết và bình chọn tác phẩm thiết kế đồ họa của sinh viên Khoa Công nghệ Thông tin, Trường Cao Đẳng Công Nghệ Thủ Đức.",
};

async function ArtworkDetailStream({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ artwork, related, rankedArtworks }, events] = await Promise.all([
    getPublicArtworkBySlug(slug), getPublicExhibitionEvents(),
  ]);

  if (!artwork) {
    return (
      <div className="gallery-page gallery-surface flex min-h-screen items-center justify-center bg-[#faf9fb] p-5 text-[#0d0c22]">
        <div className="w-full max-w-[440px] rounded-[24px] border border-[#e7e7e9] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f3f3f6] text-[#524b63]">
            <ImageOff className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-[20px] font-bold tracking-[-0.02em] text-[#0d0c22]">
            Không tìm thấy tác phẩm
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#6e6d7a]">
            Tác phẩm này có thể đang chờ duyệt hoặc không còn nằm trong danh
            sách trưng bày công khai.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0d0c22] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Về trang Triển lãm</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ArtworkDetailView
      event={events.find(item => item.id === artwork.eventId)}
      artwork={artwork}
      relatedArtworks={related}
      rankedArtworks={rankedArtworks}
      profileSlot={
        <Suspense fallback={<TopRightProfileSkeleton />}>
          <HomeProfileServer />
        </Suspense>
      }
    />
  );
}

function ArtworkDetailSkeleton() {
  return (
    <div className="gallery-page min-h-screen bg-white">
      <div className="h-16 border-b border-[#e7e7e9]" />
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="aspect-[4/3] animate-pulse rounded-[20px] bg-[#f3f3f6] lg:col-span-7" />
        <div className="space-y-4 lg:col-span-5">
          <div className="h-7 w-32 animate-pulse rounded-full bg-[#f3f3f6]" />
          <div className="h-9 w-4/5 animate-pulse rounded-xl bg-[#f3f3f6]" />
          <div className="h-12 w-full animate-pulse rounded-full bg-[#f3f3f6]" />
          <div className="h-32 w-full animate-pulse rounded-2xl bg-[#faf9fb]" />
        </div>
      </div>
    </div>
  );
}

export default function ArtworkDetailPage({ params }: ArtworkDetailPageProps) {
  return (
    <Suspense fallback={<ArtworkDetailSkeleton />}>
      <ArtworkDetailStream params={params} />
    </Suspense>
  );
}
