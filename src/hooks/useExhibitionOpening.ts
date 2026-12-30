"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { ExhibitionEvent } from "@/types/database";

// Approved works are deliberately absent from the server response until opening.
export function useExhibitionOpening(events: ExhibitionEvent[], now: number | null) {
  const router = useRouter();
  const refreshed = useRef(new Set<string>());
  useEffect(() => {
    if (now === null) return;
    let refresh = false;
    for (const event of events) {
      // The initial cursor and totals also expire when an exhibition stops
      // appearing in the default feed.
      const closing = event.id + event.ends_at;
      if (event.phase !== "ENDED" && Date.parse(event.ends_at) <= now && !refreshed.current.has(closing)) {
        refreshed.current.add(closing);
        refresh = true;
      }
      const key = event.id + event.starts_at;
      if (event.phase === "UPCOMING" && Date.parse(event.starts_at) <= now && !refreshed.current.has(key)) {
        refreshed.current.add(key);
        refresh = true;
      }
    }
    if (refresh) router.refresh();
  }, [events, now, router]);
}
