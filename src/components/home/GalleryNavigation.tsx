"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  CalendarDays, Check, ChevronDown, ImageIcon, Images,
  LayoutGrid, MapPin, Menu, Search, UserRound, X,
} from "lucide-react";
import { useClientNow } from "@/hooks/useClientNow";
import { formatEventTimeRange, lifecycleLabel, receiving } from "@/lib/events";
import type { ExhibitionEvent } from "@/types/database";
import type { SidebarNavId } from "./ExhibitionGalleryHome";
import styles from "./GalleryNavigation.module.css";

const destinations = [
  { id: "photos", label: "Tất cả tác phẩm", icon: ImageIcon },
  { id: "albums", label: "Bộ sưu tập", icon: Images },
  { id: "memories", label: "Chủ đề", icon: LayoutGrid },
  { id: "people", label: "Tác giả", icon: UserRound },
  { id: "locations", label: "Không gian", icon: MapPin },
] as const;

const menus = [
  { id: "explore", label: "Khám phá" },
  { id: "events", label: "Sự kiện" },
] as const;

type Panel = "explore" | "events" | "search";

interface Props {
  active: SidebarNavId;
  rankingUrl: string;
  onSelect: (id: SidebarNavId) => void;
  events: ExhibitionEvent[];
  selectedEventId: string;
  onEvent: (id: string) => void;
  query: string;
  onQuery: (value: string) => void;
}

export function GalleryNavigation({
  rankingUrl,
  active, onSelect, events, selectedEventId, onEvent, query, onQuery,
}: Props) {
  const now = useClientNow(15000);
  const [panel, setPanel] = useState<Panel | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const menuOpen = panel === "explore" || panel === "events";

  useEffect(() => {
    if (!panel) return;
    function dismiss(event: Event) {
      if (!root.current?.contains(event.target as Node)) setPanel(null);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [panel]);

  function close() {
    setPanel(null);
    trigger.current?.focus({ preventScroll: true });
  }

  function toggle(next: Panel, button: HTMLButtonElement) {
    trigger.current = button;
    setPanel(panel === next ? null : next);
  }

  return (
    <div ref={root} className={styles.controls} onKeyDown={(event) => {
      if (event.key === "Escape" && panel) {
        event.preventDefault();
        close();
      }
    }}>
      <nav aria-label="Điều hướng triển lãm" className={styles.nav}>
        <button type="button" className={styles.mobile} aria-label="Menu triển lãm"
          aria-expanded={menuOpen} aria-controls="gallery-menu"
          onClick={(e) => menuOpen ? close() : toggle("explore", e.currentTarget)}>
          {menuOpen ? <X /> : <Menu />}
        </button>
        {menus.map(({ id, label }) => (
          <button key={id} type="button" className={styles.trigger}
            aria-expanded={panel === id} aria-controls="gallery-menu"
            onClick={(e) => toggle(id, e.currentTarget)}>
            {label}<ChevronDown size={16} />
          </button>
        ))}
        <Link href={rankingUrl} className={styles.trigger} onClick={close}>Xếp hạng</Link>
        {menuOpen && (
          <div id="gallery-menu" className={styles.panel} data-panel={panel}>
            <div className={styles.tabs}>
              {menus.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={panel === id}
                  onClick={() => setPanel(id)}>{label}</button>
              ))}
              <Link href={rankingUrl} onClick={close}>Xếp hạng</Link>
            </div>
            {panel === "explore" ? (
              <div className={styles.list}>
                {destinations.map(({ id, label, icon: Icon }) => (
                  <button key={id} type="button" aria-current={active === id ? "page" : undefined}
                    onClick={() => { close(); onSelect(id); }}>
                    <Icon />{label}
                  </button>
                ))}
              </div>
            ) : (
              <div className={styles.events}>
                {events.length === 0 ? <p>Chưa có sự kiện</p> : (
                  <>
                    <button type="button" aria-pressed={selectedEventId === "ALL"}
                      onClick={() => { close(); onEvent("ALL"); }}>
                      <CalendarDays size={18} /> Tất cả sự kiện
                      {selectedEventId === "ALL" && <Check size={16} />}
                    </button>
                    {events.map((event) => (
                      <button key={event.id} type="button" aria-pressed={selectedEventId === event.id}
                        onClick={() => { close(); onEvent(event.id); }}>
                        {event.image_url && (
                          <Image className={styles.thumbnail} width={48} height={48} alt="" unoptimized
                            src={event.image_url.replace(/\/cover\.webp$/, "/thumb.webp")} />
                        )}
                        <span>
                          {event.phase && <small>{lifecycleLabel(event,now)}</small>}
                          {event.name}
                          <time>{receiving(event,now) ? formatEventTimeRange(event.submission_starts_at,event.submission_ends_at) : formatEventTimeRange(event.starts_at, event.ends_at)}</time>
                        </span>
                        {selectedEventId === event.id && <Check size={16} />}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </nav>
      <button type="button" aria-label="Mở tìm kiếm" aria-expanded={panel === "search"}
        className={styles.mobile} data-active={!!query}
        onClick={(e) => {
          toggle("search", e.currentTarget);
          if (panel !== "search") requestAnimationFrame(() => input.current?.focus());
        }}>
        <Search />
      </button>
      <div className={styles.search} data-open={panel === "search"}>
        <Search size={18} />
        <input type="search" ref={input} placeholder="Tìm kiếm" aria-label="Tìm kiếm tác phẩm"
          value={query} onFocus={() => { if (menuOpen) setPanel(null); }}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && panel === "search" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              close();
            }
          }} />
        {query && <button type="button" aria-label="Xóa từ khóa" onClick={() => {
          onQuery("");
          input.current?.focus();
        }}><X size={16} /></button>}
      </div>
    </div>
  );
}
