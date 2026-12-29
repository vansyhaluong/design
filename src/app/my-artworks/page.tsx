import { listDepartments } from "@/lib/department-data";
import { listThemes } from "@/lib/theme-server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { submissionLink } from "@/lib/submission-link";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  AUTHOR_ARTWORK_SELECT,
  mapJoinedArtworkRow,
  type JoinedArtworkRow,
} from "@/lib/artwork-mapper";
import { EVENT_SELECT, isOnDisplay, enrichEventWithPhase } from "@/lib/events";
import { MyArtworksStudio } from "@/components/submissions/MyArtworksStudio";
import {
  attachArtworkImages,
  fetchImagesForArtworks,
} from "@/lib/artwork-images";
import type {
  AdminArtworkRecord,
  ExhibitionEvent,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Tác phẩm của tôi — Trường Cao Đẳng Công Nghệ Thủ Đức",
  description:
    "Nộp ảnh, bộ sưu tập, video, website hoặc ứng dụng theo sự kiện và khoa, theo dõi trạng thái duyệt và tải mã QR trưng bày.",
};

type StudioPageProps = PageProps<"/my-artworks">;

async function MyArtworksStream({ searchParams }: StudioPageProps) {
  const { submit, event, decision } = await searchParams;
  const openSubmission = submit === "1";
  const decisionId = !openSubmission && typeof decision === "string" ? decision : undefined;
  const studioPath = decisionId ? `/my-artworks?decision=${encodeURIComponent(decisionId)}` : "/my-artworks";
  const eventId = openSubmission && typeof event === "string" ? event : undefined;
  const user = await requireUser({
    nextPath: openSubmission ? submissionLink(eventId) : studioPath,
  });
  const admin = createSupabaseAdminClient();

  const [departments, artworksRes, eventsRes, initialThemes] = await Promise.all([
    listDepartments(),
    admin
      .from("artworks")
      .select(AUTHOR_ARTWORK_SELECT)
      .eq("submitted_by", user.id)
      .order("created_at", { ascending: false }),
    admin
      .from("events")
      .select(EVENT_SELECT).eq("is_published", true)
      .order("starts_at", { ascending: false }),
    listThemes(false),
  ]);

  const mappedArtworks: AdminArtworkRecord[] = (
    (artworksRes.data ?? []) as unknown as JoinedArtworkRow[]
  ).map(mapJoinedArtworkRow);
  // Resolve only against this user's current submissions, including old notifications.
  const target = decisionId ? mappedArtworks.find(art => art.reviews?.some(r => r.id === decisionId)) : undefined;
  const targetEvent = eventsRes.data?.find(e => e.id === target?.event_id);
  if (target && (!target.event_id || isOnDisplay(targetEvent)) && target.status === "PUBLISHED" && target.reviews?.[0]?.id === decisionId) {
    redirect(`/artwork/${encodeURIComponent(target.slug)}`);
  }
  const initialArtworks = attachArtworkImages(
    mappedArtworks,
    await fetchImagesForArtworks(mappedArtworks.map((artwork) => artwork.id))
  );

  const initialEvents: ExhibitionEvent[] = (
    (eventsRes.data ?? []) as ExhibitionEvent[]
  ).map(enrichEventWithPhase);


  return (
    <MyArtworksStudio
      key={openSubmission ? submissionLink(eventId) : studioPath}
      decisionId={target ? decisionId : undefined}
      openSubmission={openSubmission}
      initialEventId={eventId}
      user={user}
      initialArtworks={initialArtworks}
      departments={departments}
      initialEvents={initialEvents}
      initialThemes={initialThemes}
    />
  );
}

function MyArtworksSkeleton() {
  return (
    <div className="gallery-page gallery-management gallery-surface min-h-screen bg-white">
      <div className="h-[66px] border-b border-[#e7e7e9]" />
      <div className="mx-auto max-w-[1140px] space-y-6 px-5 pt-8 sm:px-8">
        <div className="h-14 w-72 animate-pulse rounded-2xl bg-[#f3f3f6]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-72 animate-pulse rounded-[18px] bg-[#faf9fb]" />
          <div className="h-72 animate-pulse rounded-[18px] bg-[#faf9fb]" />
        </div>
      </div>
    </div>
  );
}

export default function MyArtworksPage(props: StudioPageProps) {
  return (
    <Suspense fallback={<MyArtworksSkeleton />}>
      <MyArtworksStream {...props} />
    </Suspense>
  );
}
