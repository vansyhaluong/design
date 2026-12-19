import { getCurrentUser } from "@/lib/auth";
import { TopRightProfile } from "@/components/home/TopRightProfile";

export async function HomeProfileServer() {
  const user = await getCurrentUser();
  return <TopRightProfile user={user} />;
}

export function TopRightProfileSkeleton({ home = false }: { home?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center ${home ? "gap-2.5 sm:gap-4" : "gap-3 sm:gap-5"}`}
    >
      <div className={`animate-pulse rounded-full bg-[#F5F6F8] ${home ? "size-[38px]" : "size-9"}`} />
      <div className={`h-10 animate-pulse rounded-full bg-[#F5F6F8] ${home ? "max-md:w-[84px] md:px-5 md:text-[13px] md:font-medium md:tracking-[-0.005em]" : "w-28"}`}>
        {home && <span className="invisible hidden whitespace-nowrap md:inline">Đăng nhập</span>}
      </div>
    </div>
  );
}
