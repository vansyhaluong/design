"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  nextPath?: string;
  initialError?: string | null;
}

export function GoogleMonochromeIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.24-.92 2.29-1.97 3v2.49h3.19c1.87-1.72 2.94-4.26 2.94-7.28 0-.38-.04-.76-.11-1.13zM12.17 22c2.67 0 4.91-.88 6.55-2.4l-3.19-2.49c-.88.59-2.02.95-3.36.95-2.58 0-4.77-1.74-5.55-4.08H3.33v2.57A9.9 9.9 0 0 0 12.17 22zM6.62 13.98a5.96 5.96 0 0 1 0-3.96V7.45H3.33a9.9 9.9 0 0 0 0 9.1l3.29-2.57zM12.17 5.94c1.45 0 2.75.5 3.78 1.48l2.83-2.83C17.07 2.99 14.84 2 12.17 2a9.9 9.9 0 0 0-8.84 5.45l3.29 2.57c.78-2.34 2.97-4.08 5.55-4.08z" />
    </svg>
  );
}

export function LoginModal({
  open,
  onClose,
  nextPath = "/",
  initialError = null,
}: LoginModalProps) {
  const [email, setEmail] = useState("");
  const [oauthLoading, setOauthLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);

  useEffect(() => {
    if (initialError) {
      setErrorMsg(initialError);
    }
  }, [initialError]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  async function handleGoogleLogin() {
    setErrorMsg(null);
    setOauthLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      if (nextPath && nextPath !== "/") {
        document.cookie = `auth_next_path=${encodeURIComponent(
          nextPath
        )}; Path=/; Max-Age=600; SameSite=Lax`;
      } else {
        document.cookie = "auth_next_path=; Path=/; Max-Age=0; SameSite=Lax";
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: {
            prompt: "select_account",
          },
        },
      });

      if (error) {
        setErrorMsg(error.message);
        setOauthLoading(false);
      }
    } catch {
      setErrorMsg("Không thể kết nối đến Google. Vui lòng thử lại.");
      setOauthLoading(false);
    }
  }

  async function handleEmailSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setErrorMsg(null);
    setEmailLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      if (nextPath && nextPath !== "/") {
        callbackUrl.searchParams.set("next", nextPath);
      }

      const { error } = await supabase.auth.signInWithOtp({
        email: trimmed,
        options: {
          emailRedirectTo: callbackUrl.toString(),
        },
      });

      if (error) {
        setErrorMsg(error.message);
      } else {
        setSentEmail(trimmed);
      }
    } catch {
      setErrorMsg("Không thể gửi liên kết đăng nhập. Vui lòng thử lại.");
    } finally {
      setEmailLoading(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="savee-login-modal-title"
        className="animate-savee-modal relative w-full max-w-[440px] rounded-[20px] bg-[#222224]/85 p-8 text-zinc-100 shadow-2xl ring-1 ring-white/12 ring-inset backdrop-blur-2xl backdrop-saturate-150 md:p-14"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-zinc-300 transition-colors hover:bg-white/20 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <h2
          id="savee-login-modal-title"
          className="text-[22px] leading-tight font-medium tracking-[-0.02em]"
        >
          <span className="block text-zinc-50">Chào mừng bạn trở lại.</span>
          <span className="block text-zinc-400">
            Chọn cách bạn muốn đăng nhập.
          </span>
        </h2>

        <div className="mt-9">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={oauthLoading || emailLoading}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full bg-white/10 px-5 text-[15px] font-medium tracking-[-0.01em] text-zinc-100 transition-colors hover:bg-white/18 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {oauthLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <GoogleMonochromeIcon className="h-4 w-4" />
            )}
            <span>Google</span>
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="mt-8">
          <label
            htmlFor="modal-login-email"
            className="mb-2 block text-[13px] font-normal text-zinc-400"
          >
            Email
          </label>
          <input
            id="modal-login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (sentEmail) setSentEmail(null);
            }}
            placeholder="Nhập địa chỉ email của bạn"
            className="h-12 w-full rounded-[14px] bg-white/10 px-4 text-[15px] text-zinc-100 placeholder:text-zinc-400/90 focus:ring-2 focus:ring-zinc-200 focus:outline-none"
          />

          <button
            type="submit"
            disabled={!email.trim() || emailLoading || oauthLoading}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-zinc-100 px-5 text-[15px] font-medium tracking-[-0.01em] text-zinc-950 transition-opacity hover:bg-white disabled:cursor-not-allowed disabled:opacity-55"
          >
            {emailLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Tiếp tục với email</span>
          </button>
        </form>

        {sentEmail ? (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-500/15 px-3.5 py-2.5 text-[13px] text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Đã gửi liên kết đăng nhập tới <strong>{sentEmail}</strong>. Hãy
              kiểm tra hộp thư của bạn.
            </span>
          </p>
        ) : (
          <p className="mt-4 text-[13px] leading-relaxed text-zinc-400">
            Không cần mật khẩu. Chúng tôi sẽ gửi liên kết đăng nhập qua email.
          </p>
        )}

        {errorMsg && (
          <p className="mt-3 rounded-xl bg-red-500/15 px-3.5 py-2 text-[13px] text-red-300">
            {errorMsg}
          </p>
        )}

        <p className="mt-6 text-xs leading-relaxed text-zinc-400">
          Bằng việc tiếp tục, bạn đồng ý tham gia bình chọn công bằng tại{" "}
          <Link
            href="/login"
            prefetch={false}
            onClick={onClose}
            className="text-zinc-100 underline-offset-2 hover:underline"
          >
            Trường Cao Đẳng Công Nghệ Thủ Đức
          </Link>
          .
        </p>
      </div>
    </div>,
    document.body
  );
}
