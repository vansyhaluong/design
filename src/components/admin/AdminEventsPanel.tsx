"use client";

import Image from "next/image";
import { useState, useEffect, type FormEvent } from "react";
import {
  ImagePlus,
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
  onEventsChange: updateEvents,
  onOpenEventQr,
  onNotify,
}: AdminEventsPanelProps) {
  const clientNowMs = useClientNow(1000);
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [switching, setSwitching] = useState<string | null>(null);
  useEffect(() => {
    if (preview?.startsWith("blob:")) return () => URL.revokeObjectURL(preview);
  }, [preview]);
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

  function onEventsChange(next: ExhibitionEvent[]) {
    updateEvents(next);
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("tdc-events");
      channel.postMessage("refresh");
      channel.close();
    }
  }

  function selectImage(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type) || file.size > 15 * 1024 * 1024) {
      setFormError("Hãy chọn ảnh JPG, PNG, WebP hoặc AVIF tối đa 15 MB.");
      return;
    }
    setFormError(null);
    setImage(file);
    setPreview(URL.createObjectURL(file));
  }

  async function toggleBanner(ev: ExhibitionEvent) {
    setSwitching(ev.id);
    try {
      const res = await fetch("/api/admin/events/" + ev.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ banner_enabled: !ev.banner_enabled }),
      });
      const { event, error } = await res.json();
      if (!res.ok || !event) throw new Error(error || "Không thể cập nhật banner.");
      onEventsChange(events.map(item => item.id === event.id ? event : item));
      onNotify(event.banner_enabled ? "Đã bật banner trang chủ" : "Đã tắt banner trang chủ");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Không thể cập nhật banner.", "error");
    } finally {
      setSwitching(null);
    }
  }

  function openCreate() {
    setImage(null);
    setPreview(null);
    setEditing(null);
    setForm(buildDefaultEventForm());
    setFormError(null);
    setIsModalOpen(true);
  }

  function openEdit(ev: ExhibitionEvent) {
    setEditing(ev);
    setImage(null);
    setPreview(ev.image_url ?? null);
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

      const body = new FormData();
      for (const [key, value] of Object.entries(form)) body.set(key, value.trim());
      body.set("starts_at", startDate.toISOString());
      body.set("ends_at", endDate.toISOString());
      if (image) body.set("image", image);
      else if (editing?.image_url && !preview) body.set("remove_image", "true");
      const res = await fetch(endpoint, { method, body });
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
      <fieldset disabled={Boolean(switching || deletingId)} className="min-w-0 space-y-5">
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

            const expired = clientNowMs === null ? phase === "ENDED" : Date.parse(ev.ends_at) <= clientNowMs;
            const enabled = Boolean(ev.banner_enabled && ev.image_url && !expired);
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

                <div className="mt-4 flex items-center gap-3 rounded-xl bg-[#faf9fb] p-2.5">
                  {ev.image_url ? (
                    <Image unoptimized width={64} height={48} alt="" className="h-12 w-16 rounded-lg object-cover"
                      src={ev.image_url.replace(/\/cover\.webp$/, "/thumb.webp")} />
                  ) : (
                    <button type="button" onClick={() => openEdit(ev)} aria-label={"Thêm ảnh cho " + ev.name}
                      className="grid h-12 w-16 shrink-0 cursor-pointer place-items-center rounded-lg border border-dashed border-[#d2d1d7] text-[#ea4c89]">
                      <ImagePlus size={19} />
                    </button>
                  )}
                  <div className="flex-1 text-[13px] font-semibold text-[#0d0c22]">
                    Banner trang chủ
                    <p className="text-xs font-normal text-[#6e6d7a]">
                      {expired ? "Sự kiện đã kết thúc" : !ev.image_url ? "Thêm ảnh để bật" : enabled ? "Đang hiển thị" : "Đã tắt"}
                    </p>
                  </div>
                  <button type="button" role="switch" aria-checked={enabled}
                    aria-label={"Banner trang chủ cho " + ev.name}
                    disabled={!ev.image_url || expired || !!switching}
                    onClick={() => toggleBanner(ev)}
                    className="relative h-6 w-11 shrink-0 cursor-pointer rounded-full bg-zinc-400 transition-colors aria-checked:bg-[#d93577] disabled:cursor-not-allowed disabled:opacity-50">
                    <span className={`absolute top-1 left-1 h-4 w-4 rounded-full bg-[#fff] shadow transition-transform ${enabled ? "translate-x-5" : ""}`} />
                  </button>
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

      </fieldset>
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
          <div className="w-full max-w-[560px] max-h-[92dvh] overflow-y-auto rounded-[20px] bg-white shadow-2xl ring-1 ring-black/[0.08]">
            <div className="flex items-center justify-between border-b border-[#e7e7e9] px-6 py-4">
              <h3 className="text-[16px] font-bold text-[#0d0c22]">
                {editing ? "Chỉnh sửa sự kiện" : "Tạo sự kiện mới"}
              </h3>
              <button
                type="button"
                disabled={isSaving} onClick={() => setIsModalOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#524b63] hover:bg-[#f3f3f6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <fieldset disabled={isSaving} className="min-w-0 space-y-4 p-6">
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

              <div>
                <p className="mb-1.5 text-[12.5px] font-semibold text-[#0d0c22]">Ảnh sự kiện (tuỳ chọn)</p>
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#d2d1d7] bg-[#faf9fb] p-3 focus-within:ring-2 focus-within:ring-[#ea4c89]"
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => { e.preventDefault(); if (!isSaving) selectImage(e.dataTransfer.files[0]); }}>
                  <label className="flex flex-1 cursor-pointer items-center gap-3">
                    <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,image/avif"
                      onChange={e => { selectImage(e.target.files?.[0]); e.target.value = ""; }} />
                    {preview ? <Image src={preview} unoptimized width={96} height={72} alt="Xem trước ảnh" className="h-[72px] w-24 rounded-md object-contain" />
                      : <ImagePlus size={24} className="shrink-0 text-[#ea4c89]" />}
                    <span className="text-[13px] font-semibold text-[#0d0c22]">
                      {preview ? "Thay ảnh" : "Chọn ảnh hoặc kéo thả vào đây"}
                      <span className="mt-1 block text-xs font-normal text-[#6e6d7a]">JPG, PNG, WebP, AVIF · Tối đa 15 MB</span>
                    </span>
                  </label>
                  {preview && <button type="button" aria-label="Gỡ ảnh" onClick={() => { setImage(null); setPreview(null); setFormError(null); }}
                    className="cursor-pointer rounded-full p-2 text-[#ea4c89]"><Trash2 size={17} /></button>}
                </div>
                <p className="mt-1.5 text-xs text-[#6e6d7a]">
                  {editing?.banner_enabled && !preview ? "Gỡ ảnh sẽ tắt banner khi lưu" : "Sau khi lưu, bạn có thể bật banner trang chủ đến khi sự kiện kết thúc"}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isSaving} onClick={() => setIsModalOpen(false)}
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
              </fieldset>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
