import type { PoolClient } from "pg";
import { pool } from "../db";
import { defaultPrizes } from "../awards";
import { archivedReport, liveReport, type Report } from "./data";
import { captureSources } from "./sources";
import type { SnapshotStatus } from "./snapshot-types";

export class SnapshotError extends Error {
  constructor(message:string, readonly status=409) { super(message); }
}

export type SnapshotChange = {
  action: "finalize" | "reopen";
  version: number;
  reason?: string;
  totals?: SnapshotStatus["totals"];
};

function getBlocker(report:Report) {
  if (report.period.phase !== "ENDED") return "Chỉ có thể chốt sau khi triển lãm kết thúc";
  if (report.reviewCounts["Chờ duyệt"]) return "Còn "+report.reviewCounts["Chờ duyệt"]+" tác phẩm chờ duyệt";
  if ((report.event.prizes ?? defaultPrizes).length && !report.event.award_results)
    return "Hãy công bố kết quả trước khi chốt. Nếu không trao giải, chọn “Không trao giải” và lưu cơ cấu giải trong tab Sự kiện";
  return null;
}

async function readStatus(client:PoolClient,id:string,includePrevious:boolean) {
  const {rows:history}=await client.query<SnapshotStatus["history"][number]>(`
    select version,finalized_name as "by",finalized_at as "at",
      reopened_name as "reopenedBy",reopened_at as "reopenedAt",reopen_reason as reason
    from public.event_report_snapshots where event_id=$1 order by version desc`,[id]);
  const saved=await archivedReport(client,id);
  const report=saved ?? await liveReport(client,id,includePrevious);
  if(!report) throw new SnapshotError("Không tìm thấy sự kiện công khai",404);
  const {artworks,authors,votes,downloads}=report.period;
  const status: SnapshotStatus={
    history,version:history[0]?.version ?? 0,active:Boolean(saved),
    totals:{artworks,authors,votes,downloads},blocker:saved ? null : getBlocker(report),
  };
  return {report,status};
}

export async function processSnapshot(client:PoolClient,id:string,actor?:string,change?:SnapshotChange) {
  if(change) {
    // The same row is locked by award publication. Concurrent writes retry via a fresh preview.
    const {rowCount}=await client.query("select id from public.events where id=$1 and is_published for update",[id]);
    if(!rowCount) throw new SnapshotError("Không tìm thấy sự kiện công khai",404);
  }
  const {status,report}=await readStatus(client,id,change?.action==="finalize");
  if(!change) return status;
  const {rows:[admin]}=await client.query<{name:string}>(`
    select coalesce(nullif(trim(full_name),''),email) as name from public.profiles
    where id=$1 and role='ADMIN' for share`,[actor]);
  if(!admin) throw new SnapshotError("Chỉ quản trị viên được chốt số liệu",403);
  if(change.version!==status.version || (change.action==="reopen")!==status.active)
    throw new SnapshotError("Trạng thái đã thay đổi. Hãy tải lại báo cáo");
  if(change.action==="reopen") {
    const reason=change.reason?.trim();
    if(!reason || reason.length>500) throw new SnapshotError("Nhập lý do mở chốt từ 1 đến 500 ký tự",400);
    await client.query(`update public.event_report_snapshots set reopened_at=now(),
      reopened_by=$3,reopened_name=$4,reopen_reason=$5
      where event_id=$1 and version=$2 and reopened_at is null`,[id,status.version,actor,admin.name,reason]);
    await client.query("update public.events set report_standings=null where id=$1",[id]);
  } else {
    if(status.blocker) throw new SnapshotError(status.blocker);
    const keys=Object.keys(status.totals) as (keyof SnapshotStatus["totals"])[];
    if(keys.some(key=>change.totals?.[key]!==status.totals[key]))
      throw new SnapshotError("Số liệu đã thay đổi. Hãy tải lại và xác nhận số liệu mới");
    await client.query(`with inputs as (${captureSources})
      insert into public.event_report_snapshots(event_id,version,finalized_by,finalized_name,snapshot_data)
      select $1,$2,$3,$4,jsonb_build_object('report',$5::jsonb,'facts',facts) from inputs`,
      [id,status.version+1,actor,admin.name,JSON.stringify(report)]);
    const standings=report.ranking.map(({id,votes})=>({id,votes}));
    await client.query("update public.events set report_standings=$2::jsonb where id=$1",[id,JSON.stringify(standings)]);
  }
  return (await readStatus(client,id,false)).status;
}

export async function snapshotStatus(id:string,actor?:string,change?:SnapshotChange) {
  const client=await pool.connect();
  try {
    await client.query("begin isolation level repeatable read"+(change?"":" read only"));
    await client.query("set local lock_timeout='5s'");
    const status=await processSnapshot(client,id,actor,change);
    await client.query("commit");
    return status;
  } catch(error) {
    await client.query("rollback");
    if(error && typeof error==="object" && "code" in error && ["40001","23505","55P03","40P01"].includes(String(error.code)))
      throw new SnapshotError("Sự kiện đang được cập nhật. Hãy tải lại báo cáo");
    throw error;
  } finally { client.release(); }
}
