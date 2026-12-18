"use client";

import { useEffect, useState } from "react";

export function useClientNow(refreshMs?: number): number | null {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNowMs(Date.now());
    tick();
    if (!refreshMs) return;
    const timer = window.setInterval(tick, refreshMs);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, [refreshMs]);

  return nowMs;
}
