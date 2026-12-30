export const MAX_THEMES = 3;

export interface ThemeSelection {
  theme_ids: string[];
  theme_suggestion: string | null;
}

export interface ThemeDraft {
  department_ids?: string[] | null;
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

export function appliesToDepartment(theme: Pick<ThemeDraft,"department_ids">, id?: string | null) {
  return !theme.department_ids || (!!id && theme.department_ids.includes(id));
}

// Only count links newly excluded by this edit, including unpublished submissions.
export function themeScopeImpact(
  before: string[] | null | undefined,
  after: string[] | null | undefined,
  works: { department_id?: string | null }[],
) {
  if (!after?.length) return [];
  const counts = new Map<string, number>();
  for (const { department_id } of works) {
    const id = department_id ?? "";
    if ((!before || before.includes(id)) && !after.includes(id))
      counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b));
}

export function parseThemeScope(raw: unknown): string[] | null {
  if (raw === null) return null;
  if (!Array.isArray(raw) || !raw.length || raw.some(id => typeof id !== "string" ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) || new Set(raw).size !== raw.length)
    throw new Error("Chọn ít nhất một khoa hoặc chọn tất cả khoa.");
  return raw;
}

export function canMergeTheme(source: Theme, target: Theme) {
  return target.id !== source.id && target.active && (!target.department_ids ||
    !!source.department_ids?.every(id => appliesToDepartment(target, id)));
}

export function scopedSelection(themes: Theme[], selection: ThemeSelection, departmentId?: string | null) {
  const available = themes.filter(t => appliesToDepartment(t, departmentId));
  const theme_ids = selection.theme_ids.filter(id => available.some(t => t.id === id));
  const suggestion = selection.theme_suggestion;
  const match = suggestion && available.find(t => t.active && themeKey(t.name) === themeKey(suggestion));
  if (match && !theme_ids.includes(match.id)) theme_ids.push(match.id);
  return { theme_ids, theme_suggestion: match ? null : suggestion };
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
    || (!theme_ids.length && !suggestion) || theme_ids.length + Number(!!suggestion) > MAX_THEMES)
    throw new Error(`Chọn từ 1 đến ${MAX_THEMES} chủ đề, bao gồm cả Khác.`);
  return { theme_ids, theme_suggestion: suggestion };
}

export function coverPreviews(covers: string[], library: Map<string,string>, automatic: string[]) {
  const custom = covers.map(ref => library.get(ref) ?? (ref.startsWith("https://") || ref.startsWith("http://") ? ref : ""))
    .filter(Boolean);
  return [...new Set(custom.length ? custom : automatic)].slice(0,3);
}
