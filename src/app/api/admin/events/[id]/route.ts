import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { enrichEventWithPhase } from "@/lib/events";
import type { ExhibitionEvent } from "@/types/database";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới được chỉnh sửa sự kiện." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã định danh sự kiện." }, { status: 400 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const code = String(body.code ?? "")
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "-");
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim() || null;
    const startsAtRaw = String(body.starts_at ?? "").trim();
    const endsAtRaw = String(body.ends_at ?? "").trim();

    if (!code || !name) {
      return NextResponse.json(
        { error: "Mã sự kiện và tên sự kiện không được để trống." },
        { status: 400 }
      );
    }

    const startDate = new Date(startsAtRaw);
    const endDate = new Date(endsAtRaw);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return NextResponse.json(
        { error: "Thời gian bắt đầu hoặc kết thúc không hợp lệ." },
        { status: 400 }
      );
    }
    if (endDate.getTime() <= startDate.getTime()) {
      return NextResponse.json(
        { error: "Thời gian kết thúc phải sau thời gian bắt đầu." },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("events")
      .update({
        code,
        name,
        description,
        starts_at: startDate.toISOString(),
        ends_at: endDate.toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select(
        "id, code, name, description, starts_at, ends_at, created_by, created_at, updated_at"
      )
      .single();

    if (error || !data) {
      const msg =
        error?.code === "23505"
          ? `Mã sự kiện "${code}" đã được dùng bởi sự kiện khác.`
          : error?.message || "Cập nhật sự kiện thất bại.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    revalidatePath("/");
    revalidatePath("/ranking");
    revalidatePath("/admin");
    revalidatePath("/my-artworks");

    return NextResponse.json({
      event: enrichEventWithPhase(data as ExhibitionEvent),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi cập nhật sự kiện." },
      { status: 500 }
    );
  }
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
    const { error } = await admin.from("events").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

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
