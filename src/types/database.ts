export type UserRole = "VOTER" | "TEACHER" | "ADMIN";
export type ArtworkStatus =
  | "DRAFT"
  | "PENDING"
  | "PUBLISHED"
  | "REJECTED"
  | "ARCHIVED";
export type ArtworkExhibitMode = "VIRTUAL" | "EXHIBITED";
export interface ExhibitLocation {
  id: string;
  name: string;
  active: boolean;
}
export type ArtworkMediaType = "IMAGE" | "VIDEO";

export interface ArtworkImage {
  title?: string | null;
  caption?: string | null;
  id: string;
  image_url: string;
  thumb_url: string;
  storage_path: string | null;
  sort_order: number;
}
export type EventPhase = "UPCOMING" | "ACTIVE" | "ENDED";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  teacher_department_ids?: string[];
  created_at: string;
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  teacher_department_ids?: string[];
}

export interface Course {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
}

export interface ExhibitionEvent {
  department_ids?: string[] | null;
  report_standings?: import("@/lib/awards").Results["standings"] | null;
  prizes?: import("@/lib/awards").Prize[] | null;
  award_results?: import("@/lib/awards").Results | null;
  award_revision?: number;
  image_url?: string | null;
  banner_enabled?: boolean;
  homepage_artworks?: boolean | null;
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_published: boolean;
  submission_starts_at: string;
  submission_ends_at: string;
  voting_starts_at: string;
  voting_ends_at: string;
  submissionPhase?: EventPhase;
  votingPhase?: EventPhase;
  starts_at: string;
  ends_at: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  phase?: EventPhase;
  artwork_count?: number;
  pending_count?: number;
}

export interface ArtworkReview {
  id: string;
  reviewer_name?: string;
  reviewer_role?: "ADMIN" | "TEACHER" | null;
  reviewed_at: string;
  reason?: string;
}

export interface AdminArtworkRecord {
  project?: import("@/lib/project").Project | null;
  reviews?: ArtworkReview[];
  theme_ids: string[];
  theme_suggestion: string | null;
  id: string;
  slug: string;
  title: string;
  author_name: string;
  student_id: string | null;
  class_name: string | null;
  course_id: string | null;
  course_name: string | null;
  department_id?: string | null;
  event_id: string | null;
  event_code: string | null;
  event_name: string | null;
  event_starts_at: string | null;
  event_ends_at: string | null;
  submitted_by: string | null;
  concept_description: string | null;
  media_type: ArtworkMediaType;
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
  images?: ArtworkImage[];
}
