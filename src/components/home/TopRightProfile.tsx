"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  FolderUp,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { LoginModal } from "@/components/auth/LoginModal";
import { GalleryThemeToggle } from "@/components/shared/GalleryThemeToggle";
import { BellSolidIcon } from "@/components/home/GalleryIcons";
import type { AuthUser } from "@/types/database";

interface TopRightProfileProps {
  user: AuthUser | null;
}

const NOTIFICATIONS = [
  {
    id: "notif-1",
    title: "Cổng bình chọn Triển lãm 2026 đang mở",
    time: "Hôm nay",
    unread: true,
  },
  {
    id: "notif-2",
    title: "5 tác phẩm mới vừa được trưng bày tại Sảnh A",
    time: "2 giờ trước",
    unread: true,
  },
  {
    id: "notif-3",
    title: "Lịch chấm giải Khoa CNTT — TDC: 15 Thg 4",
    time: "Hôm qua",
    unread: false,
  },
];

function GoogleBadgeIcon({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function mapSupabaseUserToAuthUser(
  sbUser: SupabaseUser,
  existingRole: AuthUser["role"] = "VOTER"
): AuthUser | null {
  if (!sbUser.email) return null;

  const metadata = sbUser.user_metadata as Record<string, unknown> | undefined;
  const identityData = sbUser.identities?.[0]?.identity_data as
    | Record<string, unknown>
    | undefined;

  const fullName =
    (typeof metadata?.full_name === "string" && metadata.full_name) ||
    (typeof metadata?.name === "string" && metadata.name) ||
    (typeof identityData?.full_name === "string" && identityData.full_name) ||
    (typeof identityData?.name === "string" && identityData.name) ||
    null;

  const avatarUrl =
    (typeof metadata?.avatar_url === "string" && metadata.avatar_url) ||
    (typeof metadata?.picture === "string" && metadata.picture) ||
    (typeof identityData?.avatar_url === "string" && identityData.avatar_url) ||
    (typeof identityData?.picture === "string" && identityData.picture) ||
    null;

  return {
    id: sbUser.id,
    email: sbUser.email,
    full_name: fullName,
    avatar_url: avatarUrl,
    role: existingRole,
  };
}

function readAuthError() {
  if (typeof window === "undefined") return null;
  const error = new URLSearchParams(window.location.search).get("auth_error");
  if (!error) return null;
  return error === "missing_code"
    ? "Không nhận được mã xác thực từ Google. Vui lòng thử đăng nhập lại."
    : "Đăng nhập Google chưa thành công. Vui lòng thử lại.";
}

const subscribeToHydration = () => () => {};

export function TopRightProfile({
  user,
}: TopRightProfileProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(user);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [authErrorMsg, setAuthErrorMsg] = useState(readAuthError);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(Boolean(authErrorMsg));
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  // Sync server-provided user prop updates
  const [previousUser, setPreviousUser] = useState(user);
  if (user !== previousUser) {
    setPreviousUser(user);
    setCurrentUser(user);
    setAvatarLoadFailed(false);
  }

  // Live client session sync so OAuth redirect & sign-out always reflect immediately
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let active = true;

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!active) return;
        if (data.user) {
          setCurrentUser((prev) =>
            mapSupabaseUserToAuthUser(
              data.user,
              prev?.id === data.user.id ? prev.role : user?.role ?? "VOTER"
            )
          );
        }
      })
      .catch(() => {
        // Ignore transient network errors when offline
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "SIGNED_OUT" || !session?.user) {
        setCurrentUser(null);
        setAvatarLoadFailed(false);
        return;
      }

      setCurrentUser((prev) =>
        mapSupabaseUserToAuthUser(
          session.user,
          prev?.id === session.user.id ? prev.role : user?.role ?? "VOTER"
        )
      );
      setAvatarLoadFailed(false);
      if (event === "SIGNED_IN") {
        setIsLoginModalOpen(false);
        router.refresh();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router, user?.role]);

  // Surface any OAuth callback error clearly if redirected back with ?auth_error=...
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const authError = params.get("auth_error");
    if (!authError) return;

    params.delete("auth_error");
    const nextUrl =
      window.location.pathname +
      (params.toString() ? `?${params.toString()}` : "") +
      window.location.hash;
    window.history.replaceState({}, "", nextUrl);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: globalThis.MouseEvent) {
      const target = event.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setIsProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setIsNotifOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsProfileOpen(false);
        setIsNotifOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function handleOpenLogin(e: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) {
    if (
      "metaKey" in e &&
      (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
    ) {
      return;
    }
    e.preventDefault();
    setAuthErrorMsg(null);
    setIsProfileOpen(false);
    setIsLoginModalOpen(true);
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      setCurrentUser(null);
      setIsProfileOpen(false);
      if (pathname.startsWith("/admin")) {
        router.push("/");
      }
      router.refresh();
    } catch (error) {
      console.error("[TopRightProfile] Sign out error:", error);
    } finally {
      setIsSigningOut(false);
    }
  }

  const displayName =
    currentUser?.full_name ||
    currentUser?.email?.split("@")[0] ||
    "Khách tham quan";
  const displaySubtext = currentUser?.email || "Đăng nhập tài khoản";
  const fallbackInitial = displayName.charAt(0).toUpperCase();
  const hasValidAvatar = Boolean(currentUser?.avatar_url && !avatarLoadFailed);
  const isGoogleAccount = Boolean(
    currentUser?.email?.toLowerCase().endsWith("@gmail.com") ||
      currentUser?.avatar_url?.includes("googleusercontent.com")
  );

  return (
    <>
      <div className="flex shrink-0 items-center gap-2.5 sm:gap-4">
        {pathname === "/" || pathname.startsWith("/artwork/") ? (
          <GalleryThemeToggle />
        ) : (
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setIsNotifOpen((prev) => !prev);
                setIsProfileOpen(false);
              }}
              aria-label="Thông báo triển lãm"
              aria-expanded={isNotifOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#98959f] transition-colors duration-200 hover:bg-[#f3f3f6] hover:text-[#524b63]"
            >
              <BellSolidIcon className="h-[18px] w-[18px]" />
            </button>

            {isNotifOpen && (
              <div className="absolute -right-14 z-50 mt-2.5 w-[min(20rem,calc(100vw-2rem))] origin-top-right rounded-2xl bg-white p-3 shadow-[0_14px_38px_rgba(15,23,42,0.09)] ring-1 ring-black/[0.06] sm:right-0">
                <div className="flex items-center justify-between px-2 pb-2.5">
                  <span className="text-[13px] font-semibold text-[#0d0c22]">
                    Thông báo
                  </span>
                  <span className="text-[11px] font-normal text-[#98959f]">
                    Khoa CNTT — TDC
                  </span>
                </div>
                <div className="space-y-1">
                  {NOTIFICATIONS.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-[#faf9fb]"
                    >
                      <span
                        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                          item.unread ? "bg-[#ea4c89]" : "bg-[#d8d6d5]"
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-[12.5px] leading-snug text-[#0d0c22]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#98959f]">
                          {item.time}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Profile Section at Top-Right Corner */}
        <div ref={profileRef} className="relative">
          {currentUser ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen((prev) => !prev);
                  setIsNotifOpen(false);
                }}
                aria-expanded={isProfileOpen}
                aria-label="Mở hồ sơ cá nhân"
                className={`group flex items-center gap-3 rounded-full py-1 pr-1 pl-2.5 transition-colors duration-200 hover:bg-[#f3f3f6] ${pathname === "/" ? "max-md:h-10 max-md:w-[84px] max-md:justify-center max-md:gap-2 max-md:p-0" : ""}`}
              >
                <div className={`hidden text-right ${pathname === "/" ? "2xl:block" : "sm:block"}`}>
                  <div className="flex items-center justify-end gap-1.5">
                    <span className="max-w-[140px] truncate text-[13px] font-semibold leading-tight text-[#0d0c22]">
                      {displayName}
                    </span>
                    {currentUser.role === "ADMIN" && (
                      <span className="inline-flex items-center rounded-full bg-[#fdedf3] px-1.5 py-0.5 text-[10px] font-medium text-[#ea4c89]">
                        Admin
                      </span>
                    )}
                    {currentUser.role === "TEACHER" && (
                      <span className="inline-flex items-center rounded-full bg-[#fdedf3] px-1.5 py-0.5 text-[10px] font-medium text-[#ea4c89]">
                        Giáo viên
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 max-w-[175px] truncate text-[11px] font-normal leading-tight text-[#98959f]">
                    {displaySubtext}
                  </p>
                </div>

                {/* Gmail Profile Avatar + Crisp Google Badge */}
                <div className="relative shrink-0">
                  <div
                    className={`flex h-10 w-10 items-center justify-center overflow-hidden rounded-full ring-2 ring-white transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] ${
                      hasValidAvatar
                        ? "bg-[#f3f3f6] shadow-[0_4px_14px_rgba(15,23,42,0.12)]"
                        : "bg-[#ea4c89] text-[13px] font-semibold text-white shadow-[0_6px_16px_rgba(230,73,82,0.22)]"
                    }`}
                  >
                    {hasValidAvatar && currentUser.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={currentUser.avatar_url}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarLoadFailed(true)}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    ) : (
                      <span>{fallbackInitial}</span>
                    )}
                  </div>

                  {isGoogleAccount && (
                    <span
                      title="Đăng nhập bằng Google"
                      className="absolute -right-0.5 -bottom-0.5 flex h-[17px] w-[17px] items-center justify-center rounded-full bg-white shadow-xs ring-1 ring-black/[0.08]"
                    >
                      <GoogleBadgeIcon className="h-[11px] w-[11px]" />
                    </span>
                  )}
                </div>
                {pathname === "/" && (
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 group-aria-expanded:rotate-180 md:hidden"
                  />
                )}
              </button>

              {isProfileOpen && (
                <div className="absolute right-0 z-50 mt-2.5 max-h-[calc(100dvh-88px)] w-68 max-w-[calc(100vw-2rem)] origin-top-right overflow-y-auto overscroll-contain rounded-2xl bg-white p-2 shadow-[0_14px_38px_rgba(15,23,42,0.09)] ring-1 ring-black/[0.06]">
                  <div className="flex items-center gap-3 rounded-xl px-2.5 py-2.5">
                    <div className="relative shrink-0">
                      <div
                        className={`flex h-10 w-10 items-center justify-center overflow-hidden rounded-full ${
                          hasValidAvatar
                            ? "bg-[#f3f3f6]"
                            : "bg-[#ea4c89] text-[13px] font-semibold text-white"
                        }`}
                      >
                        {hasValidAvatar && currentUser.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={currentUser.avatar_url}
                            alt={displayName}
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarLoadFailed(true)}
                            className="h-10 w-10 rounded-full object-cover"
                          />
                        ) : (
                          <span>{fallbackInitial}</span>
                        )}
                      </div>
                      {isGoogleAccount && (
                        <span className="absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white shadow-xs ring-1 ring-black/[0.08]">
                          <GoogleBadgeIcon className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[#0d0c22]">
                        {displayName}
                      </p>
                      <p className="truncate text-[11px] text-[#98959f]">
                        {currentUser.email}
                      </p>
                    </div>
                  </div>

                  <div className="my-1.5 h-px bg-[#f3f3f6]" />

                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between rounded-xl px-2.5 py-2 text-[12.5px] text-[#6e6d7a]">
                      <span className="inline-flex items-center gap-2">
                        {currentUser.role === "ADMIN" ? (
                          <ShieldCheck className="h-4 w-4 text-[#ea4c89]" />
                        ) : currentUser.role === "TEACHER" ? (
                          <GraduationCap className="h-4 w-4 text-[#ea4c89]" />
                        ) : (
                          <Sparkles className="h-4 w-4 text-[#98959f]" />
                        )}
                        Vai trò
                      </span>
                      <span className="font-medium text-[#0d0c22]">
                        {currentUser.role === "ADMIN"
                          ? "Quản trị viên"
                          : currentUser.role === "TEACHER"
                            ? "Giáo viên"
                            : "Người dùng / SV"}
                      </span>
                    </div>

                    <Link
                      href="/my-artworks"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#0d0c22] transition-colors hover:bg-[#f3f3f6]"
                    >
                      <FolderUp className="h-4 w-4 text-[#ea4c89]" />
                      Tác phẩm của tôi
                    </Link>

                    {(currentUser.role === "ADMIN" ||
                      currentUser.role === "TEACHER") && (
                      <Link
                        href="/admin"
                        onClick={() => setIsProfileOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#0d0c22] transition-colors hover:bg-[#f3f3f6]"
                      >
                        <LayoutDashboard className="h-4 w-4 text-[#6e6d7a]" />
                        {currentUser.role === "ADMIN"
                          ? "Bảng điều khiển Admin"
                          : "Duyệt tác phẩm (Giáo viên)"}
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium text-[#ea4c89] transition-colors hover:bg-[#fdedf3] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSigningOut ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <LogOut className="h-4 w-4" />
                      )}
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={handleOpenLogin}
              aria-label="Đăng nhập tài khoản"
              className={`group inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#0d0c22] px-5 text-[13px] font-medium tracking-[-0.005em] text-white shadow-[0_2px_10px_rgba(15,23,42,0.10)] transition-all duration-200 hover:bg-[#3a3546] hover:shadow-[0_6px_18px_rgba(15,23,42,0.16)] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0d0c22] focus-visible:ring-offset-2 ${pathname === "/" ? "max-md:w-[84px] max-md:px-2 max-md:text-[12px] max-md:whitespace-nowrap" : ""}`}
            >
              <span>Đăng nhập</span>
            </button>
          )}
        </div>
      </div>

      <LoginModal
        open={hydrated && isLoginModalOpen}
        onClose={() => {
          setIsLoginModalOpen(false);
          setAuthErrorMsg(null);
        }}
        nextPath={pathname}
        initialError={authErrorMsg}
      />
    </>
  );
}
