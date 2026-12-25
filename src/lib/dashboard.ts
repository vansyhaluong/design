import { query } from "./db";
import type { DashboardReport } from "./dashboard-types";

// Calendar days are local to TDC. Published inventory is dated by its latest
// approval; engagement on older works is counted by interaction time.
const reportSql = `
with bounds as (
  select $2::date::timestamp at time zone 'Asia/Ho_Chi_Minh' as start_at,
         ($3::date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh' as end_at
), works as (
  select id, title, slug, author_name, theme_ids, status, created_at,
    nullif(lower(trim(author_name)),'') author_key,
    coalesce(reviewed_at,created_at) published_at, coalesce(cover_thumb_url,cover_image_url) image
  from public.artworks where $1::uuid is null or event_id=$1
), published as (
  select * from works where status='PUBLISHED'
), inventory as (
  select * from published,bounds where (start_at is null or published_at>=start_at) and published_at<end_at
), themes as (
  select coalesce(t.name,'Chưa phân loại') as name, count(distinct i.id) as count
  from inventory i left join lateral unnest(i.theme_ids) as tid on true
  left join public.exhibition_themes t on t.id=tid
  group by 1 order by 2 desc,1
), interactions as (
  select artwork_id,created_at,'VOTE' as kind from public.votes
  union all
  select artwork_id,created_at,kind from public.artwork_interactions where kind in ('IMAGE','ZIP')
), daily as (
  select artwork_id,(e.created_at at time zone 'Asia/Ho_Chi_Minh')::date as day,
    count(*) filter(where kind='VOTE') as votes,
    count(*) filter(where kind in ('IMAGE','ZIP')) as downloads
  from interactions e join published p on p.id=e.artwork_id cross join bounds
  where (start_at is null or e.created_at>=start_at) and e.created_at<end_at
  group by 1,2
), scores as (
  select artwork_id, sum(votes) votes,sum(downloads) downloads from daily group by 1
), ranked as (
  select p.id,p.slug,p.title,p.author_name as author,p.image,s.votes,s.downloads
  from scores s join published p on p.id=s.artwork_id
), span as (
  select coalesce($2::date,least(min(day),$3::date-6)) as first_day, $3::date as last_day from daily
), buckets as (
  select first_day,last_day,case when last_day-first_day>730 then 'year'
    when last_day-first_day>90 then 'month' else 'day' end as unit from span
), series as (
  select to_char(t,case unit when 'year' then 'YYYY' when 'month' then 'MM/YYYY'
    else 'DD/MM' end) as label,
    coalesce(sum(votes),0) votes, coalesce(sum(downloads),0) downloads
  from buckets cross join lateral generate_series(date_trunc(unit,first_day::timestamp),
    last_day::timestamp,('1 '||unit)::interval) t
  left join daily on date_trunc(unit,day::timestamp)=t group by t,unit order by t
), history as (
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
  where e.is_published and ($1 is null or e.id=$1) and x.at<=now()
), recent as (
  select id,title,actor,action,at from history,bounds where (start_at is null or at>=start_at)
    and at<end_at order by at desc,id limit 7
)
select json_build_object(
  'totals',json_build_object('artworks',(select count(*) from inventory),
    'authors',(select count(distinct author_key) from inventory),
    'votes',coalesce((select sum(votes) from scores),0),
    'downloads',coalesce((select sum(downloads) from scores),0)),
  'series',array(select row_to_json(s) from series s),
  'themes',array(select row_to_json(t) from themes t),
  'activity',array(select row_to_json(h) from recent h),
  'leaders',json_build_object(
    'votes',array(select row_to_json(r) from ranked r where votes>0 order by votes desc,id limit 5),
    'downloads',array(select row_to_json(r) from ranked r where downloads>0 order by downloads desc,id limit 5))
) as report`;

export async function dashboardReport(event: string | null, from: string | null, to: string) {
  const [row] = await query<{report: DashboardReport}>(reportSql, [event,from,to]);
  return row.report;
}
