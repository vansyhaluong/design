"use client";

import { useState, type FormEvent } from "react";
import {
  Calendar,
  Clock,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  Trash2,
  X,
} from "lucide-react";
import {
  formatEventTimeRange,
  getEventPhase,
  getEventPhaseLabel,
} from "@/lib/events";
import { useClientNow } from "@/hooks/useClientNow";
import type { AdminArtworkRecord, ExhibitionEvent } from "@/types/database";

interface AdminEventsPanelProps {
  events: ExhibitionEvent[];
  artworks: AdminArtworkRecord[];
  onEventsChange: (next: ExhibitionEvent[]) => void;
  onOpenEventQr: (ev: ExhibitionEvent) => void;
  onNotify: (msg: string, tone?: "ok" | "error") => void;
}

interface EventFormState {
  code: string;
  name: string;
  description: string;
  starts_at: string;
  ends_at: string;
}

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function buildDefaultEventForm(): EventFormState {
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  return {
    code: `TDC-${now.getFullYear()}-01`,
    name: "",
    description: "",
    starts_at: toDatetimeLocalValue(now.toISOString()),
    ends_at: toDatetimeLocalValue(nextWeek.toISOString()),
  };
}

export function AdminEventsPanel({
  events,
  artworks,
  onEventsChange,
  onOpenEventQr,
  onNotify,
}: AdminEventsPanelProps) {
  const clientNowMs = useClientNow();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExhibitionEvent | null>(null);
  const [form, setForm] = useState<EventFormState>({
    code: "TDC-2026-01",
    name: "",
    description: "",
    starts_at: "",
    ends_at: "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setForm(buildDefaultEventForm());
    setFormError(null);
    setIsModalOpen(true);
  }

  function openEdit(ev: ExhibitionEvent) {
    setEditing(ev);
    setForm({
      code: ev.code,
      name: ev.name,
      description: ev.description ?? "",
      starts_at: toDatetimeLocalValue(ev.starts_at),
      ends_at: toDatetimeLocalValue(ev.ends_at),
    });
    setFormError(null);
    setIsModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const startDate = new Date(form.starts_at);
    const endDate = new Date(form.ends_at);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      setFormError("Vui lòng chọn đầy đủ thời gian bắt đầu và kết thúc.");
      return;
    }
    if (endDate.getTime() <= startDate.getTime()) {
      setFormError("Thời gian kết thúc phải lớn hơn thời gian bắt đầu.");
      return;
    }

    setIsSaving(true);
    try {
      const endpoint = editing
        ? `/api/admin/events/${editing.id}`
        : "/api/admin/events";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: form.code.trim(),
          name: form.name.trim(),
          description: form.description.trim() || null,
          starts_at: startDate.toISOString(),
          ends_at: endDate.toISOString(),
        }),
      });
      const json = (await res.json()) as {
        event?: ExhibitionEvent;
        error?: string;
      };
      if (!res.ok || !json.event) {
        throw new Error(json.error || "Lưu sự kiện thất bại.");
      }

      const saved = json.event;
      if (editing) {
        onEventsChange(events.map((item) => (item.id === saved.id ? saved : item)));
        onNotify(`Đã cập nhật sự kiện "${saved.name}".`);
      } else {
        onEventsChange([saved, ...events]);
        onNotify(`Đã tạo sự kiện "${saved.name}".`);
      }
      setIsModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Lỗi lưu sự kiện.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(ev: ExhibitionEvent) {
    const confirmed = window.confirm(
      `Xóa sự kiện "${ev.name}" (${ev.code})? Các tác phẩm thuộc sự kiện này sẽ không bị xóa mà chỉ gỡ liên kết sự kiện.`
    );
    if (!confirmed) return;

    setDeletingId(ev.id);
    try {
      const res = await fetch(`/api/admin/events/${ev.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Xóa sự kiện thất bại.");
      }
      onEventsChange(events.filter((item) => item.id !== ev.id));
      onNotify(`Đã xóa sự kiện "${ev.name}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Không thể xóa sự kiện.",
        "error"
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[#0d0c22]">
            Quản lý Sự kiện Triển lãm
          </h2>
          <p className="mt-0.5 text-[13px] text-[#6e6d7a]">
            Sinh viên chỉ được nộp tác phẩm và khách chỉ được bình chọn trong
            khung thời gian của sự kiện.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[#0d0c22] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546]"
        >
          <Plus className="h-4 w-4" />
          <span>Tạo sự kiện mới</span>
        </button>
      </div>

      {events.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-[#e7e7e9] bg-[#faf9fb] px-6 py-14 text-center">
          <Calendar className="mx-auto h-9 w-9 text-[#98959f]" />
          <h3 className="mt-3 text-[16px] font-bold text-[#0d0c22]">
            Chưa có sự kiện nào
          </h3>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-[#6e6d7a]">
            Hãy tạo ít nhất một sự kiện đang diễn ra để sinh viên có thể bắt đầu
            nộp tác phẩm ảnh hoặc video YouTube.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[#0d0c22] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546]"
          >
            <Plus className="h-4 w-4" />
            <span>Tạo sự kiện đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {events.map((ev) => {
            const phase =
              clientNowMs !== null
                ? getEventPhase(ev.starts_at, ev.ends_at, clientNowMs)
                : ev.phase ?? "ACTIVE";
            const evArtworks = artworks.filter((a) => a.event_id === ev.id);
            const pendingCount = evArtworks.filter(
              (a) => a.status === "PENDING"
            ).length;
            const publishedCount = evArtworks.filter(
              (a) => a.status === "PUBLISHED"
            ).length;

            const badgeClass =
              phase === "ACTIVE"
                ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                : phase === "UPCOMING"
                  ? "bg-amber-50 text-amber-700 ring-amber-200"
                  : "bg-[#f3f3f6] text-[#6e6d7a] ring-[#e7e7e9]";

            return (
              <div
                key={ev.id}
                className="flex flex-col justify-between rounded-[18px] border border-[#e7e7e9] bg-white p-5 transition-shadow hover:shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#0d0c22] px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                        {ev.code}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ring-1 ${badgeClass}`}
                      >
                        {getEventPhaseLabel(phase)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(ev)}
                        aria-label={`Sửa sự kiện ${ev.name}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#524b63] transition-colors hover:bg-[#f3f3f6] hover:text-[#0d0c22]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ev)}
                        disabled={deletingId === ev.id}
                        aria-label={`Xóa sự kiện ${ev.name}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#524b63] transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                      >
                        {deletingId === ev.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <h3 className="mt-3 text-[16.5px] font-bold text-[#0d0c22]">
                    {ev.name}
                  </h3>
                  {ev.description && (
                    <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-[#6e6d7a]">
                      {ev.description}
                    </p>
                  )}

                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#faf9fb] px-3 py-1.5 text-[12px] font-medium text-[#524b63] tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-[#ea4c89]" />
                    <span>{formatEventTimeRange(ev.starts_at, ev.ends_at)}</span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#f3f3f6] pt-3">
                  <div className="flex items-center gap-4 text-[12px] text-[#6e6d7a] tabular-nums">
                    <span>
                      <strong className="text-[#0d0c22]">{publishedCount}</strong>{" "}
                      đã duyệt
                    </span>
                    <span>
                      <strong className="text-[#ea4c89]">{pendingCount}</strong>{" "}
                      chờ duyệt
                    </span>
                    <span>
                      <strong className="text-[#0d0c22]">
                        {evArtworks.length}
                      </strong>{" "}
                      tổng bài
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenEventQr(ev)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#0d0c22] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#3a3546]"
                  >
                    <QrCode className="h-3.5 w-3.5 text-[#ea4c89]" />
                    <span>Tạo mã QR ({evArtworks.length})</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Event Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSaving) setIsModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060318]/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-[520px] overflow-hidden rounded-[20px] bg-white shadow-2xl ring-1 ring-black/[0.08]">
            <div className="flex items-center justify-between border-b border-[#e7e7e9] px-6 py-4">
              <h3 className="text-[16px] font-bold text-[#0d0c22]">
                {editing ? "Chỉnh sửa sự kiện" : "Tạo sự kiện mới"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#524b63] hover:bg-[#f3f3f6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              {formError && (
                <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-rose-700 ring-1 ring-rose-200">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Mã sự kiện *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))
                    }
                    placeholder="TDC-2026-01"
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 font-mono text-[13px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Tên sự kiện *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, name: e.target.value }))
                    }
                    placeholder="Triển lãm Đồ họa Học kỳ 2 — 2026"
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13.5px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Thời gian bắt đầu *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={form.starts_at}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, starts_at: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                    Thời gian kết thúc *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={form.ends_at}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, ends_at: e.target.value }))
                    }
                    className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]">
                  Mô tả ngắn (tuỳ chọn)
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  placeholder="Thông tin giới thiệu ngắn về chủ đề hoặc thể lệ sự kiện..."
                  className="w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] p-3 text-[13.5px] text-[#0d0c22] outline-none focus:border-[#0d0c22] focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-10 cursor-pointer rounded-full border border-[#e7e7e9] px-4 text-[13px] font-semibold text-[#524b63] hover:bg-[#faf9fb]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#0d0c22] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546] disabled:opacity-50"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{editing ? "Lưu thay đổi" : "Tạo sự kiện"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
