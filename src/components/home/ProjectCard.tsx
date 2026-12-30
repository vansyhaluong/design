import { GalleryPreview, gridSizes, masonrySizes } from "./GalleryPreview";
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
  lead?: boolean;
};

export function ProjectCard({ item, project, displayVotes, onOpen, inGrid, projectsOnly, lead }: Props) {
  const isApp = project.kind === "APP";
  const previews = isApp
    ? [...new Map([item, ...(item.images ?? [])].map(image => [image.imageUrl, image])).values()].slice(0, 3)
    : [item];
  const sizes = isApp
    ? projectsOnly || inGrid
      ? "auto, (min-width: 1024px) 112px, (min-width: 640px) 13vw, 26vw"
      : "auto, (min-width: 1024px) 70px, (min-width: 640px) 9vw, 13vw"
    : projectsOnly
      ? "auto, (min-width: 1440px) 371px, (min-width: 1024px) 27vw, (min-width: 640px) 42vw, 88vw"
      : inGrid ? gridSizes : masonrySizes;
  const format = projectLabel(project.kind);
  const credit = authorCredit(item);

  return (
    <div className={`download-stage group relative min-w-0 break-inside-avoid ${inGrid ? "" : "mb-5 xl:mb-6"}`}>
      <button type="button" onClick={onOpen}
        aria-label={`${item.title} — ${format} — ${credit} (${displayVotes} bình chọn)`}
        className="block w-full cursor-pointer rounded text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ea4c89]">
        <span className="flex aspect-[3/2] w-full justify-center gap-[3%] overflow-hidden rounded bg-[#f3f3f6] p-[6%]">
          {previews.map(image => (
            <span key={image.imageUrl} className={`relative min-w-0 transition-transform duration-300 group-hover:scale-[1.035] motion-reduce:transition-none ${isApp ? "aspect-[1/2]" : "w-full"}`}>
              <GalleryPreview image={image} alt="" className="object-contain" sizes={sizes} lead={lead} />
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
