/** Một tác phẩm ảnh có thể là một tấm hoặc một bộ sưu tập. */
export const MAX_COLLECTION_IMAGES = 8;
export const MAX_IMAGE_MB = 15;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

/** Tổng dung lượng tệp gốc của một lần nộp, trước khi nén WebP. */
export const MAX_COLLECTION_TOTAL_MB = 60;
export const MAX_COLLECTION_TOTAL_BYTES = MAX_COLLECTION_TOTAL_MB * 1024 * 1024;

export interface ImageText { title?: string | null; caption?: string | null }

export type ImagePlanItem = ImageText & (
  | { kind: "existing"; id: string }
  | { kind: "cover" }
  | { kind: "new"; key: string });

const KEY_RE = /^[a-zA-Z0-9_-]{1,40}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readImagePlan(formData: FormData): ImagePlanItem[] | null {
  const mode = String(formData.get("media_type") ?? "IMAGE").toUpperCase();
  const plan = parseImagePlan(formData);
  if (mode === "PROJECT") {
    if (!plan?.length) throw new Error("Dự án cần ít nhất một ảnh giao diện.");
  } else if (mode === "COLLECTION") {
    if (!plan || plan.length < 2) throw new Error("Bộ sưu tập cần ít nhất 2 ảnh.");
  } else if (mode === "IMAGE") {
    if (plan?.length === 0) throw new Error("Vui lòng chọn ảnh tác phẩm.");
    if (plan && plan.length !== 1) throw new Error("Tác phẩm đơn chỉ nhận 1 ảnh.");
  } else throw new Error("Hình thức tác phẩm không hợp lệ.");
  return plan;
}

function imageText(value: unknown, limit: number) {
  if (value == null) return undefined;
  if (typeof value !== "string" || value.trim().length > limit)
    throw new Error("Tên ảnh tối đa 100 ký tự và chú thích tối đa 300 ký tự.");
  return value.trim() || null;
}

function parseImagePlan(formData: FormData): ImagePlanItem[] | null {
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
    throw new Error("Danh sách ảnh không hợp lệ.");
  }
  if (!Array.isArray(parsed)) {
    throw new Error("Danh sách ảnh không hợp lệ.");
  }
  if (parsed.length > MAX_COLLECTION_IMAGES) {
    throw new Error(
      `Mỗi bài nộp có tối đa ${MAX_COLLECTION_IMAGES} ảnh.`
    );
  }

  let coverCount = 0;
  const seenIds = new Set<string>();
  return parsed.map((item) => {
    if (!item || typeof item !== "object") {
      throw new Error("Danh sách ảnh không hợp lệ.");
    }
    const text = { title: imageText(item.title, 100), caption: imageText(item.caption, 300) };
    const kind = (item as { kind?: string }).kind;
    if (kind === "cover") {
      coverCount += 1;
      if (coverCount > 1) {
        throw new Error("Ảnh bìa hiện tại bị gửi trùng.");
      }
      return { ...text, kind: "cover" };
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
      return { ...text, kind: "existing", id };
    }
    if (kind === "new") {
      const key = String((item as { key?: string }).key ?? "");
      if (!KEY_RE.test(key) || seenIds.has("new:" + key)) {
        throw new Error("Ảnh mới không hợp lệ.");
      }
      seenIds.add("new:" + key);
      return { ...text, kind: "new", key };
    }
    throw new Error("Danh sách ảnh không hợp lệ.");
  });
}
