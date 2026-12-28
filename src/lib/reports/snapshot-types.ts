export type SnapshotStatus = {
  active: boolean;
  version: number;
  blocker: string | null;
  totals: Record<"artworks" | "authors" | "votes" | "downloads", number | null>;
  history: {
    version: number;
    by: string;
    at: string;
    reopenedBy: string | null;
    reopenedAt: string | null;
    reason: string | null;
  }[];
};
