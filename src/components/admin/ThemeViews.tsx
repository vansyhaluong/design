"use client";

import { useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  Check,
  Eye,
  EyeOff,
  GitMerge,
  Image as ImageIcon,
  Images,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Upload,
  X,
} from "lucide-react";
import { DepartmentScopeField } from "./AdminDepartments";
import type { Department } from "@/lib/departments";
import type { Theme, ThemeDraft } from "@/lib/themes";

const MAX_COVER_IMAGES = 3;

function isUnoptimizedUrl(url: string): boolean {
  return url.startsWith("blob:") || url.startsWith("data:");
}

function ThemePreviewCollage({
  previews,
  name,
}: {
  previews: string[];
  name: string;
}) {
  const valid = previews.filter((url) => Boolean(url)).slice(0, MAX_COVER_IMAGES);

  if (valid.length === 0) {
    return (
      <div className="flex h-[76px] w-[108px] shrink-0 flex-col items-center justify-center gap-1 rounded-[12px] border border-dashed border-[#e7e7e9] bg-[#faf9fb] text-[#98959f] sm:h-[82px] sm:w-[116px]">
        <ImageIcon className="h-4 w-4" />
        <span className="text-[10px] font-medium">Chưa có ảnh</span>
      </div>
    );
  }

  if (valid.length === 1) {
    return (
      <div className="relative h-[76px] w-[108px] shrink-0 overflow-hidden rounded-[12px] bg-[#f3f3f6] ring-1 ring-black/[0.06] sm:h-[82px] sm:w-[116px]">
        <Image
          src={valid[0]}
          alt={name}
          fill
          sizes="120px"
          unoptimized={isUnoptimizedUrl(valid[0])}
          className="object-cover"
        />
      </div>
    );
  }

  if (valid.length === 2) {
    return (
      <div className="grid h-[76px] w-[108px] shrink-0 grid-cols-2 gap-0.5 overflow-hidden rounded-[12px] bg-[#ecebf0] ring-1 ring-black/[0.06] sm:h-[82px] sm:w-[116px]">
        {valid.map((url, idx) => (
          <div key={`${url}-${idx}`} className="relative h-full w-full overflow-hidden">
            <Image
              src={url}
              alt={`${name} — ảnh ${idx + 1}`}
              fill
              sizes="64px"
              unoptimized={isUnoptimizedUrl(url)}
              className="object-cover"
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid h-[76px] w-[108px] shrink-0 grid-cols-3 grid-rows-2 gap-0.5 overflow-hidden rounded-[12px] bg-[#ecebf0] ring-1 ring-black/[0.06] sm:h-[82px] sm:w-[116px]">
      <div className="relative col-span-2 row-span-2 overflow-hidden">
        <Image
          src={valid[0]}
          alt={`${name} — ảnh 1`}
          fill
          sizes="80px"
          unoptimized={isUnoptimizedUrl(valid[0])}
          className="object-cover"
        />
      </div>
      <div className="relative overflow-hidden">
        <Image
          src={valid[1]}
          alt={`${name} — ảnh 2`}
          fill
          sizes="40px"
          unoptimized={isUnoptimizedUrl(valid[1])}
          className="object-cover"
        />
      </div>
      <div className="relative overflow-hidden">
        <Image
          src={valid[2]}
          alt={`${name} — ảnh 3`}
          fill
          sizes="40px"
          unoptimized={isUnoptimizedUrl(valid[2])}
          className="object-cover"
        />
      </div>
    </div>
  );
}

export interface ThemeListProps {
  departments: Department[];
  themes: Theme[];
  onEdit: (theme: Theme) => void;
  onNew: () => void;
  onMerge: (theme: Theme) => void;
  onToggle: (theme: Theme) => void;
  busy: boolean;
}

export function ThemeList({
  departments,
  themes,
  onEdit,
  onNew,
  onMerge,
  onToggle,
  busy,
}: ThemeListProps) {
  const activeCount = useMemo(
    () => themes.filter((theme) => theme.active).length,
    [themes]
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {themes.length > 0 && (
              <span className="inline-flex items-center rounded-full bg-[#f3f3f6] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#524b63] tabular-nums">
                {activeCount}/{themes.length} đang hoạt động
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[13px] text-[#6e6d7a]">
            Quản lý danh sách chủ đề, thứ tự hiển thị, ảnh đại diện và gộp chủ đề
            trùng lặp.
          </p>
        </div>

        <button
          type="button"
          onClick={onNew}
          disabled={busy}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[#0d0c22] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span>Tạo chủ đề mới</span>
        </button>
      </div>

      {themes.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-[#e7e7e9] bg-[#faf9fb] px-6 py-14 text-center">
          <Tag className="mx-auto h-9 w-9 text-[#98959f]" />
          <h3 className="mt-3 text-[16px] font-bold text-[#0d0c22]">
            Chưa có chủ đề nào
          </h3>
          <p className="mx-auto mt-1 max-w-md text-[13px] text-[#6e6d7a]">
            Tạo chủ đề đầu tiên để sinh viên gắn thẻ khi nộp tác phẩm và phân nhóm
            trưng bày trên triển lãm.
          </p>
          <button
            type="button"
            onClick={onNew}
            disabled={busy}
            className="mt-5 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-[#0d0c22] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Tạo chủ đề đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[18px] border border-[#e7e7e9] bg-white">
          <ul className="divide-y divide-[#f3f3f6]">
            {themes.map((theme) => {
              const hasManualCovers = theme.covers.length > 0;
              return (
                <li
                  key={theme.id}
                  className="flex flex-col gap-3.5 p-4 transition-colors hover:bg-[#faf9fb]/70 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
                    <ThemePreviewCollage
                      previews={theme.previews}
                      name={theme.name}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          title={`Thứ tự hiển thị ${theme.sort_order}`}
                          className="inline-flex items-center rounded-md bg-[#f3f3f6] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#524b63] tabular-nums"
                        >
                          #{theme.sort_order}
                        </span>
                        <h3 className="truncate text-[15px] font-bold text-[#0d0c22]">
                          {theme.name}
                        </h3>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                            theme.active
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                              : "bg-[#f3f3f6] text-[#6e6d7a] ring-[#e7e7e9]"
                          }`}
                        >
                          {theme.active ? "Đang hoạt động" : "Đang ẩn"}
                        </span>
                      </div>

                      <p className="mt-1 text-[12.5px] wrap-anywhere text-[#6e6d7a]">
                        {theme.department_ids?.map(id => {
                          const d = departments.find(item => item.id === id);
                          return d?.active ? d.name : (d?.name ?? "Khoa") + " (đã ẩn)";
                        }).join(" · ") ?? "Tất cả khoa"}
                      </p>
                      {theme.description && (
                        <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-[#6e6d7a]">
                          {theme.description}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#6e6d7a]">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Layers className="h-3.5 w-3.5 text-[#ea4c89]" />
                          <strong className="font-semibold text-[#0d0c22]">
                            {theme.count}
                          </strong>{" "}
                          tác phẩm
                        </span>
                        <span aria-hidden="true" className="text-[#d2d1d7]">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {hasManualCovers ? (
                            <>
                              <Images className="h-3.5 w-3.5 text-[#524b63]" />
                              <span>
                                {Math.min(theme.covers.length, MAX_COVER_IMAGES)}{" "}
                                ảnh bìa chọn tay
                              </span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-3.5 w-3.5 text-[#98959f]" />
                              <span>Ảnh bìa tự động</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:justify-end">
                    <button
                      type="button"
                      onClick={() => onEdit(theme)}
                      disabled={busy}
                      aria-label={`Sửa chủ đề ${theme.name}`}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#e7e7e9] bg-white px-3 text-[12px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#faf9fb] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#524b63]" />
                      <span>Sửa</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggle(theme)}
                      disabled={busy}
                      aria-label={
                        theme.active
                          ? `Ẩn chủ đề ${theme.name}`
                          : `Hiện chủ đề ${theme.name}`
                      }
                      className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                        theme.active
                          ? "border-[#e7e7e9] bg-white text-[#524b63] hover:bg-[#f3f3f6] hover:text-[#0d0c22]"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      {theme.active ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>Ẩn</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>Hiện</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onMerge(theme)}
                      disabled={busy}
                      aria-label={`Gộp chủ đề ${theme.name}`}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#e7e7e9] bg-white px-3 text-[12px] font-semibold text-[#524b63] transition-colors hover:border-[#ea4c89]/40 hover:bg-[#fdedf3]/60 hover:text-[#ea4c89] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <GitMerge className="h-3.5 w-3.5" />
                      <span>Gộp</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export interface ThemeEditorProps {
  impact: [string, number][];
  departments: Department[];
  draft: ThemeDraft;
  onChange: (draft: ThemeDraft) => void;
  images: string[];
  library: { id: string; title: string; url: string }[];
  onPick: (id: string) => void;
  onUpload: (files: File[]) => void;
  onRemove: (index: number) => void;
  onSave: () => void;
  onCancel: () => void;
  busy: boolean;
  editing: boolean;
}

export function ThemeEditor({
  impact,
  departments,
  draft,
  onChange,
  images,
  library,
  onPick,
  onUpload,
  onRemove,
  onSave,
  onCancel,
  busy,
  editing,
}: ThemeEditorProps) {
  const nameId = useId();
  const [confirmed, setConfirmed] = useState("");
  const impactKey = JSON.stringify(impact);
  const needsConfirmation = impact.length > 0 && confirmed !== impactKey;
  const sortOrderId = useId();
  const descriptionId = useId();
  const activeSwitchId = useId();
  const librarySearchId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [libraryQuery, setLibraryQuery] = useState("");

  const selectedImages = images.slice(0, MAX_COVER_IMAGES);
  const selectedUrlSet = useMemo(
    () => new Set(selectedImages),
    [selectedImages]
  );
  const isAtImageLimit = selectedImages.length >= MAX_COVER_IMAGES;

  const filteredLibrary = useMemo(() => {
    const q = libraryQuery.trim().toLocaleLowerCase("vi-VN");
    if (!q) return library;
    return library.filter((item) =>
      item.title.toLocaleLowerCase("vi-VN").includes(q)
    );
  }, [library, libraryQuery]);

  function handleSortOrderChange(raw: string) {
    if (raw === "") {
      onChange({ ...draft, sort_order: 0 });
      return;
    }
    const parsed = Number.parseInt(raw, 10);
    onChange({
      ...draft,
      sort_order: Number.isNaN(parsed) ? 0 : parsed,
    });
  }

  return (
    <section
      aria-label={editing ? "Chỉnh sửa chủ đề" : "Tạo chủ đề mới"}
      className="overflow-hidden rounded-[20px] border border-[#e7e7e9] bg-white shadow-xs"
    >
      {/* Inline Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#e7e7e9] bg-[#faf9fb]/70 px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#fdedf3] text-[#ea4c89]">
              <Tag className="h-3.5 w-3.5" />
            </span>
            <h3 className="truncate text-[15.5px] font-bold text-[#0d0c22]">
              {editing ? "Chỉnh sửa chủ đề" : "Tạo chủ đề mới"}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label="Đóng trình chỉnh sửa chủ đề"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#524b63] transition-colors hover:bg-[#f3f3f6] hover:text-[#0d0c22] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="space-y-5 p-5">
        {/* Core Fields */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label
              htmlFor={nameId}
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]"
            >
              Tên chủ đề *
            </label>
            <input
              id={nameId}
              type="text"
              value={draft.name}
              disabled={busy}
              onChange={(e) => onChange({ ...draft, name: e.target.value })}
              placeholder="VD: Poster & Typography"
              className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13.5px] text-[#0d0c22] outline-none placeholder:text-[#98959f] focus:border-[#0d0c22] focus:bg-white disabled:opacity-60"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor={sortOrderId}
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]"
            >
              Thứ tự
            </label>
            <input
              id={sortOrderId}
              type="number"
              step={1}
              value={Number.isFinite(draft.sort_order) ? draft.sort_order : 0}
              disabled={busy}
              onChange={(e) => handleSortOrderChange(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 text-[13.5px] text-[#0d0c22] tabular-nums outline-none focus:border-[#0d0c22] focus:bg-white disabled:opacity-60"
            />
          </div>

          <div className="sm:col-span-4">
            <span
              id={activeSwitchId}
              className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]"
            >
              Trạng thái hiển thị
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={draft.active}
              aria-labelledby={activeSwitchId}
              disabled={busy}
              onClick={() => onChange({ ...draft, active: !draft.active })}
              className={`flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                draft.active
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                  : "border-[#e7e7e9] bg-[#faf9fb] text-[#6e6d7a]"
              }`}
            >
              <span>{draft.active ? "Đang hoạt động" : "Đang ẩn"}</span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  draft.active ? "bg-emerald-600" : "bg-[#d2d1d7]"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                    draft.active ? "translate-x-[18px]" : "translate-x-[3px]"
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        <DepartmentScopeField title="Khoa áp dụng" items={departments} value={draft.department_ids ?? null}
          onChange={department_ids => {
            setConfirmed("");
            onChange({...draft, department_ids});
          }} />
        {impact.length > 0 && (
          <div className="min-w-0 rounded-xl border border-amber-200 bg-amber-50 px-4 pt-3 pb-1 text-[13px] leading-5 wrap-anywhere text-amber-900">
            <div role="status" aria-atomic="true">
              <p className="font-semibold">{impact.reduce((sum, [, count]) => sum + count, 0)} bài sẽ nằm ngoài phạm vi mới</p>
              <ul className="mt-1 list-disc pl-5">
                {impact.map(([id, count]) => (
                  <li key={id}>{departments.find(d => d.id === id)?.name ?? (id ? "Khoa không còn trong danh sách" : "Chưa gán khoa")} · {count} bài</li>
                ))}
              </ul>
              <p className="mt-2">Các bài này vẫn giữ chủ đề. Bài nộp mới của khoa bị loại sẽ không chọn được chủ đề này.</p>
            </div>
            <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2 font-medium">
              <input type="checkbox" className="size-4 shrink-0 accent-[#be2860]" disabled={busy}
                checked={!needsConfirmation} onChange={e => setConfirmed(e.target.checked ? impactKey : "")} />
              Tôi đồng ý thu hẹp phạm vi áp dụng
            </label>
          </div>
        )}

        <div>
          <label
            htmlFor={descriptionId}
            className="mb-1.5 block text-[12.5px] font-semibold text-[#0d0c22]"
          >
            Mô tả ngắn
          </label>
          <textarea
            id={descriptionId}
            rows={2}
            value={draft.description}
            disabled={busy}
            onChange={(e) =>
              onChange({ ...draft, description: e.target.value })
            }
            placeholder="Giới thiệu ngắn gọn về nội dung hoặc định hướng của chủ đề..."
            className="w-full rounded-xl border border-[#e7e7e9] bg-[#faf9fb] p-3 text-[13.5px] text-[#0d0c22] outline-none placeholder:text-[#98959f] focus:border-[#0d0c22] focus:bg-white disabled:opacity-60"
          />
        </div>

        {/* Cover Images Section */}
        <div className="space-y-3 rounded-[16px] border border-[#e7e7e9] bg-[#faf9fb]/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-bold text-[#0d0c22]">
                  Ảnh đại diện chủ đề
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    selectedImages.length === 0
                      ? "bg-[#f3f3f6] text-[#524b63]"
                      : "bg-[#fdedf3] text-[#ea4c89]"
                  }`}
                >
                  {selectedImages.length === 0 ? (
                    <>
                      <Sparkles className="h-3 w-3" />
                      <span>Tự động</span>
                    </>
                  ) : (
                    <span className="tabular-nums">
                      Đã chọn {selectedImages.length}/{MAX_COVER_IMAGES}
                    </span>
                  )}
                </span>
              </div>
              <p className="mt-0.5 text-[11.5px] text-[#6e6d7a]">
                Chọn tối đa {MAX_COVER_IMAGES} ảnh bìa hoặc để trống để hệ thống tự
                động lấy ảnh từ các tác phẩm đã duyệt.
              </p>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                disabled={busy || isAtImageLimit}
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length > 0) {
                    onUpload(files);
                  }
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={busy || isAtImageLimit}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border border-[#e7e7e9] bg-white px-3.5 text-[12px] font-semibold text-[#0d0c22] transition-colors hover:border-[#0d0c22]/30 hover:bg-[#faf9fb] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Upload className="h-3.5 w-3.5 text-[#ea4c89]" />
                <span>Tải ảnh lên</span>
              </button>
            </div>
          </div>

          {/* Selected Preview Strip or Automatic Notice */}
          {selectedImages.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-[#e7e7e9] bg-white px-3.5 py-3 text-[12.5px] text-[#6e6d7a]">
              <Sparkles className="h-4 w-4 shrink-0 text-[#ea4c89]" />
              <span>
                Đang ở <strong className="text-[#0d0c22]">chế độ tự động</strong>:
                chưa chọn ảnh bìa thủ công. Tải ảnh lên hoặc chọn từ thư viện bên
                dưới để ghim ảnh đại diện.
              </span>
            </div>
          ) : (
            <ul className="grid grid-cols-3 gap-2.5">
              {selectedImages.map((url, index) => (
                <li
                  key={`${url}-${index}`}
                  className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-[#ecebf0] ring-1 ring-[#e7e7e9]"
                >
                  {url ? (
                    <Image
                      src={url}
                      alt={`Ảnh đại diện ${index + 1}`}
                      fill
                      sizes="180px"
                      unoptimized={isUnoptimizedUrl(url)}
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#98959f]">
                      <ImageIcon className="h-5 w-5" />
                    </div>
                  )}
                  <span className="absolute top-1.5 left-1.5 rounded-full bg-[#0d0c22]/85 px-2 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                    Ảnh {index + 1}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onRemove(index)}
                    aria-label={`Gỡ ảnh đại diện ${index + 1}`}
                    className="absolute top-1.5 right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#0d0c22] shadow-sm transition-colors hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Published Artworks Library Picker */}
          <div className="space-y-2 border-t border-[#e7e7e9] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-[#524b63]">
                Thư viện tác phẩm đã duyệt ({library.length})
              </span>

              {library.length > 0 && (
                <div className="relative w-full sm:w-52">
                  <label htmlFor={librarySearchId} className="sr-only">
                    Tìm trong thư viện tác phẩm
                  </label>
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#98959f]" />
                  <input
                    id={librarySearchId}
                    type="text"
                    value={libraryQuery}
                    onChange={(e) => setLibraryQuery(e.target.value)}
                    placeholder="Lọc theo tên tác phẩm..."
                    className="h-8 w-full rounded-full border border-[#e7e7e9] bg-white pr-3 pl-8 text-[12px] text-[#0d0c22] outline-none placeholder:text-[#98959f] focus:border-[#0d0c22]"
                  />
                </div>
              )}
            </div>

            {library.length === 0 ? (
              <p className="rounded-xl bg-white px-3 py-2.5 text-[12px] text-[#6e6d7a] ring-1 ring-[#e7e7e9]">
                Chưa có tác phẩm đã duyệt nào trong thư viện. Bạn có thể dùng nút
                &ldquo;Tải ảnh lên&rdquo; ở trên.
              </p>
            ) : filteredLibrary.length === 0 ? (
              <p className="rounded-xl bg-white px-3 py-2.5 text-[12px] text-[#6e6d7a] ring-1 ring-[#e7e7e9]">
                Không tìm thấy tác phẩm phù hợp với &ldquo;{libraryQuery}&rdquo;.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto rounded-xl border border-[#e7e7e9] bg-white p-2">
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                  {filteredLibrary.map((item) => {
                    const isPicked = selectedUrlSet.has(item.url);
                    const disabled = busy || isPicked || isAtImageLimit;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => onPick(item.id)}
                        title={item.title}
                        aria-label={`Chọn ảnh từ tác phẩm ${item.title}`}
                        className={`group relative flex flex-col overflow-hidden rounded-lg border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/50 ${
                          isPicked
                            ? "border-[#ea4c89] ring-1 ring-[#ea4c89]"
                            : "border-[#e7e7e9] hover:border-[#0d0c22]/40"
                        } disabled:cursor-not-allowed ${
                          !isPicked && isAtImageLimit ? "opacity-45" : ""
                        }`}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f3f3f6]">
                          <Image
                            src={item.url}
                            alt={item.title}
                            fill
                            sizes="120px"
                            unoptimized={isUnoptimizedUrl(item.url)}
                            className="object-cover transition-transform duration-200 group-hover:scale-105 group-disabled:scale-100"
                          />
                          {isPicked && (
                            <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#ea4c89] text-white shadow-xs">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <span className="truncate bg-white px-1.5 py-1 text-[11px] font-medium text-[#0d0c22]">
                          {item.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#f3f3f6] pt-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="h-10 cursor-pointer rounded-full border border-[#e7e7e9] bg-white px-4 text-[13px] font-semibold text-[#524b63] transition-colors hover:bg-[#faf9fb] hover:text-[#0d0c22] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={busy || needsConfirmation || draft.department_ids?.length === 0}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#0d0c22] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{editing ? "Lưu thay đổi" : "Tạo chủ đề"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
