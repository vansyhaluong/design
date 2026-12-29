import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { appliesToDepartment, readSelection, themeKey, type Theme } from "@/lib/themes";

export async function listThemes(all = false): Promise<Theme[]> {
  const admin = createSupabaseAdminClient();
  let request = admin.from("exhibition_themes").select("id,name,description,active,sort_order,covers,department_ids")
    .order("sort_order").order("name");
  if (!all) request = request.eq("active", true);
  const {data,error} = await request;
  if (error) throw new Error("Không tải được danh sách chủ đề.");
  return data.map(t => ({...t, count: 0, previews: []}));
}

export async function validateThemes(input: FormData | unknown, allowOther = false, prior: string[] = []) {
  const value = input instanceof FormData ? {
    theme_ids: input.getAll("theme_ids"),
    theme_suggestion: input.get("theme_suggestion"),
  } : input;
  const selection = readSelection(value, allowOther);
  const departmentId = input instanceof FormData ? String(input.get("department_id") ?? "") : "";
  const themes = (await listThemes(true)).filter(t => appliesToDepartment(t, departmentId));
  for (const id of selection.theme_ids) {
    if (!themes.some(t => t.id === id && (t.active || prior.includes(id))))
      throw new Error("Chủ đề không còn khả dụng. Hãy tải lại danh sách.");
  }
  const suggestion = selection.theme_suggestion;
  if (suggestion) {
    const match = themes.find(t => t.active && themeKey(t.name) === themeKey(suggestion));
    if (match) throw new Error(`Chủ đề đã có. Vui lòng chọn “${match.name}”.`);
  }
  return selection;
}
