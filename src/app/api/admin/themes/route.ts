import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { themeKey, themeName } from "@/lib/themes";
import { listThemes } from "@/lib/theme-server";
import { ARTWORKS_BUCKET, removeArtworkStorageFiles, uploadArtworkImageToStorage } from "@/lib/admin-artworks";

function check(error: {code: string; message: string} | null) {
  if (!error) return;
  if (error.code === "23505") throw new Error("Tên chủ đề đã tồn tại. Hãy chọn chủ đề có sẵn hoặc đổi tên.");
  throw new Error(error.code === "P0001" ? error.message : "Không thể lưu chủ đề. Hãy tải lại và thử lại.");
}

export async function POST(request: Request) {
  try { await requireAdmin({throwError:true}); }
  catch { return NextResponse.json({error:"Chỉ quản trị viên được quản lý chủ đề."},{status:403}); }

  const admin = createSupabaseAdminClient();
  const uploads: string[] = [];
  try {
    const form = await request.formData();
    const action = form.get("action");
    const id = String(form.get("id") ?? "");
    const target = String(form.get("target") ?? "");
    const themes = await listThemes(true);
    const current = themes.find(t=>t.id === id);
    if (action === "resolve") {
      const name = target ? null : themeName(form.get("name"));
      const {error} = await admin.rpc("resolve_exhibition_theme", {
        art_id:id, expected: String(form.get("expected") ?? ""), target_id:target || null,
        new_name:name, new_slug:name ? themeKey(name) : null,
      });
      check(error);
    } else {
      if (!current && (id || action !== "save")) throw new Error("Chủ đề không tồn tại.");
      let retained = current?.covers ?? [];
      if (action === "merge") {
        const {error} = await admin.rpc("merge_exhibition_themes",{source_id:id,target_id:target});
        check(error);
        retained = [];
      } else if (action === "toggle") {
        const {error} = await admin.from("exhibition_themes").update({active:form.get("active")==="true"})
          .eq("id",id).select("id").single();
        check(error);
      } else if (action === "save") {
        const name = themeName(form.get("name"));
        const description = String(form.get("description") ?? "").trim();
        const sort_order = Number(form.get("sort_order"));
        if (!Number.isInteger(sort_order) || sort_order < 0 || sort_order > 1000000 || description.length > 1000)
          throw new Error("Thứ tự cần là số nguyên từ 0 đến 1.000.000 và mô tả tối đa 1.000 ký tự.");
        const images = form.getAll("cover");
        if (images.length > 3) throw new Error("Chỉ chọn tối đa 3 ảnh.");
        const covers: string[] = [];
        for (const image of images) {
          if (typeof image === "string") {
            if (!current?.covers.includes(image)) {
              const {data} = await admin.from("artworks").select("id").eq("status","PUBLISHED").eq("id",image).maybeSingle();
              if (!data) throw new Error("Ảnh thư viện không còn khả dụng.");
            }
            if (!covers.includes(image)) covers.push(image);
          } else {
            const file = await uploadArtworkImageToStorage(image, "theme-"+crypto.randomUUID());
            uploads.push(file.coverStoragePath);
            covers.push(file.coverImageUrl);
          }
        }
        const payload = {name,slug:themeKey(name),description,active:form.get("active")==="true",sort_order,covers};
        const table = admin.from("exhibition_themes");
        const {error} = await (id ? table.update(payload).eq("id",id) : table.insert(payload)).select("id").single();
        check(error);
        uploads.length = 0;
        retained = covers;
      } else throw new Error("Thao tác không hợp lệ.");
      const prefix = admin.storage.from(ARTWORKS_BUCKET).getPublicUrl("uploads/").data.publicUrl;
      for (const url of current?.covers ?? []) {
        if (!retained.includes(url) && url.startsWith(prefix) && /^\d+-theme-[\da-f-]+\/cover\.webp$/.test(url.slice(prefix.length)))
          await removeArtworkStorageFiles("uploads/"+url.slice(prefix.length));
      }
    }
    for (const path of ["/","/admin","/my-artworks"]) revalidatePath(path);
    return NextResponse.json({ok:true});
  } catch (error) {
    await Promise.all(uploads.map(removeArtworkStorageFiles));
    return NextResponse.json({error:error instanceof Error ? error.message : "Lỗi quản lý chủ đề."},{status:400});
  }
}
