import { scopedSelection, type Theme, type ThemeSelection } from "@/lib/themes";
import { eligibleDepartments, type Department } from "@/lib/departments";
import { GalleryCombobox } from "./GalleryCombobox";
import type { Format } from "./ArtworkFormatViews";

export function departmentChoice(items: Department[], scope: string[] | null | undefined, id: string, format: Format) {
  const eligible = eligibleDepartments(items, scope);
  const selected = eligible.find(d => d.id === id);
  const allowed = selected?.forms;
  return {
    department_id: selected?.id ?? "",
    media_type: allowed?.length && !allowed.includes(format) ? allowed[0] : format,
  };
}

export function changeDepartment(items: Department[], themes: Theme[], scope: string[] | null | undefined,
  id: string, form: {media_type: Format; selection: ThemeSelection}) {
  const choice = departmentChoice(items, scope, id, form.media_type);
  return {...choice, selection: scopedSelection(themes, form.selection, choice.department_id)};
}

export function DepartmentPicker({ items, scope, value, onChange }: {
  items: Department[]; scope?: string[] | null; value: string; onChange: (id: string) => void;
}) {
  if (!items.length && !scope) return null;
  const choices = eligibleDepartments(items, scope);
  const ready = choices.length > 0;
  return <div className="min-w-0">
    <label htmlFor="submission-department" className="mb-1 block text-[12.5px] font-semibold text-[#0d0c22]">Khoa *</label>
    {ready ? <GalleryCombobox id="submission-department" label="Khoa" required
      value={choices.some(d => d.id === value) ? value : ""} onChange={onChange}
      options={[{ value: "", label: "Chọn khoa", disabled: true },
        ...choices.map(d => ({value:d.id, label:d.name}))]} />
      : <p className="text-[13px] text-[#6e6d7a]">Chưa có khoa nhận bài. Vui lòng liên hệ quản trị viên.</p>}
  </div>;
}
