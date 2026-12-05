export type UserRole = "VOTER" | "ADMIN";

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

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  created_at: string;
}

export interface Artwork {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  student_name: string;
  student_class: string | null;
  category_id: string | null;
  image_url: string;
  thumbnail_url: string | null;
  ai_critique: string | null;
  qr_code_url: string | null;
  votes_count: number;
  views_count: number;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Vote {
  id: string;
  artwork_id: string;
  user_id: string;
  created_at: string;
}

export interface Comment {
  id: string;
  artwork_id: string;
  user_id: string;
  content: string;
  created_at: string;
}
