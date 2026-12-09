import { getCurrentUser } from "@/lib/auth";
import { TopRightProfile } from "@/components/home/TopRightProfile";

export async function HomeProfileServer({
  hideSubmitButton = false,
}: {
  hideSubmitButton?: boolean;
} = {}) {
  const user = await getCurrentUser();
  return <TopRightProfile user={user} hideSubmitButton={hideSubmitButton} />;
}

export function TopRightProfileSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex shrink-0 items-center gap-3 sm:gap-5"
    >
      <div className="h-9 w-9 animate-pulse rounded-full bg-[#F5F6F8]" />
      <div className="h-10 w-28 animate-pulse rounded-full bg-[#F5F6F8]" />
    </div>
  );
}
