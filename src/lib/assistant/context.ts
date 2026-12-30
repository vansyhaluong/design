import type { SearchWork } from "@/lib/artwork-search";
import type { Answer, Catalog, ChatContext, ChatSearch, Plan } from "@/lib/assistant/types";
import { chatPageSize, maxTurns } from "@/lib/assistant/config";
import {
  normalize,
  interpret,
  requestedDetail,
  rankSubject,
  isShortDetail,
  eventFollowUp,
} from "@/lib/assistant/intent";
import { workResponse } from "@/lib/assistant/responses";

// Keep the order of the cards the visitor actually saw, even after a vote changes the ranking.
export function resultContext(items: SearchWork[], eventId?: string): ChatContext {
  const firstEvent = items[0]?.eventId;
  return {
    ids: items.map((item) => item.id),
    results: items,
    selected: items.length === 1 ? items[0].id : undefined,
    eventId:
      eventId ??
      (firstEvent && items.every((item) => item.eventId === firstEvent) ? firstEvent : undefined),
  };
}

export function pageContext(
  matches: SearchWork[],
  search: ChatSearch,
  eventId?: string,
  previous?: ChatContext,
): ChatContext & { search: ChatSearch } {
  // Keep references, not copies. A different query starts a new numbering sequence.
  const earlier =
    previous && search.offset > 0
      ? [...(previous.earlier ?? []), ...(previous.results ?? [])].slice(-chatPageSize * (maxTurns - 1))
      : undefined;
  return { ...resultContext(matches, eventId), search, earlier };
}

export function findDisplayedWork(context: ChatContext, id?: string, current = context.results) {
  if (!id) return;
  return (
    current?.find((w) => w.isRealDbRecord && w.id === id) ??
    context.earlier?.find((w) => w.isRealDbRecord && w.id === id)
  );
}

const ordinals: Record<string, number> = {
  nhat: 1,
  mot: 1,
  hai: 2,
  ba: 3,
  tu: 4,
  bon: 4,
  nam: 5,
  sau: 6,
  bay: 7,
  tam: 8,
  chin: 9,
  muoi: 10,
};

function ordinal(q: string, length: number) {
  const word =
    /\b(?:thu|so|cai|muc|ket qua|tac pham|san pham|du an|bai|website|video|app) (nhat|mot|hai|ba|tu|bon|\d{1,3})\b/.exec(
      q,
    )?.[1] ??
    /^(?:so )?(mot|hai|ba|bon|\d{1,3})$/.exec(q)?.[1] ??
    /\bthu (nam|sau|bay|tam|chin|muoi)\b/.exec(q)?.[1];
  if (word) return ordinals[word] ?? Number(word);
  if (
    /^(?:(?:con|cho minh xem) )?(?:(?:cai|bai|anh|tac pham|san pham|du an|ket qua|website|video|su kien|trien lam) )?dau tien\b/.test(
      q,
    )
  )
    return 1;
  if (
    /^(?:con )?(?:(?:cai|bai|anh|tac pham|san pham|du an|ket qua|website|video|su kien|trien lam) )?cuoi(?: cung)?(?:$| (?:cua|co|thi|o|la|thuoc|con|khi|dang|xep|dung|hang))/.test(
      q,
    )
  )
    return length;
}

export function eventPosition(question: string, context: ChatContext) {
  const q = normalize(question);
  const event =
    /\b(?:su kien|trien lam|ky) ((?:thu |so )(?:nhat|mot|hai|ba|tu|bon|nam|sau|bay|tam|chin|muoi|\d{1,3})|\d{1,3}|dau tien|cuoi(?: cung)?)\b/.exec(
      q,
    );
  if (event) return ordinal(event[1], context.eventIds?.length ?? 0);
  if (
    (context.pendingEvent || (context.eventIds?.length && !context.ids.length)) &&
    !/\b(tac pham|san pham|du an|bai|video|web|app)\b/.test(q)
  )
    return ordinal(q, context.eventIds?.length ?? 0);
}

function rankByTitle(subject: string, context: ChatContext) {
  const candidates = [...(context.earlier ?? []), ...(context.results ?? [])];
  // Match full titles before stripping filler words like "của" ("Cửa hàng").
  const titles = candidates.map((work) => ({
    id: work.id,
    title: normalize(work.title).replace(/^mau /, ""),
  }));
  const full = titles.filter(({ title }) => title && (" " + subject + " ").includes(" " + title + " "));
  if (full.length) return full.length === 1 ? full[0].id : null;
  const title = subject
    .replace(
      /\b(?:cho minh biet|cho minh xem|cho minh hoi|cho minh|cho toi|minh muon biet|hien tai|hien|bay gio|o|duoc|dung|san pham|tac pham|du an|website|web|app|bai|cai|con|dang|thi sao|vay|nhi|the|nha|a|cua|la|no|nay|do|ay)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  if (!title) return;
  const matches = titles.filter((work) => (" " + work.title + " ").includes(" " + title + " "));
  // Never silently use the previous selection for an unknown or ambiguous title.
  return matches.length === 1 ? matches[0].id : null;
}

export function workFollowUp(
  question: string,
  context: ChatContext,
  works: SearchWork[],
  votes: (work: SearchWork) => number,
  themes: { id: string; name: string }[] = [],
): Answer | { rankWork: SearchWork } | null {
  const q = normalize(question);
  const intent = interpret(question).intent;
  const detail = requestedDetail(q);
  if (
    (intent === "submit" && (detail !== "images" || /\b(nop|gui|tai|upload)\b/.test(q))) ||
    (intent === "ranking" && detail !== "rank") ||
    intent === "help" ||
    (/\btim\b/.test(q) && detail !== "voteGuide" && detail !== "votes" && detail !== "rank") ||
    (detail !== "rank" &&
      /\b(goi y|lan dau tien|nam (?:19|20)\d{2}|(?:su kien|trien lam|ky) (?:nay|do|ay|thu|so))\b/.test(
        q,
      ))
  )
    return null;

  const subject = rankSubject(q);
  const position = ordinal(subject ?? q, context.ids.length);
  const checkName =
    detail === "rank" ||
    (!detail &&
      (context.pendingIntent === "rank" ||
        (context.lastDetail === "rank" && /^con\b|\bthi sao$/.test(q))));
  const namedId = checkName && position === undefined ? rankByTitle(subject ?? q, context) : undefined;
  const reference =
    /\b(?:cai|bai|anh|tac pham|san pham|du an|website|app|video|bo suu tap) (?:nay|do|ay)\b|^no\b|\bcua no\b/.test(
      q,
    );

  const short = isShortDetail(q, detail);
  if (position === undefined && !reference && !short && detail !== "rank" && !namedId) return null;
  if (position === undefined && !detail && !namedId && !/\bthi sao\b/.test(q)) return null;
  if (!context.ids.length && detail === "images" && !reference && position === undefined) return null;
  const target =
    detail ??
    context.pendingIntent ??
    (/^(?:(?:the|vay) )?con\b|\bthi sao$/.test(q) ? context.lastDetail : undefined) ??
    (/\bthi sao\b/.test(q) ? "description" : "author");
  const offset = context.search?.offset ?? 0;

  // "Số 2" follows the printed number, "thứ hai" is relative to the latest group.
  const relative = /\b(?:thu|dau tien|cuoi)\b/.test(subject ?? q);
  const first = offset + 1 - (context.earlier?.length ?? 0);
  const index = position === undefined ? -1 : position - 1 - (relative ? 0 : offset);
  const id =
    position === undefined
      ? namedId === undefined
        ? context.selected
        : (namedId ?? undefined)
      : index < 0
        ? context.earlier?.[position - first]?.id
        : context.ids[index];
  const work = findDisplayedWork(context, id, works);
  if (!work) {
    if (!context.ids.length)
      return { text: "Bạn muốn hỏi tác phẩm nào? Hãy cho mình biết tên tác phẩm.", context };
    if (!id)
      return {
        text:
          "Bạn chọn tác phẩm số mấy trong danh sách vừa rồi (" +
          first +
          "–" +
          (offset + context.ids.length) +
          ")?",
        context: { ...context, pendingIntent: target },
      };
    return {
      text: "Tác phẩm này không còn trong danh sách đang hiển thị. Bạn thử tìm lại nhé.",
      context,
    };
  }

  if (target === "rank") return { rankWork: work };
  return workResponse(target, work, context, votes, themes);
}

export function resolveEvent(
  question: string,
  catalog: Catalog,
  context: ChatContext,
  local: Plan,
  more: boolean,
) {
  const q = local.keywords;
  const published = catalog.events.filter((e) => e.is_published);
  const named = published.filter((e) => (" " + q + " ").includes(" " + normalize(e.name) + " "));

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
    /^(?:co |co nhung |con |the con |vay con )?(?:tac pham|san pham|du an|website|web|video|app|bo suu tap)(?: nao| gi| khong| thi sao)*$/.test(
      q,
    );
  const ordinalIntent =
    position === undefined
      ? undefined
      : local.intent === "search" &&
          !/\b(website|app|web|video|bo suu tap|tac pham|san pham|du an)\b/.test(q)
        ? "events"
        : local.intent;
  const follow =
    eventReply?.intent ??
    (named.length || more || (context.ids.length && rankSubject(q) !== undefined)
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
    const clarification: Answer = {
      text: eventIds.length
        ? "Bạn chọn sự kiện số mấy trong danh sách vừa rồi (1–" + eventIds.length + ")?"
        : "Bạn muốn hỏi sự kiện nào? Hãy cho mình biết tên sự kiện.",
      context: { ...context, pendingEvent: eventPlan },
    };

    return { clarification };
  }
  const specific =
    named.length === 1 ? named[0] : (byNumber ?? (refersToEvent ? remembered : undefined));

  return {
    specific,
    events: named.length ? named : specific ? [specific] : published,
    eventIds: byNumber || follow ? eventIds : undefined,
    canAskAboutWork: !named.length && !refersToEvent && !more,
    canRefine: !follow && !named.length,
    followUp: !!follow,
    plan:
      follow || shortEvent
        ? eventPlan
        : specific && q === normalize(specific.name)
          ? { intent: "events" as const, keywords: q }
          : undefined,
  };
}
