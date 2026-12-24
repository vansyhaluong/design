export type Metric = "votes" | "downloads";
type Metrics = Record<Metric, number>;
export type DashboardData = {
  totals: { artworks: number; authors: number; votes: number; downloads: number };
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
  leaders: Record<Metric, DashboardData["top"]>;
};
