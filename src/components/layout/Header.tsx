import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import Image from "next/image";
import { getCurrentUser } from "@/lib/auth";
import { AuthControls } from "@/components/layout/AuthControls";
import { HeaderFrame } from "@/components/layout/HeaderFrame";

async function HeaderAuth() {
  await io();
  const user = await getCurrentUser();
  return <AuthControls user={user} />;
}

function HeaderAuthSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-9 w-28 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-800"
    />
  );
}

export function Header() {
  return (
    <HeaderFrame>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-zinc-900 transition-opacity hover:opacity-80 dark:text-zinc-100"
        >
          <Image
            src="/images/logo-fit-tdc.png"
            alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 object-contain"
          />
          <div className="flex flex-col leading-tight">
            <span className="school-name text-[16px] sm:text-[18px]">
              Trường Cao Đẳng Công Nghệ Thủ Đức
            </span>
            <span className="brand-subtitle hidden text-[11px] font-medium text-zinc-500 sm:inline dark:text-zinc-400">
              Khoa Công nghệ Thông tin
            </span>
          </div>
        </Link>

        <Suspense fallback={<HeaderAuthSkeleton />}>
          <HeaderAuth />
        </Suspense>
      </div>
    </HeaderFrame>
  );
}
