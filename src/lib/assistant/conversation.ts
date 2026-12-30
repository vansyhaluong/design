import type { Answer, Catalog, ChatContext, Plan, SearchScope } from "@/lib/assistant/types";
import { intents } from "@/lib/assistant/types";
import { interpret, moreResults } from "@/lib/assistant/intent";
import { pageContext, resolveEvent, resultContext, workFollowUp } from "@/lib/assistant/context";
import { eventResponse, searchResponse, welcome } from "@/lib/assistant/responses";
import { lookupWorks, nextSearch, refineSearch, searchParams } from "@/lib/assistant/search";
import { assistantTimeoutMs, lookupTimeoutMs } from "@/lib/assistant/config";
import { sensitive } from "@/lib/assistant/privacy";
import { eventStandings, rankedEntries, rankingHref } from "@/lib/ranking";
import type { ExhibitionEvent } from "@/types/database";
import type { SearchWork } from "@/lib/artwork-search";

export async function understand(
  question: string,
  hasMatch: () => boolean | Promise<boolean>,
  local = interpret(question),
): Promise<Plan> {
  if (question.length < 12 || sensitive(question) || local.intent === "help") return local;
  const q = local.keywords;
  // Only skip Gemini for straightforward requests. A failed lookup may need keyword extraction.
  if (q.split(" ").length <= 12 && !/\b(va|hoac|ngoai tru|so sanh)\b/.test(q)) {
    if (local.intent === "search" || local.intent === "location") {
      if (q === "tim tac pham" || (await hasMatch())) return local;
    } else if (
      local.intent !== "events" ||
      /\b(lich|dang dien ra|sap|khi nao|bao gio|bat dau|ket thuc)\b/.test(q)
    ) {
      return local;
    }
  }

  const started = Date.now();
  try {
    const res = await fetch("/api/exhibition-assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
      signal: AbortSignal.timeout(assistantTimeoutMs),
    });
    if (res.status === 200) {
      const plan = await res.json();
      if (intents.includes(plan?.intent) && typeof plan.keywords === "string") return plan;
    }
    // 204 and 429 are already diagnosed on the server.
    if (res.status !== 204 && res.status !== 429)
      console.warn("[exhibition-assistant] fallback", {
        reason: res.status === 200 ? "invalid_response" : "http_error",
        status: res.status,
        elapsedMs: Date.now() - started,
      });
  } catch (error) {
    console.warn("[exhibition-assistant] fallback", {
      reason:
        error instanceof Error && error.name === "TimeoutError"
          ? "client_timeout"
          : error instanceof SyntaxError
            ? "invalid_response"
            : "network_error",
      elapsedMs: Date.now() - started,
    });
  }
  return local;
}

async function individualRank(
  work: SearchWork,
  catalog: Catalog,
  context: ChatContext,
): Promise<Answer> {
  const event = catalog.events.find((e) => e.is_published && e.id === work.eventId);
  const frozen = eventStandings(event);
  let position: { rank: number; votes: number } | undefined;
  let unavailable = false;
  if (frozen) {
    const index = frozen.findIndex((row) => row.id === work.id);
    if (index >= 0) position = { rank: index + 1, votes: frozen[index].votes };
  } else if (event && catalog.paged) {
    try {
      const response = await fetch("/api/artworks/rank?id=" + encodeURIComponent(work.id), {
        signal: AbortSignal.timeout(lookupTimeoutMs),
        cache: "no-store",
      });
      if (response.ok) {
        const data = await response.json();
        if (Number.isInteger(data?.rank) && data.rank > 0 && Number.isInteger(data.votes))
          position = data;
        else if (data?.rank !== null) unavailable = true;
      } else unavailable = response.status !== 404;
    } catch {
      unavailable = true;
    }
  } else if (event) {
    position = rankedEntries(catalog.archive, event.id, catalog.votes).find(
      (row) => row.artwork.id === work.id,
    );
  }

  return {
    text: position
      ? `${work.title} xếp hạng ${position.rank} tại ${event?.name} với ${position.votes} lượt bình chọn.`
      : unavailable
        ? "Mình chưa tra được thứ hạng lúc này. Bạn thử lại sau nhé."
        : "Tác phẩm này chưa có thứ hạng trong sự kiện.",
    items: [{ work, detail: event?.name }],
    context: {
      ...context,
      selected: work.id,
      eventId: work.eventId ?? undefined,
      lastDetail: "rank",
      pendingIntent: undefined,
    },
  };
}

async function rankingResponse(
  catalog: Catalog,
  specific?: ExhibitionEvent,
  eventIds?: string[],
): Promise<Answer> {
  const { ranking, works, votes } = catalog;
  const event = specific ?? ranking;
  let candidates = specific ? catalog.archive : works;
  if (catalog.paged && specific && specific.id !== catalog.eventId) {
    try {
      const response = await fetch("/api/artworks/gallery?eventId=" + encodeURIComponent(specific.id), {
        signal: AbortSignal.timeout(lookupTimeoutMs),
      });
      if (response.ok) candidates = (await response.json()).highlights;
    } catch {
      /* Keep cached cards available offline. */
    }
  }
  const top = rankedEntries(candidates, event?.id ?? "ALL", votes, eventStandings(event)).slice(0, 3);
  return {
    context: {
      ...resultContext(
        top.map((entry) => entry.artwork),
        event?.id,
      ),
      eventIds,
    },
    text: top.length
      ? "Dẫn đầu bình chọn · " + (event?.name ?? "Tất cả sự kiện")
      : "Chưa có xếp hạng trong phạm vi này. Bạn có thể chọn sự kiện trên trang chủ.",
    items: top.map(({ artwork, rank, votes }) => ({
      work: artwork,
      detail: "#" + rank + " · " + votes + " lượt bình chọn",
    })),
    links: [{ href: rankingHref(event?.id), label: "Xem bảng xếp hạng" }],
  };
}

export async function answer(question: string, catalog: Catalog, context: ChatContext): Promise<Answer> {
  const { works, themes, votes } = catalog;
  const local = interpret(question);
  const q = local.keywords;
  const more = moreResults(question);
  if (local.intent === "help")
    return { text: q.startsWith("cam on") ? "Rất vui được giúp bạn!" : welcome, context };
  if (more && !context.search)
    return { text: "Bạn muốn tìm thêm tác phẩm nào? Hãy nhập tên, chủ đề hoặc loại tác phẩm.", context };
  const next = more && context.search ? nextSearch(context.search) : undefined;
  if (more && !next) return { text: "Bạn đã xem hết kết quả của lần tìm này.", context };

  const eventRequest = resolveEvent(question, catalog, context, local, more);
  if (eventRequest.clarification) return eventRequest.clarification;
  const { specific, eventIds } = eventRequest;
  if (eventRequest.canAskAboutWork) {
    const reply = workFollowUp(
      question,
      context,
      context.results ?? works,
      (work) => {
        const event = catalog.events.find((e) => e.is_published && e.id === work.eventId);
        const standings = eventStandings(event);
        const snapshot = standings?.find((row) => row.id === work.id);
        const live = works.find((w) => w.id === work.id);
        return snapshot?.votes ?? (live ? votes(live) : work.votesCount);
      },
      themes,
    );
    if (reply && "rankWork" in reply) return individualRank(reply.rankWork, catalog, context);
    if (reply) return reply;
  }

  const scope: SearchScope = {
    eventId: specific?.id ?? catalog.eventId,
    eventName: specific?.name,
    themes,
    departments: catalog.departments,
    departmentId: catalog.departmentId,
    year: catalog.year,
    themeId: catalog.themeId,
  };
  const searches = new Map<string, ReturnType<typeof lookupWorks>>();
  function search(params: URLSearchParams) {
    const key = params.toString();
    const existing = searches.get(key);
    if (existing) return existing;
    const result = lookupWorks(
      params,
      scope,
      params.has("eventId") ? catalog.archive : works,
      more && context.search?.offline,
    );
    searches.set(key, result);
    return result;
  }
  const refined =
    !next && eventRequest.canRefine ? refineSearch(question, scope, context.search) : undefined;

  const plan: Plan =
    next || refined
      ? { intent: context.search?.location ? "location" : "search", keywords: "" }
      : (eventRequest.plan ??
        (await understand(
          question,
          async () => (await search(searchParams(question, scope))).total > 0,
          local,
        )));
  switch (plan.intent) {
    case "help":
      return { text: welcome };
    case "events":
    case "vote":
    case "submit":
      return eventResponse(plan.intent, question, context, eventRequest);
    case "ranking":
      return rankingResponse(catalog, specific, eventIds);
    case "search":
    case "location": {
      const location = plan.intent === "location";
      const params = next ?? refined ?? searchParams(plan.keywords || question, scope);
      const offset = Number(params.get("offset") ?? 0);
      const result = await search(params);
      const { items: matches, total, offline } = result;
      if (more && offline && !context.search?.offline) {
        return {
          text: "Chưa tải được trang tiếp theo. Bạn có thể thử lại khi có kết nối.",
          context,
          more: true,
        };
      }
      const eventId = params.get("eventId") ?? undefined;
      const searchState = { params: params.toString(), offset, total, location, offline };
      if (!matches.length) {
        if (more)
          return {
            text: "Bạn đã xem hết kết quả của lần tìm này.",
            context: { ...context, search: { ...searchState, total: offset } },
          };
        return {
          context: { ...resultContext([], eventId), search: searchState },
          text: "Mình chưa tìm thấy tác phẩm phù hợp. Hãy thử tên ngắn hơn, tên khoa hoặc chọn sự kiện khác trên trang chủ.",
        };
      }

      return searchResponse(
        result,
        pageContext(matches, searchState, eventId, more ? context : undefined),
      );
    }
  }
}
