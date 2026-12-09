"use client";

import { useEffect, useState } from "react";

export function useClientNow(): number | null {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  return nowMs;
}
