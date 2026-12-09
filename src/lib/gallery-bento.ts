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
        imageUrl: "/images/exhibition-artworks/art-11-bauhaus-grid.webp",
        alt: "Bauhaus 26 Hệ lưới Hình học",
      },
      {
        imageUrl: "/images/exhibition-artworks/art-15-kinetic-vinyl.webp",
        alt: "Pulse 04 Bìa đĩa Vinyl Quang học",
      },
      {
        imageUrl: "/images/exhibition-artworks/art-20-kinetic-3d-chrome.webp",
        alt: "Meta Form Đồ họa 3D Chrome",
      },
    ],
    glowColor: "rgba(225, 29, 72, 0.16)",
    matchKeywords: [
      "typography",
      "poster",
      "serif",
      "type",
      "bauhaus",
      "vinyl",
      "chrome",
      "motion",
      "chuyển động",
    ],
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
        imageUrl: "/images/exhibition-artworks/art-18-arch-shadow.webp",
        alt: "Bóng đổ Kiến trúc Tường Đất nung",
      },
      {
        imageUrl: "/images/exhibition-artworks/art-19-ceramic-form.webp",
        alt: "Tĩnh vật Gốm Hình học Cobalt",
      },
    ],
    glowColor: "rgba(56, 189, 248, 0.16)",
    matchKeywords: [
      "nhiếp ảnh",
      "chân dung",
      "ánh sáng",
      "bóng đổ",
      "gốm",
      "bê tông",
      "công nghiệp",
    ],
  },
  {
    id: "bien-tap-khong-gian",
    label: "Biên tập & Nhận diện",
    thumbnails: [
      {
        imageUrl: "/images/exhibition-artworks/art-12-matcha-packaging.webp",
        alt: "Bao bì Trà Matcha Thủ công",
      },
      {
        imageUrl: "/images/exhibition-artworks/art-14-editorial-spread.webp",
        alt: "Ấn phẩm Biên tập Architectonics 04",
      },
      {
        imageUrl: "/images/exhibition-artworks/art-17-brand-stationery.webp",
        alt: "Hệ thống Nhận diện Ấn phẩm Văn phòng",
      },
    ],
    glowColor: "rgba(251, 146, 60, 0.16)",
    matchKeywords: [
      "biên tập",
      "nhận diện",
      "bao bì",
      "thương hiệu",
      "catalog",
      "chuyển sắc",
      "hi-fi",
      "thời trang",
    ],
  },
  {
    id: "nghe-thuat-in-an",
    label: "Nghệ thuật In ấn",
    thumbnails: [
      {
        imageUrl: "/images/login-posters/poster-4.webp",
        alt: "Form & Noise In Risograph",
      },
      {
        imageUrl: "/images/exhibition-artworks/art-13-riso-botanical.webp",
        alt: "Riso Thực vật Nhiệt đới",
      },
      {
        imageUrl: "/images/exhibition-artworks/art-16-brutalist-jazz.webp",
        alt: "Sound Lab Poster Lễ hội Jazz",
      },
    ],
    glowColor: "rgba(168, 85, 247, 0.16)",
    matchKeywords: [
      "in ấn",
      "risograph",
      "riso",
      "in lụa",
      "halftone",
      "serif",
      "jazz",
    ],
  },
  {
    id: "khong-gian-kien-truc",
    label: "Không gian & Chuyển động",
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
    matchKeywords: [
      "không gian",
      "kiến trúc",
      "chuyển động",
      "motion",
      "video",
      "triển lãm",
      "bê tông",
    ],
  },
];

export function resolveThemeThumbnails(
  theme: ExhibitionTheme,
  artworks: GalleryArtwork[],
  usedImageUrls: Set<string>
): [ThemeThumbnail, ThemeThumbnail, ThemeThumbnail] {
  const matchingImages = artworks.filter(
    (art) => art.mediaType !== "VIDEO" && matchesExhibitionTheme(art, theme)
  );
  const matchingAny = artworks.filter((art) =>
    matchesExhibitionTheme(art, theme)
  );
  const pool = [...matchingImages, ...matchingAny];

  const picked: ThemeThumbnail[] = [];
  const localSeen = new Set<string>();

  // Pass 1: pick globally unique real DB artwork images
  for (const art of pool) {
    if (picked.length >= 3) break;
    if (!art.imageUrl || localSeen.has(art.imageUrl) || usedImageUrls.has(art.imageUrl)) {
      continue;
    }
    localSeen.add(art.imageUrl);
    usedImageUrls.add(art.imageUrl);
    picked.push({
      imageUrl: art.imageUrl,
      alt: art.title,
      objectPosition:
        art.slug === "chan-dung-anh-sang-lanh" || art.slug === "form-and-drape"
          ? "top"
          : "center",
    });
  }

  // Pass 2: allow remaining matching DB artworks if needed
  for (const art of pool) {
    if (picked.length >= 3) break;
    if (!art.imageUrl || localSeen.has(art.imageUrl)) continue;
    localSeen.add(art.imageUrl);
    picked.push({
      imageUrl: art.imageUrl,
      alt: art.title,
      objectPosition:
        art.slug === "chan-dung-anh-sang-lanh" || art.slug === "form-and-drape"
          ? "top"
          : "center",
    });
  }

  // Pass 3: fill any missing slots with curated fallbacks
  for (const fb of theme.thumbnails) {
    if (picked.length >= 3) break;
    picked.push(fb);
  }

  return [picked[0], picked[1], picked[2]];
}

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
