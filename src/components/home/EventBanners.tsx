"use client";

import Image from "next/image";
import Link from "next/link";
import { receiving, lifecycleLabel } from "@/lib/events";
import { submissionLink } from "@/lib/submission-link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { useClientNow } from "@/hooks/useClientNow";
import { formatEventTimeRange, visibleBanners } from "@/lib/events";
import type { ExhibitionEvent } from "@/types/database";
import { ExhibitionBanner } from "./ExhibitionBanner";
import styles from "./EventBanners.module.css";

interface Props {
  events: ExhibitionEvent[];
  onSelect: (id: string) => void;
}

export function EventBanners({ events, onSelect }: Props) {
  const router = useRouter();
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("tdc-events");
    channel.onmessage = () => router.refresh();
    return () => channel.close();
  }, [router]);

  const now = useClientNow(1000);
  const [failed, setFailed] = useState<string[]>([]);
  const [selected, setSelected] = useState("");
  const [paused, setPaused] = useState(false);
  const [details, setDetails] = useState<ExhibitionEvent | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const slides = visibleBanners(events, now ?? 0, failed);
  const index = Math.max(0, slides.findIndex(e => e.id === selected));
  const current = slides[index];
  const next = slides[(index + 1) % slides.length]?.id;
  const previous = slides[(index + slides.length - 1) % slides.length]?.id;

  useEffect(() => {
    if (!next || next === current?.id || paused || details) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (!motion.matches && !document.hidden) setSelected(next);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [next, current?.id, paused, details]);

  useEffect(() => {
    if (details) dialog.current?.showModal();
  }, [details]);

  if (!current && !details) return <ExhibitionBanner canSubmit={events.some(event => receiving(event, now))} />;

  return (
    <>
      {current ? (
        <section className={styles.stage} aria-label="Sự kiện nổi bật">
          <h1 className="sr-only">Triển lãm đồ họa sinh viên</h1>
          <button type="button" className={styles.open} aria-haspopup="dialog"
            aria-label={"Xem sự kiện " + current.name} onClick={() => setDetails(current)}>
            {slides.map(event => (
              <span key={event.image_url + event.id} className={styles.slide}
                aria-hidden="true" data-active={event.id === current.id}>
                <Image src={event.image_url} fill alt="" unoptimized className={styles.blur} />
                <Image src={event.image_url} fill alt="" unoptimized
                  loading={event.id === current.id ? "eager" : "lazy"}
                  className={styles.image}
                  onLoad={e => {
                    const img = e.currentTarget;
                    img.dataset.wide = String(img.naturalWidth > img.naturalHeight);
                  }}
                  onError={() => setFailed(old => [...old, event.image_url])} />
              </span>
            ))}
          </button>
          {slides.length > 1 && (
            <div className={styles.controls}>
              <button type="button" aria-label="Sự kiện trước" onClick={() => setSelected(previous)}><ChevronLeft size={17} /></button>
              <span>{index + 1} / {slides.length}</span>
              <button type="button" aria-label="Sự kiện tiếp theo" onClick={() => setSelected(next)}><ChevronRight size={17} /></button>
              <button type="button" className={styles.pause} aria-label={paused ? "Tiếp tục trình chiếu" : "Tạm dừng trình chiếu"}
                onClick={() => setPaused(!paused)}>{paused ? <Play size={15} /> : <Pause size={15} />}</button>
            </div>
          )}
        </section>
      ) : <ExhibitionBanner canSubmit={events.some(event => receiving(event, now))} />}
      {details && (
        <dialog ref={dialog} aria-labelledby="event-title" className={styles.dialog}
          onClose={() => setDetails(null)}
          onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
          <div className={styles.body}>
            <button type="button" aria-label="Đóng" className={styles.close} onClick={() => dialog.current?.close()}><X size={19} /></button>
            {details.image_url && <div className={styles.preview}>
              <Image unoptimized src={details.image_url} alt={details.name} fill className="object-contain" />
            </div>}
            <div className={styles.content}>
              <h2 id="event-title">{details.name}</h2>
              <p className={styles.time}><CalendarDays size={16} />{formatEventTimeRange(details.starts_at, details.ends_at)}</p>
              <p>{lifecycleLabel(details, now)}</p>
              <p>Nhận bài · {formatEventTimeRange(details.submission_starts_at,details.submission_ends_at)}</p>
              <p>Bình chọn · {formatEventTimeRange(details.voting_starts_at,details.voting_ends_at)}</p>
              {details.description && <p className="whitespace-pre-line">{details.description}</p>}
              <div className={styles.actions}>
                {now !== null && now >= Date.parse(details.starts_at) && <button type="button" className={styles.action} onClick={() => {
                  dialog.current?.close();
                  onSelect(details.id);
                }}>Xem tác phẩm <ArrowRight size={17} /></button>}
                {receiving(details, now) && (
                  <Link className={styles.submit} href={submissionLink(details.id)} prefetch={false}>
                    Nộp tác phẩm
                  </Link>
                )}
              </div>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
