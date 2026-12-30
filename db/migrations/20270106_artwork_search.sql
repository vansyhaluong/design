-- Run as one transaction. No changes to existing artwork rows or visibility policies.
begin;
set local lock_timeout = '3s';
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create schema if not exists tdc_search;
-- The index expression also runs on inserts and updates under RLS.
grant usage on schema tdc_search to authenticated, service_role;

-- The dictionary is pinned. REINDEX the document index if its rules ever change.
create or replace function tdc_search.fold(value text)
returns text language sql immutable parallel safe
as $$
  select trim(regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(value,''))),
                            '[^a-z0-9]+', ' ', 'g'))
$$;

create or replace function tdc_search.document(
  title text, author_name text, project jsonb, description text, code text, place text
) returns text language sql immutable parallel safe
as $$
  select tdc_search.fold(coalesce(title,'') || ' ' || coalesce(author_name,'') || ' ' ||
    coalesce(jsonb_path_query_array(project, '$.members[*].name')::text,'') || ' ' ||
    coalesce(description,'') || ' ' || coalesce(code,'') || ' ' || coalesce(place,''))
$$;

create index if not exists artworks_public_search_trgm on public.artworks
using gin (tdc_search.document(title,author_name,project,concept_description,exhibit_code,exhibit_location_note)
           extensions.gin_trgm_ops)
where status = 'PUBLISHED';

create index if not exists artworks_public_theme_ids on public.artworks using gin (theme_ids)
where status = 'PUBLISHED';
commit;
