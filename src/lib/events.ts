import type { EventPhase, ExhibitionEvent } from "@/types/database";

export const EVENT_SELECT =
  "id, code, name, description, starts_at, ends_at, created_by, created_at, updated_at, image_url, banner_enabled, prizes, award_results, award_revision";

export function visibleBanners(events: ExhibitionEvent[], now: number, failed: string[]) {
  return events.filter((event): event is ExhibitionEvent & { image_url: string } =>
    Boolean(event.banner_enabled && event.image_url && !failed.includes(event.image_url)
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
  if (nowMs > endMs) return "ENDED";
  return "ACTIVE";
}

export function isEventOpenForAction(
  event?: { starts_at?: string | null; ends_at?: string | null } | null,
  now?: Date | number | null
): boolean {
  if (!event || !event.starts_at || !event.ends_at) {
    return true;
  }
  return getEventPhase(event.starts_at, event.ends_at, now) === "ACTIVE";
}

export function getEventPhaseLabel(phase: EventPhase): string {
  switch (phase) {
    case "UPCOMING":
      return "Sắp diễn ra";
    case "ACTIVE":
      return "Đang diễn ra";
    case "ENDED":
      return "Đã kết thúc";
  }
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
  return {
    ...event,
    phase: getEventPhase(event.starts_at, event.ends_at),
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
  if (now !== null && Date.parse(event.starts_at) <= now) {
    const minutes = Math.ceil((Date.parse(event.ends_at) - now) / 60000);
    if (minutes > 0 && minutes <= 48 * 60) {
      const hours = Math.floor(minutes / 60);
      return hours ? `Còn ${hours} giờ ${minutes % 60} phút` : `Còn ${minutes} phút`;
    }
  }
  const phase = now === null ? event.phase : getEventPhase(event.starts_at, event.ends_at, now);
  return rankingPhaseLabel(phase);
}

export function rankingPhaseLabel(phase?: EventPhase) {
  return phase === "ENDED" ? "Đã kết thúc" : phase === "UPCOMING" ? "Chưa mở bình chọn" : "Đang bình chọn";
}
