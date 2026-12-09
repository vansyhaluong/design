"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { GoogleMonochromeIcon } from "@/components/auth/LoginModal";

export function LoginPageClient() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";

  const [email, setEmail] = useState("");
  const [oauthLoading, setOauthLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  return (
    <div className="relative z-10 flex w-full max-w-[340px] flex-col items-center text-center">
      <h1 className="text-4xl font-medium tracking-[-0.03em] text-balance text-zinc-50 sm:text-[42px] sm:leading-[1.1]">
        Chào mừng trở lại.
      </h1>
      <p className="mt-3 text-[15px] text-zinc-400">
        Đăng nhập hoặc tham gia bình chọn, không cần mật khẩu.
      </p>

      <div className="mt-10 w-full">
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={oauthLoading || emailLoading}
          aria-label="Tiếp tục với Google"
          title="Tiếp tục với Google"
          className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full bg-transparent text-[15px] font-medium text-zinc-100 ring-[1.25px] ring-zinc-700 transition-colors hover:bg-zinc-800/80 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {oauthLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <GoogleMonochromeIcon className="h-4 w-4" />
          )}
          <span>Tiếp tục với Google</span>
        </button>
      </div>

      <form
        onSubmit={handleEmailSubmit}
        className="mt-7 flex w-full flex-col items-center"
      >
        <input
          id="page-login-email"
          type="email"
          autoFocus
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (sentEmail) setSentEmail(null);
          }}
          placeholder="Nhập địa chỉ email của bạn"
          className="h-11 w-full rounded-[14px] bg-zinc-900/95 px-4 text-[15px] text-zinc-100 ring-1 ring-zinc-700/80 placeholder:text-zinc-500 focus:ring-2 focus:ring-zinc-200 focus:outline-none"
        />

        <button
          type="submit"
          disabled={!email.trim() || emailLoading || oauthLoading}
          className="mt-7 inline-flex h-12 min-w-[132px] items-center justify-center gap-2 rounded-full bg-zinc-100 px-7 text-[15px] font-medium tracking-[-0.01em] text-zinc-950 transition-opacity hover:bg-white disabled:cursor-not-allowed disabled:opacity-55"
        >
          {emailLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Tiếp tục</span>
        </button>
      </form>

      {sentEmail ? (
        <p className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 px-4 py-2.5 text-left text-[13px] text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Đã gửi liên kết đăng nhập tới <strong>{sentEmail}</strong>.
          </span>
        </p>
      ) : (
        <p className="mt-6 text-sm text-zinc-400">
          Chúng tôi sẽ gửi liên kết đăng nhập qua email của bạn.
        </p>
      )}

      {errorMsg && (
        <p className="mt-4 w-full rounded-xl bg-red-500/15 px-3.5 py-2 text-[13px] text-red-300">
          {errorMsg}
        </p>
      )}

      <Link
        href="/"
        className="mt-5 text-xs text-zinc-500 transition-colors hover:text-zinc-300"
      >
        ← Quay lại trang triển lãm
      </Link>
    </div>
  );
}
