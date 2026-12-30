import type { EventPhase, ExhibitionEvent } from "@/types/database";

export const EVENT_SELECT =
  "id, code, name, department_ids, description, is_published, submission_starts_at, submission_ends_at, voting_starts_at, voting_ends_at, starts_at, ends_at, created_by, created_at, updated_at, image_url, banner_enabled, homepage_artworks, prizes, award_results, award_revision, report_standings";

export function showsHomepageArtworks(event: ExhibitionEvent, now: number | null) {
  const phase = now === null ? event.phase : getEventPhase(event.starts_at, event.ends_at, now);
  return event.is_published && (phase === "ACTIVE"
    ? event.homepage_artworks !== false
    : phase === "ENDED" && event.homepage_artworks === true);
}

// An explicit selection opens the archive, never a draft or a future exhibition.
export function homepageArtworks<T extends { eventId?: string | null }>(
  works: T[], events: ExhibitionEvent[], selectedId: string, now: number | null
) {
  const all = selectedId === "ALL";
  const visible = new Set(events.filter(event => {
    if (all) return showsHomepageArtworks(event, now);
    return event.id === selectedId && event.is_published &&
      (now === null ? event.phase === "ACTIVE" || event.phase === "ENDED" : isOnDisplay(event, now));
  }).map(event => event.id));
  return works.filter(work => work.eventId ? visible.has(work.eventId) : all);
}

export function visibleBanners(events: ExhibitionEvent[], now: number, failed: string[]) {
  return events.filter((event): event is ExhibitionEvent & { image_url: string } =>
    Boolean(event.is_published !== false && event.banner_enabled && event.image_url && !failed.includes(event.image_url)
      && Date.parse(event.ends_at) > now)
  );
}

export function getEventPhase(
  startsAt: string,
  endsAt: string,
  now?: Date | number | null
): EventPhase {
  if (now === null) {
    return "ACTIVE";
  }
  const nowMs =
    typeof now === "number"
      ? now
      : now instanceof Date
        ? now.getTime()
        : Date.now();
  const startMs = new Date(startsAt).getTime();
  const endMs = new Date(endsAt).getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return "ACTIVE";
  }

  if (nowMs < startMs) return "UPCOMING";
  if (nowMs >= endMs) return "ENDED";
  return "ACTIVE";
}

export const scheduleKeys = [
  "starts_at", "ends_at", "submission_starts_at", "submission_ends_at", "voting_starts_at", "voting_ends_at",
] as const;

export function validateSchedule(schedule: Pick<ExhibitionEvent, typeof scheduleKeys[number]>) {
  const [start, end, receive, deadline, vote, close] = scheduleKeys.map(key => Date.parse(schedule[key]));
  if (!(start < end)) return "Thời gian kết thúc triển lãm phải sau thời gian bắt đầu.";
  if (!(receive < deadline && deadline <= end)) return "Hạn nhận bài phải sau giờ mở nhận bài và không muộn hơn lúc kết thúc triển lãm.";
  if (!(start <= vote && vote < close && close <= end)) return "Khoảng bình chọn phải nằm trong thời gian triển lãm.";
  if (deadline > close) return "Hạn nhận bài không được muộn hơn giờ đóng bình chọn.";
  return null;
}

export function receiving(event: ExhibitionEvent, now: number | null) {
  return event.is_published && (now === null ? event.submissionPhase :
    getEventPhase(event.submission_starts_at, event.submission_ends_at, now)) === "ACTIVE";
}

export function lifecycleLabel(event: ExhibitionEvent, now: number | null) {
  if (!event.is_published) return "Bản nháp";
  if (event.award_results) return "Đã công bố giải";
  if (event.report_standings) return "Đã chốt số liệu";
  const phase = now === null ? event.phase : getEventPhase(event.starts_at, event.ends_at, now);
  if (phase === "ENDED") return "Đã kết thúc";
  const vote = now === null ? event.votingPhase : getEventPhase(event.voting_starts_at,event.voting_ends_at,now);
  if (receiving(event, now)) return vote === "ACTIVE" ? "Nhận bài và bình chọn" : "Đang nhận bài";
  if (vote === "ACTIVE") return "Đang bình chọn";
  if (phase === "ACTIVE") return vote === "ENDED" ? "Đã đóng bình chọn" : "Đang trưng bày";
  const submission = now === null ? event.submissionPhase : getEventPhase(event.submission_starts_at,event.submission_ends_at,now);
  return submission === "ENDED" ? "Đang xét duyệt" : "Sắp diễn ra";
}

export function isOnDisplay(event: {is_published: boolean; starts_at: string} | null | undefined, now = Date.now()) {
  return !!event?.is_published && Date.parse(event.starts_at) <= now;
}

export function formatEventTimeRange(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "";
  }

  const fmt = new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return `${fmt.format(start)} → ${fmt.format(end)}`;
}

export function enrichEventWithPhase(event: ExhibitionEvent): ExhibitionEvent {
  return withPhases(event, Date.now());
}

function withPhases(event: ExhibitionEvent, now: number): ExhibitionEvent {
  return {
    ...event,
    submissionPhase: getEventPhase(event.submission_starts_at, event.submission_ends_at, now),
    votingPhase: getEventPhase(event.voting_starts_at, event.voting_ends_at, now),
    phase: getEventPhase(event.starts_at, event.ends_at, now),
  };
}

// Only the published rows are cacheable. Recompute all time-dependent fields
// when reading them so a cached banner or phase cannot outlive its schedule.
export function publicEventAt(event: ExhibitionEvent, now: number): ExhibitionEvent {
  return {
    ...withPhases(event, now),
    banner_enabled: Boolean(event.banner_enabled && Date.parse(event.ends_at) > now),
  };
}

export function resolveRankingEvent(events: ExhibitionEvent[], requested: string | null, now: number | null) {
  if (requested === "ALL") return null;
  const selected = events.find(event => event.id === requested);
  if (selected) return selected;

  const phase = (event: ExhibitionEvent) => now === null
    ? event.phase
    : getEventPhase(event.starts_at, event.ends_at, now);
  return events.filter(event => phase(event) === "ACTIVE")
    .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at))[0]
    ?? events.filter(event => phase(event) === "ENDED")
      .sort((a, b) => Date.parse(b.ends_at) - Date.parse(a.ends_at))[0]
    ?? events.filter(event => phase(event) === "UPCOMING")
      .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0]
    ?? null;
}

export function rankingStatus(event: ExhibitionEvent | null, now: number | null) {
  if (!event) return "Tổng hợp";
  if (event.award_results) return "Đã công bố giải";
  if (event.report_standings) return "Đã chốt số liệu";
  const start = event.voting_starts_at ?? event.starts_at;
  const end = event.voting_ends_at ?? event.ends_at;
  if (now !== null && now >= Date.parse(event.ends_at)) return "Đã kết thúc";
  if (now !== null && Date.parse(start) <= now) {
    const minutes = Math.ceil((Date.parse(end) - now) / 60000);
    if (minutes > 0 && minutes <= 48 * 60) {
      const hours = Math.floor(minutes / 60);
      return hours ? `Còn ${hours} giờ ${minutes % 60} phút` : `Còn ${minutes} phút`;
    }
  }
  const phase = now === null ? event.votingPhase : getEventPhase(start, end, now);
  return rankingPhaseLabel(phase);
}

export function rankingPhaseLabel(phase?: EventPhase) {
  return phase === "ENDED" ? "Đã đóng bình chọn" : phase === "UPCOMING" ? "Chưa mở bình chọn" : "Đang bình chọn";
}

export function eventWriteError(message?: string) {
  switch (message) {
    case "REVIEW_CLOSED": return "Đã đóng bình chọn, không thể duyệt thêm tác phẩm.";
    case "SUBMISSION_CLOSED": return "Sự kiện hiện không nhận bài.";
    case "VOTING_CLOSED": return "Sự kiện hiện không mở bình chọn.";
    case "EVENT_DRAFT": return "Sự kiện chưa công khai.";
    case "AWARD_LOCKED": return "Kết quả giải thưởng đã được chốt.";
    default: return message;
  }
}
