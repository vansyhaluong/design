import { reviewerEvent, mayReview } from "@/lib/reviewer-scope";
import { listDepartments } from "@/lib/department-data";
import { listThemes } from "@/lib/theme-server";
import { listExhibitLocations } from "@/lib/exhibit-locations";
import { Suspense } from "react";
import { io } from "next/cache";
import type { Metadata } from "next";
import { isAdminEmail, requireReviewer } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  REVIEW_QUEUE_SELECT,
  mapJoinedArtworkRow,
  type JoinedArtworkRow,
} from "@/lib/artwork-mapper";
import { enrichEventWithPhase, EVENT_SELECT } from "@/lib/events";
import { AdminArtworkManager } from "@/components/admin/AdminArtworkManager";
import {
  attachArtworkImages,
  fetchImagesForArtworks,
} from "@/lib/artwork-images";
import type {
  AdminArtworkRecord,
  ExhibitionEvent,
  Profile,
  UserRole,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Quản trị & Duyệt tác phẩm — Trường Cao Đẳng Công Nghệ Thủ Đức",
  description:
    "Quản lý sự kiện, khoa, chủ đề và xét duyệt tác phẩm sinh viên tại Trường Cao Đẳng Công Nghệ Thủ Đức.",
};

async function AdminArtworkStream() {
  await io();
  const actor = await requireReviewer();
  const supabaseAdmin = createSupabaseAdminClient();
  const isAdmin = actor.role === "ADMIN";

  const queue = supabaseAdmin.from("artworks").select(REVIEW_QUEUE_SELECT);
  if (actor.role === "TEACHER") queue.in("department_id",actor.teacher_department_ids ?? []);
  const [departments, artworksRes, initialThemes, eventsRes, usersRes, locations] = await Promise.all([
    listDepartments(),
    queue.order("created_at", { ascending: false }),
    listThemes(true),
    supabaseAdmin
      .from("events")
      .select(EVENT_SELECT)
      .order("starts_at", { ascending: false }),
    isAdmin
      ? supabaseAdmin
          .from("profiles")
          .select("id, email, full_name, avatar_url, role, teacher_department_ids, created_at")
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as Profile[] }),
    listExhibitLocations(),
  ]);

  const mappedArtworks: AdminArtworkRecord[] = (
    (artworksRes.data ?? []) as unknown as JoinedArtworkRow[]
  ).map(mapJoinedArtworkRow);
  const initialArtworks = attachArtworkImages(
    mappedArtworks,
    await fetchImagesForArtworks(mappedArtworks.map((artwork) => artwork.id))
  );

  const initialEvents: ExhibitionEvent[] = (
    (eventsRes.data ?? []) as ExhibitionEvent[]
  ).filter(event => reviewerEvent(actor,event)).map(enrichEventWithPhase);
  const initialUsers: Profile[] = ((usersRes.data ?? []) as Profile[]).map(
    (p) => ({
      ...p,
      role: isAdminEmail(p.email) ? ("ADMIN" as UserRole) : p.role,
    })
  );

  return (
    <AdminArtworkManager
      admin={actor}
      initialArtworks={initialArtworks}
      initialThemes={initialThemes}
      initialDepartments={departments.filter(d=>mayReview(actor,d.id))}
      initialEvents={initialEvents}
      initialUsers={initialUsers}
      initialLocations={locations}
    />
  );
}

function AdminLoadingSkeleton() {
  return (
    <div className="gallery-page gallery-management gallery-surface min-h-screen bg-white">
      <div className="h-[68px] border-b border-[#e7e7e9]" />
      <div className="mx-auto max-w-[1320px] space-y-6 px-5 pt-8 sm:px-8">
        <div className="h-16 w-72 animate-pulse rounded-2xl bg-[#f3f3f6]" />
        <div className="h-10 w-full max-w-md animate-pulse rounded-full bg-[#f3f3f6]" />
        <div className="h-80 animate-pulse rounded-[18px] bg-[#faf9fb] ring-1 ring-black/[0.04]" />
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminLoadingSkeleton />}>
      <AdminArtworkStream />
    </Suspense>
  );
}
