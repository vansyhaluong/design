import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { fetchImagesForArtworks } from "@/lib/artwork-images";
import { publicProject, type PublicProject } from "@/lib/public-project";
import type { Project } from "@/lib/project";
import { publicAuthorGroups } from "@/lib/author-identity";
import { publicEventAt, isOnDisplay, EVENT_SELECT } from "@/lib/events";
import type {
  ArtworkImage,
  ArtworkMediaType,
  ExhibitionEvent,
} from "@/types/database";

export type DateGroupKey = "Hôm nay" | "Hôm qua" | "Tuần trước";

export type ArtworkAspect =
  | "square"
  | "portrait"
  | "tall"
  | "landscape"
  | "wide"
  | "compact";

export interface GalleryArtwork {
  project?: PublicProject | null;
  departmentId?: string | null;
  departmentName?: string | null;
  themeIds?: string[];
  id: string;
  title: string;
  slug: string;
  description: string;
  studentName: string;
  authorGroup?: string;
  studentClass: string;
  category: string;
  album: string;
  location: string;
  displayLocation?: string | null;
  imageUrl: string;
  thumbUrl?: string;
  year: string;
  dateGroup: DateGroupKey;
  dateLabel: string;
  votesCount: number;
  viewsCount: number;
  featuredLabel?: string;
  glowColor: string;
  aspect: ArtworkAspect;
  mediaType?: ArtworkMediaType;
  youtubeUrl?: string | null;
  youtubeVideoId?: string | null;
  youtubeDurationSec?: number | null;
  eventId?: string | null;
  eventCode?: string | null;
  eventName?: string | null;
  eventStartsAt?: string | null;
  eventEndsAt?: string | null;
  qrToken?: string | null;
  exhibitCode?: string | null;
  isRealDbRecord?: boolean;
  images?: Array<{ imageUrl: string; thumbUrl: string; title?: string | null; caption?: string | null }>;
}

export const CURATED_ARTWORKS: GalleryArtwork[] = [
  // Column 1 pair: Square (1:1) -> Tall portrait (3:4)
  {
    id: "art-1",
    title: "HI-FI Chromatic Resonance",
    slug: "hi-fi-chromatic-resonance",
    description:
      "Áp phích triển lãm âm thanh ứng dụng chuyển sắc nhiệt quang giữa cam san hô và xanh dương sâu, kết hợp kiểu chữ hình học đậm.",
    studentName: "Nguyễn Minh Khôi",
    studentClass: "ĐH22-A1",
    category: "Poster & Typography",
    album: "Chuyển sắc & Ánh sáng",
    location: "Sảnh trưng bày A",
    imageUrl: "/images/login-posters/poster-3.webp",
    year: "2026",
    dateGroup: "Hôm nay",
    dateLabel: "Hôm nay",
    votesCount: 0,
    viewsCount: 1420,
    featuredLabel: "Hôm nay",
    glowColor: "rgba(251, 146, 60, 0.42)",
    aspect: "square",
  },
  {
    id: "art-6",
    title: "Chân dung Ánh sáng Lạnh",
    slug: "chan-dung-anh-sang-lanh",
    description:
      "Chuỗi ảnh chân dung biên tập khai thác ánh sáng biên màu ngọc lam và sắc độ tối giản trong không gian studio.",
    studentName: "Đặng Quốc Bảo",
    studentClass: "ĐH22-B1",
    category: "Nhiếp ảnh Nghệ thuật",
    album: "Chuyển sắc & Ánh sáng",
    location: "Phòng triển lãm B2",
    imageUrl: "/images/login-posters/poster-1.webp",
    year: "2026",
    dateGroup: "Hôm qua",
    dateLabel: "11 Thg 4, 2026",
    votesCount: 0,
    viewsCount: 1290,
    featuredLabel: "11 Thg 4, 2026",
    glowColor: "rgba(56, 189, 248, 0.36)",
    aspect: "tall",
  },
  // Column 2 pair: Editorial portrait (4:5) -> Portrait (4:5)
  {
    id: "art-2",
    title: "Form & Drape — Điêu khắc Vải",
    slug: "form-and-drape",
    description:
      "Thiết kế áp phích triển lãm thời trang cấu trúc với tương phản xanh cobalt nổi bật trên nền trắng tinh giản.",
    studentName: "Trần Thảo Vy",
    studentClass: "ĐH22-B2",
    category: "Thiết kế Biên tập",
    album: "Thời trang & Không gian",
    location: "Phòng triển lãm B2",
    imageUrl: "/images/login-posters/poster-8.webp",
    year: "2026",
    dateGroup: "Hôm nay",
    dateLabel: "Hôm nay",
    votesCount: 0,
    viewsCount: 1890,
    glowColor: "rgba(37, 99, 235, 0.36)",
    aspect: "portrait",
  },
  {
    id: "art-9",
    title: "Nghiên cứu Ánh sáng Bê tông",
    slug: "nghien-cuu-anh-sang-be-tong",
    description:
      "Ghi nhận giao thoa giữa ánh sáng tự nhiên xuyên giếng trời và đường hắt đèn ấm trong không gian kiến trúc tối giản.",
    studentName: "Ngô Khánh Linh",
    studentClass: "ĐH23-A2",
    category: "Nhiếp ảnh Nghệ thuật",
    album: "Thời trang & Không gian",
    location: "Khu trưng bày ngoài trời",
    imageUrl: "/images/login-posters/poster-10.webp",
    year: "2026",
    dateGroup: "Hôm nay",
    dateLabel: "Hôm nay",
    votesCount: 0,
    viewsCount: 1580,
    featuredLabel: "08 Thg 4, 2026",
    glowColor: "rgba(168, 85, 247, 0.36)",
    aspect: "portrait",
  },
  // Column 3 pair: Tall poster (3:4) -> Wide landscape (3:2)
  {
    id: "art-4",
    title: "Form & Noise — In Risograph",
    slug: "form-and-noise-riso",
    description:
      "Tác phẩm đồ họa in lưới Risograph hai màu đỏ thẫm và đen than, mô phỏng nhịp điệu thị giác của tiếng ồn đô thị.",
    studentName: "Phạm Gia Hân",
    studentClass: "ĐH22-A2",
    category: "In ấn & Nghệ thuật",
    album: "Nghệ thuật In ấn",
    location: "Studio Đồ họa C1",
    imageUrl: "/images/login-posters/poster-4.webp",
    year: "2026",
    dateGroup: "Hôm nay",
    dateLabel: "Hôm nay",
    votesCount: 0,
    viewsCount: 2040,
    glowColor: "rgba(225, 29, 72, 0.36)",
    aspect: "tall",
  },
  {
    id: "art-7",
    title: "Monolith Coupe — Kiểu dáng Công nghiệp",
    slug: "monolith-coupe",
    description:
      "Nhiếp ảnh tạo dáng công nghiệp đặt mẫu xe cổ điển trước mảng bê tông trần Brutalist để nhấn mạnh đường nét ngang.",
    studentName: "Bùi Tuấn Kiệt",
    studentClass: "ĐH21-A1",
    category: "Nhiếp ảnh Nghệ thuật",
    album: "Thời trang & Không gian",
    location: "Khu trưng bày ngoài trời",
    imageUrl: "/images/login-posters/poster-5.webp",
    year: "2026",
    dateGroup: "Hôm qua",
    dateLabel: "09 Thg 4, 2026",
    votesCount: 0,
    viewsCount: 1510,
    featuredLabel: "09 Thg 4, 2026",
    glowColor: "rgba(45, 212, 191, 0.36)",
    aspect: "wide",
  },
  // Column 4 pair: Landscape (4:3) -> Tall editorial book (3:4)
  {
    id: "art-10",
    title: "Italic Serif Specimen — K",
    slug: "italic-serif-specimen-k",
    description:
      "Tờ mẫu giới thiệu bộ chữ có chân nghiêng thiết kế riêng cho tạp chí nghệ thuật đương đại với độ tương phản nét mảnh cao.",
    studentName: "Trịnh Phương Anh",
    studentClass: "ĐH22-B2",
    category: "Poster & Typography",
    album: "Typography Thực nghiệm",
    location: "Phòng triển lãm B2",
    imageUrl: "/images/login-posters/poster-6.webp",
    year: "2026",
    dateGroup: "Hôm nay",
    dateLabel: "Hôm nay",
    votesCount: 0,
    viewsCount: 1090,
    glowColor: "rgba(113, 113, 122, 0.28)",
    aspect: "landscape",
  },
  {
    id: "art-8",
    title: "Form 04 — Catalog Triển lãm",
    slug: "form-04-catalog",
    description:
      "Thiết kế ấn phẩm bìa vải lanh ép nhũ trắng cho tuyển tập đồ án tốt nghiệp khóa 04 ngành Thiết kế Đồ họa.",
    studentName: "Hoàng Ngọc Diệp",
    studentClass: "ĐH22-A1",
    category: "Thiết kế Biên tập",
    album: "Nghệ thuật In ấn",
    location: "Sảnh trưng bày A",
    imageUrl: "/images/login-posters/poster-9.webp",
    year: "2026",
    dateGroup: "Hôm nay",
    dateLabel: "Hôm nay",
    votesCount: 0,
    viewsCount: 1760,
    glowColor: "rgba(120, 113, 108, 0.34)",
    aspect: "tall",
  },
  // Column 5 pair: Compact (5:4) -> Tall kinetic poster (3:4)
  {
    id: "art-3",
    title: "Swiss Grid Q — Tỉ lệ Vàng",
    slug: "swiss-grid-q",
    description:
      "Nghiên cứu kiểu chữ phong cách Thụy Sĩ Quốc tế, khai thác hình khối chữ Q trên sắc vàng ochre cổ điển.",
    studentName: "Lê Hoàng Nam",
    studentClass: "ĐH23-A1",
    category: "Poster & Typography",
    album: "Typography Thực nghiệm",
    location: "Sảnh trưng bày A",
    imageUrl: "/images/login-posters/poster-2.webp",
    year: "2026",
    dateGroup: "Hôm qua",
    dateLabel: "10 Thg 4, 2026",
    votesCount: 0,
    viewsCount: 1150,
    featuredLabel: "10 Thg 4, 2026",
    glowColor: "rgba(234, 179, 8, 0.40)",
    aspect: "compact",
  },
  {
    id: "art-5",
    title: "Cobalt Kinetic Type",
    slug: "cobalt-kinetic-type",
    description:
      "Thử nghiệm nén kéo con chữ theo trục đứng kết hợp hiệu ứng nhiễu hạt bán sắc trên khung viền xanh cobalt rực rỡ.",
    studentName: "Võ Đức Anh",
    studentClass: "ĐH23-B1",
    category: "Poster & Typography",
    album: "Typography Thực nghiệm",
    location: "Studio Đồ họa C1",
    imageUrl: "/images/login-posters/poster-7.webp",
    year: "2026",
    dateGroup: "Hôm nay",
    dateLabel: "Hôm nay",
    votesCount: 0,
    viewsCount: 1630,
    glowColor: "rgba(59, 130, 246, 0.40)",
    aspect: "tall",
  },
];

export interface DbArtworkRow {
  project: Project | null;
  departments: {name:string} | {name:string}[] | null;
  department_id: string | null;
  theme_ids: string[];
  id: string;
  title: string;
  slug: string;
  concept_description: string | null;
  author_name: string;
  student_id: string | null;
  class_name: string | null;
  cover_image_url: string;
  cover_thumb_url: string;
  media_type: ArtworkMediaType | null;
  youtube_url: string | null;
  youtube_video_id: string | null;
  youtube_duration_sec: number | null;
  event_id: string | null;
  exhibit_code: string | null;
  exhibit_location_note: string | null;
  qr_token: string | null;
  vote_count: number | null;
  created_at: string;
  courses: { name: string } | { name: string }[] | null;
  events:
    | {
        id: string;
        code: string;
        name: string;
        is_published: boolean;
        voting_starts_at: string;
        voting_ends_at: string;
        starts_at: string;
        ends_at: string;
      }
    | Array<{
        id: string;
        code: string;
        name: string;
        is_published: boolean;
        voting_starts_at: string;
        voting_ends_at: string;
        starts_at: string;
        ends_at: string;
      }>
    | null;
}

const DEFAULT_GLOWS = [
  "rgba(234, 88, 12, 0.40)",
  "rgba(37, 99, 235, 0.38)",
  "rgba(202, 138, 4, 0.40)",
  "rgba(225, 29, 72, 0.38)",
  "rgba(15, 118, 110, 0.38)",
];

const DEFAULT_ASPECTS: ArtworkAspect[] = [
  "square",
  "tall",
  "portrait",
  "portrait",
  "tall",
  "wide",
  "landscape",
  "tall",
  "compact",
  "tall",
];

/**
 * Tải danh sách tác phẩm từ Supabase (nếu có dữ liệu đã xuất bản),
 * tự động fallback sang bộ sưu tập triển lãm mẫu khi DB chưa có dữ liệu.
 */
export async function getHomeGalleryArtworks(): Promise<GalleryArtwork[]> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return CURATED_ARTWORKS;
  }

  try {
    const supabase = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();
    // A global limit drops older events from their own rankings.
    const fetched: DbArtworkRow[] = [];
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase
        .from("artworks")
        .select(
          "id, department_id, project, departments(name), theme_ids, title, slug, concept_description, author_name, student_id, class_name, cover_image_url, cover_thumb_url, media_type, youtube_url, youtube_video_id, youtube_duration_sec, event_id, exhibit_code, exhibit_location_note, qr_token, vote_count, created_at, courses(name), events(id, code, name, starts_at, ends_at, is_published, voting_starts_at, voting_ends_at)"
        )
        .eq("status", "PUBLISHED")
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (error || !data) return CURATED_ARTWORKS;
      fetched.push(...(data as unknown as DbArtworkRow[]));
      if (data.length < pageSize) break;
    }
    if (!fetched.length) return CURATED_ARTWORKS;
    const now = Date.now();
    const rows = fetched.filter(row => {
      const event = Array.isArray(row.events) ? row.events[0] : row.events;
      return !row.event_id || isOnDisplay(event, now);
    });

    const imagesByArtwork = new Map<string, ArtworkImage[]>();
    try {
      // Keep the PostgREST URL and the number of images per request bounded.
      for (let i = 0; i < rows.length; i += 100) {
        const batch = await fetchImagesForArtworks(rows.slice(i, i + 100).map(row => row.id));
        for (const [id, images] of batch) imagesByArtwork.set(id, images);
      }
    } catch (imageError) {
      console.error("[artwork_images]", imageError);
    }
    const authorGroups = publicAuthorGroups(rows);
    return rows.map((row, index) => galleryCard(row, index, imagesByArtwork.get(row.id), authorGroups.get(row.id), now));
  } catch {
    return CURATED_ARTWORKS;
  }
}

export function galleryCard(
  row: DbArtworkRow,
  index: number,
  images: ArtworkImage[] = [],
  authorGroup?: string,
  now = Date.now(),
): GalleryArtwork {
  const oneDayMs = 24 * 60 * 60 * 1000;

  const createdDate = new Date(row.created_at);
  const diffMs = Math.max(0, now - createdDate.getTime());
  const dateGroup: DateGroupKey =
    diffMs < oneDayMs ? "Hôm nay" : diffMs < oneDayMs * 2 ? "Hôm qua" : "Tuần trước";

  const formattedDate =
    dateGroup === "Hôm nay"
      ? "Hôm nay"
      : `${String(createdDate.getDate()).padStart(2, "0")} Thg ${createdDate.getMonth() + 1}, ${createdDate.getFullYear()}`;

  const project = publicProject(row.project);
  const department = Array.isArray(row.departments) ? row.departments[0] : row.departments;
  const departmentName = department?.name?.trim() || null;
  const courseName = Array.isArray(row.courses) ? row.courses[0]?.name : row.courses?.name;

  const eventObj = Array.isArray(row.events) ? (row.events[0] ?? null) : (row.events ?? null);

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    project,
    departmentId: row.department_id,
    departmentName,
    themeIds: row.theme_ids,
    description: row.concept_description || "Tác phẩm tham gia triển lãm sinh viên TDC.",
    studentName: row.author_name,
    authorGroup,
    studentClass: row.class_name?.trim() ?? "",
    category: departmentName || courseName || "Triển lãm sinh viên",
    album: eventObj?.name || courseName || "Bộ sưu tập 2026",
    displayLocation: row.exhibit_location_note,
    location:
      row.exhibit_location_note ||
      (project ? "Triển lãm trực tuyến" : index % 2 === 0 ? "Sảnh trưng bày A" : "Phòng triển lãm B2"),
    imageUrl: row.cover_image_url,
    thumbUrl: row.cover_thumb_url?.trim() || undefined,
    year: String(createdDate.getFullYear()),
    dateGroup,
    dateLabel: formattedDate,
    votesCount: row.vote_count ?? 0,
    viewsCount: 0,
    featuredLabel: index < 5 ? formattedDate : undefined,
    glowColor: DEFAULT_GLOWS[index % DEFAULT_GLOWS.length],
    aspect: project
      ? project.kind === "APP"
        ? "portrait"
        : "wide"
      : DEFAULT_ASPECTS[index % DEFAULT_ASPECTS.length],
    mediaType: row.media_type === "VIDEO" ? "VIDEO" : "IMAGE",
    youtubeUrl: row.youtube_url,
    youtubeVideoId: row.youtube_video_id,
    youtubeDurationSec: row.youtube_duration_sec,
    eventId: row.event_id,
    eventCode: eventObj?.code ?? null,
    eventName: eventObj?.name ?? null,
    eventStartsAt: eventObj?.voting_starts_at ?? null,
    eventEndsAt: eventObj?.voting_ends_at ?? null,
    qrToken: row.qr_token,
    exhibitCode: row.exhibit_code,
    isRealDbRecord: true,
    images: images.map((image) => ({
      imageUrl: image.image_url,
      thumbUrl: image.thumb_url,
      title: image.title,
      caption: image.caption,
    })),
  };
}

export async function getPublicArtworkBySlug(slug: string): Promise<{
  artwork: GalleryArtwork | null;
  related: GalleryArtwork[];
  rankedArtworks: GalleryArtwork[];
}> {
  const cleanSlug = decodeURIComponent(slug || "").trim();
  if (!cleanSlug) {
    return {
      artwork: null,
      related: [],
      rankedArtworks: [],
    };
  }

  const allArtworks = await getHomeGalleryArtworks();
  const matched =
    allArtworks.find(
      (item) => item.slug === cleanSlug || item.id === cleanSlug
    ) ?? null;

  if (!matched) {
    return {
      artwork: null,
      related: [],
      rankedArtworks: [],
    };
  }

  const sameEvent = allArtworks.filter(
    (item) =>
      item.id !== matched.id &&
      matched.eventId &&
      item.eventId === matched.eventId
  );
  const others = allArtworks.filter(
    (item) =>
      item.id !== matched.id &&
      (!matched.eventId || item.eventId !== matched.eventId)
  );
  const related = [...sameEvent, ...others].slice(0, 4);

  // Keep the full event pool in gallery order so a vote can move a work across the Top 10 boundary.
  const rankedArtworks = matched.eventId
    ? allArtworks.filter(item => item.eventId === matched.eventId)
    : allArtworks;

  return { artwork: matched, related, rankedArtworks };
}

export async function publishedEventRows(): Promise<ExhibitionEvent[]> {
  const supabase = process.env.SUPABASE_SERVICE_ROLE_KEY
    ? createSupabaseAdminClient()
    : await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("events")
    .select(EVENT_SELECT).eq("is_published", true)
    .order("starts_at", { ascending: false });
  if (error || !data) throw new Error("Không tải được danh sách sự kiện.");
  return data as ExhibitionEvent[];
}

export async function getPublicExhibitionEvents(): Promise<ExhibitionEvent[]> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return [];
  }

  try {
    const data = await publishedEventRows();
    const now = Date.now();
    return data.map(event => publicEventAt(event, now));
  } catch {
    return [];
  }
}
