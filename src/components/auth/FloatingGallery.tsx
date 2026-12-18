"use client";

import Image from "next/image";

interface PosterTile {
  id: string;
  src: string;
  alt: string;
  className: string;
  delay: string;
  depthClass: string;
  priority?: boolean;
}

const POSTER_TILES: PosterTile[] = [
  {
    id: "top-left-portrait",
    src: "/images/login-posters/poster-1.webp",
    alt: "Editorial portrait photography",
    className: "top-[9%] left-[2.5%] hidden h-60 w-44 md:block lg:h-64 lg:w-48",
    delay: "0s",
    depthClass: "opacity-100",
    priority: true,
  },
  {
    id: "top-left-swiss-q",
    src: "/images/login-posters/poster-2.webp",
    alt: "Swiss International Style Q poster",
    className: "top-[-1.5%] left-[18.5%] hidden h-48 w-36 sm:block lg:h-56 lg:w-44",
    delay: "-2.2s",
    depthClass: "opacity-100",
    priority: true,
  },
  {
    id: "top-center-hifi",
    src: "/images/login-posters/poster-3.webp",
    alt: "HI-FI gradient exhibition poster",
    className: "top-[2%] left-[37.5%] hidden h-36 w-28 xl:block",
    delay: "-4.4s",
    depthClass: "blur-[0.6px] opacity-95",
  },
  {
    id: "top-center-riso",
    src: "/images/login-posters/poster-4.webp",
    alt: "Form & Noise Risograph poster",
    className: "top-[3%] right-[34%] hidden h-40 w-32 xl:block",
    delay: "-1.6s",
    depthClass: "blur-[0.8px] opacity-95",
  },
  {
    id: "top-right-coupe",
    src: "/images/login-posters/poster-5.webp",
    alt: "Minimalist industrial design coupe photography",
    className: "top-[5%] right-[14%] hidden h-60 w-44 md:block lg:h-68 lg:w-48",
    delay: "-3.3s",
    depthClass: "blur-[1.5px] opacity-90",
  },
  {
    id: "mid-right-serif-k",
    src: "/images/login-posters/poster-6.webp",
    alt: "Minimalist italic serif typography poster",
    className: "top-[34%] right-[1%] hidden h-40 w-32 sm:block lg:h-44 lg:w-36",
    delay: "-5.1s",
    depthClass: "blur-[0.8px] opacity-95",
  },
  {
    id: "bottom-right-cobalt",
    src: "/images/login-posters/poster-7.webp",
    alt: "Cobalt brutalist typography poster",
    className: "right-[1%] bottom-[21%] hidden h-48 w-36 md:block",
    delay: "-2.7s",
    depthClass: "opacity-100",
    priority: true,
  },
  {
    id: "bottom-right-editorial",
    src: "/images/login-posters/poster-8.webp",
    alt: "Form & Drape editorial fashion exhibition poster",
    className: "right-[15.5%] bottom-[5%] hidden h-56 w-44 md:block lg:h-64 lg:w-48",
    delay: "-0.9s",
    depthClass: "opacity-100",
    priority: true,
  },
  {
    id: "bottom-right-book",
    src: "/images/login-posters/poster-9.webp",
    alt: "Form 04 exhibition catalog book",
    className: "right-[30.5%] bottom-[5%] hidden h-40 w-32 lg:block lg:h-44 lg:w-34",
    delay: "-4.0s",
    depthClass: "opacity-100",
    priority: true,
  },
  {
    id: "bottom-left-architecture",
    src: "/images/login-posters/poster-10.webp",
    alt: "Brutalist concrete architectural light study",
    className: "bottom-[8%] left-[5%] hidden h-48 w-36 sm:block lg:h-56 lg:w-44",
    delay: "-3.6s",
    depthClass: "blur-[1.5px] opacity-85",
  },
];

export function FloatingGallery() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none"
    >
      {POSTER_TILES.map((tile) => (
        <div
          key={tile.id}
          style={{ animationDelay: tile.delay }}
          className={`animate-savee-float absolute overflow-hidden rounded-lg bg-zinc-900 shadow-[0_20px_50px_rgba(0,0,0,0.65)] ring-1 ring-white/8 ${tile.className} ${tile.depthClass}`}
        >
          <Image
            src={tile.src}
            alt={tile.alt}
            fill
            sizes="(max-width: 768px) 160px, 220px"
            priority={tile.priority}
            className="object-cover"
          />
        </div>
      ))}

      {/* Soft dark halo strictly behind the center form so typography stays crisp without dulling edge posters */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_38%_48%_at_50%_50%,rgba(11,11,12,0.88)_0%,rgba(11,11,12,0.45)_60%,rgba(11,11,12,0)_100%)]" />
    </div>
  );
}
