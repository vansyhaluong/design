// Preserve timestamps for partial-period comparisons and calendar filters.
// No voter IDs or user profiles are needed for these aggregations.
const works = `
 select a.id,a.event_id,(select name from public.departments where id=a.department_id) department,a.title,a.slug,a.author_name, a.status,
   coalesce('id:' || nullif(upper(regexp_replace(a.student_id,'[[:space:]]+','','g')),''),
     'name:' || nullif(lower(trim(regexp_replace(normalize(a.author_name,NFC),'[[:space:]]+',' ','g'))),'')) author_key,
   coalesce(a.reviewed_at,a.created_at) published_at, coalesce(a.cover_thumb_url,a.cover_image_url) image,
   array(select distinct t.name from public.exhibition_themes t where t.id=any(a.theme_ids)) theme_names
 from public.artworks a`;

const actions = `
 select artwork_id,created_at,'VOTE'::text kind from public.votes
 union all
 select artwork_id,created_at,kind::text from public.artwork_interactions where kind in ('IMAGE','ZIP')`;

export const history = `
  select 'n'||n.id id,w.title,w.author_name actor,
    case n.kind when 'NEW' then 'Đã nộp' else 'Đã nộp lại' end as action,n.created_at as at
  from public.review_notifications n join works w on w.id=n.artwork_id
  union all
  select 'a'||a.id,w.title,a.approver_name,'Đã duyệt',a.approved_at
  from public.artwork_approvals a join works w on w.id=a.artwork_id
  union all
  select 'r'||r.id,w.title,r.reviewer_name,'Đã từ chối',r.rejected_at
  from public.artwork_rejections r join works w on w.id=r.artwork_id
  union all
  select x.action||e.id,e.name,'Sự kiện',x.action,x.at
  from public.events e cross join lateral (values ('Mở nhận bài',e.submission_starts_at),('Đóng nhận bài',e.submission_ends_at),
    ('Khai mạc',e.starts_at),('Kết thúc',e.ends_at),
    ('Mở bình chọn',e.voting_starts_at),('Đóng bình chọn',e.voting_ends_at)) x(action,at)
  where e.is_published and ($1::uuid is null or e.id=$1) and x.at<=now()`;

export const captureSources = `
 with works as (${works} where a.event_id=$1), interactions as (${actions}), history as (${history})
 select jsonb_build_object(
   'works',(select jsonb_agg(w) from works w),
   'actions',(select jsonb_agg(i) from interactions i join works w on i.artwork_id=w.id
     join public.events e on e.id=w.event_id where i.created_at between e.starts_at and e.ends_at),
   'activity',(select jsonb_agg(h) from history h)
 ) as facts`;

// An unfiltered dashboard remains live. A specific event uses its own frozen inputs.
export function reportSources(comparison:boolean) {
  const scope=comparison ? "in (select id from periods)" : "=$1::uuid";
  return `
  archives as (
    select event_id,snapshot_data->'facts' facts,snapshot_data->'report'->'period' period from public.event_report_snapshots
    where reopened_at is null and event_id ${scope}
  ), source_works as (
    ${works} where ${comparison ? "" : "$1::uuid is null or "}
    (a.event_id ${scope} and not exists(select 1 from archives s where s.event_id=a.event_id))
    union all
    select w.* from archives s cross join lateral jsonb_to_recordset(nullif(s.facts->'works','null')) w(
      id uuid,event_id uuid,department text,title text,slug text,author_name text,status text,author_key text,
      published_at timestamptz,image text,theme_names text[])
  ), source_actions as (
    select i.*,w.event_id from (${actions}) i join source_works w on w.id=i.artwork_id
      where not exists(select 1 from archives s where s.event_id=w.event_id)
    union all
    select i.*,s.event_id from archives s cross join lateral jsonb_to_recordset(nullif(s.facts->'actions','null'))
      i(artwork_id uuid,created_at timestamptz,kind text)
  )`;
}
