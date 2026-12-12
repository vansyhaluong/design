import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  removeArtworkStorageFiles,
  uploadArtworkImageToStorage,
} from "@/lib/admin-artworks";
import {
  MAX_COLLECTION_IMAGES,
  MAX_COLLECTION_TOTAL_BYTES,
} from "@/lib/artwork-collection-limits";
import type { ArtworkImage } from "@/types/database";

interface ArtworkImageRow {
  id: string;
  artwork_id: string;
  image_url: string;
  thumb_url: string;
  storage_path: string | null;
  sort_order: number;
}

export interface StoredCollectionImage {
  image_url: string;
  thumb_url: string;
  storage_path: string | null;
}

export type ImagePlanItem =
  | { kind: "existing"; id: string }
  | { kind: "cover" }
  | { kind: "new"; key: string };

const KEY_RE = /^[a-zA-Z0-9_-]{1,40}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function mapRow(row: ArtworkImageRow): ArtworkImage {
  return {
    id: row.id,
    image_url: row.image_url,
    thumb_url: row.thumb_url,
    storage_path: row.storage_path,
    sort_order: row.sort_order,
  };
}

export function friendlyImageTableError(message: string): string {
  if (/artwork_images|schema cache|does not exist/i.test(message)) {
    return "Chưa có bảng bộ sưu tập trên Supabase. Hãy chạy file supabase/migrations/20261210_artwork_images.sql.";
  }
  return message;
}

export async function fetchImagesForArtworks(
  artworkIds: string[]
): Promise<Map<string, ArtworkImage[]>> {
  const map = new Map<string, ArtworkImage[]>();
  if (artworkIds.length === 0 || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return map;
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("artwork_images")
    .select("id, artwork_id, image_url, thumb_url, storage_path, sort_order")
    .in("artwork_id", artworkIds)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("[artwork_images]", error.message);
    return map;
  }

  for (const row of (data ?? []) as ArtworkImageRow[]) {
    const list = map.get(row.artwork_id) ?? [];
    list.push(mapRow(row));
    map.set(row.artwork_id, list);
  }
  return map;
}

export function attachArtworkImages<T extends { id: string }>(
  artworks: T[],
  imagesByArtwork: Map<string, ArtworkImage[]>
): Array<T & { images: ArtworkImage[] }> {
  return artworks.map((artwork) => ({
    ...artwork,
    images: imagesByArtwork.get(artwork.id) ?? [],
  }));
}

export function readImagePlan(formData: FormData): ImagePlanItem[] | null {
  const raw = String(formData.get("image_plan") ?? "").trim();
  if (!raw) {
    const single = formData.get("image");
    if (single instanceof File && single.size > 0) {
      return [{ kind: "new", key: "legacy" }];
    }
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Danh sách ảnh bộ sưu tập không hợp lệ.");
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("Bộ sưu tập cần ít nhất một ảnh.");
  }
  if (parsed.length > MAX_COLLECTION_IMAGES) {
    throw new Error(
      `Một bộ sưu tập tối đa ${MAX_COLLECTION_IMAGES} ảnh.`
    );
  }

  let coverCount = 0;
  const seenIds = new Set<string>();
  return parsed.map((item) => {
    if (!item || typeof item !== "object") {
      throw new Error("Danh sách ảnh bộ sưu tập không hợp lệ.");
    }
    const kind = (item as { kind?: string }).kind;
    if (kind === "cover") {
      coverCount += 1;
      if (coverCount > 1) {
        throw new Error("Ảnh bìa hiện tại bị gửi trùng.");
      }
      return { kind: "cover" };
    }
    if (kind === "existing") {
      const id = String((item as { id?: string }).id ?? "");
      if (!UUID_RE.test(id)) {
        throw new Error("Ảnh đã lưu không hợp lệ.");
      }
      if (seenIds.has(id)) {
        throw new Error("Một ảnh bị lặp trong bộ sưu tập.");
      }
      seenIds.add(id);
      return { kind: "existing", id };
    }
    if (kind === "new") {
      const key = String((item as { key?: string }).key ?? "");
      if (!KEY_RE.test(key)) {
        throw new Error("Ảnh mới không hợp lệ.");
      }
      return { kind: "new", key };
    }
    throw new Error("Danh sách ảnh bộ sưu tập không hợp lệ.");
  });
}

function fileForPlanItem(formData: FormData, key: string): File {
  const field = key === "legacy" ? "image" : `image_file_${key}`;
  const named = formData.get(field);
  if (!(named instanceof File) || named.size === 0) {
    throw new Error("Thiếu tệp ảnh trong bộ sưu tập.");
  }
  return named;
}

export async function materializeImagePlan(
  formData: FormData,
  plan: ImagePlanItem[],
  existing: ArtworkImage[],
  coverFallback: StoredCollectionImage | null,
  title: string
): Promise<StoredCollectionImage[]> {
  const existingById = new Map(existing.map((img) => [img.id, img]));
  let totalNewBytes = 0;
  for (const item of plan) {
    if (item.kind === "new") {
      totalNewBytes += fileForPlanItem(formData, item.key).size;
    }
  }
  if (totalNewBytes > MAX_COLLECTION_TOTAL_BYTES) {
    throw new Error("Tổng dung lượng bộ sưu tập tối đa là 60MB.");
  }

  const uploaded: StoredCollectionImage[] = [];
  const freshPaths: string[] = [];
  try {
    for (const item of plan) {
      if (item.kind === "existing") {
        const found = existingById.get(item.id);
        if (!found) {
          throw new Error("Một ảnh trong bộ sưu tập không còn tồn tại.");
        }
        uploaded.push({
          image_url: found.image_url,
          thumb_url: found.thumb_url,
          storage_path: found.storage_path,
        });
        continue;
      }
      if (item.kind === "cover") {
        if (!coverFallback?.image_url) {
          throw new Error("Không tìm thấy ảnh bìa hiện tại để giữ lại.");
        }
        uploaded.push(coverFallback);
        continue;
      }
      const stored = await uploadArtworkImageToStorage(
        fileForPlanItem(formData, item.key),
        title
      );
      uploaded.push({
        image_url: stored.coverImageUrl,
        thumb_url: stored.coverThumbUrl,
        storage_path: stored.coverStoragePath,
      });
      freshPaths.push(stored.coverStoragePath);
    }
  } catch (error) {
    await Promise.all(freshPaths.map((path) => removeArtworkStorageFiles(path)));
    throw error;
  }

  return uploaded;
}

export function coverFromImages(images: StoredCollectionImage[]): {
  cover_image_url: string;
  cover_thumb_url: string;
  cover_storage_path: string | null;
} {
  const first = images[0];
  if (!first) {
    throw new Error("Bộ sưu tập cần ít nhất một ảnh.");
  }
  return {
    cover_image_url: first.image_url,
    cover_thumb_url: first.thumb_url,
    cover_storage_path: first.storage_path,
  };
}

export async function saveArtworkImageRows(
  artworkId: string,
  images: StoredCollectionImage[]
): Promise<ArtworkImage[]> {
  if (images.length === 0) {
    throw new Error("Bộ sưu tập cần ít nhất một ảnh.");
  }

  const admin = createSupabaseAdminClient();
  const { data: previous, error: prevErr } = await admin
    .from("artwork_images")
    .select("id, artwork_id, image_url, thumb_url, storage_path, sort_order")
    .eq("artwork_id", artworkId);

  if (prevErr) {
    throw new Error(friendlyImageTableError(prevErr.message));
  }

  const previousRows = (previous ?? []) as ArtworkImageRow[];
  const previousPaths = new Set(
    previousRows
      .map((row) => row.storage_path)
      .filter((path): path is string => Boolean(path))
  );

  const { data: inserted, error: insertErr } = await admin
    .from("artwork_images")
    .insert(
      images.map((img, index) => ({
        artwork_id: artworkId,
        image_url: img.image_url,
        thumb_url: img.thumb_url,
        storage_path: img.storage_path,
        sort_order: index,
      }))
    )
    .select("id, artwork_id, image_url, thumb_url, storage_path, sort_order");

  if (insertErr || !inserted) {
    const freshPaths = images
      .map((img) => img.storage_path)
      .filter(
        (path): path is string =>
          typeof path === "string" && !previousPaths.has(path)
      );
    await Promise.all(freshPaths.map((path) => removeArtworkStorageFiles(path)));
    throw new Error(
      friendlyImageTableError(insertErr?.message || "Không lưu được bộ sưu tập.")
    );
  }

  const insertedRows = inserted as ArtworkImageRow[];
  if (previousRows.length > 0) {
    const { error: deleteErr } = await admin
      .from("artwork_images")
      .delete()
      .in(
        "id",
        previousRows.map((row) => row.id)
      );
    if (deleteErr) {
      await admin
        .from("artwork_images")
        .delete()
        .in(
          "id",
          insertedRows.map((row) => row.id)
        );
      const freshPaths = images
        .map((img) => img.storage_path)
        .filter(
          (path): path is string =>
            typeof path === "string" && !previousPaths.has(path)
        );
      await Promise.all(
        freshPaths.map((path) => removeArtworkStorageFiles(path))
      );
      throw new Error(friendlyImageTableError(deleteErr.message));
    }
  }

  const keepPaths = new Set(
    images
      .map((img) => img.storage_path)
      .filter((path): path is string => Boolean(path))
  );
  const stalePaths = [...previousPaths].filter((path) => !keepPaths.has(path));
  await Promise.all(stalePaths.map((path) => removeArtworkStorageFiles(path)));

  return insertedRows
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(mapRow);
}

export async function clearArtworkImages(artworkId: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("artwork_images")
    .select("storage_path")
    .eq("artwork_id", artworkId);

  if (error) {
    console.error("[artwork_images]", error.message);
    return;
  }

  const { error: deleteErr } = await admin
    .from("artwork_images")
    .delete()
    .eq("artwork_id", artworkId);
  if (deleteErr) {
    console.error("[artwork_images]", deleteErr.message);
  }

  const paths = ((data ?? []) as { storage_path: string | null }[])
    .map((row) => row.storage_path)
    .filter((path): path is string => Boolean(path));
  await Promise.all(paths.map((path) => removeArtworkStorageFiles(path)));
}
