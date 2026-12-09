import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin, requireReviewer } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { enrichEventWithPhase } from "@/lib/events";
import type { ExhibitionEvent } from "@/types/database";

export async function GET() {
  try {
    await requireReviewer({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Không có quyền truy cập." },
      { status: 403 }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("events")
      .select(
        "id, code, name, description, starts_at, ends_at, created_by, created_at, updated_at"
      )
      .order("starts_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const events = ((data ?? []) as ExhibitionEvent[]).map(enrichEventWithPhase);
    return NextResponse.json({ events });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi tải danh sách sự kiện." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  let actor;
  try {
    actor = await requireAdmin({ throwError: true });
  } catch {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới được tạo sự kiện." },
      { status: 403 }
    );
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

    if (!code) {
      return NextResponse.json(
        { error: "Vui lòng nhập mã sự kiện (VD: TDC-2026-S1)." },
        { status: 400 }
      );
    }
    if (!name) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên sự kiện." },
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
      .insert({
        code,
        name,
        description,
        starts_at: startDate.toISOString(),
        ends_at: endDate.toISOString(),
        created_by: actor.id,
      })
      .select(
        "id, code, name, description, starts_at, ends_at, created_by, created_at, updated_at"
      )
      .single();

    if (error || !data) {
      const msg =
        error?.code === "23505"
          ? `Mã sự kiện "${code}" đã tồn tại. Vui lòng chọn mã khác.`
          : error?.message || "Không thể tạo sự kiện.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    revalidatePath("/");
    revalidatePath("/ranking");
    revalidatePath("/admin");
    revalidatePath("/my-artworks");

    return NextResponse.json(
      { event: enrichEventWithPhase(data as ExhibitionEvent) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi tạo sự kiện." },
      { status: 500 }
    );
  }
}
