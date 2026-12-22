import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { ExhibitLocation } from "@/types/database";

export async function listExhibitLocations(): Promise<ExhibitLocation[]> {
  const { data, error } = await createSupabaseAdminClient()
    .from("exhibit_locations").select("id,name,active").order("name");
  if (error) throw new Error("Không tải được danh sách nơi trưng bày.");
  return data;
}

export async function validateLocation(value: unknown, required: boolean, existing?: string | null) {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name && required) throw new Error("Hãy chọn nơi trưng bày trước khi duyệt.");
  if (!name) return null;
  // Retain an archived location when editing unrelated fields on an existing work.
  if (!required && name === existing) return name;
  const { data, error } = await createSupabaseAdminClient()
    .from("exhibit_locations").select("name").eq("name", name).eq("active", true).maybeSingle();
  if (error || !data) throw new Error("Nơi trưng bày không còn khả dụng. Hãy làm mới danh sách và chọn lại.");
  return data.name;
}
