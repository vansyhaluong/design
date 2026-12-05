import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Mail, ShieldCheck, User } from "lucide-react";
import { requireAdmin } from "@/lib/auth";

async function AdminAccountInfo() {
  const admin = await requireAdmin();
  const displayName = admin.full_name || admin.email;
  const fallbackInitial = displayName.charAt(0).toUpperCase();

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        {admin.avatar_url ? (
          <Image
            src={admin.avatar_url}
            alt={displayName}
            width={72}
            height={72}
            className="h-18 w-18 rounded-full border border-zinc-200 object-cover dark:border-zinc-700"
          />
        ) : (
          <div className="flex h-18 w-18 items-center justify-center rounded-full bg-zinc-900 text-2xl font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
            {fallbackInitial}
          </div>
        )}

        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              {displayName}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              {admin.role}
            </span>
          </div>

          <p className="inline-flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Phân quyền Admin đang hoạt động chính xác
          </p>
        </div>
      </div>

      <dl className="mt-8 grid gap-4 border-t border-zinc-200 pt-6 sm:grid-cols-2 dark:border-zinc-800">
        <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-950">
          <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <Mail className="h-3.5 w-3.5" />
            Email quản trị
          </dt>
          <dd className="mt-1.5 font-medium text-zinc-900 dark:text-zinc-100">
            {admin.email}
          </dd>
        </div>

        <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-950">
          <dt className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <User className="h-3.5 w-3.5" />
            Supabase User ID
          </dt>
          <dd className="mt-1.5 truncate font-mono text-sm text-zinc-800 dark:text-zinc-200">
            {admin.id}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function AdminLoadingSkeleton() {
  return (
    <div className="h-64 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900" />
  );
}

export default function AdminPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Khu vực quản trị
          </p>
          <h2 className="mt-1 text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Bảng điều khiển Admin
          </h2>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Trang chủ
        </Link>
      </div>

      <Suspense fallback={<AdminLoadingSkeleton />}>
        <AdminAccountInfo />
      </Suspense>
    </main>
  );
}
