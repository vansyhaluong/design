import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { FloatingGallery } from "@/components/auth/FloatingGallery";
import { LoginPageClient } from "@/components/auth/LoginPageClient";

export const metadata: Metadata = {
  title: "Đăng nhập — Trường Cao Đẳng Công Nghệ Thủ Đức",
  description:
    "Đăng nhập bằng Google hoặc Email để bình chọn các tác phẩm thiết kế đồ họa sinh viên Khoa Công nghệ Thông tin, Trường Cao Đẳng Công Nghệ Thủ Đức.",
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

      <header className="fixed top-6 left-1/2 z-20 w-max max-w-[calc(100vw-24px)] -translate-x-1/2">
        <Link
          href="/"
          className="brand-title inline-flex max-w-full items-center gap-2 rounded-full bg-white/[0.06] px-3.5 py-2 text-[13px] font-bold tracking-[-0.01em] text-zinc-50 ring-1 ring-white/10 backdrop-blur-md transition-opacity hover:opacity-85 sm:gap-2.5 sm:px-4 sm:text-[14.5px]"
        >
          <Image
            src="/images/logo-fit-tdc.png"
            alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
            width={28}
            height={28}
            className="h-6 w-6 shrink-0 object-contain sm:h-7 sm:w-7"
          />
          <span className="truncate">Trường Cao Đẳng Công Nghệ Thủ Đức</span>
        </Link>
      </header>

      <Suspense fallback={<LoginFormSkeleton />}>
        <LoginPageClient />
      </Suspense>

      <footer className="fixed right-4 bottom-6 left-4 z-20 text-center text-xs text-zinc-500">
        Bằng việc tiếp tục, bạn đồng ý tuân thủ quy định bình chọn của{" "}
        <Link href="/" className="text-zinc-200 hover:underline">
          Trường Cao Đẳng Công Nghệ Thủ Đức
        </Link>
        .
      </footer>
    </main>
  );
}
