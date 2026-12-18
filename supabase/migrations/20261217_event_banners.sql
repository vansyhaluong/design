ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS banner_enabled boolean NOT NULL DEFAULT false;

NOTIFY pgrst, 'reload schema';
