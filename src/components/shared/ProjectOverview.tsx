import { ArrowUpRight } from "lucide-react";
import type { PublicProject } from "@/lib/public-project";

export function ProjectOverview({ project }: {project?: PublicProject | null}) {
  if (!project || (!project.url && !project.teammates.length)) return null;
  return <div className="mt-3 min-w-0 space-y-3">
    {project.teammates.length > 0 && <div className="text-[13px] leading-relaxed wrap-anywhere text-[#524b63]">
      <span className="block text-xs font-medium text-[#6e6d7a]">Cùng thực hiện</span>
      {project.teammates.join(" · ")}
    </div>}
    {project.url && <a target="_blank" rel="noopener noreferrer nofollow ugc" href={project.url}
      className="inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border border-[#e7e7e9] bg-[#faf9fb] px-4 text-[13px] font-semibold text-[#0d0c22] transition-colors hover:border-[#ea4c89] focus-visible:outline-2 focus-visible:outline-[#ea4c89]">
      {project.kind === "WEBSITE" ? "Trải nghiệm website" : "Xem ứng dụng"}
      <ArrowUpRight size={16} aria-hidden className="shrink-0 text-[#ea4c89]" />
      <span className="sr-only"> (mở trong tab mới)</span>
    </a>}
  </div>;
}
