"use client";

import { projectLabel, type PublicProject } from "@/lib/public-project";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FolderArchive,
  Loader2,
  MapPin,
  Printer,
  QrCode,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { createStoreZipBlob } from "@/lib/store-zip";
import {
  buildArtworkQrUrl,
  dataUrlToBytes,
} from "@/lib/qr-url";
import {
  generateStandardQrDataUrl,
  generateVisualQrDataUrl,
  type QrRenderMode,
} from "@/lib/visual-qr";
import type { ExhibitionEvent } from "@/types/database";

export interface BatchQrArtworkItem {
  id: string;
  title: string;
  slug: string;
  author_name: string;
  project_kind: PublicProject["kind"] | null;
  departments?: {name:string} | {name:string}[] | null;
  class_name: string | null;
  cover_image_url?: string | null;
  status: string;
  media_type: string | null;
  exhibit_code: string | null;
  exhibit_location_note: string | null;
  qr_token: string | null;
  vote_count: number;
}

interface GeneratedQrEntry {
  artwork: BatchQrArtworkItem;
  targetUrl: string;
  pngDataUrl: string;
}

const EMPTY_ENTRIES: GeneratedQrEntry[] = [];

interface EventQrBatchModalProps {
  event: ExhibitionEvent | null;
  onClose: () => void;
  onTokensSynced?: (items: Array<{ id: string; qr_token: string }>) => void;
  onNotify?: (msg: string, tone?: "ok" | "error") => void;
}

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function csvCell(input: string): string {
  const safe = input.replaceAll('"', '""');
  return `"${safe}"`;
}

function sanitizeFileSegment(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize("NFD")
      .replace(/đ/g, "d")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "tac-pham"
  );
}

export function EventQrBatchModal(props: EventQrBatchModalProps) {
  const [statusFilter, setStatusFilter] = useState<"PUBLISHED" | "ALL">(
    "PUBLISHED"
  );
  const [qrMode, setQrMode] = useState<QrRenderMode>("visual");
  if (!props.event) return null;
  return (
    <BatchSession
      key={props.event.id}
      {...props}
      event={props.event}
      statusFilter={statusFilter}
      setStatusFilter={setStatusFilter}
      qrMode={qrMode}
      setQrMode={setQrMode}
    />
  );
}

function BatchSession({
  event, onClose, onTokensSynced, onNotify,
  statusFilter, setStatusFilter, qrMode, setQrMode,
}: EventQrBatchModalProps & {
  event: ExhibitionEvent;
  statusFilter: "PUBLISHED" | "ALL";
  setStatusFilter: (value: "PUBLISHED" | "ALL") => void;
  qrMode: QrRenderMode;
  setQrMode: (mode: QrRenderMode) => void;
}) {
  const [rawArtworks, setRawArtworks] = useState<BatchQrArtworkItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedCount, setGeneratedCount] = useState(0);
  const [rendered, setRendered] = useState<{
    source: BatchQrArtworkItem[];
    mode: QrRenderMode;
    entries: GeneratedQrEntry[];
    error?: string;
  } | null>(null);
  const result = rendered?.source === rawArtworks && rendered.mode === qrMode ? rendered : null;
  const isRenderingQr = rawArtworks.length > 0 && !result;
  const entries = result?.entries ?? EMPTY_ENTRIES;
  const [isZipping, setIsZipping] = useState(false);
  const [syncNonce, setSyncNonce] = useState(0);

  const onTokensSyncedRef = useRef(onTokensSynced);
  const onNotifyRef = useRef(onNotify);
  useEffect(() => {
    onTokensSyncedRef.current = onTokensSynced;
    onNotifyRef.current = onNotify;
  }, [onTokensSynced, onNotify]);

  const eventId = event.id;
  const eventName = event.name;

  // Step 1: Sync & backfill qr_token from backend for all artworks in this event
  useEffect(() => {
    let cancelled = false;

    async function fetchBatch() {
      try {
        const res = await fetch(`/api/admin/events/${eventId}/qr-batch`, {
          method: "POST",
        });
        const json = (await res.json()) as {
          artworks?: BatchQrArtworkItem[];
          generatedCount?: number;
          error?: string;
        };

        if (!res.ok || !json.artworks) {
          throw new Error(json.error || "Không thể tạo danh sách mã QR.");
        }

        if (cancelled) return;

        const syncedTokens = json.artworks
          .filter((a): a is BatchQrArtworkItem & { qr_token: string } =>
            Boolean(a.qr_token)
          )
          .map((a) => ({ id: a.id, qr_token: a.qr_token }));

        if (syncedTokens.length > 0) {
          onTokensSyncedRef.current?.(syncedTokens);
        }

        const freshlyGenerated = json.generatedCount ?? 0;
        setGeneratedCount(freshlyGenerated);
        setRawArtworks(json.artworks);

        if (freshlyGenerated > 0) {
          onNotifyRef.current?.(
            `Đã tạo mới ${freshlyGenerated} mã QR cho sự kiện "${eventName}".`
          );
        }
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Lỗi tạo mã QR hàng loạt."
        );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void fetchBatch();

    return () => {
      cancelled = true;
    };
  }, [eventId, eventName, syncNonce]);

  // Step 2: Render either Visual QR (artwork embedded) or Standard B&W QR
  useEffect(() => {
    if (rawArtworks.length === 0) return;

    let cancelled = false;

    async function renderAll() {
      try {
        const qrItems = await Promise.all(
          rawArtworks
            .filter((a) => Boolean(a.qr_token))
            .map(async (artwork) => {
              const targetUrl = buildArtworkQrUrl(artwork.qr_token!);
              const pngDataUrl =
                qrMode === "visual" && artwork.cover_image_url
                  ? await generateVisualQrDataUrl(
                      targetUrl,
                      artwork.cover_image_url,
                      { size: 720 }
                    )
                  : await generateStandardQrDataUrl(targetUrl, 720);
              return { artwork, targetUrl, pngDataUrl };
            })
        );
        if (!cancelled) {
          setRendered({ source: rawArtworks, mode: qrMode, entries: qrItems });
        }
      } catch {
        if (!cancelled) {
          setRendered({ source: rawArtworks, mode: qrMode, entries: [], error: "Không thể tạo hình ảnh mã QR." });
        }
      }
    }

    void renderAll();

    return () => {
      cancelled = true;
    };
  }, [rawArtworks, qrMode]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [event, onClose]);

  const publishedEntries = useMemo(
    () => entries.filter((e) => e.artwork.status === "PUBLISHED"),
    [entries]
  );

  const visibleEntries = useMemo(
    () => (statusFilter === "PUBLISHED" ? publishedEntries : entries),
    [statusFilter, publishedEntries, entries]
  );

  function handleDownloadSingle(item: GeneratedQrEntry) {
    const a = document.createElement("a");
    a.href = item.pngDataUrl;
    a.download = `qr-${sanitizeFileSegment(item.artwork.slug)}.png`;
    a.click();
  }

  function handleDownloadZip() {
    if (!event || visibleEntries.length === 0) return;
    setIsZipping(true);
    try {
      const zipFiles = visibleEntries.map((item, idx) => {
        const prefix = String(idx + 1).padStart(2, "0");
        const codePart = item.artwork.exhibit_code
          ? `${sanitizeFileSegment(item.artwork.exhibit_code)}-`
          : "";
        const slugPart = sanitizeFileSegment(item.artwork.slug);
        return {
          name: `${prefix}-${codePart}${slugPart}.png`,
          bytes: dataUrlToBytes(item.pngDataUrl),
        };
      });

      // Add UTF-8 BOM CSV manifest so Excel displays Vietnamese cleanly
      const csvRows = [
        [
          "STT",
          "Ma vi tri",
          "Ten tac pham",
          "Tac gia",
          "Lop",
          "Vi tri trung bay",
          "Trang thai",
          "Duong dan QR",
          "Loai du an",
        ].map(csvCell),
        ...visibleEntries.map((item, idx) =>
          [
            String(idx + 1),
            item.artwork.exhibit_code || "",
            item.artwork.title,
            item.artwork.author_name,
            item.artwork.class_name || "",
            item.artwork.exhibit_location_note || "",
            item.artwork.status,
            item.targetUrl,
            item.artwork.project_kind ? projectLabel(item.artwork.project_kind) : "",
          ].map(csvCell)
        ),
      ];
      const csvContent = "\uFEFF" + csvRows.map((r) => r.join(",")).join("\r\n");
      zipFiles.push({
        name: "danh-sach-qr.csv",
        bytes: new TextEncoder().encode(csvContent),
      });

      const blob = createStoreZipBlob(zipFiles);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `qr-${sanitizeFileSegment(event.name)}.zip`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      onNotify?.(
        `Đã tải gói ZIP gồm ${visibleEntries.length} mã QR cho sự kiện ${event.name}.`
      );
    } catch {
      onNotify?.("Không thể tạo file ZIP mã QR.", "error");
    } finally {
      setIsZipping(false);
    }
  }

  function handlePrintA4() {
    if (!event || visibleEntries.length === 0) return;
    const printWin = window.open("", "_blank", "width=1024,height=780");
    if (!printWin) {
      onNotify?.(
        "Trình duyệt đang chặn cửa sổ bật lên. Vui lòng cho phép pop-up để in bảng QR.",
        "error"
      );
      return;
    }

    const logoSrc = `${window.location.origin}/images/logo-fit-tdc.png`;
    const cardsHtml = visibleEntries
      .map((item, idx) => {
        const codeTag = item.artwork.exhibit_code
          ? `<span class="tag-code">${escapeHtml(item.artwork.exhibit_code)}</span>`
          : `<span class="tag-num">#${String(idx + 1).padStart(2, "0")}</span>`;
        const relation = item.artwork.departments;
        const department = Array.isArray(relation) ? relation[0] : relation;
        const locationText = item.artwork.exhibit_location_note
          ? escapeHtml(item.artwork.exhibit_location_note)
          : item.artwork.project_kind ? "Triển lãm trực tuyến" : "";
        const authorLine = item.artwork.class_name
          ? `${escapeHtml(item.artwork.author_name)} — ${escapeHtml(item.artwork.class_name)}`
          : escapeHtml(item.artwork.author_name);

        return `
          <article class="qr-card">
            <div class="card-top">
              ${codeTag}
            </div>
            <div class="qr-wrap">
              <img src="${item.pngDataUrl}" alt="QR ${escapeHtml(item.artwork.title)}" />
            </div>
            <h2 class="title">${item.artwork.project_kind ? projectLabel(item.artwork.project_kind) + " · " : ""}${escapeHtml(item.artwork.title)}</h2>
            <p class="author">${authorLine}${department?.name ? " · " + escapeHtml(department.name) : ""}</p>
            <p class="location">${locationText}</p>
            <p class="cta">Quét mã QR để xem và bình chọn</p>
          </article>
        `;
      })
      .join("");

    const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Bảng mã QR — ${escapeHtml(event.name)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif;
      color: #0d0c22;
      background: #ffffff;
    }
    .sheet-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 10px;
      margin-bottom: 12px;
      border-bottom: 1.5px solid #0d0c22;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand img {
      width: 36px;
      height: 36px;
      object-fit: contain;
    }
    .brand h1 {
      margin: 0;
      font-size: 14px;
      font-weight: 700;
      line-height: 1.25;
    }
    .brand p {
      margin: 2px 0 0;
      font-size: 11px;
      color: #524b63;
    }
    .event-meta {
      text-align: right;
      font-size: 11px;
      color: #524b63;
    }
    .event-meta strong {
      display: block;
      font-size: 13px;
      color: #0d0c22;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }
    .qr-card {
      border: 1px dashed #c7c5d0;
      border-radius: 10px;
      padding: 10px 10px 9px;
      text-align: center;
      break-inside: avoid;
      page-break-inside: avoid;
      background: #ffffff;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .card-top {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 6px;
      font-size: 9.5px;
      font-weight: 700;
    }
    .tag-code, .tag-num {
      background: #f3f3f6;
      color: #0d0c22;
      padding: 2px 6px;
      border-radius: 4px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .qr-wrap {
      width: 132px;
      height: 132px;
      padding: 4px;
      border: 1px solid #e7e7e9;
      border-radius: 8px;
      background: #ffffff;
    }
    .qr-wrap img {
      width: 100%;
      height: 100%;
      display: block;
    }
    .title {
      margin: 7px 0 0;
      font-size: 11px;
      font-weight: 700;
      line-height: 1.3;
      color: #0d0c22;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      min-height: 28px;
    }
    .author {
      margin: 3px 0 0;
      font-size: 10px;
      font-weight: 600;
      color: #524b63;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }
    .location {
      margin: 2px 0 0;
      font-size: 9.5px;
      color: #6e6d7a;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }
    .cta {
      margin: 5px 0 0;
      font-size: 9px;
      font-weight: 600;
      color: #ea4c89;
    }
    @media screen {
      body { padding: 20px; background: #f3f3f6; }
      .page {
        max-width: 820px;
        margin: 0 auto;
        background: #ffffff;
        padding: 20px;
        border-radius: 12px;
        box-shadow: 0 12px 32px rgba(13,12,34,0.1);
      }
    }
  </style>
</head>
<body>
  <div class="page">
    <header class="sheet-header">
      <div class="brand">
        <img src="${logoSrc}" alt="Logo Khoa CNTT TDC" />
        <div>
          <h1>Trường Cao Đẳng Công Nghệ Thủ Đức</h1>
          <p>Triển lãm sinh viên</p>
        </div>
      </div>
      <div class="event-meta">
        <strong>${escapeHtml(event.name)}</strong>
        <span>${visibleEntries.length} tác phẩm</span>
      </div>
    </header>
    <section class="grid">${cardsHtml}</section>
  </div>
  <script>
    window.addEventListener("load", function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Tạo mã QR hàng loạt cho sự kiện ${event.name}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="gallery-surface fixed inset-0 z-50 flex items-center justify-center bg-[#060318]/60 p-3 backdrop-blur-xs sm:p-6"
    >
      <div className="relative flex max-h-[92dvh] w-full max-w-[1060px] flex-col overflow-hidden rounded-[22px] bg-white shadow-[0_28px_80px_rgba(6,3,24,0.32)] ring-1 ring-black/[0.08]">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#e7e7e9] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <QrCode className="h-4 w-4 shrink-0 text-[#ea4c89]" />
              <h3 className="truncate text-[16.5px] font-bold text-[#0d0c22]">
                Mã QR toàn bộ tác phẩm — {event.name}
              </h3>
            </div>
            <p className="mt-1 text-[12.5px] text-[#6e6d7a]">
              Mỗi mã QR tự động gắn với đường dẫn công khai để khách quét mở
              thẳng trang chi tiết tác phẩm trên web.
              {generatedCount > 0 && (
                <span className="ml-2 inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Vừa tạo mới {generatedCount} mã QR
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng mã QR sự kiện"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-colors hover:bg-[#e8e7ee]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter & Export Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#e7e7e9] bg-[#faf9fb] px-5 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter("PUBLISHED")}
              className={`h-8 cursor-pointer rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${
                statusFilter === "PUBLISHED"
                  ? "bg-[#0d0c22] text-white"
                  : "bg-white text-[#524b63] ring-1 ring-[#e7e7e9] hover:text-[#0d0c22]"
              }`}
            >
              Đã duyệt ({publishedEntries.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("ALL")}
              className={`h-8 cursor-pointer rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${
                statusFilter === "ALL"
                  ? "bg-[#0d0c22] text-white"
                  : "bg-white text-[#524b63] ring-1 ring-[#e7e7e9] hover:text-[#0d0c22]"
              }`}
            >
              Tất cả bài ({entries.length})
            </button>

            {/* Visual QR vs Standard QR Mode Toggle */}
            <div className="inline-flex rounded-full bg-white p-0.5 ring-1 ring-[#e7e7e9]">
              <button
                type="button"
                onClick={() => setQrMode("visual")}
                className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-3 text-[12px] font-semibold transition-colors ${
                  qrMode === "visual"
                    ? "bg-[#0d0c22] text-white"
                    : "text-[#524b63] hover:text-[#0d0c22]"
                }`}
              >
                <Sparkles className="h-3 w-3 text-[#ea4c89]" />
                <span>QR Nghệ thuật</span>
              </button>
              <button
                type="button"
                onClick={() => setQrMode("standard")}
                className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-3 text-[12px] font-semibold transition-colors ${
                  qrMode === "standard"
                    ? "bg-[#0d0c22] text-white"
                    : "text-[#524b63] hover:text-[#0d0c22]"
                }`}
              >
                <QrCode className="h-3 w-3" />
                <span>QR Tiêu chuẩn</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                setErrorMsg(null);
                setSyncNonce((n) => n + 1);
              }}
              disabled={isLoading || isRenderingQr}
              title="Đồng bộ lại mã QR từ hệ thống"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-white px-3 text-[12px] font-semibold text-[#524b63] ring-1 ring-[#e7e7e9] transition-colors hover:text-[#0d0c22] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3 w-3 ${isLoading || isRenderingQr ? "animate-spin" : ""}`}
              />
              <span>Đồng bộ</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={
                isLoading || isRenderingQr || isZipping || visibleEntries.length === 0
              }
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#e7e7e9] bg-white px-4 text-[12.5px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#f3f3f6] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isZipping ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FolderArchive className="h-3.5 w-3.5 text-[#ea4c89]" />
              )}
              <span>Tải gói ZIP ({visibleEntries.length} PNG)</span>
            </button>

            <button
              type="button"
              onClick={handlePrintA4}
              disabled={isLoading || isRenderingQr || visibleEntries.length === 0}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#0d0c22] px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#3a3546] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>In / Lưu PDF (A4)</span>
            </button>
          </div>
        </div>

        {/* Scrollable QR Preview Grid */}
        <div className="flex-1 overflow-y-auto overscroll-y-contain p-5 sm:p-6">
          {isLoading || isRenderingQr ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#ea4c89]" />
              <p className="mt-3 text-[14px] font-semibold text-[#0d0c22]">
                Đang tạo &amp; đồng bộ mã QR cho toàn bộ tác phẩm...
              </p>
              <p className="mt-1 text-[12.5px] text-[#6e6d7a]">
                Hệ thống tự động sinh mã định danh cho các bài chưa có QR.
              </p>
            </div>
          ) : errorMsg || result?.error ? (
            <div className="rounded-2xl bg-rose-50 px-5 py-8 text-center text-[13.5px] font-medium text-rose-700 ring-1 ring-rose-200">
              {errorMsg || result?.error}
            </div>
          ) : visibleEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#e7e7e9] bg-[#faf9fb] px-6 py-16 text-center">
              <QrCode className="mx-auto h-9 w-9 text-[#98959f]" />
              <p className="mt-3 text-[15px] font-bold text-[#0d0c22]">
                {statusFilter === "PUBLISHED" && entries.length > 0
                  ? "Chưa có tác phẩm nào được duyệt trong sự kiện này"
                  : "Sự kiện này chưa có tác phẩm nào"}
              </p>
              <p className="mt-1 text-[13px] text-[#6e6d7a]">
                {statusFilter === "PUBLISHED" && entries.length > 0
                  ? `Hiện có ${entries.length} tác phẩm ở trạng thái khác. Bạn có thể chuyển sang tab "Tất cả bài" để xem trước.`
                  : "Hãy duyệt hoặc gán tác phẩm vào sự kiện trước khi in mã QR."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleEntries.map((item, idx) => (
                <div
                  key={item.artwork.id}
                  className="flex flex-col justify-between rounded-[16px] border border-[#e7e7e9] bg-white p-4 transition-shadow hover:shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="rounded bg-[#f3f3f6] px-2 py-0.5 font-mono text-[#0d0c22]">
                        {item.artwork.exhibit_code ||
                          `#${String(idx + 1).padStart(2, "0")}`}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] ${
                          item.artwork.status === "PUBLISHED"
                            ? "bg-emerald-50 text-emerald-700"
                            : item.artwork.status === "PENDING"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-[#f3f3f6] text-[#6e6d7a]"
                        }`}
                      >
                        {item.artwork.status === "PUBLISHED"
                          ? "Đã duyệt"
                          : item.artwork.status === "PENDING"
                            ? "Chờ duyệt"
                            : item.artwork.status}
                      </span>
                    </div>

                    <div className="mx-auto mt-3 flex w-fit items-center justify-center rounded-[12px] border border-[#e7e7e9] bg-[#faf9fb] p-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.pngDataUrl}
                        alt={`QR ${item.artwork.title}`}
                        className="h-[156px] w-[156px] rounded-[6px] bg-white p-1"
                      />
                    </div>

                    <h4 className="mt-3 line-clamp-2 text-center text-[13.5px] font-bold leading-snug text-[#0d0c22]">
                      {item.artwork.project_kind && projectLabel(item.artwork.project_kind) + " · "}{item.artwork.title}
                    </h4>

                    <div className="mt-1 flex items-center justify-center gap-1.5 text-[12px] text-[#6e6d7a]">
                      <span className="truncate font-medium">
                        {item.artwork.author_name}
                      </span>
                      {item.artwork.class_name && (
                        <>
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-px shrink-0 bg-[#d5d3dc]"
                          />
                          <span className="shrink-0">
                            {item.artwork.class_name}
                          </span>
                        </>
                      )}
                    </div>

                    {item.artwork.exhibit_location_note && (
                      <p className="mt-1.5 flex items-center justify-center gap-1 text-[11.5px] text-[#524b63]">
                        <MapPin className="h-3 w-3 shrink-0 text-[#ea4c89]" />
                        <span className="truncate">
                          {item.artwork.exhibit_location_note}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="mt-3.5 flex items-center gap-1.5 border-t border-[#f3f3f6] pt-3">
                    <button
                      type="button"
                      onClick={() => handleDownloadSingle(item)}
                      className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1 rounded-full bg-[#f3f3f6] px-3 text-[12px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#e8e7ee]"
                    >
                      <Download className="h-3 w-3" />
                      <span>Tải PNG</span>
                    </button>
                    <a
                      href={item.targetUrl}
                      target="_blank"
                      rel="noreferrer"
                      title="Mở thử đường dẫn QR"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e7e7e9] bg-white text-[#524b63] transition-colors hover:text-[#0d0c22]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
