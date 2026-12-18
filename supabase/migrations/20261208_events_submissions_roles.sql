-- Phase 1 Migration: Events (1-N), 3-Role Auth (VOTER / TEACHER / ADMIN),
-- Student Submissions (IMAGE / VIDEO YouTube), Moderation Status & Review Metadata

-- 1. Extend profiles.role check constraint to include TEACHER
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role = ANY (ARRAY['VOTER'::text, 'TEACHER'::text, 'ADMIN'::text]));

-- 2. Create events table
CREATE TABLE IF NOT EXISTS public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT events_time_range_check CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_events_starts_ends
  ON public.events (starts_at, ends_at);

-- 3. Extend artworks.status check constraint to include PENDING & REJECTED
ALTER TABLE public.artworks DROP CONSTRAINT IF EXISTS artworks_status_check;
ALTER TABLE public.artworks
  ADD CONSTRAINT artworks_status_check
  CHECK (status = ANY (ARRAY['DRAFT'::text, 'PENDING'::text, 'PUBLISHED'::text, 'REJECTED'::text, 'ARCHIVED'::text]));

-- 4. Add event, submission, media (YouTube), and review columns to artworks
ALTER TABLE public.artworks
  ADD COLUMN IF NOT EXISTS event_id uuid REFERENCES public.events(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS submitted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS media_type text NOT NULL DEFAULT 'IMAGE',
  ADD COLUMN IF NOT EXISTS youtube_url text,
  ADD COLUMN IF NOT EXISTS youtube_video_id text,
  ADD COLUMN IF NOT EXISTS youtube_duration_sec integer,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejection_reason text;

ALTER TABLE public.artworks DROP CONSTRAINT IF EXISTS artworks_media_type_check;
ALTER TABLE public.artworks
  ADD CONSTRAINT artworks_media_type_check
  CHECK (media_type = ANY (ARRAY['IMAGE'::text, 'VIDEO'::text]));

-- Backfill qr_token if any existing row has NULL
UPDATE public.artworks
SET qr_token = encode(gen_random_bytes(12), 'hex')
WHERE qr_token IS NULL;

CREATE INDEX IF NOT EXISTS idx_artworks_event_id ON public.artworks (event_id);
CREATE INDEX IF NOT EXISTS idx_artworks_submitted_by ON public.artworks (submitted_by);
CREATE INDEX IF NOT EXISTS idx_artworks_status ON public.artworks (status);

-- 5. Grant PostgREST role permissions & reload schema cache
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.events TO service_role;
GRANT SELECT ON TABLE public.events TO anon, authenticated;
GRANT ALL ON TABLE public.artworks TO service_role;
GRANT ALL ON TABLE public.profiles TO service_role;
GRANT ALL ON TABLE public.votes TO service_role;
GRANT ALL ON TABLE public.courses TO service_role;
NOTIFY pgrst, 'reload schema';
