begin;
alter table public.profiles add column if not exists teacher_department_ids uuid[] not null default '{}';

-- Only the server may assign departments. Lock the profile while checking a write.
create or replace function public.guard_teacher_write()
returns trigger language plpgsql set search_path='' as $$
declare
  headers jsonb := nullif(current_setting('request.headers',true),'')::jsonb;
  ids uuid[];
begin
  if headers->>'x-artwork-review-role' = 'TEACHER' then
    select teacher_department_ids into ids from public.profiles
      where id=(headers->>'x-teacher-id')::uuid and role='TEACHER' for share;
    if not coalesce(new.department_id=any(ids),false)
       or (tg_op='UPDATE' and not coalesce(old.department_id=any(ids),false)) then
      raise exception 'Invalid teacher scope' using errcode='42501';
    end if;
  end if;
  return new;
end $$;
create or replace trigger guard_teacher_write before insert or update on public.artworks
  for each row execute function public.guard_teacher_write();

create or replace function public.reviewer_has_work(viewer uuid, work uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles p join public.artworks a on a.id=work
    where p.id=viewer and (p.role='ADMIN' or
      (p.role='TEACHER' and a.department_id=any(p.teacher_department_ids))));
$$;
revoke all on function public.reviewer_has_work(uuid,uuid) from public,anon,authenticated;
grant execute on function public.reviewer_has_work(uuid,uuid) to service_role;
create or replace function public.my_review_notification(work uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select public.reviewer_has_work(auth.uid(),work);
$$;
revoke all on function public.my_review_notification(uuid) from public,anon;
grant execute on function public.my_review_notification(uuid) to authenticated;
alter policy reviewer_events on public.review_notifications
  using (public.my_review_notification(artwork_id));

create or replace function public.event_reminders(viewer uuid, audience text)
returns table(id text, event_id uuid, event_name text, kind text, created_at timestamptz,
  milestone timestamptz, decision_id uuid, title text, pending bigint)
language sql stable security invoker set search_path='' as $$
  with events as (
    select * from public.events where is_published and award_results is null
      and (audience <> 'TEACHER' or exists (
        select 1 from public.profiles p where p.id=viewer and p.role='TEACHER'
        and cardinality(p.teacher_department_ids)>0
        and (department_ids is null or department_ids && p.teacher_department_ids)))
  ), eligible as (
    select e.id, e.name, 'RESUBMIT' kind,
      greatest(e.created_at, e.submission_starts_at, e.submission_ends_at - interval '24 hours', r.rejected_at) since,
      e.submission_ends_at milestone, r.id decision, a.title, null::bigint pending
    from events e join public.artworks a on a.event_id=e.id
    cross join lateral (
      select id,rejected_at from public.artwork_rejections where artwork_id=a.id
      order by rejected_at desc,id desc limit 1
    ) r
    where audience='AUTHOR' and a.submitted_by=viewer and a.status='REJECTED'
      and now()>=e.submission_starts_at and now()<e.submission_ends_at
      and (audience='ADMIN' or public.reviewer_has_work(viewer,a.id)) and now()>=e.submission_ends_at - interval '24 hours'
    union all
    select e.id,e.name,'REVIEW',greatest(e.created_at,e.submission_ends_at),e.submission_ends_at,
      null,null,count(*)
    from events e join public.artworks a on a.event_id=e.id and a.status='PENDING'
    where audience in ('ADMIN','TEACHER') and now()>=e.submission_ends_at and now()<e.voting_ends_at
    group by e.id,e.name,e.created_at,e.submission_ends_at
    union all
    select id,name,'OPENING',greatest(created_at,starts_at-interval '24 hours'),starts_at,null,null,null
    from events where audience in ('ADMIN','TEACHER')
      and now()>=starts_at-interval '24 hours' and now()<starts_at
    union all
    select id,name,'VOTE_END',greatest(created_at,voting_starts_at,voting_ends_at-interval '24 hours'),
      voting_ends_at,null,null,null
    from events where audience='ADMIN' and now()>=voting_starts_at
      and now()>=voting_ends_at-interval '24 hours' and now()<voting_ends_at
    union all
    select id,name,'AWARDS',greatest(created_at,voting_ends_at),voting_ends_at,null,null,null
    from events e where audience='ADMIN' and now()>=voting_ends_at
      and coalesce(jsonb_array_length(prizes),3)>0
      and exists (select 1 from public.artworks a where a.event_id=e.id and a.status='PUBLISHED')
  )
  select concat_ws(':','event',kind,id,extract(epoch from milestone),decision),
    id,name,kind,since,milestone,decision,title,pending from eligible;
$$;

create or replace function public.review_inbox(viewer uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  with inbox as (
    select n.*, (n.status='PENDING' and r.notification_id is null) as unread
    from public.review_notifications n left join public.review_notification_reads r
      on r.notification_id=n.id and r.reviewer_id=viewer
    where public.reviewer_has_work(viewer,n.artwork_id)
  ), recent as (
    select * from inbox order by created_at desc limit 30
  )
  select jsonb_build_object(
    'unread', (select count(*) from inbox where unread),
    'items', coalesce(jsonb_agg(to_jsonb(recent) || jsonb_build_object(
      'title', a.title, 'author_name', a.author_name, 'thumbnail', coalesce(nullif(a.cover_thumb_url,''),a.cover_image_url),
      'format', case when a.media_type='VIDEO' then 'VIDEO'
        when exists(select 1 from public.artwork_images i where i.artwork_id=a.id offset 1) then 'COLLECTION'
        else 'IMAGE' end
    ) order by recent.created_at desc), '[]'::jsonb)
  ) from recent join public.artworks a on a.id=recent.artwork_id;
$$;

create or replace function public.read_review_notifications(viewer uuid, notice uuid, through_time timestamptz)
returns void language sql security invoker set search_path='' as $$
  insert into public.review_notification_reads(reviewer_id,notification_id)
  select viewer,id from public.review_notifications where status='PENDING'
    and public.reviewer_has_work(viewer,artwork_id)
    and (id=notice or (notice is null and created_at<=through_time))
  on conflict do nothing;
$$;
revoke all on function public.review_inbox(uuid), public.read_review_notifications(uuid,uuid,timestamptz) from public, anon, authenticated;
grant execute on function public.review_inbox(uuid), public.read_review_notifications(uuid,uuid,timestamptz) to service_role;
notify pgrst, 'reload schema';
commit;
