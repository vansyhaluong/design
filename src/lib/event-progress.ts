import type { ExhibitionEvent } from "@/types/database";

type State = "future" | "active" | "done";
type Step = { label: string; state: State; range: string; rangeState?: State };

const date = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit",
});
function range(from: number, to: number) {
  return date.format(from) + " → " + date.format(to);
}

function remaining(ms: number) {
  const minutes = Math.ceil(ms / 60000);
  if (minutes < 60) return minutes + " phút";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + " giờ" + (minutes % 60 ? " " + minutes % 60 + " phút" : "");
  return Math.floor(hours / 24) + " ngày" + (hours % 24 ? " " + hours % 24 + " giờ" : "");
}

export function eventProgress(event: ExhibitionEvent, now: number | null, pending: number) {
  const receive = Date.parse(event.submission_starts_at);
  const deadline = Date.parse(event.submission_ends_at);
  const opening = Date.parse(event.starts_at);
  const end = Date.parse(event.ends_at);
  const vote = Date.parse(event.voting_starts_at);
  const close = Date.parse(event.voting_ends_at);
  const published = event.is_published;
  const state = (from: number, to: number): State => {
    if (!published || now === null || now < from) return "future";
    return now < to ? "active" : "done";
  };

  // The dedicated review interval may be empty on earlier, overlapping schedules.
  const steps: Step[] = [
    { label: "Công khai", state: published ? "done" : "future", range: "" },
    { label: "Nhận bài", state: state(receive, deadline), range: "Nhận bài · " + range(receive, deadline) },
    { label: "Xét duyệt", state: state(deadline, Math.max(deadline, opening)), range: "" },
    { label: "Triển lãm", state: state(opening, end), range: "Triển lãm · " + range(opening, end) },
    { label: "Kết thúc", state: state(end, end), rangeState: state(vote, close), range: "Bình chọn · " +
      (vote === opening && close === end ? "Trùng thời gian triển lãm" : range(vote, close)) },
  ];
  if (published && now !== null && now >= receive && now < close && pending > 0) {
    steps[2].state = "active";
  }

  let summary = "Chưa công khai";
  if (published && now !== null) {
    const milestones: [number, string][] = [
      [receive, "mở nhận bài"], [deadline, "đóng nhận bài"], [opening, "khai mạc"],
      [vote, "mở bình chọn"], [close, "đóng bình chọn"], [end, "kết thúc triển lãm"],
    ];
    const next = milestones.filter(([at]) => at > now).sort(([a], [b]) => a-b)[0];
    summary = next ? "Còn " + remaining(next[0] - now) + " đến khi " + next[1] : "Đã kết thúc triển lãm";
    if (event.award_results) summary = "Đã công bố giải thưởng";
    else if (now >= close && now < end) summary = "Đã đóng bình chọn · " + summary;
  } else if (published) summary = "Đã công khai";
  return { steps, summary };
}
