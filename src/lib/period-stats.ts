import { reportSources } from "./reports/sources";
import type { PeriodStats } from "@/lib/comparison-types";

// Each day starts at the opening time, not midnight. A partial last day
// counts once. Both periods share the same elapsed time in matched mode.
export const comparisonSql = `
with selected as (
  select id,name,starts_at,ends_at,voting_starts_at,voting_ends_at,
    case when now()<starts_at then 'UPCOMING' when now()>=ends_at then 'ENDED' else 'ACTIVE' end phase,
    greatest(interval '0',least(ends_at,now())-starts_at) elapsed
  from public.events where is_published and id in ($1::uuid,$2::uuid)
), periods as (
  select *, starts_at + case when $3::boolean and min(elapsed) over () > interval '0'
    then min(elapsed) over () else elapsed end cutoff
  from selected
), ${reportSources(true)}, works as (
  select a.id,a.event_id,a.theme_names,a.author_key
  from source_works a join periods p on p.id=a.event_id
  where a.status='PUBLISHED' and a.published_at<=p.cutoff
    and p.phase <> 'UPCOMING'
), themes as (
  select w.event_id, coalesce(t.name,'Chưa phân loại') name,count(distinct w.id) as count
  from works w left join lateral unnest(w.theme_names) t(name) on true group by 1,2
), actions as (
  select artwork_id,event_id,created_at,kind='VOTE' is_vote from source_actions
), counts as (
  select p.id,least(floor(extract(epoch from (a.created_at-p.starts_at))/86400)+1,
    greatest(1,ceil(extract(epoch from (p.cutoff-p.starts_at))/86400))) as day,
    count(*) filter(where is_vote) votes,count(*) filter(where not is_vote) downloads
  from actions a join works w on w.id=a.artwork_id and w.event_id=a.event_id join periods p on p.id=w.event_id
  where a.created_at between p.starts_at and p.cutoff
    and (not a.is_vote or (a.created_at>=p.voting_starts_at and a.created_at<p.voting_ends_at)) group by 1,2
)
select p.id,p.name,p.phase,
  (select snapshot_data->'report'->'period' from public.event_report_snapshots
   where event_id=p.id and reopened_at is null and p.cutoff=p.ends_at) frozen,p.starts_at "startsAt",p.ends_at "endsAt",
  case when phase='UPCOMING' then 0 else greatest(1,ceil(extract(epoch from (cutoff-starts_at))/86400))::int end days,
  case when phase<>'UPCOMING' then (select count(*)::int from works w where w.event_id=p.id) end artworks,
  case when phase<>'UPCOMING' then (select count(distinct author_key)::int from works w where w.event_id=p.id) end authors,
  array(select json_build_object('name',t.name,'count',t.count) from themes t where t.event_id=p.id order by t.count desc,t.name) themes,
  array(select json_build_object('day',day,'votes',votes,'downloads',downloads) from counts c where c.id=p.id order by day) daily
from periods p order by p.id=$1 desc`;

export type Result = Omit<PeriodStats,"votes" | "downloads" | "startsAt" | "endsAt"> & {
  startsAt: Date; endsAt: Date; frozen?: PeriodStats | null;
};

export function buildPeriod(row: Result): PeriodStats {
  if(row.frozen) return row.frozen;
  // First full day after download tracking was introduced in this project.
  const trackedFrom = Date.parse(process.env.DOWNLOAD_TRACKING_FROM || "2026-12-24T00:00:00+07:00");
  const byDay = new Map(row.daily.map(item => [item.day,item]));
  const daily = Array.from({length:row.days}, (_, i) => {
    const item = byDay.get(i+1);
    const covered = row.startsAt.getTime() + i*86400000 >= trackedFrom;
    return { day:i+1, votes:item?.votes ?? 0, downloads:covered ? item?.downloads ?? 0 : null };
  });
  return {
    ...row, startsAt:row.startsAt.toISOString(), endsAt:row.endsAt.toISOString(), daily,
    votes:row.days ? daily.reduce((n,d)=>n+d.votes,0) : null,
    downloads:row.days && daily.every(d=>d.downloads !== null)
      ? daily.reduce((n,d)=>n+(d.downloads ?? 0),0) : null,
  };
}
