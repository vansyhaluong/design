import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { EVENT_SELECT, enrichEventWithPhase } from "@/lib/events";
import { defaultPrizes, finalize, parsePrizes, type Candidate } from "@/lib/awards";

type Context = { params: Promise<{ id: string }> };
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function awards(request: Request, context: Context) {
  const actor = await requireAdmin({ throwError: true }).catch(() => null);
  if (!actor) return fail("Chỉ quản trị viên được quản lý giải thưởng", 403);
  const { id } = await context.params;
  const db = createSupabaseAdminClient();
  const read = () => db.from("events").select(EVENT_SELECT).eq("id", id).maybeSingle();
  const { data: event, error } = await read();
  if (error) return fail("Không thể tải cơ cấu giải", 500);
  if (!event) return fail("Sự kiện không còn tồn tại", 404);

  const body = request.method === "POST" ? await request.json().catch(() => null) : null;
  const publish = body?.action === "publish";
  const ended = event.is_published && Date.now() >= Date.parse(event.voting_ends_at);
  const conflict = () => fail("Dữ liệu đã thay đổi, hãy đóng và mở lại bảng giải thưởng", 409);
  if (request.method === "POST") {
    if (!publish && body?.action !== "save") return fail("Thao tác không hợp lệ");
    if (event.report_standings) return fail("Hãy mở chốt trong tab Báo cáo trước khi thay đổi cơ cấu giải",409);
    if (event.award_results || body.revision !== event.award_revision) return conflict();
    if (publish && !ended) return fail("Chưa kết thúc bình chọn", 409);
  }
  let candidates: Candidate[] = [];
  if (ended && (publish || request.method === "GET")) {
    const response = await db.rpc("event_award_candidates", { target: id });
    if (response.error) return fail("Không tải được danh sách xét giải", 500);
    candidates = response.data;
  }
  if (request.method === "GET") {
    return NextResponse.json({ event: enrichEventWithPhase(event), candidates });
  }

  let config, outcome = null;
  try {
    config = parsePrizes(publish ? event.prizes ?? defaultPrizes : body.prizes);
    if (publish) {
      if (JSON.stringify(body.standings) !== JSON.stringify(candidates.map(({ id, votes }) => [id, votes]))) return conflict();
      outcome = finalize(config, candidates, body.winners);
    }
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Giải thưởng không hợp lệ");
  }
  const saved = await db.rpc("save_event_awards", {
    target: id, actor: actor.id, revision: event.award_revision, config,
    expected: publish ? candidates : null, outcome,
  });
  if (saved.error) {
    if (saved.error.message.startsWith("AWARD_")) return conflict();
    return fail("Chưa thể lưu giải thưởng, vui lòng thử lại", 500);
  }
  revalidateTag("gallery-events", { expire: 0 });
  for (const path of ["/", "/ranking", "/admin", "/my-artworks"]) revalidatePath(path);
  revalidatePath("/artwork/[slug]", "page");
  const updated = await read();
  if (!updated.data) return fail("Đã lưu, vui lòng tải lại trang", 500);
  return NextResponse.json({ event: enrichEventWithPhase(updated.data) });
}

export { awards as GET, awards as POST };
