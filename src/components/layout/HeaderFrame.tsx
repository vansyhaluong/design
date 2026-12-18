"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

export function HeaderFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (
    pathname === "/login" ||
    pathname === "/" ||
    pathname === "/ranking" ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/my-artworks" ||
    pathname.startsWith("/my-artworks/") ||
    pathname.startsWith("/artwork/") ||
    pathname.startsWith("/q/")
  ) {
    return null;
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/85">
      {children}
    </header>
  );
}
