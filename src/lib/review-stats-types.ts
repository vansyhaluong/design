export type ReviewerStats = {
  name: string;
  role: "ADMIN" | "TEACHER" | null;
  approvals: number;
  rejections: number;
};

export type ReviewStats = {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  hidden: number;
  rate: number | null;
  approvals: number | null;
  rejections: number | null;
  everRejected: number | null;
  resubmitted: number | null;
  resubmissions: number | null;
  approvedAfterResubmission: number | null;
  partial: boolean;
  reviewerCount: number;
  reviewers: ReviewerStats[];
};
