import type { ComparisonProps, PeriodStats } from "./comparison-types";

export function comparisonRows([a, b]: ComparisonProps["periods"]): ComparisonProps["rows"] {
  function row(label: string, first: number | null, second: number | null) {
    const change = first && second !== null ? (second - first) / first * 100 : null;
    return { label, first, second, change };
  }
  function average(value: number | null, denominator: number | null) {
    return denominator && value !== null ? value / denominator : null;
  }
  const perWork = (s: PeriodStats) => average(s.votes, s.artworks);
  const votesPerDay = (s: PeriodStats) => average(s.votes, s.days);
  const downloadsPerDay = (s: PeriodStats) => average(s.downloads, s.days);
  return [
    row("Tác phẩm", a.artworks, b.artworks),
    row("Tác giả", a.authors, b.authors),
    row("Bình chọn", a.votes, b.votes),
    row("Lượt tải", a.downloads, b.downloads),
    row("Phiếu / tác phẩm", perWork(a), perWork(b)),
    row("Phiếu / ngày", votesPerDay(a), votesPerDay(b)),
    row("Lượt tải / ngày", downloadsPerDay(a), downloadsPerDay(b)),
  ];
}

export function initialPair(events: {id: string; starts_at: string}[], now: number) {
  const sorted = [...events].sort((a,b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const started = sorted.filter(e => Date.parse(e.starts_at) <= now);
  const pair = started.length >= 2 ? started.slice(-2) : sorted.slice(0,2);
  return [pair[0]?.id, pair[1]?.id] as const;
}
