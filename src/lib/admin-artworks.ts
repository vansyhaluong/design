import sharp from "sharp";
import { MAX_IMAGE_BYTES, MAX_IMAGE_MB } from "@/lib/artwork-collection-limits";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { REVIEW_HISTORY_SELECT, reviewHistory } from "@/lib/artwork-mapper";

// Read after the write so the AFTER triggers' new records are visible.
export async function loadReviewHistory(id: string) {
  const { data, error } = await createSupabaseAdminClient()
    .from("artworks")
    .select(REVIEW_HISTORY_SELECT)
    .eq("id", id)
    .single();
  if (error) {
    console.error("Could not load artwork history", error.code);
    return undefined;
  }
  return reviewHistory(data);
}

export const ARTWORKS_BUCKET = "artworks";
export { MAX_IMAGE_BYTES };
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

export function slugifyVietnamese(input: string): string {
  const normalized = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return normalized || "tac-pham";
}

export function buildUniqueSlug(title: string): string {
  const base = slugifyVietnamese(title);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}-${suffix}`;
}

export async function uploadArtworkImageToStorage(
  file: File,
  slugBase: string
): Promise<{
  coverImageUrl: string;
  coverThumbUrl: string;
  coverStoragePath: string;
}> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error("Chỉ hỗ trợ ảnh định dạng JPG, PNG, WebP hoặc AVIF.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`Dung lượng ảnh tối đa là ${MAX_IMAGE_MB}MB.`);
  }

  const inputBuffer = Buffer.from(await file.arrayBuffer());
  const folder = `uploads/${Date.now()}-${slugifyVietnamese(slugBase)}`;
  const coverPath = `${folder}/cover.webp`;
  const thumbPath = `${folder}/thumb.webp`;

  // Optimize main cover & fast thumbnail in parallel with sharp
  const [coverBuffer, thumbBuffer] = await Promise.all([
    sharp(inputBuffer)
      .rotate()
      .resize({ width: 1600, height: 2200, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer(),
    sharp(inputBuffer)
      .rotate()
      .resize({ width: 640, height: 880, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer(),
  ]);

  const admin = createSupabaseAdminClient();

  const [coverUpload, thumbUpload] = await Promise.all([
    admin.storage.from(ARTWORKS_BUCKET).upload(coverPath, coverBuffer, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: true,
    }),
    admin.storage.from(ARTWORKS_BUCKET).upload(thumbPath, thumbBuffer, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: true,
    }),
  ]);

  if (coverUpload.error) {
    throw new Error(`Tải ảnh thất bại: ${coverUpload.error.message}`);
  }
  if (thumbUpload.error) {
    await admin.storage.from(ARTWORKS_BUCKET).remove([coverPath]);
    throw new Error(`Tải ảnh thu nhỏ thất bại: ${thumbUpload.error.message}`);
  }

  const coverUrl = admin.storage.from(ARTWORKS_BUCKET).getPublicUrl(coverPath)
    .data.publicUrl;
  const thumbUrl = admin.storage.from(ARTWORKS_BUCKET).getPublicUrl(thumbPath)
    .data.publicUrl;

  return {
    coverImageUrl: coverUrl,
    coverThumbUrl: thumbUrl,
    coverStoragePath: coverPath,
  };
}

export async function removeArtworkStorageFiles(
  coverStoragePath?: string | null
): Promise<void> {
  if (!coverStoragePath) return;
  try {
    const admin = createSupabaseAdminClient();
    const pathsToRemove = [coverStoragePath];
    if (coverStoragePath.endsWith("/cover.webp")) {
      pathsToRemove.push(coverStoragePath.replace(/\/cover\.webp$/, "/thumb.webp"));
    }
    await admin.storage.from(ARTWORKS_BUCKET).remove(pathsToRemove);
  } catch {
    // Best-effort cleanup
  }
}

export async function resolveOrCreateCourseId(
  courseIdInput: string | null,
  courseNameInput: string | null
): Promise<string | null> {
  const admin = createSupabaseAdminClient();

  if (courseIdInput && /^[0-9a-f-]{36}$/i.test(courseIdInput)) {
    return courseIdInput;
  }

  const trimmedName = courseNameInput?.trim();
  if (!trimmedName) return null;

  const slug = slugifyVietnamese(trimmedName);

  const { data: existing } = await admin
    .from("courses")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (existing?.id) return existing.id;

  const { data: created, error } = await admin
    .from("courses")
    .insert({ name: trimmedName, slug, sort_order: 10 })
    .select("id")
    .single();

  if (error || !created) return null;
  return created.id;
}
