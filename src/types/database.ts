export type UserRole = "VOTER" | "ADMIN";
export type ArtworkStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type ArtworkExhibitMode = "VIRTUAL" | "EXHIBITED";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
}

export interface Course {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
}

export interface AdminArtworkRecord {
  id: string;
  slug: string;
  title: string;
  author_name: string;
  student_id: string | null;
  class_name: string | null;
  course_id: string | null;
  course_name: string | null;
  concept_description: string | null;
  cover_image_url: string;
  cover_thumb_url: string;
  cover_storage_path: string | null;
  status: ArtworkStatus;
  exhibit_mode: ArtworkExhibitMode;
  exhibit_code: string | null;
  exhibit_location_note: string | null;
  vote_count: number;
  created_at: string;
  updated_at: string;
}
