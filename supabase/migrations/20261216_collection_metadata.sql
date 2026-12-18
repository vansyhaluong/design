alter table public.artwork_images
  add column if not exists title text,
  add column if not exists caption text;

notify pgrst, 'reload schema';
