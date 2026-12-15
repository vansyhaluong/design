-- Run after 20261215_exhibition_themes.sql. No test rows survive.
begin;
set local role service_role;
do $$
declare
  a uuid;
  b uuid;
  c uuid;
  art uuid;
  suffix text := gen_random_uuid()::text;
begin
  insert into exhibition_themes(name,slug) values('Test A','a'||suffix) returning id into a;
  insert into exhibition_themes(name,slug) values('Test B','b'||suffix) returning id into b;
  insert into artworks(slug,title,author_name,status,cover_image_url,cover_thumb_url,theme_ids,theme_suggestion)
    values(suffix,'Test','Test','PENDING','/test','/test',array[a,b],'Test C') returning id into art;
  begin
    update artworks set status='PUBLISHED' where id=art;
    raise exception using errcode='XX000', message='Published unresolved proposal';
  exception when raise_exception or check_violation then null;
  end;
  c := resolve_exhibition_theme(art,'Test C',null,'Test C','c'||suffix);
  assert (select theme_ids=array[a,b,c] and theme_suggestion is null and status='PENDING' from artworks where id=art);
  begin
    update artworks set theme_suggestion='Fourth' where id=art;
    raise exception using errcode='XX000', message='Exceeded topic limit';
  exception when check_violation then null;
  end;
  perform merge_exhibition_themes(c,b);
  assert (select theme_ids=array[a,b] from artworks where id=art);
  update artworks set theme_ids=array[a],theme_suggestion='Test B' where id=art;
  perform resolve_exhibition_theme(art,'Test B',b,null,null);
  update artworks set status='PUBLISHED' where id=art;
  update exhibition_themes set active=false where id=b;
  assert (select theme_ids=array[a,b] from artworks where id=art);
  update artworks set theme_ids=array[a] where id=art;
  begin
    update artworks set theme_ids=array[b] where id=art;
    raise exception using errcode='XX000', message='Assigned hidden topic';
  exception when raise_exception then null;
  end;
  begin
    update artworks set theme_ids=array[a,a] where id=art;
    raise exception using errcode='XX000', message='Assigned duplicate';
  exception when raise_exception then null;
  end;
end $$;
rollback;
