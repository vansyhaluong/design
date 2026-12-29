"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  QrCode,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { buildArtworkQrUrl } from "@/lib/qr-url";
import {
  DEFAULT_VISUAL_QR_OPTIONS,
  generateStandardQrDataUrl,
  generateVisualQrDataUrl,
  type QrDotShape,
  type QrRenderMode,
} from "@/lib/visual-qr";

import { projectLabel, type PublicProject } from "@/lib/public-project";

interface ArtworkQrModalProps {
  artwork: {
    id: string;
    title: string;
    author_name: string;
    project?: {kind: PublicProject['kind']} | null;
    class_name?: string | null;
    cover_image_url?: string | null;
    event_name?: string | null;
    exhibit_location_note?: string | null;
    qr_token?: string | null;
    slug: string;
  } | null;
  onClose: () => void;
}

export function ArtworkQrModal({ artwork, onClose }: ArtworkQrModalProps) {
  if (!artwork?.qr_token) return null;
  return (
    <ArtworkQrSession
      key={JSON.stringify([artwork.id, artwork.cover_image_url, artwork.qr_token])}
      artwork={artwork}
      qrTargetUrl={buildArtworkQrUrl(artwork.qr_token)}
      onClose={onClose}
    />
  );
}

function ArtworkQrSession({ artwork, qrTargetUrl, onClose }: {
  artwork: NonNullable<ArtworkQrModalProps["artwork"]>;
  qrTargetUrl: string;
  onClose: () => void;
}) {
  const hasArtworkImage = Boolean(artwork.cover_image_url);
  const [mode, setMode] = useState<QrRenderMode>(hasArtworkImage ? "visual" : "standard");
  const [showCustomize, setShowCustomize] = useState(false);

  const [zoom, setZoom] = useState(DEFAULT_VISUAL_QR_OPTIONS.zoom);
  const [brightness, setBrightness] = useState(
    DEFAULT_VISUAL_QR_OPTIONS.brightness
  );
  const [contrast, setContrast] = useState(DEFAULT_VISUAL_QR_OPTIONS.contrast);
  const [dotScale, setDotScale] = useState(DEFAULT_VISUAL_QR_OPTIONS.dotScale);
  const [dotShape, setDotShape] = useState<QrDotShape>(
    DEFAULT_VISUAL_QR_OPTIONS.dotShape
  );

  const [pngDataUrl, setPngDataUrl] = useState<string | null>(null);
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const target = qrTargetUrl;
    let cancelled = false;

    async function renderQr() {
      try {
        const effectiveMode: QrRenderMode =
          mode === "visual" && artwork?.cover_image_url ? "visual" : "standard";

        const [png, svg] = await Promise.all([
          effectiveMode === "visual"
            ? generateVisualQrDataUrl(target, artwork?.cover_image_url, {
                size: 760,
                zoom,
                brightness,
                contrast,
                dotScale,
                dotShape,
              })
            : generateStandardQrDataUrl(target, 760),
          QRCode.toString(target, {
            type: "svg",
            margin: 2,
            errorCorrectionLevel: "Q",
            color: {
              dark: "#0d0c22",
              light: "#ffffff",
            },
          }),
        ]);

        if (cancelled) return;
        setPngDataUrl(png);
        setSvgMarkup(svg);
      } catch {
        if (cancelled) return;
        setPngDataUrl(null);
        setSvgMarkup(null);
      }
    }

    void renderQr();

    return () => {
      cancelled = true;
    };
  }, [artwork.cover_image_url, qrTargetUrl, mode, zoom, brightness, contrast, dotScale, dotShape]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [artwork, onClose]);


  const isVisualActive = mode === "visual" && hasArtworkImage;

  function handleResetVisual() {
    setZoom(DEFAULT_VISUAL_QR_OPTIONS.zoom);
    setBrightness(DEFAULT_VISUAL_QR_OPTIONS.brightness);
    setContrast(DEFAULT_VISUAL_QR_OPTIONS.contrast);
    setDotScale(DEFAULT_VISUAL_QR_OPTIONS.dotScale);
    setDotShape(DEFAULT_VISUAL_QR_OPTIONS.dotShape);
  }

  function handleDownloadPng() {
    if (!pngDataUrl || !artwork) return;
    const a = document.createElement("a");
    a.href = pngDataUrl;
    a.download = isVisualActive
      ? `qr-art-${artwork.slug}.png`
      : `qr-${artwork.slug}.png`;
    a.click();
  }

  function handleDownloadSvg() {
    if (!svgMarkup || !artwork) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qr-${artwork.slug}.svg`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleCopyLink() {
    if (!qrTargetUrl) return;
    navigator.clipboard?.writeText(qrTargetUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Mã QR ${artwork.project ? projectLabel(artwork.project.kind) : "tác phẩm"} ${artwork.title}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="gallery-surface fixed inset-0 z-50 flex items-center justify-center bg-[#060318]/60 p-3 backdrop-blur-xs sm:p-4"
    >
      <div className="relative flex max-h-[92dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-[22px] bg-white shadow-[0_28px_80px_rgba(6,3,24,0.32)] ring-1 ring-black/[0.08]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#e7e7e9] px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[#0d0c22]">
            <QrCode className="h-4 w-4 text-[#ea4c89]" />
            <span>Mã QR {artwork.project ? projectLabel(artwork.project.kind) : "Tác phẩm"}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng mã QR"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#524b63] transition-colors hover:bg-[#f3f3f6] hover:text-[#0d0c22]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto overscroll-y-contain px-5 py-5 text-center sm:px-6">
          {/* Mode Switcher: Visual QR (Default) vs Standard B&W QR */}
          {hasArtworkImage && (
            <div className="mb-4 inline-flex rounded-full bg-[#f3f3f6] p-1">
              <button
                type="button"
                onClick={() => setMode("visual")}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold transition-colors ${
                  isVisualActive
                    ? "bg-[#0d0c22] text-white"
                    : "text-[#524b63] hover:text-[#0d0c22]"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#ea4c89]" />
                <span>QR Nghệ thuật</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("standard")}
                className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold transition-colors ${
                  !isVisualActive
                    ? "bg-[#0d0c22] text-white"
                    : "text-[#524b63] hover:text-[#0d0c22]"
                }`}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>QR Tiêu chuẩn</span>
              </button>
            </div>
          )}

          {/* QR Frame */}
          <div className="mx-auto flex w-fit items-center justify-center rounded-[18px] border border-[#e7e7e9] bg-[#faf9fb] p-3.5">
            {pngDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={pngDataUrl}
                alt={`QR ${artwork.title}`}
                className="h-[244px] w-[244px] rounded-[10px] bg-white shadow-xs"
              />
            ) : (
              <div className="h-[244px] w-[244px] animate-pulse rounded-[10px] bg-[#ecebf0]" />
            )}
          </div>

          {/* Quick Visual Customizer (Collapsible) */}
          {isVisualActive && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setShowCustomize((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#f3f3f6] px-3 py-1 text-[11.5px] font-semibold text-[#524b63] transition-colors hover:bg-[#e8e7ee] hover:text-[#0d0c22]"
              >
                <SlidersHorizontal className="h-3 w-3 text-[#ea4c89]" />
                <span>
                  {showCustomize ? "Ẩn tùy chỉnh ảnh QR" : "Tùy chỉnh ảnh & chấm QR"}
                </span>
              </button>

              {showCustomize && (
                <div className="mt-3 space-y-2.5 rounded-2xl border border-[#e7e7e9] bg-[#faf9fb] p-3.5 text-left text-[12px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0d0c22]">
                      Kiểu chấm dữ liệu
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDotShape("square")}
                        className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                          dotShape === "square"
                            ? "bg-[#0d0c22] text-white"
                            : "bg-white text-[#524b63] ring-1 ring-[#e7e7e9]"
                        }`}
                      >
                        Vuông
                      </button>
                      <button
                        type="button"
                        onClick={() => setDotShape("circle")}
                        className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                          dotShape === "circle"
                            ? "bg-[#0d0c22] text-white"
                            : "bg-white text-[#524b63] ring-1 ring-[#e7e7e9]"
                        }`}
                      >
                        Tròn
                      </button>
                      <button
                        type="button"
                        onClick={handleResetVisual}
                        title="Đặt lại mặc định"
                        className="ml-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white text-[#524b63] ring-1 ring-[#e7e7e9] hover:text-[#0d0c22]"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <label className="block">
                    <div className="flex justify-between text-[#524b63]">
                      <span>Độ rõ chấm QR (quét nhạy hơn)</span>
                      <span className="font-semibold tabular-nums text-[#0d0c22]">
                        {Math.round(dotScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.3}
                      max={0.52}
                      step={0.02}
                      value={dotScale}
                      onChange={(e) => setDotScale(Number(e.target.value))}
                      className="mt-1 w-full accent-[#ea4c89]"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between text-[#524b63]">
                      <span>Thu phóng ảnh</span>
                      <span className="font-semibold tabular-nums text-[#0d0c22]">
                        {zoom.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={2}
                      step={0.05}
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="mt-1 w-full accent-[#ea4c89]"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <div className="flex justify-between text-[#524b63]">
                        <span>Độ sáng</span>
                        <span className="font-semibold tabular-nums text-[#0d0c22]">
                          {Math.round(brightness * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.7}
                        max={1.4}
                        step={0.05}
                        value={brightness}
                        onChange={(e) => setBrightness(Number(e.target.value))}
                        className="mt-1 w-full accent-[#ea4c89]"
                      />
                    </label>

                    <label className="block">
                      <div className="flex justify-between text-[#524b63]">
                        <span>Tương phản</span>
                        <span className="font-semibold tabular-nums text-[#0d0c22]">
                          {Math.round(contrast * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.7}
                        max={1.45}
                        step={0.05}
                        value={contrast}
                        onChange={(e) => setContrast(Number(e.target.value))}
                        className="mt-1 w-full accent-[#ea4c89]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          <h3 className="mt-4 text-[17px] font-bold leading-snug text-[#0d0c22]">
            {artwork.title}
          </h3>
          <div className="mt-1 flex items-center justify-center gap-2 text-[13px] text-[#6e6d7a]">
            <span>{artwork.author_name}</span>
            {artwork.class_name && (
              <>
                <span aria-hidden="true" className="h-3 w-px bg-[#d5d3dc]" />
                <span>{artwork.class_name}</span>
              </>
            )}
          </div>

          {(artwork.event_name || artwork.exhibit_location_note) && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[12px]">
              {artwork.event_name && (
                <span className="rounded-full bg-[#fdedf3] px-2.5 py-0.5 font-semibold text-[#ea4c89]">
                  {artwork.event_name}
                </span>
              )}
              {artwork.exhibit_location_note && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#f3f3f6] px-2.5 py-0.5 font-medium text-[#524b63]">
                  <MapPin className="h-3 w-3" />
                  {artwork.exhibit_location_note}
                </span>
              )}
            </div>
          )}

          {artwork.project && <p className="mt-3 text-xs text-[#6e6d7a]">Quét mã để xem và bình chọn cho dự án trên trang triển lãm</p>}

          {/* Direct QR link */}
          <div className="mt-4 flex items-center gap-1.5 rounded-xl border border-[#e7e7e9] bg-[#faf9fb] px-3 py-2 text-left">
            <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-[#524b63]">
              {qrTargetUrl}
            </span>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#0d0c22] ring-1 ring-[#e7e7e9] transition-colors hover:bg-[#f3f3f6]"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-[#ea4c89]" />
                  <span>Đã copy</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
            <a
              href={qrTargetUrl}
              target="_blank"
              rel="noreferrer"
              title="Mở thử đường dẫn QR"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#524b63] ring-1 ring-[#e7e7e9] transition-colors hover:text-[#0d0c22]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Download actions */}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={!pngDataUrl}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#0d0c22] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#3a3546] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isVisualActive ? "Tải PNG Nghệ thuật" : "Tải PNG"}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              disabled={!svgMarkup}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#e7e7e9] bg-white px-4 text-[13px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#faf9fb] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Tải SVG (Đen trắng)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
