-- Upgrade the original gallery table even if CREATE TABLE IF NOT EXISTS skipped it.
alter table public.artwork_images
  add column if not exists thumb_url text,
  add column if not exists created_at timestamptz not null default now(),
  alter column storage_path drop not null;

-- Legacy images may only have a full-size URL.
update public.artwork_images set thumb_url = image_url where thumb_url is null;
alter table public.artwork_images alter column thumb_url set not null;

notify pgrst, 'reload schema';
