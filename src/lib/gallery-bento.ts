import type { GalleryArtwork } from "@/lib/gallery-data";

export type BentoVariant = "hero" | "wide" | "standard";

export interface BentoCardEntry {
  artwork: GalleryArtwork;
  variant: BentoVariant;
}

export interface ThemeThumbnail {
  imageUrl: string;
  alt: string;
  objectPosition?: "top" | "center";
}

export interface ExhibitionTheme {
  id: string;
  label: string;
  thumbnails: [ThemeThumbnail, ThemeThumbnail, ThemeThumbnail];
  glowColor: string;
  matchKeywords: string[];
}

export const EXHIBITION_THEMES: ExhibitionTheme[] = [
  {
    id: "typography-poster",
    label: "Typography & Poster",
    thumbnails: [
      {
        imageUrl: "/images/login-posters/poster-2.webp",
        alt: "Swiss Grid Q",
      },
      {
        imageUrl: "/images/login-posters/poster-4.webp",
        alt: "Form & Noise Risograph",
      },
      {
        imageUrl: "/images/login-posters/poster-7.webp",
        alt: "Cobalt Kinetic Type",
      },
    ],
    glowColor: "rgba(225, 29, 72, 0.16)",
    matchKeywords: ["typography", "poster", "serif", "type", "risograph", "in ấn"],
  },
  {
    id: "nhiep-anh-anh-sang",
    label: "Nhiếp ảnh & Ánh sáng",
    thumbnails: [
      {
        imageUrl: "/images/login-posters/poster-1.webp",
        alt: "Chân dung Ánh sáng Lạnh",
        objectPosition: "top",
      },
      {
        imageUrl: "/images/login-posters/poster-5.webp",
        alt: "Monolith Coupe",
      },
      {
        imageUrl: "/images/login-posters/poster-10.webp",
        alt: "Nghiên cứu Ánh sáng Bê tông",
      },
    ],
    glowColor: "rgba(56, 189, 248, 0.16)",
    matchKeywords: ["nhiếp ảnh", "chân dung", "ánh sáng", "bê tông", "công nghiệp"],
  },
  {
    id: "bien-tap-khong-gian",
    label: "Biên tập & Sắc màu",
    thumbnails: [
      {
        imageUrl: "/images/login-posters/poster-8.webp",
        alt: "Form & Drape",
        objectPosition: "top",
      },
      {
        imageUrl: "/images/login-posters/poster-9.webp",
        alt: "Form 04 Catalog",
      },
      {
        imageUrl: "/images/login-posters/poster-3.webp",
        alt: "HI-FI Chromatic",
      },
    ],
    glowColor: "rgba(251, 146, 60, 0.16)",
    matchKeywords: ["biên tập", "chuyển sắc", "hi-fi", "catalog", "thời trang", "không gian"],
  },
  {
    id: "nghe-thuat-in-an",
    label: "Nghệ thuật In ấn",
    thumbnails: [
      {
        imageUrl: "/images/login-posters/poster-4.webp",
        alt: "Form & Noise Risograph",
      },
      {
        imageUrl: "/images/login-posters/poster-9.webp",
        alt: "Form 04 Catalog",
      },
      {
        imageUrl: "/images/login-posters/poster-6.webp",
        alt: "Italic Serif Specimen K",
      },
    ],
    glowColor: "rgba(168, 85, 247, 0.16)",
    matchKeywords: ["in ấn", "risograph", "catalog", "serif", "biên tập"],
  },
  {
    id: "khong-gian-kien-truc",
    label: "Không gian & Kiến trúc",
    thumbnails: [
      {
        imageUrl: "/images/login-posters/poster-10.webp",
        alt: "Nghiên cứu Ánh sáng Bê tông",
      },
      {
        imageUrl: "/images/login-posters/poster-5.webp",
        alt: "Monolith Coupe",
      },
      {
        imageUrl: "/images/login-posters/poster-8.webp",
        alt: "Form & Drape",
        objectPosition: "top",
      },
    ],
    glowColor: "rgba(45, 212, 191, 0.16)",
    matchKeywords: ["không gian", "bê tông", "công nghiệp", "thời trang", "ánh sáng"],
  },
];

export function matchesExhibitionTheme(
  artwork: GalleryArtwork,
  theme: ExhibitionTheme
): boolean {
  const haystack = `${artwork.title} ${artwork.category} ${artwork.album} ${artwork.description}`.toLowerCase();
  return theme.matchKeywords.some((keyword) => haystack.includes(keyword));
}

/**
 * Sắp xếp danh sách tác phẩm thành lưới biên tập lớn–nhỏ cân đối trên nền 5 cột
 * (tỷ lệ vừa mắt, không quá to và không để trống ô):
 * - Tác phẩm nhiều bình chọn nhất chiếm 2 cột (hero 2x2 hoặc wide 2x1).
 * - Các tác phẩm còn lại là thẻ 1x1 gọn gàng, tự động đảo nhịp trái/phải giữa các nhóm.
 */
export function buildBentoEntries(
  items: GalleryArtwork[],
  mirror = false
): BentoCardEntry[] {
  if (items.length === 0) return [];

  const ranked = [...items].sort((a, b) => b.votesCount - a.votesCount);
  const result: BentoCardEntry[] = [];
  let cursor = 0;
  let flip = mirror;

  while (cursor < ranked.length) {
    const remaining = ranked.length - cursor;

    if (remaining === 1) {
      result.push({ artwork: ranked[cursor], variant: "wide" });
      cursor += 1;
      break;
    }

    if (remaining === 2) {
      result.push(
        { artwork: ranked[cursor], variant: "wide" },
        { artwork: ranked[cursor + 1], variant: "wide" }
      );
      cursor += 2;
      break;
    }

    // 3 items -> 2 + 2 + 1 = 5 cells (1 row)
    if (remaining === 3) {
      const [first, second, third] = ranked.slice(cursor, cursor + 3);
      if (flip) {
        result.push(
          { artwork: third, variant: "standard" },
          { artwork: second, variant: "wide" },
          { artwork: first, variant: "wide" }
        );
      } else {
        result.push(
          { artwork: first, variant: "wide" },
          { artwork: second, variant: "wide" },
          { artwork: third, variant: "standard" }
        );
      }
      cursor += 3;
      flip = !flip;
      continue;
    }

    // 4 items -> 2 + 1 + 1 + 1 = 5 cells (1 row)
    if (remaining === 4 || remaining === 8) {
      const [first, second, third, fourth] = ranked.slice(cursor, cursor + 4);
      if (flip) {
        result.push(
          { artwork: second, variant: "standard" },
          { artwork: third, variant: "standard" },
          { artwork: fourth, variant: "standard" },
          { artwork: first, variant: "wide" }
        );
      } else {
        result.push(
          { artwork: first, variant: "wide" },
          { artwork: second, variant: "standard" },
          { artwork: third, variant: "standard" },
          { artwork: fourth, variant: "standard" }
        );
      }
      cursor += 4;
      flip = !flip;
      continue;
    }

    // 5 items -> 4 + 2 + 2 + 1 + 1 = 10 cells (2 rows)
    if (remaining === 5 || remaining === 9) {
      const [first, second, third, fourth, fifth] = ranked.slice(
        cursor,
        cursor + 5
      );
      if (flip) {
        result.push(
          { artwork: fourth, variant: "standard" },
          { artwork: second, variant: "wide" },
          { artwork: first, variant: "hero" },
          { artwork: fifth, variant: "standard" },
          { artwork: third, variant: "wide" }
        );
      } else {
        result.push(
          { artwork: first, variant: "hero" },
          { artwork: second, variant: "wide" },
          { artwork: fourth, variant: "standard" },
          { artwork: third, variant: "wide" },
          { artwork: fifth, variant: "standard" }
        );
      }
      cursor += 5;
      flip = !flip;
      continue;
    }

    // 7 items -> 4 + 6*1 = 10 cells (2 rows)
    if (remaining === 7) {
      const [first, ...rest] = ranked.slice(cursor, cursor + 7);
      if (flip) {
        result.push(
          { artwork: rest[0], variant: "standard" },
          { artwork: rest[1], variant: "standard" },
          { artwork: rest[2], variant: "standard" },
          { artwork: first, variant: "hero" },
          { artwork: rest[3], variant: "standard" },
          { artwork: rest[4], variant: "standard" },
          { artwork: rest[5], variant: "standard" }
        );
      } else {
        result.push(
          { artwork: first, variant: "hero" },
          { artwork: rest[0], variant: "standard" },
          { artwork: rest[1], variant: "standard" },
          { artwork: rest[2], variant: "standard" },
          { artwork: rest[3], variant: "standard" },
          { artwork: rest[4], variant: "standard" },
          { artwork: rest[5], variant: "standard" }
        );
      }
      cursor += 7;
      flip = !flip;
      continue;
    }

    // Standard 6-item editorial block -> 4 + 2 + 4*1 = 10 cells (2 rows, zero holes)
    const [first, second, third, fourth, fifth, sixth] = ranked.slice(
      cursor,
      cursor + 6
    );
    if (flip) {
      result.push(
        { artwork: third, variant: "standard" },
        { artwork: second, variant: "wide" },
        { artwork: first, variant: "hero" },
        { artwork: fourth, variant: "standard" },
        { artwork: fifth, variant: "standard" },
        { artwork: sixth, variant: "standard" }
      );
    } else {
      result.push(
        { artwork: first, variant: "hero" },
        { artwork: second, variant: "wide" },
        { artwork: third, variant: "standard" },
        { artwork: fourth, variant: "standard" },
        { artwork: fifth, variant: "standard" },
        { artwork: sixth, variant: "standard" }
      );
    }
    cursor += 6;
    flip = !flip;
  }

  return result;
}
