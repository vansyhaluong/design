"use client";

import { useState } from "react";
import { GraduationCap, Pencil, Plus } from "lucide-react";
import { FORM_LABELS, type Department } from "@/lib/departments";
import { MAX_COLLECTION_IMAGES } from "@/lib/artwork-collection-limits";

const primary = "inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#0d0c22] px-4 text-[13px] font-semibold text-white disabled:opacity-50";
const label = "text-[13px] font-semibold text-[#0d0c22]";
const muted = "text-[12.5px] text-[#6e6d7a]";
const check = "flex min-h-10 min-w-0 cursor-pointer items-center gap-2 text-[13px] text-[#524b63] wrap-anywhere";
const input = "size-4 shrink-0 accent-[#be2860]";
const forms = Object.keys(FORM_LABELS) as Department["forms"];
function toggle<T>(values: T[], key: T) {
  return values.includes(key) ? values.filter(v => v !== key) : [...values, key];
}

export function DepartmentScopeField({ items, value, onChange, title }: {
  title: string;
  items: Department[]; value: string[] | null; onChange: (ids: string[] | null) => void;
}) {
  const choices = items.filter(d => d.active || value?.includes(d.id));
  return <fieldset className="min-w-0">
    <legend className={label}>{title}</legend>
    <div className="flex flex-wrap gap-x-5">
      <label className={check}><input type="radio" name="scope" className={input}
        checked={!value} onChange={() => onChange(null)} />Tất cả khoa</label>
      <label className={check}><input type="radio" name="scope" className={input}
        disabled={!choices.length} checked={!!value} onChange={() => onChange([])} />Chọn khoa cụ thể</label>
    </div>
    {value ? <div className="grid max-h-44 grid-cols-1 gap-x-4 overflow-auto rounded-xl border border-[#e7e7e9] px-3 sm:grid-cols-2">
      {choices.map(d => <label className={check} key={d.id}>
        <input type="checkbox" className={input} checked={value.includes(d.id)}
          onChange={() => onChange(toggle(value,d.id))} />{d.name}{!d.active && " (đã ẩn)"}
      </label>)}
    </div> : <p className={muted}>Bao gồm cả các khoa được thêm sau này</p>}
  </fieldset>;
}

export function AdminDepartments({items, onSave}: {items: Department[]; onSave: (item: Department) => void}) {
  const [draft, setDraft] = useState<Department | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function edit(d: Department | null) {
    setDraft(d);
    setError("");
  }
  async function save() {
    if (!draft || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/departments", {
        method: draft.id ? "PATCH" : "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Không lưu được khoa.");
      onSave(data.department);
      edit(null);
    } catch {
      setError("Không thể kết nối. Vui lòng thử lại.");
    } finally { setBusy(false); }
  }
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className={muted}>Khoa đang hoạt động · {items.filter(d => d.active).length}/{items.length}</p>
      {!draft && <button type="button" className={primary} onClick={() => edit({id:"",name:"",active:true,forms})}>
        <Plus size={16}/>Thêm khoa
      </button>}
    </div>
    {draft && <form className="rounded-2xl border border-[#e7e7e9] bg-white p-4 sm:p-5"
      onSubmit={e => { e.preventDefault(); void save(); }}>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        <label className={"block " + label}>{draft.id ? "Chỉnh sửa tên khoa" : "Tên khoa mới"}
          <input autoFocus required maxLength={120} value={draft.name}
            placeholder="Ví dụ: Công nghệ thông tin"
            onChange={e => setDraft({...draft,name:e.target.value})}
            className="mt-1.5 block h-11 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-sm font-normal focus:outline-[#ea4c89]" />
        </label>
        <fieldset><legend className={label}>Hình thức nộp</legend>
          <div className="grid gap-x-3 sm:grid-cols-2 lg:grid-cols-4">
            {forms.map(key => <label key={key} className={check}>
              <input type="checkbox" className={input} checked={draft.forms.includes(key)}
                onChange={() => setDraft({...draft, forms:toggle(draft.forms,key)})}/>{FORM_LABELS[key]}
            </label>)}
          </div>
          <p className={muted}>Dự án công nghệ hỗ trợ Website và App với 1–{MAX_COLLECTION_IMAGES} ảnh giao diện</p>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7e7e9] pt-3">
          <label className={check}><input type="checkbox" className={input} checked={draft.active}
            onChange={() => setDraft({...draft,active:!draft.active})}/>Đang hoạt động</label>
          <div className="ml-auto flex gap-4">
            <button type="button" className={check} onClick={() => edit(null)}>Hủy</button>
            <button className={primary} disabled={!draft.name.trim() || !draft.forms.length}>{busy ? "Đang lưu…" : "Lưu khoa"}</button>
          </div>
        </div>
        {!draft.active && <p className={muted}>Khoa đã ẩn sẽ ngừng nhận bài ở mọi sự kiện. Các bài đã nộp vẫn được giữ lại.</p>}
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      </fieldset>
    </form>}
    <ul className="divide-y divide-[#f3f3f6] rounded-2xl border border-[#e7e7e9] bg-white">
      {!items.length && <li className="px-5 py-12 text-center">
        <GraduationCap className="mx-auto mb-3 text-[#be2860]" size={32}/>
        <h3 className={label}>Chưa có khoa</h3>
        <p className={muted}>Thêm khoa đầu tiên để bắt đầu phân loại bài nộp theo khoa</p>
      </li>}
      {items.map(d => <li key={d.id} className="flex items-center gap-3 p-4 sm:px-5">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold wrap-anywhere text-[#0d0c22]">{d.name}
            {!d.active && <span className={"ml-2 font-normal " + muted}>Đã ẩn</span>}
          </h3>
          <p className={"mt-1 " + muted}>{d.forms.map(key => FORM_LABELS[key]).join(" · ")}</p>
        </div>
        <button type="button" disabled={!!draft} aria-label={"Sửa khoa " + d.name} onClick={() => edit(d)}
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-[#524b63] hover:bg-[#f3f3f6] disabled:opacity-40">
          <Pencil size={16}/>
        </button>
      </li>)}
    </ul>
  </section>;
}
