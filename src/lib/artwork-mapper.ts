import type {
  AdminArtworkRecord,
  ArtworkExhibitMode,
  ArtworkMediaType,
  ArtworkStatus,
} from "@/types/database";

export const ARTWORK_ADMIN_SELECT =
  "id, slug, title, author_name, student_id, class_name, theme_ids, theme_suggestion, course_id, event_id, submitted_by, concept_description, media_type, youtube_url, youtube_video_id, youtube_duration_sec, cover_image_url, cover_thumb_url, cover_storage_path, status, exhibit_mode, exhibit_code, exhibit_location_note, qr_token, reviewed_by, reviewed_at, rejection_reason, vote_count, created_at, updated_at, courses(name), events(id, code, name, starts_at, ends_at)";

export interface JoinedArtworkRow {
  id: string;
  slug: string;
  title: string;
  author_name: string;
  student_id: string | null;
  class_name: string | null;
  theme_ids: string[];
  theme_suggestion: string | null;
  course_id: string | null;
  event_id: string | null;
  submitted_by: string | null;
  concept_description: string | null;
  media_type: ArtworkMediaType | null;
  youtube_url: string | null;
  youtube_video_id: string | null;
  youtube_duration_sec: number | null;
  cover_image_url: string;
  cover_thumb_url: string;
  cover_storage_path: string | null;
  status: ArtworkStatus;
  exhibit_mode: ArtworkExhibitMode;
  exhibit_code: string | null;
  exhibit_location_note: string | null;
  qr_token: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  vote_count: number;
  created_at: string;
  updated_at: string;
  courses: { name: string } | Array<{ name: string }> | null;
  events:
    | {
        id: string;
        code: string;
        name: string;
        starts_at: string;
        ends_at: string;
      }
    | Array<{
        id: string;
        code: string;
        name: string;
        starts_at: string;
        ends_at: string;
      }>
    | null;
}

export function mapJoinedArtworkRow(row: JoinedArtworkRow): AdminArtworkRecord {
  const courseName = Array.isArray(row.courses)
    ? (row.courses[0]?.name ?? null)
    : (row.courses?.name ?? null);

  const eventObj = Array.isArray(row.events)
    ? (row.events[0] ?? null)
    : (row.events ?? null);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    author_name: row.author_name,
    student_id: row.student_id,
    class_name: row.class_name,
    theme_ids: row.theme_ids,
    theme_suggestion: row.theme_suggestion,
    course_id: row.course_id,
    course_name: courseName,
    event_id: row.event_id,
    event_code: eventObj?.code ?? null,
    event_name: eventObj?.name ?? null,
    event_starts_at: eventObj?.starts_at ?? null,
    event_ends_at: eventObj?.ends_at ?? null,
    submitted_by: row.submitted_by,
    concept_description: row.concept_description,
    media_type: row.media_type === "VIDEO" ? "VIDEO" : "IMAGE",
    youtube_url: row.youtube_url,
    youtube_video_id: row.youtube_video_id,
    youtube_duration_sec: row.youtube_duration_sec,
    cover_image_url: row.cover_image_url,
    cover_thumb_url: row.cover_thumb_url,
    cover_storage_path: row.cover_storage_path,
    status: row.status,
    exhibit_mode: row.exhibit_mode,
    exhibit_code: row.exhibit_code,
    exhibit_location_note: row.exhibit_location_note,
    qr_token: row.qr_token,
    reviewed_by: row.reviewed_by,
    reviewed_at: row.reviewed_at,
    rejection_reason: row.rejection_reason,
    vote_count: row.vote_count ?? 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}
