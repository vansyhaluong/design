export type ComparisonMetric = "votes" | "downloads";
export type PeriodStats = {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  phase: "UPCOMING" | "ACTIVE" | "ENDED";
  days: number;
  artworks: number | null;
  authors: number | null;
  votes: number | null;
  downloads: number | null;
  themes: {name: string; count: number}[];
  daily: {day: number; votes: number; downloads: number | null}[];
};
export type ComparisonProps = {
  periods: [PeriodStats, PeriodStats];
  rows: {label: string; first: number | null; second: number | null; change: number | null}[];
  metric: ComparisonMetric;
  onMetric: (metric: ComparisonMetric) => void;
};
