import type { PoolClient } from "pg";
import { pool } from "../db";
import { buildPeriod, comparisonSql, type Result } from "../period-stats";
import { defaultPrizes } from "../awards";
import { legacyReviewRows, reviewRowsSql, summarizeReviews, type ReviewRow } from "../review-stats";
import type { ExhibitionEvent } from "../../types/database";

export type Work = {
  department?: string | null; id:string; title:string; author_name:string; student_id:string|null;
  format:string; themes:string|null; status:string; location:string|null;
  created_at:Date; reviewed_at:Date|null; reviewer:string|null; rejection_reason:string|null;
  votes:number; image:string|null; included:boolean;
};

const worksSql = `
select a.id,(select name from departments where id=a.department_id) department,a.title,a.author_name,a.student_id,a.created_at,a.reviewed_at,
  a.rejection_reason,coalesce(a.cover_thumb_url,a.cover_image_url) image,
  concat_ws(' · ',nullif(a.exhibit_code,''),nullif(a.exhibit_location_note,'')) location,
  case when a.project is not null then case when a.project->>'kind'='APP' then 'App' else 'Website' end
    when a.media_type='VIDEO' then 'Video'
    when (select count(*) from artwork_images where artwork_id=a.id)>1 then 'Bộ sưu tập'
    else 'Ảnh đơn' end format,
  (select string_agg(t.name,', ' order by t.name) from exhibition_themes t where t.id=any(a.theme_ids)) themes,
  case a.status when 'PUBLISHED' then 'Đã duyệt' when 'PENDING' then 'Chờ duyệt'
    when 'REJECTED' then 'Từ chối' else 'Đã ẩn' end status,
  (select name from (
    select approver_name as name,approved_at as at from artwork_approvals where artwork_id=a.id
    union all select reviewer_name,rejected_at from artwork_rejections where artwork_id=a.id
  ) reviews order by at desc limit 1) reviewer,
  (a.status='PUBLISHED' and now()>=e.starts_at and coalesce(a.reviewed_at,a.created_at)<=least(e.ends_at,now())) included,
  (select count(*)::int from votes v where v.artwork_id=a.id and v.created_at>=e.voting_starts_at and v.created_at<least(e.voting_ends_at,now())) votes
from artworks a join events e on e.id=a.event_id
where e.id=$1 and a.status<>'DRAFT' order by a.created_at desc,a.id`;

export async function liveReport(client: PoolClient, id: string) {
    const {rows:[event]} = await client.query<ExhibitionEvent & {generated:Date}>(`
      select e.id,e.name,e.description,e.starts_at,e.ends_at,e.submission_starts_at,e.submission_ends_at,e.voting_starts_at,e.voting_ends_at,e.prizes,e.award_results,now() generated
      from events e where e.is_published and e.id=$1`,[id]);
    if (!event) return null;
    const {rows} = await client.query<Result>(comparisonSql,[id,null,false]);
    const period=buildPeriod(rows[0]);
    const {rows:works} = await client.query<Work>(worksSql,[id]);
    const published = works.filter(w=>w.included);
    const byId = new Map(works.map(w=>[w.id,w]));
    const results = event.award_results;
    const standings = results?.standings ?? [...published].sort((a,b)=>b.votes-a.votes);
    const ranking = standings.map(({id,votes},i)=>({id,rank:i+1,work:byId.get(id),votes}));
    const prizes = event.prizes ?? defaultPrizes;
    const awards = prizes.flatMap((prize,i)=>(results?.winners[i] ?? []).map(winner=>({
      prize,work:byId.get(winner),votes:standings.find(s=>s.id===winner)?.votes ?? null,
    })));
    const formats = ["Ảnh đơn","Bộ sưu tập","Video","Website","App"].map(name=>({
      name,count:published.filter(w=>w.format===name).length,
    }));
    const reviewCounts = works.reduce<Record<string,number>>((counts,w)=>{
      counts[w.status]=(counts[w.status]??0)+1;
      return counts;
    },{});
    const {rows:[{items}]}=await client.query<{items:ReviewRow[]}>(reviewRowsSql,[id]);
    const reviews=summarizeReviews(items);
    return {event,period,works,ranking,awards,formats,reviewCounts,byStudentId:true,reviews};
}

export type Report = NonNullable<Awaited<ReturnType<typeof liveReport>>> & { version?: number };

export function departmentCounts(works: Work[]) {
  const counts = new Map<string,number>();
  for (const work of works) {
    const name = work.department || "Chưa ghi nhận khoa";
    counts.set(name,(counts.get(name) ?? 0)+1);
  }
  return [...counts].sort(([a],[b])=>a.localeCompare(b,"vi"));
}

export async function archivedReport(client:PoolClient,id:string,version?:number):Promise<Report | null> {
  const {rows:[row]} = await client.query<{report:Report;version:number}>(`
    select snapshot_data->'report' report,version from public.event_report_snapshots
    where event_id=$1 and case when $2::int is null then reopened_at is null else version=$2 end`,[id,version]);
  if(!row) return null;
  const report=row.report;
  report.reviews ??= summarizeReviews(legacyReviewRows(report.works),null,undefined,true);
  report.version=row.version;
  report.event.generated=new Date(report.event.generated);
  for (const w of report.works) {
    w.created_at=new Date(w.created_at);
    if(w.reviewed_at) w.reviewed_at=new Date(w.reviewed_at);
  }
  return report;
}

export async function loadReport(id:string,version?:number):Promise<Report|null> {
  const client=await pool.connect();
  try {
    await client.query("begin isolation level repeatable read read only");
    const saved=await archivedReport(client,id,version);
    if(saved || version) return saved;
    return await liveReport(client,id);
  } finally {
    try { await client.query("rollback"); } finally { client.release(); }
  }
}
export const dateVN = (value:Date|string) => new Intl.DateTimeFormat("vi-VN",{
  timeZone:"Asia/Ho_Chi_Minh",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",
}).format(new Date(value));
export const metrics = (p:Report["period"]) => [
  ["Tác phẩm",p.artworks],["Tác giả",p.authors],["Bình chọn",p.votes],["Lượt tải",p.downloads],
] as const;
export const reportPhase = (p:Report["period"]) => ({
  ENDED:"Đã kết thúc",ACTIVE:"Đang diễn ra",UPCOMING:"Chưa khai mạc",
})[p.phase];
