"use client";

import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Eye,
  Image as ImageIcon,
  Images,
  LayoutGrid,
  PanelsTopLeft,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  UploadCloud,
  Video,
} from "lucide-react";

export type Format = "IMAGE" | "COLLECTION" | "VIDEO" | "PROJECT";

import { MAX_COLLECTION_IMAGES, MAX_COLLECTION_TOTAL_MB, MAX_IMAGE_MB } from "@/lib/artwork-collection-limits";
const MAX_TITLE_LENGTH = 100;
const MAX_CAPTION_LENGTH = 300;
const ROW_DRAG_MIME = "application/x-artwork-image-index";
const ACCEPTED_IMAGE_TYPES =
  "image/jpeg,image/png,image/webp,image/avif,image/gif";

const FORMAT_OPTIONS: ReadonlyArray<{
  value: Format;
  label: string;
  hint: string;
  Icon: typeof ImageIcon;
}> = [
  {
    value: "IMAGE",
    label: "Tác phẩm đơn",
    hint: "1 ảnh",
    Icon: ImageIcon,
  },
  {
    value: "COLLECTION",
    label: "Bộ sưu tập",
    hint: `2–${MAX_COLLECTION_IMAGES} ảnh`,
    Icon: Images,
  },
  {
    value: "VIDEO",
    label: "Video",
    hint: "YouTube",
    Icon: Video,
  },
  { value: "PROJECT", label: "Dự án công nghệ", hint: "Website / App", Icon: PanelsTopLeft },
];

const FILTER_OPTIONS: ReadonlyArray<{
  value: Format | "ALL";
  label: string;
  Icon: typeof LayoutGrid;
}> = [
  { value: "ALL", label: "Tất cả", Icon: LayoutGrid },
  { value: "IMAGE", label: "Tác phẩm đơn", Icon: ImageIcon },
  { value: "COLLECTION", label: "Bộ sưu tập", Icon: Images },
  { value: "VIDEO", label: "Video", Icon: Video },
  { value: "PROJECT", label: "Dự án", Icon: PanelsTopLeft },
];

export interface FormatPickerProps {
  allowed?: readonly string[];
  value: Format;
  onChange: (value: Format) => void;
}

export function FormatPicker({ value, onChange, allowed }: FormatPickerProps) {
  const options = FORMAT_OPTIONS.filter(o => allowed ? allowed.includes(o.value) : o.value !== "PROJECT" || value === "PROJECT");
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIndex = (index + 1) % options.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIndex = (index - 1 + options.length) % options.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = options.length - 1;
    }

    if (nextIndex === null) return;
    e.preventDefault();
    const nextOption = options[nextIndex];
    if (!nextOption) return;
    onChange(nextOption.value);
    buttonRefs.current[nextIndex]?.focus();
  }

  if (options.length === 1 && value === "PROJECT") return null;
  return (
    <div
      role="radiogroup"
      aria-label="Định dạng tác phẩm"
      className={`@container grid w-full border-b border-[#e7e7e9] ${options.length === 4 ? "grid-cols-2" : "auto-cols-fr grid-flow-col"}`}
    >
      {options.map((option, index) => {
        const selected = value === option.value;
        const Icon = option.Icon;

        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            title={`${option.label} · ${option.hint}`}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={`group relative flex h-[45px] min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-t-md px-0.5 text-[13px] leading-[1.4] font-medium tracking-[-0.015em] transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ea4c89]/45 @xs:px-1.5 @xs:tracking-normal @sm:px-2 @md:gap-2 @md:px-3 @md:text-[14px] ${
              selected
                ? "text-[#0d0c22]"
                : "text-[#6e6d7a] hover:text-[#0d0c22]"
            }`}
          >
            <Icon
              aria-hidden="true"
              strokeWidth={1.75}
              className={`hidden h-4 w-4 shrink-0 transition-colors @sm:block ${
                selected
                  ? "text-[#ea4c89]"
                  : "text-[#98959f] group-hover:text-[#524b63]"
              }`}
            />
            <span className="truncate whitespace-nowrap">{option.label}</span>
            <span className="sr-only"> ({option.hint})</span>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 -bottom-px h-[2px] transition-colors ${
                selected ? "bg-[#ea4c89]" : "bg-transparent"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}

export interface ImageEditorItem {
  key: string;
  url: string;
  title?: string;
  caption?: string;
}

export interface ImageEditorProps {
  project?: boolean;
  single: boolean;
  items: ImageEditorItem[];
  onAdd: (files: FileList) => void;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  onText: (index: number, patch: { title?: string; caption?: string }) => void;
  onPreview: () => void;
  preview?: React.ReactNode;
}

export function ImageEditor({
  project,
  single,
  items,
  onAdd,
  onMove,
  onRemove,
  onText,
  onPreview,
  preview,
}: ImageEditorProps) {
  const editorId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const tileButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [isFileDragOver, setIsFileDragOver] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [isMetaExpanded, setIsMetaExpanded] = useState(false);

  const isCollectionFull = !single && items.length >= MAX_COLLECTION_IMAGES;
  const remainingSlots = Math.max(0, MAX_COLLECTION_IMAGES - items.length);

  const resolvedSelectedIndex = (() => {
    if (single || items.length === 0) return -1;
    if (selectedKey !== null) {
      const found = items.findIndex((item) => item.key === selectedKey);
      if (found !== -1) return found;
    }
    return 0;
  })();

  const selectedItem =
    resolvedSelectedIndex >= 0 ? items[resolvedSelectedIndex] : undefined;
  const isSelectedCover = resolvedSelectedIndex === 0;
  const selectedTitle = selectedItem?.title ?? "";
  const selectedCaption = selectedItem?.caption ?? "";
  const hasSelectedMeta = Boolean(
    selectedTitle.trim() || selectedCaption.trim()
  );

  function isRowDragEvent(e: DragEvent): boolean {
    if (dragIndex !== null) return true;
    return Array.from(e.dataTransfer.types).includes(ROW_DRAG_MIME);
  }

  function triggerFilePicker() {
    if (isCollectionFull) return;
    fileInputRef.current?.click();
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      onAdd(e.target.files);
    }
    e.target.value = "";
  }

  function handleDropzoneDragOver(e: DragEvent<HTMLDivElement>) {
    if (isRowDragEvent(e) || isCollectionFull) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    if (!isFileDragOver) setIsFileDragOver(true);
  }

  function handleDropzoneDragLeave(e: DragEvent<HTMLDivElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsFileDragOver(false);
  }

  function handleDropzoneDrop(e: DragEvent<HTMLDivElement>) {
    if (isRowDragEvent(e)) return;
    e.preventDefault();
    setIsFileDragOver(false);
    if (isCollectionFull) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAdd(e.dataTransfer.files);
    }
  }

  function handleTileDragStart(
    e: DragEvent<HTMLButtonElement>,
    index: number
  ) {
    if (items.length <= 1) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData(ROW_DRAG_MIME, String(index));
    e.dataTransfer.setData("text/plain", String(index));
    setDragIndex(index);
  }

  function handleTileDragOver(e: DragEvent<HTMLLIElement>, index: number) {
    if (!isRowDragEvent(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "move";
    if (dropTargetIndex !== index) {
      setDropTargetIndex(index);
    }
  }

  function handleTileDragLeave(e: DragEvent<HTMLLIElement>, index: number) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    if (dropTargetIndex === index) {
      setDropTargetIndex(null);
    }
  }

  function handleTileDrop(e: DragEvent<HTMLLIElement>, targetIndex: number) {
    if (!isRowDragEvent(e)) return;
    e.preventDefault();
    e.stopPropagation();
    const raw =
      e.dataTransfer.getData(ROW_DRAG_MIME) ||
      e.dataTransfer.getData("text/plain");
    const parsed = Number.parseInt(raw, 10);
    const fromIndex = Number.isInteger(parsed) ? parsed : dragIndex;

    setDragIndex(null);
    setDropTargetIndex(null);

    if (
      fromIndex !== null &&
      fromIndex >= 0 &&
      fromIndex < items.length &&
      fromIndex !== targetIndex
    ) {
      const movedItem = items[fromIndex];
      if (movedItem) {
        setSelectedKey(movedItem.key);
      }
      onMove(fromIndex, targetIndex);
    }
  }

  function handleTileDragEnd() {
    setDragIndex(null);
    setDropTargetIndex(null);
  }

  function handleTileKeyDown(
    e: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    if (items.length <= 1) return;

    if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowUp")) {
      if (index > 0) {
        e.preventDefault();
        const current = items[index];
        if (current) setSelectedKey(current.key);
        onMove(index, index - 1);
        const target = index - 1;
        requestAnimationFrame(() => tileButtonRefs.current[target]?.focus());
      }
      return;
    }

    if (e.altKey && (e.key === "ArrowRight" || e.key === "ArrowDown")) {
      if (index < items.length - 1) {
        e.preventDefault();
        const current = items[index];
        if (current) setSelectedKey(current.key);
        onMove(index, index + 1);
        const target = index + 1;
        requestAnimationFrame(() => tileButtonRefs.current[target]?.focus());
      }
      return;
    }

    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") {
      nextIndex = Math.min(items.length - 1, index + 1);
    } else if (e.key === "ArrowLeft") {
      nextIndex = Math.max(0, index - 1);
    } else if (e.key === "ArrowDown") {
      nextIndex = Math.min(items.length - 1, index + 4);
    } else if (e.key === "ArrowUp") {
      nextIndex = Math.max(0, index - 4);
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = items.length - 1;
    }

    if (nextIndex === null || nextIndex === index) return;
    e.preventDefault();
    const targetItem = items[nextIndex];
    if (targetItem) {
      setSelectedKey(targetItem.key);
    }
    tileButtonRefs.current[nextIndex]?.focus();
  }

  function handleRemoveSelected() {
    if (resolvedSelectedIndex < 0) return;
    const nextNeighbor =
      items[resolvedSelectedIndex + 1] ?? items[resolvedSelectedIndex - 1];
    setSelectedKey(nextNeighbor ? nextNeighbor.key : null);
    if (items.length <= 1) {
      setIsMetaExpanded(false);
    }
    onRemove(resolvedSelectedIndex);
  }

  const singleItem = single ? items[0] : undefined;
  const selectedTitleId = `${editorId}-selected-title`;
  const selectedCaptionId = `${editorId}-selected-caption`;
  const metaPanelId = `${editorId}-meta-panel`;

  return (
    <div className="min-w-0 space-y-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES}
        multiple={!single}
        className="sr-only"
        onChange={handleFileInputChange}
      />

      {/* Section Header + Preview Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            id={`${editorId}-heading`}
            className="text-[12.5px] font-semibold text-[#0d0c22]"
          >
            {project ? "Ảnh giao diện dự án" : single ? "Ảnh tác phẩm" : "Ảnh trong bộ sưu tập"}
          </span>
          <span
            className={`text-[11.5px] font-semibold tabular-nums ${
              isCollectionFull ? "text-[#ea4c89]" : "text-[#6e6d7a]"
            }`}
          >
            {single
              ? `${singleItem ? 1 : 0}/1`
              : `${items.length}/${MAX_COLLECTION_IMAGES}`}
          </span>
        </div>

        <button
          type="button"
          onClick={onPreview}
          disabled={items.length === 0}
          className="inline-flex h-7.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#e7e7e9] bg-white px-2.5 text-[12px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#faf9fb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Eye className="h-3.5 w-3.5 text-[#524b63]" aria-hidden="true" />
          <span>{preview ? "Đóng xem trước" : "Xem trước"}</span>
        </button>
      </div>

      {preview ? (
        preview
      ) : single ? (
        /* Single Image Mode */
        singleItem ? (
          <div
            onDragOver={handleDropzoneDragOver}
            onDragLeave={handleDropzoneDragLeave}
            onDrop={handleDropzoneDrop}
            className={`overflow-hidden rounded-xl border transition-colors ${
              isFileDragOver
                ? "border-[#ea4c89] bg-[#fdedf3]/45"
                : "border-[#e7e7e9] bg-[#faf9fb]"
            }`}
          >
            <div className="relative flex min-h-[150px] max-h-56 w-full items-center justify-center bg-[#f3f3f6]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={singleItem.url}
                alt={singleItem.title?.trim() || "Ảnh tác phẩm"}
                className="max-h-56 w-full object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7e7e9] bg-white px-3 py-2">
              <p className="text-[11.5px] text-[#6e6d7a]">
                Kéo thả ảnh mới vào khung để thay thế.
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={triggerFilePicker}
                  className="inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-full border border-[#e7e7e9] bg-[#faf9fb] px-2.5 text-[12px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#f3f3f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 focus-visible:ring-offset-1"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Thay ảnh</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(0)}
                  aria-label="Xóa ảnh tác phẩm"
                  className="inline-flex h-7.5 cursor-pointer items-center gap-1 rounded-full border border-[#e7e7e9] bg-white px-2.5 text-[12px] font-semibold text-[#524b63] transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 focus-visible:ring-offset-1"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Xóa</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            onDragOver={handleDropzoneDragOver}
            onDragLeave={handleDropzoneDragLeave}
            onDrop={handleDropzoneDrop}
          >
            <button
              type="button"
              onClick={triggerFilePicker}
              data-dropzone=""
              className={`flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 focus-visible:ring-offset-1 ${
                isFileDragOver
                  ? "border-[#ea4c89] bg-[#fdedf3]/55"
                  : "border-[#e7e7e9] bg-[#faf9fb] hover:border-[#98959f]"
              }`}
            >
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#524b63] ring-1 ring-[#e7e7e9]"
              >
                <UploadCloud className="h-4.5 w-4.5" />
              </span>
              <span className="mt-2 text-[13px] font-semibold text-[#0d0c22]">
                Chọn hoặc kéo thả ảnh tác phẩm
              </span>
              <span className="mt-0.5 text-[11.5px] leading-relaxed text-[#6e6d7a]">
                1 ảnh · JPG, PNG, WebP, AVIF · Tối đa {MAX_IMAGE_MB}MB
              </span>
            </button>
          </div>
        )
      ) : (
        /* Collection Mode: Compact 4-Column Contact Sheet + Single Contextual Toolbar */
        <>
          {items.length > 0 && (
            <p className="text-[11.5px] leading-snug text-[#6e6d7a]">
              Chọn ảnh để chỉnh sửa hoặc kéo thả để sắp xếp.
            </p>
          )}

          {items.length === 0 ? (
            <div
              onDragOver={handleDropzoneDragOver}
              onDragLeave={handleDropzoneDragLeave}
              onDrop={handleDropzoneDrop}
            >
              <button
                type="button"
                onClick={triggerFilePicker}
                data-dropzone=""
              className={`flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 focus-visible:ring-offset-1 ${
                  isFileDragOver
                    ? "border-[#ea4c89] bg-[#fdedf3]/55"
                    : "border-[#e7e7e9] bg-[#faf9fb] hover:border-[#98959f]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#524b63] ring-1 ring-[#e7e7e9]"
                >
                  <UploadCloud className="h-4.5 w-4.5" />
                </span>
                <span className="mt-2 text-[13px] font-semibold text-[#0d0c22]">
                  {project ? "Chọn hoặc kéo thả ảnh giao diện" : "Chọn hoặc kéo thả ảnh cho bộ sưu tập"}
                </span>
                <span className="mt-0.5 text-[11.5px] leading-relaxed text-[#6e6d7a]">
                  {project ? 1 : 2}–{MAX_COLLECTION_IMAGES} ảnh · Tối đa {MAX_IMAGE_MB} MB mỗi ảnh, tổng {MAX_COLLECTION_TOTAL_MB} MB
                </span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* 4-column contact sheet (up to 8 photos in 2 compact rows) */}
              <div
                onDragOver={handleDropzoneDragOver}
                onDragLeave={handleDropzoneDragLeave}
                onDrop={handleDropzoneDrop}
                className={`grid grid-cols-4 gap-1.5 rounded-xl transition-colors sm:gap-2 ${
                  isFileDragOver
                    ? "bg-[#fdedf3]/45 p-1 ring-1 ring-dashed ring-[#ea4c89]"
                    : ""
                }`}
              >
                <ol
                  role="list"
                  aria-labelledby={`${editorId}-heading`}
                  className="contents"
                >
                  {items.map((item, index) => {
                    const isCover = index === 0;
                    const isSelected = index === resolvedSelectedIndex;
                    const isDraggingThis = dragIndex === index;
                    const isDropTarget =
                      dropTargetIndex === index && dragIndex !== index;
                    const itemTitle = item.title?.trim() ?? "";
                    const hasItemMeta = Boolean(
                      itemTitle || item.caption?.trim()
                    );

                    return (
                      <li
                        key={item.key}
                        onDragOver={(e) => handleTileDragOver(e, index)}
                        onDragLeave={(e) => handleTileDragLeave(e, index)}
                        onDrop={(e) => handleTileDrop(e, index)}
                        onDragEnd={handleTileDragEnd}
                        className="min-w-0"
                      >
                        <button
                          ref={(el) => {
                            tileButtonRefs.current[index] = el;
                          }}
                          type="button"
                          draggable={items.length > 1}
                          onDragStart={(e) => handleTileDragStart(e, index)}
                          onClick={() => setSelectedKey(item.key)}
                          onKeyDown={(e) => handleTileKeyDown(e, index)}
                          aria-pressed={isSelected}
                          aria-label={
                            isCover
                              ? `Ảnh 1, ảnh bìa${itemTitle ? `: ${itemTitle}` : ""}`
                              : `Ảnh ${index + 1}${itemTitle ? `: ${itemTitle}` : ""}`
                          }
                          title={
                            items.length > 1
                              ? "Bấm để chọn · Kéo thả để đổi thứ tự"
                              : "Bấm để chọn"
                          }
                          className={`group relative block aspect-square w-full cursor-pointer overflow-hidden rounded-xl bg-[#f3f3f6] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] focus-visible:ring-offset-2 ${
                            isDropTarget
                              ? "scale-[0.97] ring-2 ring-[#ea4c89] ring-offset-1"
                              : isSelected
                                ? "ring-2 ring-[#ea4c89] ring-offset-2 ring-offset-white"
                                : "ring-1 ring-[#e7e7e9] hover:ring-[#0d0c22]/45"
                          } ${isDraggingThis ? "opacity-45" : "opacity-100"}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.url}
                            alt={
                              itemTitle ||
                              (isCover ? "Ảnh bìa" : `Ảnh ${index + 1}`)
                            }
                            draggable={false}
                            className="pointer-events-none h-full w-full object-cover"
                          />

                          {/* Position number */}
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute top-1 left-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-md px-1 text-[10px] font-semibold tabular-nums ${
                              isSelected
                                ? "bg-[#ea4c89] text-white"
                                : "bg-[#0d0c22]/80 text-white"
                            }`}
                          >
                            {index + 1}
                          </span>

                          {/* Cover badge on first tile */}
                          {isCover && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute bottom-1 left-1 inline-flex items-center gap-0.5 rounded-md bg-[#0d0c22]/90 px-1.5 py-0.5 text-[10px] leading-none font-semibold text-white"
                            >
                              Bìa
                            </span>
                          )}

                          {/* Subtle dot indicator when tile has title or caption */}
                          {hasItemMeta && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute right-1.5 bottom-1.5 h-2 w-2 rounded-full bg-[#ea4c89] ring-1 ring-white"
                            />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ol>

                {!isCollectionFull && (
                  <button
                    type="button"
                    onClick={triggerFilePicker}
                    aria-label={`Thêm ảnh (còn ${remainingSlots} vị trí)`}
                    className={`flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed px-1 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 focus-visible:ring-offset-1 ${
                      isFileDragOver
                        ? "border-[#ea4c89] bg-[#fdedf3]/65 text-[#ea4c89]"
                        : "border-[#d2d1d7] bg-[#faf9fb] text-[#524b63] hover:border-[#0d0c22]/45 hover:bg-[#f3f3f6]/70 hover:text-[#0d0c22]"
                    }`}
                  >
                    <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="text-[11px] leading-tight font-semibold">
                      Thêm
                    </span>
                    <span className="text-[10px] leading-none text-[#6e6d7a] tabular-nums">
                      +{remainingSlots}
                    </span>
                  </button>
                )}
              </div>

              {/* Single Contextual Toolbar for Selected Item */}
              {selectedItem && (
                <div className="overflow-hidden rounded-xl border border-[#e7e7e9] bg-[#faf9fb]">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {isSelectedCover ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0d0c22] px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                          <Star
                            className="h-2.5 w-2.5 fill-[#ea4c89] text-[#ea4c89]"
                            aria-hidden="true"
                          />
                          <span>Ảnh 1 · Bìa</span>
                        </span>
                      ) : (
                        <span className="text-[12px] font-semibold text-[#0d0c22] tabular-nums">
                          Ảnh {resolvedSelectedIndex + 1}/{items.length}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {!isSelectedCover && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedKey(selectedItem.key);
                            onMove(resolvedSelectedIndex, 0);
                          }}
                          aria-label={`Đặt ảnh ${resolvedSelectedIndex + 1} làm ảnh bìa`}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#e7e7e9] bg-white px-2.5 text-[11.5px] font-semibold text-[#0d0c22] transition-colors hover:border-[#ea4c89]/45 hover:bg-[#fdedf3] hover:text-[#ea4c89] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40"
                        >
                          <Star className="h-3 w-3" aria-hidden="true" />
                          <span>Đặt bìa</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={resolvedSelectedIndex === 0}
                        onClick={() => {
                          setSelectedKey(selectedItem.key);
                          onMove(
                            resolvedSelectedIndex,
                            resolvedSelectedIndex - 1
                          );
                        }}
                        aria-label={`Chuyển ảnh ${resolvedSelectedIndex + 1} về trước`}
                        title="Chuyển về trước"
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e7e7e9] bg-white text-[#524b63] transition-colors hover:bg-[#f3f3f6] hover:text-[#0d0c22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        disabled={resolvedSelectedIndex === items.length - 1}
                        onClick={() => {
                          setSelectedKey(selectedItem.key);
                          onMove(
                            resolvedSelectedIndex,
                            resolvedSelectedIndex + 1
                          );
                        }}
                        aria-label={`Chuyển ảnh ${resolvedSelectedIndex + 1} ra sau`}
                        title="Chuyển ra sau"
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e7e7e9] bg-white text-[#524b63] transition-colors hover:bg-[#f3f3f6] hover:text-[#0d0c22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ArrowRight
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={handleRemoveSelected}
                        aria-label={`Xóa ảnh ${resolvedSelectedIndex + 1}`}
                        title="Xóa ảnh"
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e7e7e9] bg-white text-[#524b63] transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {!project && <>
                  <button
                    type="button"
                    aria-expanded={isMetaExpanded}
                    aria-controls={metaPanelId}
                    onClick={() => setIsMetaExpanded((open) => !open)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 border-t border-[#e7e7e9] px-2.5 py-2 text-left text-[12px] transition-colors hover:bg-[#f3f3f6]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ea4c89]/40"
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-semibold text-[#0d0c22]">
                        Tiêu đề &amp; chú thích ảnh {resolvedSelectedIndex + 1}
                      </span>
                      <span
                        className={`shrink-0 text-[11px] font-medium ${
                          hasSelectedMeta ? "text-[#ea4c89]" : "text-[#6e6d7a]"
                        }`}
                      >
                        {hasSelectedMeta ? "Đã nhập" : "Tùy chọn"}
                      </span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 shrink-0 text-[#6e6d7a] transition-transform ${
                        isMetaExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isMetaExpanded && (
                    <div
                      id={metaPanelId}
                      className="space-y-2 border-t border-[#e7e7e9] bg-white px-2.5 py-2.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={selectedTitleId}
                            className="text-[11px] font-medium text-[#524b63]"
                          >
                            Tiêu đề ảnh (tùy chọn)
                          </label>
                          <span className="text-[10.5px] text-[#6e6d7a] tabular-nums">
                            {selectedTitle.length}/{MAX_TITLE_LENGTH}
                          </span>
                        </div>
                        <input
                          id={selectedTitleId}
                          type="text"
                          maxLength={MAX_TITLE_LENGTH}
                          value={selectedTitle}
                          onChange={(e) =>
                            onText(resolvedSelectedIndex, {
                              title: e.target.value.slice(0, MAX_TITLE_LENGTH),
                            })
                          }
                          placeholder="VD: Góc nhìn chi tiết bố cục..."
                          className="h-9 w-full rounded-lg border border-[#e7e7e9] bg-[#faf9fb] px-2.5 text-[12.5px] text-[#0d0c22] outline-none transition-colors placeholder:text-[#766d8f] focus:border-[#0d0c22] focus:bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor={selectedCaptionId}
                            className="text-[11px] font-medium text-[#524b63]"
                          >
                            Chú thích (tùy chọn)
                          </label>
                          <span className="text-[10.5px] text-[#6e6d7a] tabular-nums">
                            {selectedCaption.length}/{MAX_CAPTION_LENGTH}
                          </span>
                        </div>
                        <textarea
                          id={selectedCaptionId}
                          rows={2}
                          maxLength={MAX_CAPTION_LENGTH}
                          value={selectedCaption}
                          onChange={(e) =>
                            onText(resolvedSelectedIndex, {
                              caption: e.target.value.slice(
                                0,
                                MAX_CAPTION_LENGTH
                              ),
                            })
                          }
                          placeholder="Mô tả ngắn về ý tưởng hoặc chất liệu của ảnh này..."
                          className="w-full resize-none rounded-lg border border-[#e7e7e9] bg-[#faf9fb] px-2.5 py-1.5 text-[12.5px] leading-snug text-[#0d0c22] outline-none transition-colors placeholder:text-[#766d8f] focus:border-[#0d0c22] focus:bg-white"
                        />
                      </div>
                    </div>
                  )}
                  </>}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export interface FormatFilterProps {
  value: Format | "ALL";
  onChange: (value: Format | "ALL") => void;
  counts: Record<Format | "ALL", number>;
}

export function FormatFilter({ value, onChange, counts }: FormatFilterProps) {
  return (
    <div
      role="group"
      aria-label="Lọc theo định dạng tác phẩm"
      className="flex flex-wrap items-center gap-1.5"
    >
      {FILTER_OPTIONS.map((option) => {
        const active = value === option.value;
        const Icon = option.Icon;
        const count = counts[option.value] ?? 0;

        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 focus-visible:ring-offset-1 ${
              active
                ? "bg-[#0d0c22] text-white"
                : "bg-[#f3f3f6] text-[#524b63] hover:bg-[#ecebf0] hover:text-[#0d0c22]"
            }`}
          >
            <Icon
              aria-hidden="true"
              className={`h-3.5 w-3.5 shrink-0 ${
                active ? "text-[#ea4c89]" : "text-[#6e6d7a]"
              }`}
            />
            <span className="truncate">{option.label}</span>
            <span
              className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                active
                  ? "bg-white/15 text-white"
                  : "bg-white text-[#524b63] ring-1 ring-[#e7e7e9]"
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
