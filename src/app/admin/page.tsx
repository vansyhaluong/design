import { Suspense } from "react";
import type { Metadata } from "next";
import { isAdminEmail, requireReviewer } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  ARTWORK_ADMIN_SELECT,
  mapJoinedArtworkRow,
  type JoinedArtworkRow,
} from "@/lib/artwork-mapper";
import { enrichEventWithPhase } from "@/lib/events";
import { AdminArtworkManager } from "@/components/admin/AdminArtworkManager";
import {
  attachArtworkImages,
  fetchImagesForArtworks,
} from "@/lib/artwork-images";
import type {
  AdminArtworkRecord,
  Course,
  ExhibitionEvent,
  Profile,
  UserRole,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Quản trị & Duyệt tác phẩm — Trường Cao Đẳng Công Nghệ Thủ Đức",
  description:
    "Khu vực quản trị triển lãm Khoa Công nghệ Thông tin, Trường Cao Đẳng Công Nghệ Thủ Đức: duyệt bài sinh viên, gán vị trí trưng bày, quản lý sự kiện và phân quyền giáo viên.",
};

async function AdminArtworkStream() {
  const actor = await requireReviewer();
  const supabaseAdmin = createSupabaseAdminClient();
  const isAdmin = actor.role === "ADMIN";

  const [artworksRes, coursesRes, eventsRes, usersRes] = await Promise.all([
    supabaseAdmin
      .from("artworks")
      .select(ARTWORK_ADMIN_SELECT)
      .order("created_at", { ascending: false }),
    supabaseAdmin
      .from("courses")
      .select("id, name, slug, sort_order")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabaseAdmin
      .from("events")
      .select(
        "id, code, name, description, starts_at, ends_at, created_by, created_at, updated_at"
      )
      .order("starts_at", { ascending: false }),
    isAdmin
      ? supabaseAdmin
          .from("profiles")
          .select("id, email, full_name, avatar_url, role, created_at")
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as Profile[] }),
  ]);

  const mappedArtworks: AdminArtworkRecord[] = (
    (artworksRes.data ?? []) as unknown as JoinedArtworkRow[]
  ).map(mapJoinedArtworkRow);
  const initialArtworks = attachArtworkImages(
    mappedArtworks,
    await fetchImagesForArtworks(mappedArtworks.map((artwork) => artwork.id))
  );

  const initialCourses: Course[] = (coursesRes.data ?? []) as Course[];
  const initialEvents: ExhibitionEvent[] = (
    (eventsRes.data ?? []) as ExhibitionEvent[]
  ).map(enrichEventWithPhase);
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
      initialCourses={initialCourses}
      initialEvents={initialEvents}
      initialUsers={initialUsers}
    />
  );
}

function AdminLoadingSkeleton() {
  return (
    <div className="gallery-surface min-h-screen bg-white">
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
