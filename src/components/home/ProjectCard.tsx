import Image from "next/image";
import { Heart } from "lucide-react";
import { DownloadImage } from "@/components/shared/DownloadImage";
import type { GalleryArtwork } from "@/lib/gallery-data";
import { authorCredit, projectLabel, type PublicProject } from "@/lib/public-project";

type Props = {
  item: GalleryArtwork;
  project: PublicProject;
  displayVotes: number;
  onOpen: () => void;
  inGrid: boolean;
  projectsOnly: boolean;
};

export function ProjectCard({ item, project, displayVotes, onOpen, inGrid, projectsOnly }: Props) {
  const isApp = project.kind === "APP";
  const previews = isApp
    ? [...new Set([item.imageUrl, ...(item.images ?? []).map(image => image.imageUrl)])].slice(0, 3)
    : [item.imageUrl];
  const format = projectLabel(project.kind);
  const credit = authorCredit(item);

  return (
    <div className={`download-stage group relative min-w-0 break-inside-avoid ${inGrid ? "" : "mb-5 xl:mb-6"}`}>
      <button type="button" onClick={onOpen}
        aria-label={`${item.title} — ${format} — ${credit} (${displayVotes} bình chọn)`}
        className="block w-full cursor-pointer rounded text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ea4c89]">
        <span className="flex aspect-[3/2] w-full justify-center gap-[3%] overflow-hidden rounded bg-[#f3f3f6] p-[6%]">
          {previews.map(src => (
            <span key={src} className={`relative min-w-0 transition-transform duration-300 group-hover:scale-[1.035] motion-reduce:transition-none ${isApp ? "aspect-[1/2]" : "w-full"}`}>
              <Image src={src} alt="" fill className="object-contain"
                sizes={isApp ? " (max-width: 640px) 26vw, 12vw" : projectsOnly ? "(max-width: 640px) 88vw, (max-width: 1024px) 43vw, 29vw" : "(max-width: 640px) 46vw, 24vw"} />
            </span>
          ))}
        </span>
        <span className="mt-2.5 flex items-baseline gap-2 text-[13px] leading-5">
          <span className="truncate font-medium text-[#0d0c22] transition-colors group-hover:text-[#ea4c89]" title={item.title}>{item.title}</span>
          <span className="shrink-0 text-xs text-[#6e6d7a]">{format}</span>
        </span>
        <span className="mt-0.5 flex items-center justify-between gap-2 text-xs leading-5 text-[#6e6d7a]">
          <span className="truncate">{credit}</span>
          <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
            <Heart aria-hidden size={13} />{displayVotes}
          </span>
        </span>
      </button>
      <DownloadImage artwork={item} index={0} />
    </div>
  );
}
