import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { removeEventImage, saveEvent } from "@/lib/event-admin";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  return saveEvent(request, (await context.params).id);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới được xóa sự kiện." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã định danh sự kiện." }, { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.from("events").delete().eq("id", id).select("image_url").single();
    if (error?.code === "23503") return NextResponse.json({ error: "Không thể xóa sự kiện đã có tác phẩm hoặc lịch sử chốt số liệu." }, { status: 409 });
    if (error?.message === "AWARD_LOCKED") return NextResponse.json({ error: "Không thể xóa sự kiện đã công bố giải" }, { status: 409 });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidateTag("gallery-events", { expire: 0 });
    await removeEventImage(data?.image_url);
    revalidatePath("/");
    revalidatePath("/ranking");
    revalidatePath("/admin");
    revalidatePath("/my-artworks");

    return NextResponse.json({ deletedId: id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi xóa sự kiện." },
      { status: 500 }
    );
  }
}
