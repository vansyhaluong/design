import { Suspense } from "react";
import Link from "next/link";
import { Palette } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { AuthControls } from "@/components/layout/AuthControls";

async function HeaderAuth() {
  const user = await getCurrentUser();
  return <AuthControls user={user} />;
}

function HeaderAuthSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-9 w-36 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-800"
    />
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-zinc-900 transition-opacity hover:opacity-80 dark:text-zinc-100"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
            <Palette className="h-5 w-5" />
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-bold tracking-tight sm:text-base">
              Triển lãm Đồ họa
            </span>
            <span className="hidden text-[11px] text-zinc-500 sm:inline dark:text-zinc-400">
              Student Exhibition Gallery
            </span>
          </div>
        </Link>

        <Suspense fallback={<HeaderAuthSkeleton />}>
          <HeaderAuth />
        </Suspense>
      </div>
    </header>
  );
}
