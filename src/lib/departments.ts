export const FORM_LABELS = {
  IMAGE: "Tác phẩm đơn", COLLECTION: "Bộ sưu tập", VIDEO: "Video", PROJECT: "Dự án công nghệ",
};
export type DepartmentForm = keyof typeof FORM_LABELS;
export type Department = { id: string; name: string; active: boolean; forms: DepartmentForm[] };

export function parseDepartment(value: Partial<Department> | null) {
  const name = typeof value?.name === "string" ? value.name.trim().replace(/\s+/gu, " ").normalize() : "";
  const forms = value?.forms;
  if (!name || name.length > 120 || typeof value?.active !== "boolean" ||
    !Array.isArray(forms) || !forms.length ||
    !forms.every(f => typeof f === "string" && Object.hasOwn(FORM_LABELS, f))) return null;
  return { name, active: value.active, forms: [...new Set(forms)] };
}

export function eligibleDepartments(items: Department[], scope?: string[] | null) {
  return items.filter(d => d.active && (!scope || scope.includes(d.id)));
}

export function submissionError(items: Department[], scope: string[] | null | undefined, id: string, format: string) {
  if (!Object.hasOwn(FORM_LABELS, format)) return "Hình thức nộp chưa được hỗ trợ.";
  if (format !== "PROJECT" && !items.length && !scope && !id) return null;
  const selected = eligibleDepartments(items, scope).find(d => d.id === id);
  if (!selected) return "Vui lòng chọn khoa đang hoạt động thuộc sự kiện này.";
  if (!selected.forms.some(f => f === format)) return "Khoa đã chọn không nhận hình thức nộp này.";
  return null;
}
