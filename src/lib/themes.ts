export interface ThemeSelection {
  theme_ids: string[];
  theme_suggestion: string | null;
}

export interface ThemeDraft {
  name: string;
  description: string;
  active: boolean;
  sort_order: number;
}

export interface Theme extends ThemeDraft {
  id: string;
  covers: string[];
  count: number;
  previews: string[];
}

export function themeKey(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/đ/g, "d").replace(/[^\p{L}\p{N}]/gu, "");
}

export function themeName(value: unknown) {
  const name = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (!themeKey(name) || name.length > 80 || themeKey(name) === "khac")
    throw new Error("Vui lòng nhập tên chủ đề cụ thể, tối đa 80 ký tự.");
  return name;
}

export function readSelection(value: unknown, allowOther: boolean): ThemeSelection {
  const {theme_ids, theme_suggestion} = (value ?? {}) as ThemeSelection;
  const suggestion = theme_suggestion == null ? null : themeName(theme_suggestion);
  if (suggestion && !allowOther) throw new Error("Vui lòng xử lý đề xuất trước khi duyệt.");
  if (!Array.isArray(theme_ids) || theme_ids.some(id => typeof id !== "string")
    || new Set(theme_ids).size !== theme_ids.length
    || (!theme_ids.length && !suggestion) || theme_ids.length + Number(!!suggestion) > 3)
    throw new Error("Chọn từ 1 đến 3 chủ đề, bao gồm cả Khác.");
  return { theme_ids, theme_suggestion: suggestion };
}

export function coverPreviews(covers: string[], library: Map<string,string>, automatic: string[]) {
  const custom = covers.map(ref => library.get(ref) ?? (ref.startsWith("https://") || ref.startsWith("http://") ? ref : ""))
    .filter(Boolean);
  return [...new Set(custom.length ? custom : automatic)].slice(0,3);
}
