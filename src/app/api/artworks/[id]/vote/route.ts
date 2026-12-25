import { eventWriteError } from "@/lib/events";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getEventPhase } from "@/lib/events";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  let user;
  try {
    user = await requireUser({ throwError: true });
  } catch {
    return NextResponse.json(
      {
        error: "Vui lòng đăng nhập tài khoản Google để bình chọn tác phẩm.",
        code: "AUTH_REQUIRED",
      },
      { status: 401 }
    );
  }

  const { id: artworkId } = await context.params;
  if (!artworkId) {
    return NextResponse.json({ error: "Thiếu mã tác phẩm." }, { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();

    // Validate artwork exists, is PUBLISHED, and its event (if any) is currently ACTIVE
    const { data: artworkRow, error: artErr } = await admin
      .from("artworks")
      .select("id, status, vote_count, event_id, events(id, name, is_published, voting_starts_at, voting_ends_at)")
      .eq("id", artworkId)
      .maybeSingle();

    if (artErr || !artworkRow) {
      return NextResponse.json(
        {
          error:
            "Tác phẩm mẫu chưa được đồng bộ trong cơ sở dữ liệu — không thể lưu bình chọn.",
        },
        { status: 404 }
      );
    }

    if (artworkRow.status !== "PUBLISHED") {
      return NextResponse.json(
        { error: "Tác phẩm chưa được duyệt công khai." },
        { status: 400 }
      );
    }

    const eventObj = Array.isArray(artworkRow.events)
      ? artworkRow.events[0]
      : artworkRow.events;

    if (artworkRow.event_id && !eventObj?.is_published) {
      return NextResponse.json({error: "Sự kiện chưa công khai."},{status:409});
    }
    if (eventObj) {
      const phase = getEventPhase(eventObj.voting_starts_at, eventObj.voting_ends_at);
      if (phase === "UPCOMING") {
        return NextResponse.json(
          {
            error: `Sự kiện "${eventObj.name}" chưa mở bình chọn.`,
            code: "EVENT_UPCOMING",
          },
          { status: 400 }
        );
      }
      if (phase === "ENDED") {
        return NextResponse.json(
          {
            error: `Sự kiện "${eventObj.name}" đã kết thúc thời gian bình chọn.`,
            code: "EVENT_ENDED",
          },
          { status: 400 }
        );
      }
    }

    // Ensure profile exists for FK constraint
    await admin.from("profiles").upsert(
      {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        avatar_url: user.avatar_url,
        role: user.role,
      },
      { onConflict: "id", ignoreDuplicates: true }
    );

    const { data: existingVote } = await admin
      .from("votes")
      .select("id")
      .eq("user_id", user.id)
      .eq("artwork_id", artworkId)
      .maybeSingle();

    let isLiked = false;

    if (existingVote) {
      const { error: delErr } = await admin
        .from("votes")
        .delete()
        .eq("id", existingVote.id);
      if (delErr) {
        return NextResponse.json({ error: eventWriteError(delErr.message) }, { status: 500 });
      }
      isLiked = false;
    } else {
      const { error: insErr } = await admin.from("votes").insert({
        user_id: user.id,
        artwork_id: artworkId,
        vote_source: "ONLINE",
      });
      if (insErr) {
        return NextResponse.json({ error: eventWriteError(insErr.message) }, { status: 500 });
      }
      isLiked = true;
    }

    // Read accurate trigger-maintained vote_count
    const { data: updatedArt } = await admin
      .from("artworks")
      .select("vote_count")
      .eq("id", artworkId)
      .maybeSingle();

    const voteCount = updatedArt?.vote_count ?? artworkRow.vote_count ?? 0;

    revalidatePath("/");
    revalidatePath("/ranking");

    return NextResponse.json({
      artworkId,
      isLiked,
      voteCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi khi xử lý bình chọn." },
      { status: 500 }
    );
  }
}
