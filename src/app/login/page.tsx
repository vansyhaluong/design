import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { FloatingGallery } from "@/components/auth/FloatingGallery";
import { LoginPageClient } from "@/components/auth/LoginPageClient";

export const metadata: Metadata = {
  title: "Đăng nhập — Triển lãm Đồ họa Sinh viên",
  description:
    "Đăng nhập bằng Google hoặc Email để bình chọn các tác phẩm thiết kế đồ họa sinh viên.",
};

function LoginFormSkeleton() {
  return (
    <div className="relative z-10 flex w-full max-w-[340px] flex-col items-center gap-4">
      <div className="h-10 w-64 animate-pulse rounded-lg bg-zinc-800" />
      <div className="h-5 w-72 animate-pulse rounded-lg bg-zinc-900" />
      <div className="mt-6 h-11 w-full animate-pulse rounded-full bg-zinc-800" />
      <div className="mt-3 h-11 w-full animate-pulse rounded-[14px] bg-zinc-900" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#0b0b0c] px-4 py-24 text-zinc-100">
      <FloatingGallery />

      <header className="fixed top-7 left-1/2 z-20 -translate-x-1/2">
        <Link
          href="/"
          className="text-[22px] font-semibold tracking-[-0.04em] text-zinc-50 transition-opacity hover:opacity-80"
        >
          Exhibition
        </Link>
      </header>

      <Suspense fallback={<LoginFormSkeleton />}>
        <LoginPageClient />
      </Suspense>

      <footer className="fixed right-4 bottom-6 left-4 z-20 text-center text-xs text-zinc-500">
        Bằng việc tiếp tục, bạn đồng ý tuân thủ quy định bình chọn của{" "}
        <Link href="/" className="text-zinc-200 hover:underline">
          Triển lãm Đồ họa Sinh viên
        </Link>
        .
      </footer>
    </main>
  );
}
