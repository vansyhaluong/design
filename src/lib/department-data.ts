import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { submissionError, type Department } from "./departments";

export async function listDepartments(): Promise<Department[]> {
  const { data, error } = await createSupabaseAdminClient().from("departments")
    .select("id,name,active,forms").order("name");
  if (error) throw new Error("Không tải được danh sách khoa. Vui lòng thử lại.");
  return data;
}

export async function adminDepartmentError(eventId: string | null, id: string, format: string) {
  const items = await listDepartments();
  if (!eventId) return submissionError(items, null, id, format);
  const { data, error } = await createSupabaseAdminClient().from("events")
    .select("department_ids").eq("id", eventId).single();
  if (error || !data) return "Không tải được phạm vi khoa của sự kiện.";
  return submissionError(items, data.department_ids, id, format);
}
