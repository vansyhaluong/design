export type Metric = "votes" | "downloads";
type Metrics = Record<Metric, number>;
export type DashboardData = {
  reviews: import("./review-stats-types").ReviewStats;
  totals: { artworks: number; authors: number; votes: number; downloads: number | null };
  series: (Metrics & { label: string })[];
  themes: { name: string; count: number }[];
  top: (Metrics & { id: string; title: string; author: string; image: string | null; slug: string })[];
  activity: { id: string; title: string; actor: string; action: string; at: string }[];
};
export type DashboardProps = {
  data: DashboardData;
  metric: Metric;
  onMetric: (metric: Metric) => void;
};
export type DashboardReport = Omit<DashboardData, "top"> & {
  departments: { name: string; artworks: number; authors: number }[];
  finalized?: boolean;
  leaders: Record<Metric, DashboardData["top"]>;
};
