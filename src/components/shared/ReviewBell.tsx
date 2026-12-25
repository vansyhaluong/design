"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Bell, CalendarClock, CheckCheck, ChevronRight, ImageIcon, Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AdminArtworkRecord, ArtworkStatus } from "@/types/database";

type ArtworkNotice = {
  id: string;
  artwork_id: string;
  created_at: string;
  title: string;
  thumbnail: string | null;
  status: ArtworkStatus;
  unread: boolean;
} & (
  | { kind: "NEW" | "RESUBMITTED"; author_name: string; format: "IMAGE" | "COLLECTION" | "VIDEO" }
  | { kind: "APPROVED" | "REJECTED" | "AWARDED"; reason: string | null; can_resubmit: boolean }
);

type Reminder = {
  id: string;
  event_id: string;
  event_name: string;
  created_at: string;
  milestone: string;
  unread: boolean;
  kind: "OPENING" | "VOTE_END" | "REVIEW" | "AWARDS" | "RESUBMIT";
  decision_id: string | null;
  title: string | null;
  pending: number | null;
};
type Notice = ArtworkNotice | Reminder;
type Inbox = { items: Notice[]; unread: number; through: string };

const milestoneDate = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit",
});

function reminderText(item: Reminder) {
  const time = milestoneDate.format(new Date(item.milestone));
  switch (item.kind) {
    case "RESUBMIT": return `Sửa và nộp lại “${item.title}” trước ${time}`;
    case "REVIEW": return `Đã đóng nhận bài · Còn ${item.pending} tác phẩm chờ duyệt`;
    case "OPENING": return `Sắp khai mạc lúc ${time}`;
    case "VOTE_END": return `Sắp đóng bình chọn lúc ${time}`;
    case "AWARDS": return "Đã đóng bình chọn · Có thể xét giải";
  }
}

type Props = { authorId: string } | {
  onEvent: (id: string, kind: Reminder["kind"]) => Promise<void>;
  onNavigate: (id?: string, resolved?: boolean) => Promise<void>;
  onError: (message: string, tone: "error") => void;
  artworks: AdminArtworkRecord[];
};

const formats = { IMAGE: "tác phẩm", COLLECTION: "bộ sưu tập", VIDEO: "video" };
const statuses = { PENDING: "", PUBLISHED: "Đã duyệt", REJECTED: "Đã từ chối", ARCHIVED: "Đã ẩn", DRAFT: "Bản nháp" };

function relativeTime(date: string, now: number) {
  const minutes = Math.floor((now - Date.parse(date)) / 60000);
  if (minutes < 1) return "Vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} giờ trước`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)} ngày trước`;
  return new Date(date).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
}

export function ReviewBell(props: Props) {
  const router = useRouter();
  const authorId = "authorId" in props ? props.authorId : undefined;
  const artworks = "artworks" in props ? props.artworks : undefined;
  const onError = "onError" in props ? props.onError : undefined;
  const endpoint = authorId ? "/api/notifications" : "/api/admin/notifications";
  const [open, setOpen] = useState(false);
  const [inbox, setInbox] = useState<Inbox>();
  const [now, setNow] = useState(0);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const sequence = useRef(0);
  const marking = useRef(false);

  const sync = useCallback(async (read?: { id: string } | { through: string }) => {
    // A queue refresh can finish before the read receipt commits.
    if (marking.current) return;
    marking.current = Boolean(read);
    const version = ++sequence.current;
    try {
      const response = await fetch(endpoint, read ? {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(read),
      } : { cache: "no-store" });
      if (!response.ok) {
        if (response.status === 403 || response.status === 401) setInbox(undefined);
        throw new Error();
      }
      const result: Inbox = await response.json();
      if (version === sequence.current) {
        setInbox(result);
        setNow(Date.now());
        setFailed(false);
      }
      return true;
    } catch {
      if (version === sequence.current) setFailed(true);
      if (read) onError?.("Chưa thể đồng bộ trạng thái đã đọc", "error");
      return false;
    } finally {
      if (read) marking.current = false;
    }
  }, [endpoint, onError]);

  useEffect(() => {
    const start = window.setTimeout(() => void sync(), 0);
    return () => window.clearTimeout(start);
  }, [sync, artworks]);

  useEffect(() => {
    const client = createSupabaseBrowserClient();
    const refresh = () => { if (!document.hidden) void sync(); };
    // Wait for the collection images written immediately after the artwork.
    let timer: number;
    const channel = client.channel(authorId ? `author-inbox-${authorId}` : "review-inbox")
      .on("postgres_changes", {
        event: "*", schema: "public",
        table: authorId ? "author_notifications" : "review_notifications",
        ...(authorId ? { filter: `author_id=eq.${authorId}` } : {}),
      }, () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(refresh, 650);
      })
      .subscribe((state) => { if (state === "SUBSCRIBED") refresh(); });
    const fallback = window.setInterval(refresh, 60000);
    const changes = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("tdc-events");
    if (changes) changes.onmessage = refresh;
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(fallback);
      changes?.close();
      document.removeEventListener("visibilitychange", refresh);
      void client.removeChannel(channel);
    };
  }, [sync, authorId]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (e: Event) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function navigate(item?: Notice) {
    setBusy(true);
    try {
      if (item && "event_id" in item) {
        if (item.unread && !await sync({ id: item.id })) return;
        setOpen(false);
        if ("authorId" in props) {
          router.push(item.decision_id ? `/my-artworks?decision=${encodeURIComponent(item.decision_id)}` : "/my-artworks");
        } else {
          await props.onEvent(item.event_id, item.kind);
        }
        return;
      }
      if ("authorId" in props) {
        if (item?.unread && !await sync({ id: item.id })) return;
        setOpen(false);
        if (item?.kind === "AWARDED") {
          router.push(`/artwork/${encodeURIComponent(item.artwork_id)}`);
        } else {
          router.push(item ? `/my-artworks?decision=${encodeURIComponent(item.id)}` : "/my-artworks");
        }
        return;
      }
      setOpen(false);
      await Promise.all([
        item ? props.onNavigate(item.artwork_id, item.status !== "PENDING") : props.onNavigate(),
        item?.unread && sync({ id: item.id }),
      ]);
    } finally {
      setBusy(false);
    }
  }

  const count = inbox?.unread ?? 0;
  return (
    <div className="relative" ref={root}>
      <button ref={trigger} type="button" disabled={busy}
        aria-label={count ? `Thông báo, ${count} chưa đọc` : "Thông báo"}
        aria-expanded={open} aria-controls={open ? "review-inbox" : undefined}
        onClick={() => { if (!open) void sync(); setOpen(!open); }}
        className="relative grid size-[38px] cursor-pointer place-items-center rounded-full bg-[#f3f3f6] text-[#524b63] transition-colors hover:bg-[#ecebf0] focus-visible:outline-[#ea4c89]">
        {busy ? <Loader2 size={17} className="animate-spin" /> : <Bell size={18} />}
        {count > 0 && <span className="absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#cb286b] px-1 text-[10px] font-bold text-white">{count > 99 ? "99+" : count}</span>}
      </button>
      {open && (
        <section id="review-inbox" aria-label="Thông báo tác phẩm và sự kiện"
          className="gallery-management fixed inset-x-3 top-[58px] z-50 flex max-h-[min(560px,calc(100dvh-78px))] flex-col overflow-hidden rounded-[18px] border border-[#e7e7e9] bg-white text-[#0d0c22] shadow-xl sm:absolute sm:inset-x-auto sm:top-[48px] sm:right-0 sm:w-[380px]">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#e7e7e9] px-4 py-3">
            <h2 className="text-base font-bold">Thông báo</h2>
            {count > 0 && <button type="button" disabled={busy} onClick={async () => {
              const through = inbox?.through;
              if (!through) return;
              setBusy(true);
              await sync({ through });
              setBusy(false);
            }} className="inline-flex min-h-8 cursor-pointer items-center gap-1 text-xs font-semibold text-[#922955] hover:underline">
              <CheckCheck size={15} /> Đọc tất cả
            </button>}
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain p-1.5">
            {failed ? (
              <p className="py-6 text-center text-sm">Chưa tải được thông báo <button type="button" className="cursor-pointer underline" onClick={() => void sync()}>Thử lại</button></p>
            ) : !inbox ? <Loader2 aria-label="Đang tải" className="mx-auto my-6 animate-spin" size={18} />
              : !inbox.items.length ? <p className="py-8 text-center text-sm text-[#6e6d7a]">Chưa có thông báo</p>
              : inbox.items.map(item => (
                <button key={item.id} type="button" disabled={busy} onClick={() => void navigate(item)}
                  className={`flex w-full cursor-pointer items-start gap-3 rounded-xl px-2.5 py-3 text-left transition-colors focus-visible:outline-offset-[-2px] ${item.unread ? "bg-[#fdedf3]/75 hover:bg-[#fdedf3]" : "hover:bg-[#f3f3f6]"}`}>
                  <span className="relative mt-0.5 grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f3f3f6]">
                    {"event_id" in item ? <CalendarClock size={21} className="text-[#ea4c89]" /> : item.thumbnail ? <Image src={item.thumbnail} alt="" fill unoptimized className="object-cover" /> : <ImageIcon size={18} />}
                  </span>
                  <span className="min-w-0 flex-1 text-[13px] leading-5 wrap-anywhere">
                    {"event_id" in item ? (
                      <>
                        <strong className="block">{item.event_name}</strong>
                        <span className="block text-[#524b63]">{reminderText(item)}</span>
                      </>
                    ) : "reason" in item ? (
                      <>
                        <strong className={item.kind !== "REJECTED" ? "text-emerald-700" : "text-rose-700"}>
                          {item.kind === "AWARDED" ? "Tác phẩm của bạn đã đạt giải" : item.kind === "APPROVED" ? "Tác phẩm đã được duyệt" : "Tác phẩm bị từ chối"}
                        </strong>
                        <span className="block font-semibold">{item.title}</span>
                        {item.reason && <span className="mt-1 block whitespace-pre-wrap text-[#524b63]">Lý do: {item.reason}</span>}
                      </>
                    ) : (
                      <>
                        <span className="line-clamp-2"><strong>{item.author_name}</strong> {item.kind === "NEW" ? "đã nộp" : "đã nộp lại"} {formats[item.format]}</span>
                        <span className="block truncate font-medium text-[#524b63]">{item.title}</span>
                      </>
                    )}
                    <span className="mt-1 block text-xs text-[#6e6d7a]">
                      <time dateTime={item.created_at}>{relativeTime(item.created_at, now)}</time>
                      {"can_resubmit" in item && item.can_resubmit && " · Sửa và nộp lại"}
                      {!authorId && "status" in item && statuses[item.status] && ` · ${statuses[item.status]}`}
                    </span>
                  </span>
                  {item.unread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-[#ea4c89]"><span className="sr-only">Chưa đọc</span></span>}
                </button>
              ))}
          </div>
          <button type="button" disabled={busy} onClick={() => void navigate()}
            className="flex shrink-0 cursor-pointer items-center justify-center gap-1 border-t border-[#e7e7e9] px-2 py-3.5 text-[13px] font-semibold hover:bg-[#f3f3f6]">
            {authorId ? "Xem tác phẩm của tôi" : "Xem tất cả tác phẩm chờ duyệt"} <ChevronRight size={15} />
          </button>
        </section>
      )}
    </div>
  );
}
