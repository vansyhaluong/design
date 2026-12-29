"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, FolderArchive, ImageIcon, Loader2, X } from "lucide-react";
import { createStoreZipBlob, type ZipEntryInput } from "@/lib/store-zip";
import type { GalleryArtwork } from "@/lib/gallery-data";

type Props = {
  artwork: GalleryArtwork;
  index: number;
  className?: string;
};

function trackDownload(id: string, kind: "IMAGE" | "ZIP") {
  void fetch("/api/downloads", {
    method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, kind }),
  }).catch(() => undefined);
}

function imageFile(src: string, name: string) {
  const local = src.startsWith("/images/");
  const storage = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  if (!local && (!storage || !src.startsWith(`${storage}/storage/v1/object/public/artworks/`))) {
    return null;
  }
  const url = local ? null : new URL(src);
  const extension = (url?.pathname ?? src.split(/[?#]/)[0]).match(/\.(webp|png|jpe?g|avif|gif)$/i)?.[1];
  const filename = extension ? `${name}.${extension}` : name;
  // Storage must send Content-Disposition for direct cross-origin downloads.
  url?.searchParams.set("download", filename);
  return { src, filename, href: url?.href ?? src };
}

export function DownloadImage({ artwork, index, className = "right-2.5" }: Props) {
  if (artwork.mediaType === "VIDEO") return null;
  const style = `download-action absolute top-2.5 z-10 flex size-10 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#0d0c22] shadow-md ring-1 ring-black/5 transition-[opacity,background-color,color] duration-150 hover:bg-white hover:text-[#ea4c89] motion-reduce:transition-none md:size-9 focus-visible:outline-2 focus-visible:outline-[#ea4c89] ${className}`;
  const { project } = artwork;
  if (project) {
    if (!project.url) return null;
    const label = project.kind === "WEBSITE" ? "Mở website" : "Xem ứng dụng";
    return (
      <a href={project.url} target="_blank" rel="noopener noreferrer nofollow ugc"
        className={style} title={label} aria-label={`${label} (mở trong tab mới)`}
        onClick={event => event.stopPropagation()}>
        <ExternalLink size={16} aria-hidden="true" />
      </a>
    );
  }

  const images = artwork.images ?? [];
  const name = (artwork.slug || artwork.id).replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 100);
  const icon = <Download className="h-4 w-4 shrink-0" aria-hidden="true" />;

  if (images.length < 2) {
    const file = imageFile(images[0]?.imageUrl || artwork.imageUrl, name);
    return file && (
      <a href={file.href} download={file.filename} onClick={() => trackDownload(artwork.id, "IMAGE")} aria-label="Tải ảnh" title="Tải ảnh" className={style}>
        {icon}
      </a>
    );
  }

  return (
    <CollectionDownload key={artwork.id} id={artwork.id} name={name} images={images} index={index} className={style}>
      {icon}
    </CollectionDownload>
  );
}

function CollectionDownload({ id, name, images, index, className, children }: {
  id: string;
  name: string;
  images: NonNullable<GalleryArtwork["images"]>;
  index: number;
  className: string;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const position = Math.max(0, Math.min(index, images.length - 1));
  const files = images.map((image, i) => imageFile(image.imageUrl, `${name}-${i + 1}`));
  const current = files[position];

  useEffect(() => () => request.current?.abort(), []);

  function close() {
    request.current?.abort();
    request.current = null;
    setProgress(null);
    setError("");
    dialog.current?.close();
  }

  async function downloadZip() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setProgress(0);
    const entries: ZipEntryInput[] = [];
    try {
      for (const file of files) {
        if (!file) throw new Error();
        const response = await fetch(file.src, { signal: controller.signal });
        if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) throw new Error();
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (controller.signal.aborted) return;
        if (!bytes.length) throw new Error();
        entries.push({ name: file.filename, bytes });
        setProgress(entries.length);
      }
      const url = URL.createObjectURL(createStoreZipBlob(entries));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${name}.zip`;
      document.body.appendChild(link);
      link.click();
      trackDownload(id, "ZIP");
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      close();
    } catch {
      if (controller.signal.aborted) return;
      request.current = null;
      setProgress(null);
      setError("Không thể tải đủ ảnh để tạo ZIP. Vui lòng thử lại.");
    }
  }

  const option = "flex w-full items-center gap-3 rounded-xl bg-[#f3f3f6] p-3 text-left text-sm font-medium text-[#0d0c22] hover:bg-[#e8e7ee] cursor-pointer";
  return (
    <>
      <button type="button" aria-label="Tải xuống" title="Tải xuống" aria-haspopup="dialog"
        className={className} onClick={() => dialog.current?.showModal()}>
        {children}
      </button>
      <dialog ref={dialog} aria-label="Tải xuống" onCancel={close}
        onKeyDown={event => event.stopPropagation()}
        onClick={event => { if (event.target === event.currentTarget) close(); }}
        className="m-auto w-[min(360px,calc(100vw-32px))] rounded-2xl bg-white p-0 text-[#0d0c22] shadow-xl backdrop:bg-black/45">
        <div className="space-y-2 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-semibold">Tải xuống</h3>
            <button type="button" aria-label="Đóng tùy chọn tải xuống" onClick={close}
              className="grid size-8 cursor-pointer place-items-center rounded-full hover:bg-[#f3f3f6]">
              <X size={17} />
            </button>
          </div>
          {current && (
            <a className={option} href={current.href} download={current.filename} onClick={() => { trackDownload(id, "IMAGE"); close(); }}>
              <ImageIcon size={18} className="shrink-0 text-[#ea4c89]" />
              Tải ảnh đang xem
              <span className="ml-auto text-xs text-[#6e6d7a]">{position + 1}/{images.length}</span>
            </a>
          )}
          <button type="button" className={option} disabled={progress !== null} onClick={downloadZip}>
            {progress === null ? <FolderArchive size={18} className="shrink-0 text-[#ea4c89]" />
              : <Loader2 size={18} className="shrink-0 animate-spin text-[#ea4c89]" />}
            <span aria-live="polite">{progress === null ? "Tải cả bộ (ZIP)" : `Đang tải ${progress}/${images.length}`}</span>
            <span className="ml-auto text-xs text-[#6e6d7a]">{images.length} ảnh</span>
          </button>
          {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        </div>
      </dialog>
    </>
  );
}
