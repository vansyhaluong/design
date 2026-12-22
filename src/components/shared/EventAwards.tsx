"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Trophy, X } from "lucide-react";
import Link from "next/link";
import type { ExhibitionEvent } from "@/types/database";
import type { GalleryArtwork } from "@/lib/gallery-data";
import { defaultPrizes, wonPrizes } from "@/lib/awards";
import s from "./Awards.module.css";

export function AwardDialog({ title, name, children, close, busy }: {
  title: string; name: string; children: ReactNode; close: () => void; busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      document.body.style.overflow = previous;
      dialog.close();
    };
  }, []);
  return (
    <dialog ref={ref} aria-label={title} className={s.dialog}
      onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
      <header className={s.header}>
        <div><h2>{title}</h2><p className={s.muted}>{name}</p></div>
        <button type="button" className={s.secondary} aria-label="Đóng" disabled={busy} onClick={close}><X size={16}/></button>
      </header>
      {children}
    </dialog>
  );
}

export function AwardBadges({ event, id }: { event?: ExhibitionEvent; id: string }) {
  const prizes = wonPrizes(event?.prizes, event?.award_results, id);
  return prizes.length ? (
    <div className={s.badges}>{prizes.map(prize => (
      <span className={s.badge} key={prize.name}><Trophy size={14}/>{prize.name}</span>
    ))}</div>
  ) : null;
}

export function EventAwards({ event, artworks }: { event: ExhibitionEvent; artworks: GalleryArtwork[] }) {
  const [open, setOpen] = useState(false);
  const prizes = event.prizes ?? defaultPrizes;
  const results = event.award_results;
  if (!prizes.length) return null;
  const title = results ? "Kết quả trao giải" : "Cơ cấu giải thưởng";
  return (
    <>
      <button className={s.trigger} type="button" onClick={() => setOpen(true)}>
        <Trophy size={15}/>{results ? "Kết quả" : "Giải thưởng"}
      </button>
      {open && <AwardDialog title={title} name={event.name} close={() => setOpen(false)}>
        <div className={s.body}>
          <p className={s.muted}>{results
            ? "Đã công bố ngày " + new Date(results.publishedAt).toLocaleDateString("vi-VN")
            : prizes.some(p => p.method === "VOTES")
              ? "Giải bình chọn xét theo số phiếu từ cao xuống thấp, ban tổ chức quyết định khi bằng phiếu"
              : "Ban giám khảo sẽ chọn tác phẩm sau khi sự kiện kết thúc"}</p>
          {prizes.map((prize, index) => (
            <section className={s.row} key={prize.name}>
              <h3><Trophy size={16}/>{prize.name}</h3>
              <p className={s.muted}>{prize.count} giải · {prize.method === "JURY" ? "Ban giám khảo" : "Bình chọn"}</p>
              {prize.value && <p>{prize.value}</p>}
              {results && (!results.winners[index]?.length ? <p className={s.muted}>Không trao giải</p>
                : results.winners[index].map(id => {
                  const work = artworks.find(a => a.id === id && a.eventId === event.id);
                  return work ? (
                    <Link className={s.winner} key={id} href={`/artwork/${encodeURIComponent(work.slug)}`}>
                      {work.title} · {work.studentName}
                    </Link>
                  ) : <p className={s.muted} key={id}>Tác phẩm không còn công khai</p>;
                }))}
            </section>
          ))}
        </div>
      </AwardDialog>}
    </>
  );
}
