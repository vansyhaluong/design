import {
  eventFollowUp,
  eventPosition,
  interpret,
  moreResults,
  refineSearch,
  nextSearch,
  chatPageSize,
  lookupWorks,
  searchParams,
  type SearchScope,
  understand,
  normalize,
  resultContext,
  submissionGuide,
  workFollowUp,
  type ChatContext,
} from "@/lib/exhibition-assistant";
import type { SearchWork } from "@/lib/artwork-search";
import { formatEventTimeRange, getEventPhase, lifecycleLabel, receiving } from "@/lib/events";
import { rankedEntries, rankingHref } from "@/lib/ranking";
import { submissionLink } from "@/lib/submission-link";
import { authorCredit } from "@/lib/public-project";
import type { GalleryArtwork } from "@/lib/gallery-data";
import type { ExhibitionEvent } from "@/types/database";
export type Catalog = SearchScope & {
  paged?: boolean;
  works: GalleryArtwork[];
  archive: GalleryArtwork[];
  events: ExhibitionEvent[];
  ranking: ExhibitionEvent | null;
  votes: (work: GalleryArtwork) => number;
};
export type Answer = {
  text: string;
  context?: ChatContext;
  more?: boolean;
  items?: { number?: number; work: SearchWork; detail?: string }[];
  links?: { href: string; label: string; external?: boolean }[];
};
export const welcome =
  "Chào bạn! Mình có thể tìm tác phẩm theo tên, tác giả, khoa hoặc chủ đề. Bạn cũng có thể hỏi mình về lịch triển lãm và cách nộp bài.";

export async function answer(question: string, catalog: Catalog, context: ChatContext): Promise<Answer> {
  const { works, ranking, themes, votes } = catalog;
  const now = Date.now();
  const q = normalize(question);
  const published = catalog.events.filter((e) => e.is_published);
  const named = published.filter((e) => (" " + q + " ").includes(" " + normalize(e.name) + " "));
  const local = interpret(question);
  const more = moreResults(question);
  if (local.intent === "help")
    return { text: q.startsWith("cam on") ? "Rất vui được giúp bạn!" : welcome, context };
  if (more && !context.search)
    return { text: "Bạn muốn tìm thêm tác phẩm nào? Hãy nhập tên, chủ đề hoặc loại tác phẩm.", context };
  const next = more && context.search ? nextSearch(context.search) : undefined;
  if (more && !next) return { text: "Bạn đã xem hết kết quả của lần tìm này.", context };

  // Resolve explicit event names and the displayed event order before interpreting artwork ordinals.
  const eventIds = context.eventIds ?? [];
  const position = named.length || more ? undefined : eventPosition(question, context);
  const byNumber =
    position === undefined ? undefined : published.find((e) => e.id === eventIds[position - 1]);
  const remembered = published.find(
    (e) => e.id === (context.eventId ?? (eventIds.length ? undefined : catalog.eventId)),
  );
  const eventReply =
    context.pendingEvent &&
    (position !== undefined || named.length === 1) &&
    (named.length
      ? q === normalize(named[0].name)
      : /^(?:(?:su kien|trien lam|ky|cai) )?(?:thu |so )?(?:\w+|dau tien|cuoi cung)$/.test(q))
      ? context.pendingEvent
      : undefined;
  const eventSearch =
    !context.search &&
    !!eventIds.length &&
    /^(?:co |co nhung |con |the con |vay con )?(?:tac pham|du an|website|web|video|app|bo suu tap)(?: nao| gi| khong| thi sao)*$/.test(
      q,
    );
  const ordinalIntent =
    position === undefined
      ? undefined
      : local.intent === "search" && !/\b(website|app|web|video|bo suu tap|tac pham|du an)\b/.test(q)
        ? "events"
        : local.intent;
  const follow =
    eventReply?.intent ??
    (named.length || more
      ? null
      : (ordinalIntent ?? (eventSearch ? "search" : eventFollowUp(question))));
  const shortEvent =
    /^(?:con |vay )?(?:xep hang|bang xep hang|top|ai dang dan dau|binh chon|lich binh chon|thoi gian binh chon|han nop bai|han nop|han binh chon)(?: thi sao)?$/.test(
      q,
    );
  const refersToEvent = !!follow || shortEvent;
  const eventPlan: typeof local = eventReply ?? {
    intent: follow ?? local.intent,
    keywords: q
      .replace(
        /\b(?:(?:trong|o|tai) )?(su kien|trien lam|ky) (?:nay|do|ay|dau tien|cuoi cung|(?:thu |so )?\w+)\b/g,
        " ",
      )
      .replace(/^(?:(?:the|vay) )?con | thi sao$/g, "")
      .trim(),
  };
  if (
    !named.length &&
    refersToEvent &&
    !byNumber &&
    (position !== undefined ||
      (!remembered && (eventIds.length > 1 || /\b(su kien|trien lam|ky) (nay|do|ay)\b/.test(q))))
  ) {
    return {
      text: eventIds.length
        ? "Bạn chọn sự kiện số mấy trong danh sách vừa rồi (1–" + eventIds.length + ")?"
        : "Bạn muốn hỏi sự kiện nào? Hãy cho mình biết tên sự kiện.",
      context: { ...context, pendingEvent: eventPlan },
    };
  }
  if (!named.length && !refersToEvent && !more) {
    const reply = workFollowUp(
      question,
      context,
      context.results ?? works,
      (work) => {
        const event = published.find((e) => e.id === work.eventId);
        const standings = event?.award_results?.standings ?? event?.report_standings;
        const snapshot = standings?.find((row) => row.id === work.id);
        const live = works.find((w) => w.id === work.id);
        return snapshot?.votes ?? (live ? votes(live) : work.votesCount);
      },
      themes,
    );
    if (reply) return reply;
  }
  const specific =
    named.length === 1 ? named[0] : (byNumber ?? (refersToEvent ? remembered : undefined));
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
    !next && !follow && !named.length ? refineSearch(question, scope, context.search) : undefined;
  const plan =
    next || refined
      ? { intent: context.search?.location ? "location" : "search", keywords: "" }
      : follow || shortEvent
        ? eventPlan
        : specific && q === normalize(specific.name)
          ? { intent: "events", keywords: q }
          : await understand(
              question,
              async () => (await search(searchParams(question, scope))).total > 0,
            );
  const events = named.length ? named : specific ? [specific] : published;
  const eventContext = (id?: string): ChatContext => ({
    ids: [],
    eventId: id,
    eventIds: byNumber || follow ? eventIds : undefined,
  });
  switch (plan.intent) {
    case "help":
      return { text: welcome };
    case "events": {
      const list = events.filter((e) => {
        const phase = getEventPhase(e.starts_at, e.ends_at, now);
        return q.includes("dang dien ra")
          ? phase === "ACTIVE"
          : q.includes("sap")
            ? phase === "UPCOMING"
            : true;
      });
      return {
        context: {
          ids: [],
          eventId: list.length === 1 ? list[0].id : undefined,
          eventIds:
            list.length === 1 && (byNumber || follow) && eventIds.length
              ? eventIds
              : list.map((e) => e.id),
        },
        text:
          list
            .map(
              (e, i) =>
                (list.length > 1 ? i + 1 + ". " : "") +
                e.name +
                " · " +
                lifecycleLabel(e, now) +
                "\n" +
                formatEventTimeRange(e.starts_at, e.ends_at),
            )
            .join("\n\n") || "Chưa có lịch triển lãm phù hợp.",
      };
    }
    case "submit": {
      const open = events.filter((e) => receiving(e, now));
      if (specific && (follow || /\b(han nop|con nhan bai|con nop|nhan bai den)\b/.test(q))) {
        return {
          context: eventContext(specific.id),
          text:
            specific.name +
            (open.length ? " · Đang nhận bài" : " · Hiện không nhận bài") +
            "\nThời gian nhận bài: " +
            formatEventTimeRange(specific.submission_starts_at, specific.submission_ends_at),
          links: open.map((e) => ({ href: submissionLink(e.id), label: "Nộp bài · " + e.name })),
        };
      }
      return {
        context: eventContext(specific?.id ?? (open.length === 1 ? open[0].id : undefined)),
        text:
          submissionGuide(question) +
          "\n\n" +
          (open.length
            ? open
                .map(
                  (e) =>
                    e.name +
                    " · Hạn nộp " +
                    new Date(e.submission_ends_at).toLocaleString("vi-VN", {
                      dateStyle: "short",
                      timeStyle: "short",
                    }),
                )
                .join("\n")
            : "Chưa có sự kiện phù hợp đang nhận bài."),
        links: open.map((e) => ({ href: submissionLink(e.id), label: "Nộp bài · " + e.name })),
      };
    }
    case "vote":
      if (specific)
        return {
          context: eventContext(specific.id),
          text:
            specific.name +
            "\nThời gian bình chọn: " +
            formatEventTimeRange(specific.voting_starts_at, specific.voting_ends_at),
        };
      return {
        context,
        text: "Mở tác phẩm trong thời gian bình chọn và nhấn biểu tượng trái tim. Với bộ sưu tập, lượt bình chọn được tính cho cả bộ.",
      };
    case "ranking": {
      const event = specific ?? ranking;
      let candidates = specific ? catalog.archive : works;
      if (catalog.paged && specific && specific.id !== catalog.eventId) {
        try {
          const response = await fetch(
            "/api/artworks/gallery?eventId=" + encodeURIComponent(specific.id),
            { signal: AbortSignal.timeout(5500) },
          );
          if (response.ok) candidates = (await response.json()).highlights;
        } catch {
          /* Keep cached cards available offline. */
        }
      }
      const top = rankedEntries(
        candidates,
        event?.id ?? "ALL",
        votes,
        event?.award_results?.standings ?? event?.report_standings,
      ).slice(0, 3);
      return {
        context: {
          ...resultContext(
            top.map((entry) => entry.artwork),
            event?.id,
          ),
          eventIds: byNumber || follow ? eventIds : undefined,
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
    default: {
      const location = plan.intent === "location";
      const params = next ?? refined ?? searchParams(plan.keywords || question, scope);
      const offset = Number(params.get("offset") ?? 0);
      const { items: matches, total, offline } = await search(params);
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
      const end = offset + matches.length;
      const hasMore = end < total;
      const heading = location ? "Vị trí trưng bày" : "Tác phẩm";
      const text =
        total > chatPageSize || offset
          ? heading +
            " " +
            (offset + 1) +
            "–" +
            end +
            " trong " +
            total +
            (hasMore ? "" : " · Đã xem hết")
          : location
            ? heading
            : "Mình tìm thấy " + matches.length + " tác phẩm phù hợp.";
      return {
        context: { ...resultContext(matches, eventId), search: searchState },
        text: offline ? text + "\nĐang dùng dữ liệu đã tải." : text,
        more: hasMore,
        items: matches.map((work, i) => ({
          work,
          number: offset + i + 1,
          detail: location ? work.displayLocation || "Chưa cập nhật vị trí" : authorCredit(work),
        })),
      };
    }
  }
}
