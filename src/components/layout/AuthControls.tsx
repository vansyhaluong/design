"use client";

import { useState, type MouseEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { LoginModal } from "@/components/auth/LoginModal";
import type { AuthUser } from "@/types/database";

interface AuthControlsProps {
  user: AuthUser | null;
}

export function AuthControls({ user }: AuthControlsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  function handleOpenLogin(e: MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    setIsModalOpen(true);
  }

  async function handleSignOut() {
    setIsLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      if (pathname.startsWith("/admin")) {
        router.push("/");
      }
      router.refresh();
    } catch (error) {
      console.error("[AuthControls] Sign out error:", error);
    } finally {
      setIsLoading(false);
    }
  }

  if (!user) {
    return (
      <>
        <div className="flex items-center gap-4">
          <Link
            href="/login"
            onClick={handleOpenLogin}
            className="text-sm font-medium tracking-[-0.01em] text-zinc-700 transition-colors hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
          >
            Đăng nhập
          </Link>
          <Link
            href="/login"
            onClick={handleOpenLogin}
            className="inline-flex h-9 items-center justify-center rounded-full bg-zinc-950 px-4 text-sm font-medium tracking-[-0.01em] text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            Tham gia
          </Link>
        </div>

        <LoginModal
          open={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          nextPath={pathname}
        />
      </>
    );
  }

  const displayName = user.full_name || user.email;
  const fallbackInitial = displayName.charAt(0).toUpperCase();

  return (
    <div className="flex items-center gap-3">
      {user.role === "ADMIN" && (
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          <LayoutDashboard className="h-3.5 w-3.5" />
          <span>Quản trị</span>
        </Link>
      )}

      <div className="flex items-center gap-2.5 rounded-full border border-zinc-200 bg-zinc-50 py-1 pr-3 pl-1.5 dark:border-zinc-800 dark:bg-zinc-900">
        {user.avatar_url ? (
          <Image
            src={user.avatar_url}
            alt={displayName}
            width={28}
            height={28}
            className="h-7 w-7 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">
            {fallbackInitial}
          </span>
        )}

        <div className="flex items-center gap-1.5">
          <span className="hidden max-w-[140px] truncate text-sm font-medium text-zinc-800 sm:inline dark:text-zinc-200">
            {displayName}
          </span>
          {user.role === "ADMIN" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              <ShieldCheck className="h-3 w-3" />
              Admin
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={handleSignOut}
        disabled={isLoading}
        title="Đăng xuất"
        className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
      >
        {isLoading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <LogOut className="h-3.5 w-3.5" />
        )}
        <span className="hidden sm:inline">Đăng xuất</span>
      </button>
    </div>
  );
}
