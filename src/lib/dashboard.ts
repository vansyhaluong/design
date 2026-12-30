import { history, reportSources } from "./reports/sources";
import { query } from "./db";
import type { DashboardReport } from "./dashboard-types";
import { legacyReviewRows, reviewRowsSql, summarizeReviews, type ReviewRow, type ReviewSource } from "./review-stats";

// Calendar days are local to TDC. Published inventory is dated by its latest
// approval; engagement on older works is counted by interaction time.
const reportSql = `
with bounds as (
  select $2::date::timestamp at time zone 'Asia/Ho_Chi_Minh' as start_at,
         ($3::date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh' as end_at
), ${reportSources(false)}, works as (
  select * from source_works where $4::uuid is null or department_id=$4
), published as (
  select * from works where status='PUBLISHED'
), inventory as (
  select * from published,bounds where (start_at is null or published_at>=start_at) and published_at<end_at
), themes as (
  select coalesce(t.name,'Chưa phân loại') as name, count(distinct i.id) as count
  from inventory i left join lateral unnest(i.theme_names) t(name) on true
  group by 1 order by 2 desc,1
), daily as (
  select artwork_id,(e.created_at at time zone 'Asia/Ho_Chi_Minh')::date as day,
    count(*) filter(where kind='VOTE') as votes,
    count(*) filter(where kind in ('IMAGE','ZIP')) as downloads
  from source_actions e join published p on p.id=e.artwork_id cross join bounds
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
), live_history as (${history}), history as (
  select * from live_history where not exists(select 1 from archives)
  union all
  select h.* from archives s cross join lateral jsonb_to_recordset(nullif(s.facts->'activity','null'))
    h(id text,artwork_id uuid,title text,actor text,action text,at timestamptz)
), recent as (
  select id,title,actor,action,at from history,bounds where (start_at is null or at>=start_at)
    and at<end_at and ($4::uuid is null or artwork_id in (select id from works))
    order by at desc,id limit 7
)
select json_build_object(
  'finalized',exists(select 1 from archives),
  'totals',coalesce((select json_build_object('artworks',period->'artworks','authors',period->'authors',
    'votes',period->'votes','downloads',period->'downloads') from archives,bounds
    where $4::uuid is null and start_at is null and end_at>=(period->>'endsAt')::timestamptz),
    json_build_object('artworks',(select count(*) from inventory),
    'authors',(select count(distinct author_key) from inventory),
    'votes',coalesce((select sum(votes) from scores),0),
    'downloads',coalesce((select sum(downloads) from scores),0))),
  'series',array(select row_to_json(s) from series s),
  'departmentUnavailable',$4::uuid is not null and exists(
    select 1 from archives where facts->'works'->0 is not null and not (facts->'works'->0 ? 'department_id')
  ),
  'themes',array(select row_to_json(t) from themes t),
  'activity',array(select row_to_json(h) from recent h),
  'leaders',json_build_object(
    'votes',array(select row_to_json(r) from ranked r where votes>0 order by votes desc,id limit 5),
    'downloads',array(select row_to_json(r) from ranked r where downloads>0 order by downloads desc,id limit 5))
) as report,
case when $4::uuid is not null then array(select id from works) end as work_ids,
case when exists(select 1 from archives) then
  (select coalesce(snapshot_data->'report'->'reviews',
     jsonb_build_object('legacy',snapshot_data->'report'->'works'))
   from public.event_report_snapshots where event_id=$1 and reopened_at is null)
else jsonb_build_object('rows',(${reviewRowsSql})) end as review_source`;

export async function dashboardReport(event: string | null, from: string | null, to: string, department: string | null = null) {
  type Source = { rows: ReviewRow[]; stats?: ReviewSource["stats"] }
    | {legacy: Parameters<typeof legacyReviewRows>[0]};
  const [{report,review_source:source,work_ids}] = await query<{
    report: Omit<DashboardReport,"reviews">; review_source:Source; work_ids:string[] | null;
  }>(reportSql, [event,from,to,department]);
  const ids = work_ids ? new Set(work_ids) : null;
  const legacy = "legacy" in source;
  const rows = legacy ? legacyReviewRows(source.legacy) : source.rows;
  const reviews = !ids && !legacy && source.stats && !from &&
    rows.every(row=>row.day<=to && row.entries.every(action=>action.day<=to))
      ? source.stats
      : summarizeReviews(ids ? rows.filter(row=>ids.has(row.id)) : rows, from, to, legacy).stats;
  return {...report,reviews};
}
