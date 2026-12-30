-- The gallery seeks to a (created_at, id) pair, newest first, UUID ascending on ties.
create index if not exists artworks_public_gallery_cursor
  on public.artworks (created_at desc, id asc)
  where status = 'PUBLISHED';
