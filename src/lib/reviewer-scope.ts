import type { AuthUser } from "@/types/database";

type Reviewer = Pick<AuthUser, "role" | "teacher_department_ids">;

export function mayReview(actor: Reviewer, departmentId?: string | null) {
  return actor.role === "ADMIN" || (actor.role === "TEACHER" && !!departmentId &&
    !!actor.teacher_department_ids?.includes(departmentId));
}

export function reviewerEvent(actor: Reviewer, event: {is_published?: boolean; department_ids?: string[] | null}) {
  return actor.role === "ADMIN" || (actor.role === "TEACHER" && !!event.is_published &&
    !!actor.teacher_department_ids?.some(id => !event.department_ids || event.department_ids.includes(id)));
}

export function assignmentIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.length ||
      value.some(id => typeof id !== "string" || !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/.test(id))) return null;
  return [...new Set<string>(value)];
}
