"use client";

import { useRef, useState, type FormEvent } from "react";
import { Eye, EyeOff, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import type { AdminArtworkRecord, ExhibitLocation } from "@/types/database";

const field = "h-11 w-full min-w-0 rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-sm text-[#0d0c22] focus:outline-2 focus:outline-[#ea4c89]";
const action = "inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-[#524b63] hover:bg-[#f3f3f6] disabled:cursor-not-allowed disabled:opacity-45";

export function LocationSelect({ locations, value, onChange, required }: {
  locations: ExhibitLocation[];
  value: string;
  onChange: (value: string) => void;
  required: boolean;
}) {
  const active = locations.filter(place => place.active);
  const archived = value && !active.some(place => place.name === value);
  return (
    <label className="block min-w-0 text-[12.5px] font-semibold text-[#0d0c22]">
      Nơi trưng bày{required && " *"}
      <select required={required} value={required && archived ? "" : value}
        onChange={event => onChange(event.target.value)} className={`${field} mt-1.5 cursor-pointer font-normal`}>
        <option value="">{required ? "Chọn nơi trưng bày" : "Chưa gán vị trí"}</option>
        {archived && !required && <option value={value} disabled>{value} (đã ẩn)</option>}
        {active.map(place => <option key={place.id} value={place.name}>{place.name}</option>)}
      </select>
      {!active.length && <span className="mt-2 block font-normal text-amber-800">Quản trị viên cần thêm hoặc bật một nơi trưng bày trước khi duyệt.</span>}
    </label>
  );
}

export function AdminLocationsPanel({ locations, artworks, onSaved }: {
  locations: ExhibitLocation[];
  artworks: AdminArtworkRecord[];
  onSaved: (place: ExhibitLocation, removed: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<ExhibitLocation | null>(null);
  const [confirmId, setConfirmId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const counts = new Map<string, number>();
  for (const { exhibit_location_note: location } of artworks) {
    if (location) counts.set(location, (counts.get(location) ?? 0) + 1);
  }

  function edit(place: ExhibitLocation | null) {
    setName(place?.name ?? "");
    setEditing(place);
    setError("");
    setConfirmId("");
    if (place) {
      input.current?.focus();
      input.current?.select();
      input.current?.scrollIntoView({ block: "center" });
    }
  }

  async function save(method: "POST" | "PATCH" | "DELETE", body: { id?: string; name?: string; active?: boolean }) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/locations", {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Không thể cập nhật nơi trưng bày.");
      onSaved(result.location, method === "DELETE");
      if (body.name !== undefined || (method === "DELETE" && editing?.id === body.id)) edit(null);
      setConfirmId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể lưu thay đổi.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      setError("Vui lòng nhập tên nơi trưng bày.");
      input.current?.focus();
      return;
    }
    void save(editing ? "PATCH" : "POST", { id: editing?.id, name });
  }

  return (
    <section aria-labelledby="places-heading" className="mx-auto max-w-4xl text-[#0d0c22]">
      <h2 id="places-heading" className="text-xl font-bold">Nơi trưng bày</h2>
      <p className="mt-1 text-[13px] leading-5 text-[#6e6d7a]">Tạm ẩn để ngừng gán bài mới. Tác phẩm đã gán vẫn giữ nguyên nơi trưng bày.</p>
      <form noValidate onSubmit={submit} className="mt-5 flex flex-wrap items-center gap-2">
        <label htmlFor="location-name" className="basis-full text-[13px] font-semibold">Tên nơi trưng bày *</label>
        <input id="location-name" ref={input} required maxLength={120} disabled={busy} value={name}
          aria-describedby={error ? "location-error" : undefined}
          placeholder="Ví dụ: Sảnh chính khu A" onChange={e => { setName(e.target.value); setError(""); }}
          className={`${field} basis-full sm:flex-1`} />
        {editing && <button type="button" disabled={busy} onClick={() => edit(null)} className={action}>Hủy</button>}
        <button type="submit" disabled={busy}
          className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#0d0c22] px-5 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none">
          {!editing && <Plus size={16} />}{editing ? "Lưu tên mới" : "Thêm nơi trưng bày"}
        </button>
        {editing && <p className="basis-full text-xs text-[#6e6d7a]">Đổi tên “{editing.name}” sẽ cập nhật cả các tác phẩm đã gán.</p>}
      </form>
      {error && <p id="location-error" role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      <ul className="mt-6 divide-y divide-[#f3f3f6] overflow-hidden rounded-[18px] border border-[#e7e7e9] bg-white">
        {!locations.length && <li className="p-8 text-center text-sm text-[#6e6d7a]">Chưa có nơi trưng bày</li>}
        {locations.map(place => {
          const count = counts.get(place.name) ?? 0;
          return (
            <li key={place.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${place.active ? "bg-[#fdedf3] text-[#922955]" : "bg-[#f3f3f6] text-[#6e6d7a]"}`}>
                  <MapPin size={18} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold wrap-anywhere">{place.name}</h3>
                  <p className="mt-1 text-xs text-[#6e6d7a]">{count} tác phẩm · {place.active ? "Đang dùng" : "Đã ẩn"}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-1">
                {confirmId === place.id ? <>
                  <span className="text-[13px] font-medium">Xóa nơi này?</span>
                  <button type="button" className={action} disabled={busy} onClick={() => setConfirmId("")}>Hủy</button>
                  <button type="button" className="h-10 cursor-pointer rounded-full bg-rose-50 px-4 text-[13px] font-semibold text-rose-700" disabled={busy} onClick={() => save("DELETE", { id: place.id })}>Xóa</button>
                </> : <>
                  <button type="button" className={action} disabled={busy} onClick={() => edit(place)}>
                    <Pencil size={14} /> Đổi tên
                  </button>
                  <button type="button" className={action} disabled={busy} onClick={() => save("PATCH", { id: place.id, active: !place.active })}>
                    {place.active ? <EyeOff size={15} /> : <Eye size={15} />}{place.active ? "Tạm ẩn" : "Bật lại"}
                  </button>
                  {!count && <button type="button" aria-label={`Xóa ${place.name}`} className={action} disabled={busy} onClick={() => setConfirmId(place.id)}>
                    <Trash2 size={16} className="text-rose-700" />
                  </button>}
                  {count > 0 && <span aria-hidden="true" className="hidden w-10 sm:block" />}
                </>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
