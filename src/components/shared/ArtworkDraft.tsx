"use client";

import { useEffect, useRef, useState } from "react";
import type { AdminArtworkRecord } from "@/types/database";
import {
  MAX_COLLECTION_IMAGES, MAX_COLLECTION_TOTAL_BYTES, MAX_COLLECTION_TOTAL_MB, MAX_IMAGE_BYTES, MAX_IMAGE_MB,
} from "@/lib/artwork-collection-limits";
import { ImageEditor, type Format } from "./ArtworkFormatViews";


export function formatOf(art: AdminArtworkRecord): Format {
  if (art.project) return "PROJECT";
  if (art.media_type === "VIDEO") return "VIDEO";
  return (art.images?.length ?? 0) > 1 ? "COLLECTION" : "IMAGE";
}

type Draft = { key: string; url: string; title?: string; caption?: string } & (
  | { kind: "new"; file: File }
  | { kind: "existing"; id: string }
  | { kind: "cover" }
);

function drafts(art?: AdminArtworkRecord): Draft[] {
  if (!art || art.media_type === "VIDEO") return [];
  if (!art.images?.length) return [{ kind: "cover", key: "cover", url: art.cover_image_url }];
  return art.images.map(img => ({
    key: img.id, id: img.id, kind: "existing", url: img.image_url,
    title: img.title ?? "", caption: img.caption ?? "",
  }));
}

export function useArtworkDraft(mode: Format, error: (msg: string | null) => void, initial?: AdminArtworkRecord) {
  const [items, setItems] = useState<Draft[]>(() => drafts(initial));
  const [preview, setPreview] = useState(false);
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const pending = urls.current;
    return () => pending.forEach(url => URL.revokeObjectURL(url));
  }, []);
  function replace(next: Draft[]) {
    for (const url of urls.current) {
      if (!next.some(i => i.url === url)) {
        URL.revokeObjectURL(url);
        urls.current.delete(url);
      }
    }
    setItems(next);
    setPreview(false);
    error(null);
  }
  const single = mode === "IMAGE";
  const visible = single ? items.slice(0, 1) : items;
  function add(files: FileList) {
    if (!files.length) return;
    const incoming = Array.from(files);
    const prior = single ? [] : items;
    if (single && incoming.length !== 1) return error("Tác phẩm đơn chỉ nhận 1 ảnh.");
    if (incoming.length + prior.length > MAX_COLLECTION_IMAGES) return error(`Mỗi bài nộp có tối đa ${MAX_COLLECTION_IMAGES} ảnh.`);
    if (incoming.some(f => !f.type.startsWith("image/") || !f.size || f.size > MAX_IMAGE_BYTES))
      return error(`Chọn tệp ảnh hợp lệ, tối đa ${MAX_IMAGE_MB} MB mỗi ảnh.`);
    const total = prior.reduce((n,i) => n + (i.kind === "new" ? i.file.size : 0), 0);
    if (total + incoming.reduce((n,f) => n + f.size, 0) > MAX_COLLECTION_TOTAL_BYTES)
      return error(`Tổng dung lượng ảnh tối đa ${MAX_COLLECTION_TOTAL_MB} MB.`);
    const additions = incoming.map(file => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      return { kind: "new" as const, key: url.slice(url.lastIndexOf("/") + 1), file, url };
    });
    replace(single ? [...additions, ...items.slice(1)] : [...items, ...additions]);
  }
  function move(from: number, to: number) {
    if (from === to || !items[from] || !items[to]) return;
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    replace(next);
  }
  function append(fd: FormData) {
    if (mode === "VIDEO") return;
    if (single && !visible.length) throw new Error("Vui lòng chọn ảnh tác phẩm.");
    if (mode === "PROJECT" && !visible.length) throw new Error("Vui lòng chọn ít nhất một ảnh giao diện.");
    if (mode === "COLLECTION" && visible.length < 2) throw new Error("Bộ sưu tập cần ít nhất 2 ảnh.");
    fd.set("image_plan", JSON.stringify(visible.map(item => {
      if (item.kind === "new") fd.set("image_file_" + item.key, item.file);
      return {
        kind: item.kind, key: item.key, id: item.kind === "existing" ? item.id : undefined,
        title: mode === "COLLECTION" ? item.title : "", caption: mode === "COLLECTION" ? item.caption : "",
      };
    })));
  }
  return {
    reset: (art?: AdminArtworkRecord) => replace(drafts(art)),
    append,
    editor: <>
      {single && items.length > 1 && <p className="text-sm text-amber-800">Khi lưu tác phẩm đơn, chỉ ảnh đang hiển thị được giữ lại.</p>}
      <ImageEditor project={mode === "PROJECT"} single={single} items={visible} onAdd={add} onMove={move}
        onRemove={index => replace(single ? [] : items.filter((_,i) => i !== index))}
        onText={(index, patch) => setItems(items.map((item,i) => i === index ? {...item, ...patch} : item))}
        onPreview={() => setPreview(!preview)}
        preview={preview && visible.length > 0 && <DraftPreview items={visible} />} />
    </>,
  };
}

export function ReviewMedia({ art }: { art: AdminArtworkRecord }) {
  if (art.media_type === "VIDEO") return <a className="text-sm underline" target="_blank" rel="noreferrer" href={art.youtube_url ?? undefined}>Xem video trên YouTube</a>;
  return <DraftPreview key={art.id} items={drafts(art)} />;
}

function DraftPreview({ items }: { items: Draft[] }) {
  const [index, setIndex] = useState(0);
  const active = items[index] ?? items[0];
  if (!active) return null;
  return <section aria-label="Xem trước tác phẩm" className="min-w-0 space-y-2 rounded-xl bg-[#faf9fb] p-3 text-sm">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={active.url} className="h-64 w-full object-contain" alt={active.title || "Ảnh tác phẩm"} />
    <div aria-live="polite" className="break-words">
      <strong>{items.length > 1 ? (index + 1) + " / " + items.length + " " : ""}{active.title}</strong>
      <p>{active.caption}</p>
    </div>
    {items.length > 1 && <div className="flex gap-2 overflow-x-auto p-1">
      {items.map((item,i) => <button key={item.key} type="button" onClick={() => setIndex(i)}
        aria-label={"Xem ảnh " + (i+1)} aria-pressed={index === i}
        className="size-14 shrink-0 cursor-pointer overflow-hidden rounded-md aria-pressed:ring-2 aria-pressed:ring-[#ea4c89]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.url} alt="" className="size-full object-cover" />
      </button>)}
    </div>}
  </section>;
}
