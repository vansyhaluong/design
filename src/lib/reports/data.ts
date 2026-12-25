import { pool } from "../db";
import { buildPeriod, comparisonSql, type Result } from "../period-stats";
import { defaultPrizes } from "../awards";
import type { ExhibitionEvent } from "../../types/database";

export type Work = {
  id:string; title:string; author_name:string; student_id:string|null;
  format:string; themes:string|null; status:string; location:string|null;
  created_at:Date; reviewed_at:Date|null; reviewer:string|null; rejection_reason:string|null;
  votes:number; image:string|null; included:boolean;
};

const worksSql = `
select a.id,a.title,a.author_name,a.student_id,a.created_at,a.reviewed_at,
  a.rejection_reason,coalesce(a.cover_thumb_url,a.cover_image_url) image,
  concat_ws(' · ',nullif(a.exhibit_code,''),nullif(a.exhibit_location_note,'')) location,
  case when a.media_type='VIDEO' then 'Video'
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

export async function loadReport(id: string, compare: boolean) {
  const client = await pool.connect();
  try {
    await client.query("begin isolation level repeatable read read only");
    const {rows:[event]} = await client.query<ExhibitionEvent & {previous:string|null; generated:Date}>(`
      select e.id,e.name,e.description,e.submission_starts_at,e.submission_ends_at,e.voting_starts_at,e.voting_ends_at,e.prizes,e.award_results,now() generated,
        (select id from events where is_published and ends_at<=least(now(),e.starts_at) and id<>e.id
          order by ends_at desc,id limit 1) previous
      from events e where e.is_published and e.id=$1`,[id]);
    if (!event) return null;
    const {rows} = await client.query<Result>(comparisonSql,[id,compare ? event.previous : null,false]);
    const [period,previous] = rows.map(buildPeriod);
    const {rows:works} = await client.query<Work>(worksSql,[id]);
    const published = works.filter(w=>w.included);
    const byId = new Map(works.map(w=>[w.id,w]));
    const results = event.award_results;
    const standings = results?.standings ?? [...published].sort((a,b)=>b.votes-a.votes);
    const ranking = standings.map(({id,votes},i)=>({rank:i+1,work:byId.get(id),votes}));
    const prizes = event.prizes ?? defaultPrizes;
    const awards = prizes.flatMap((prize,i)=>(results?.winners[i] ?? []).map(winner=>({
      prize,work:byId.get(winner),votes:standings.find(s=>s.id===winner)?.votes ?? null,
    })));
    const formats = ["Ảnh đơn","Bộ sưu tập","Video"].map(name=>({
      name,count:published.filter(w=>w.format===name).length,
    }));
    return {event,period,previous,works,ranking,awards,formats};
  } finally {
    try { await client.query("rollback"); } finally { client.release(); }
  }
}

export type Report = NonNullable<Awaited<ReturnType<typeof loadReport>>>;
export const dateVN = (value:Date|string) => new Intl.DateTimeFormat("vi-VN",{
  timeZone:"Asia/Ho_Chi_Minh",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",
}).format(new Date(value));
export const metrics = (p:Report["period"]) => [
  ["Tác phẩm",p.artworks],["Tác giả",p.authors],["Bình chọn",p.votes],["Lượt tải",p.downloads],
] as const;
export const reportPhase = (p:Report["period"]) => ({
  ENDED:"Đã kết thúc",ACTIVE:"Đang diễn ra",UPCOMING:"Chưa khai mạc",
})[p.phase];
