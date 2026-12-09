"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, ExternalLink, MapPin, QrCode, X } from "lucide-react";

interface ArtworkQrModalProps {
  artwork: {
    id: string;
    title: string;
    author_name: string;
    class_name?: string | null;
    event_name?: string | null;
    exhibit_location_note?: string | null;
    qr_token?: string | null;
    slug: string;
  } | null;
  onClose: () => void;
}

export function ArtworkQrModal({ artwork, onClose }: ArtworkQrModalProps) {
  const [pngDataUrl, setPngDataUrl] = useState<string | null>(null);
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [qrTargetUrl, setQrTargetUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!artwork || !artwork.qr_token) {
      setPngDataUrl(null);
      setSvgMarkup(null);
      setQrTargetUrl("");
      return;
    }

    const configuredOrigin = (process.env.NEXT_PUBLIC_APP_URL || "")
      .trim()
      .replace(/\/+$/, "");
    const runtimeOrigin =
      typeof window !== "undefined" ? window.location.origin : "";
    const isConfiguredPublic =
      Boolean(configuredOrigin) &&
      !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configuredOrigin);
    const origin = isConfiguredPublic
      ? configuredOrigin
      : runtimeOrigin || configuredOrigin;
    const target = `${origin}/q/${encodeURIComponent(artwork.qr_token)}`;
    setQrTargetUrl(target);

    let cancelled = false;
    Promise.all([
      QRCode.toDataURL(target, {
        width: 720,
        margin: 2,
        color: {
          dark: "#0d0c22",
          light: "#ffffff",
        },
      }),
      QRCode.toString(target, {
        type: "svg",
        margin: 2,
        color: {
          dark: "#0d0c22",
          light: "#ffffff",
        },
      }),
    ])
      .then(([png, svg]) => {
        if (cancelled) return;
        setPngDataUrl(png);
        setSvgMarkup(svg);
      })
      .catch(() => {
        if (cancelled) return;
        setPngDataUrl(null);
        setSvgMarkup(null);
      });

    return () => {
      cancelled = true;
    };
  }, [artwork]);

  useEffect(() => {
    if (!artwork) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [artwork, onClose]);

  if (!artwork || !artwork.qr_token) return null;

  function handleDownloadPng() {
    if (!pngDataUrl || !artwork) return;
    const a = document.createElement("a");
    a.href = pngDataUrl;
    a.download = `qr-${artwork.slug}.png`;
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
      aria-label={`Mã QR tác phẩm ${artwork.title}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="gallery-surface fixed inset-0 z-50 flex items-center justify-center bg-[#060318]/60 p-4 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-[440px] overflow-hidden rounded-[20px] bg-white shadow-[0_28px_80px_rgba(6,3,24,0.32)] ring-1 ring-black/[0.08]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e7e7e9] px-6 py-4">
          <div className="flex items-center gap-2 text-[14px] font-bold text-[#0d0c22]">
            <QrCode className="h-4 w-4 text-[#ea4c89]" />
            <span>Mã QR Tác phẩm</span>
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

        {/* Body */}
        <div className="px-6 py-6 text-center">
          <div className="mx-auto inline-flex items-center justify-center rounded-[16px] border border-[#e7e7e9] bg-[#faf9fb] p-4">
            {pngDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={pngDataUrl}
                alt={`QR ${artwork.title}`}
                className="h-[220px] w-[220px] rounded-[8px] bg-white p-1"
              />
            ) : (
              <div className="h-[220px] w-[220px] animate-pulse rounded-[8px] bg-[#ecebf0]" />
            )}
          </div>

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
              <span>Tải PNG</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              disabled={!svgMarkup}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#e7e7e9] bg-white px-4 text-[13px] font-semibold text-[#0d0c22] transition-colors hover:bg-[#faf9fb] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Tải SVG (In ấn)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
