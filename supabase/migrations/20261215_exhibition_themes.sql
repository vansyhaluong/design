-- Only the server's service role manages the catalogue. No course data is overwritten.
create table public.exhibition_themes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  slug text unique not null check (slug <> ''),
  description text not null default '' check (char_length(description) <= 1000),
  active boolean not null default true,
  sort_order integer not null default 0,
  -- Ordered artwork IDs or public URLs of admin-uploaded images.
  covers text[] not null default '{}' check (cardinality(covers) <= 3)
);
alter table public.exhibition_themes enable row level security;
revoke all on public.exhibition_themes from anon, authenticated;
grant select, insert, update, delete on public.exhibition_themes to service_role;

alter table public.artworks
  add column theme_ids uuid[] not null default '{}',
  add column theme_suggestion text,
  add constraint artwork_theme_limit check (
    cardinality(theme_ids) + (theme_suggestion is not null)::int <= 3
    and (theme_suggestion is null or
      (char_length(trim(theme_suggestion)) between 1 and 80 and status <> 'PUBLISHED'))
  );

insert into public.exhibition_themes (name,slug,sort_order) values
 ('Typography & Poster','typographyposter',10),
 ('Nhiếp ảnh & Ánh sáng','nhiepanhanhsang',20),
 ('Biên tập & Nhận diện','bientapnhandien',30),
 ('Nghệ thuật In ấn','nghethuatinan',40),
 ('Không gian & Chuyển động','khonggianchuyendong',50);

-- Prefer the existing curated course over keywords in generic event descriptions.
update public.artworks a set theme_ids = array(
  select t.id from public.exhibition_themes t
  where t.slug = case c.name
    when 'Poster & Typography' then 'typographyposter'
    when 'Nhiếp ảnh Nghệ thuật' then 'nhiepanhanhsang'
    when 'Thiết kế Biên tập' then 'bientapnhandien'
    when 'Nhận diện Thương hiệu' then 'bientapnhandien'
    when 'Nghệ thuật In ấn' then 'nghethuatinan'
    when 'Đồ họa Chuyển động' then 'khonggianchuyendong'
  end or (t.slug='khonggianchuyendong' and
    (a.media_type='VIDEO' or a.title ~* 'kiến trúc|không gian|chuyển động'))
  order by t.sort_order
) from public.courses c where a.course_id=c.id;

-- Serialize assignments with merges, including writes from concurrent reviewers.
create function public.check_artwork_themes() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  found_count int;
  prior uuid[] := '{}';
begin
  if tg_op='UPDATE' then prior := old.theme_ids; end if;
  perform 1 from exhibition_themes where id=any(new.theme_ids)
    and (active or id=any(prior)) order by id for share;
  get diagnostics found_count = row_count;
  if found_count <> cardinality(new.theme_ids) then
    raise exception 'Chủ đề không hợp lệ, đã ẩn hoặc bị trùng.';
  end if;
  if new.status='PUBLISHED' and (found_count=0 or new.theme_suggestion is not null) then
    raise exception 'Cần duyệt chủ đề trước khi xuất bản.';
  end if;
  return new;
end;
$$;
create trigger check_artwork_themes before insert or update of theme_ids, theme_suggestion, status
on public.artworks for each row execute function public.check_artwork_themes();

create function public.merge_exhibition_themes(source_id uuid, target_id uuid)
returns void language plpgsql set search_path = public, pg_temp as $$
begin
  perform 1 from exhibition_themes where id in (source_id,target_id) order by id for update;
  if source_id=target_id or not exists(select from exhibition_themes where id=source_id)
     or not exists(select from exhibition_themes where id=target_id and active) then
    raise exception 'Vui lòng chọn chủ đề đích đang hoạt động.';
  end if;
  update artworks set theme_ids = case when target_id=any(theme_ids)
    then array_remove(theme_ids,source_id) else array_replace(theme_ids,source_id,target_id) end
    where source_id=any(theme_ids);
  delete from exhibition_themes where id=source_id;
end;
$$;
revoke all on function public.merge_exhibition_themes(uuid,uuid) from public,anon,authenticated;
grant execute on function public.merge_exhibition_themes(uuid,uuid) to service_role;

-- Resolve exactly the proposal reviewed, without publishing the artwork.
create function public.resolve_exhibition_theme(art_id uuid, expected text, target_id uuid, new_name text, new_slug text)
returns uuid language plpgsql set search_path = public, pg_temp as $$
declare
  ids uuid[];
begin
  select theme_ids into ids from artworks where id=art_id and status='PENDING'
    and theme_suggestion=expected for update;
  if not found then raise exception 'Đề xuất đã thay đổi. Hãy tải lại.'; end if;
  if target_id is null then
    insert into exhibition_themes(name, slug, sort_order)
    values(new_name,new_slug,(select coalesce(max(sort_order),0)+10 from exhibition_themes))
    returning id into target_id;
  end if;
  if not exists(select from exhibition_themes where id=target_id and active) then
    raise exception 'Chủ đề không khả dụng.';
  end if;
  update artworks set theme_ids=case when target_id=any(ids) then ids else array_append(ids,target_id) end,
    theme_suggestion=null where id=art_id;
  return target_id;
end;
$$;
revoke all on function public.resolve_exhibition_theme(uuid,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.resolve_exhibition_theme(uuid,text,uuid,text,text) to service_role;
notify pgrst, 'reload schema';
