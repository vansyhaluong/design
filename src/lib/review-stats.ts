import type { ReviewerStats, ReviewStats } from "./review-stats-types";

// Store decisions in timestamp order, independent of notification read status.
// Keep the identity and role recorded at the time of each decision.
export const reviewRowsSql = `
  with submissions as (
    select id,status,created_at from public.artworks
    where status <> 'DRAFT' and ($1::uuid is null or event_id=$1)
  ), actions as (
    select artwork_id,approved_at as at,'approved' kind,approved_by actor,approver_name as name,reviewer_role as role
    from public.artwork_approvals
    union all
    select artwork_id,rejected_at,'rejected',rejected_by,reviewer_name,reviewer_role
    from public.artwork_rejections
    union all
    select artwork_id,created_at,kind,null,null,null from public.review_notifications
    where kind in ('NEW','RESUBMITTED')
  ), logs as (
    select artwork_id,jsonb_agg(jsonb_build_object('kind',kind,'actor',actor,'name',name,'role',role,
      'day',to_char(at at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD')) order by at,kind) entries
    from actions join submissions s on s.id=artwork_id group by artwork_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'status',status,
    'day',to_char(created_at at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD'),
    'entries',coalesce(entries,'[]'::jsonb))),'[]'::jsonb) as items
  from submissions s left join logs on s.id=artwork_id`;

type Action = { day:string } & (
  | {kind:"NEW" | "RESUBMITTED"}
  | {kind:"approved" | "rejected"; actor:string|null; name:string; role:ReviewerStats["role"]}
);
export type ReviewRow = {
  id:string;
  day:string;
  status:"PUBLISHED" | "PENDING" | "REJECTED" | "ARCHIVED";
  entries:Action[];
};

export type ReviewSource = {
  rows:ReviewRow[];
  stats:ReviewStats;
  counts:Record<string,{rejections:number|null; resubmissions:number|null}>;
};

function recorded(count:number, partial:boolean) {
  return partial && count===0 ? null : count;
}

// The status distribution uses submission dates. Workload uses action dates,
// including reviews of older submissions and approvals after earlier retries.
export function summarizeReviews(rows:ReviewRow[], from?:string|null, to?:string, legacy=false):ReviewSource {
  const inRange=(day:string)=>(!from || day>=from) && (!to || day<=to);
  const statuses={PUBLISHED:0,PENDING:0,REJECTED:0,ARCHIVED:0};
  const reviewers=new Map<string,ReviewerStats>();
  const people=new Set<string>();
  const counts:ReviewSource["counts"]={};
  let approvals=0,rejections=0,everRejected=0,resubmitted=0,resubmissions=0,approvedAfterResubmission=0;
  let partial=legacy;
  for (const row of rows) {
    const submitted=inRange(row.day);
    if (submitted) statuses[row.status]++;
    let denied=0,retries=0,hasRetried=false,passedAfterRetry=false,hasFirst=false;
    let hasApproval=false,hasRejection=false,hasActivity=false;
    for (const action of row.entries) {
      if (action.kind==="NEW") { hasFirst=true; continue; }
      if (action.kind==="RESUBMITTED") {
        hasRetried=true;
        if (inRange(action.day)) retries++;
        continue;
      }
      if (!("actor" in action)) continue;
      if (action.kind==="approved") hasApproval=true;
      else hasRejection=true;
      if (!inRange(action.day)) continue;
      hasActivity=true;
      const identity=action.actor ?? action.name;
      people.add(identity);
      const key=JSON.stringify([identity,action.role]);
      const reviewer=reviewers.get(key) ?? {name:action.name,role:action.role,approvals:0,rejections:0};
      if (action.kind==="approved") {
        approvals++;
        reviewer.approvals++;
        if (hasRetried) passedAfterRetry=true;
      } else {
        denied++;
        reviewer.rejections++;
      }
      reviewers.set(key,reviewer);
    }
    const incomplete=!hasFirst || (row.status==="PUBLISHED" && !hasApproval)
      || (row.status==="REJECTED" && !hasRejection) || (hasRetried && !hasRejection);
    if (incomplete && (submitted || hasActivity || retries>0)) partial=true;
    rejections+=denied;
    resubmissions+=retries;
    if (denied) everRejected++;
    if (retries) resubmitted++;
    if (passedAfterRetry) approvedAfterResubmission++;
    counts[row.id]={rejections:recorded(denied,incomplete),resubmissions:recorded(retries,incomplete)};
  }
  const {PUBLISHED:approved,PENDING:pending,REJECTED:rejected,ARCHIVED:hidden}=statuses;
  const decisions=approved+rejected;
  const stats:ReviewStats={
    total:decisions+pending+hidden, approved,pending,rejected,hidden,
    rate:decisions ? Math.round(1000*approved/decisions)/10 : null,
    partial, approvals:recorded(approvals,partial), rejections:recorded(rejections,partial),
    everRejected:recorded(everRejected,partial), resubmitted:recorded(resubmitted,partial),
    resubmissions:recorded(resubmissions,partial),
    approvedAfterResubmission:recorded(approvedAfterResubmission,partial),
    reviewerCount:people.size,
    reviewers:[...reviewers.values()].sort((a,b)=>b.approvals+b.rejections-a.approvals-a.rejections),
  };
  return {rows,stats,counts};
}

// Older versions only stored work status and submission date, without a
// reliable link between the activity log and each artwork.
export function legacyReviewRows(works:{id:string;status:string;created_at:string|Date}[]):ReviewRow[] {
  const date=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Ho_Chi_Minh"});
  return works.map(w=>({
    id:w.id, day:date.format(new Date(w.created_at)), entries:[],
    status:w.status==="Đã duyệt"?"PUBLISHED":w.status==="Chờ duyệt"?"PENDING":w.status==="Từ chối"?"REJECTED":"ARCHIVED",
  }));
}
