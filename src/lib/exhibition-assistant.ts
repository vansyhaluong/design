import type { GalleryArtwork } from "./gallery-data";
import type { SearchWork, SearchResults } from "./artwork-search";

export const intents = ["search", "location", "events", "submit", "ranking", "vote", "help"] as const;
export type Intent = (typeof intents)[number];
export type Plan = { intent: Intent; keywords: string };

type WorkDetail =
  | "author"
  | "link"
  | "theme"
  | "description"
  | "votes"
  | "voteGuide"
  | "location"
  | "department"
  | "event"
  | "images";
export type ChatSearch = {
  params: string;
  offset: number;
  total: number;
  location: boolean;
  offline?: boolean;
};
export type ChatContext = {
  ids: string[];
  results?: SearchWork[];
  selected?: string;
  eventId?: string;
  eventIds?: string[];
  pendingEvent?: Plan;
  pendingIntent?: WorkDetail;
  lastDetail?: WorkDetail;
  search?: ChatSearch;
};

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
    /\b(?:thu|so|cai|muc|ket qua|tac pham|du an|bai|website|video|app) (nhat|mot|hai|ba|tu|bon|\d{1,3})\b/.exec(
      q,
    )?.[1] ??
    /^(?:so )?(mot|hai|ba|bon|\d{1,3})$/.exec(q)?.[1] ??
    /\bthu (nam|sau|bay|tam|chin|muoi)\b/.exec(q)?.[1];
  if (word) return ordinals[word] ?? Number(word);
  if (
    /^(?:(?:con|cho minh xem) )?(?:(?:cai|bai|anh|tac pham|du an|ket qua|website|video|su kien|trien lam) )?dau tien\b/.test(
      q,
    )
  )
    return 1;
  if (
    /^(?:con )?(?:(?:cai|bai|anh|tac pham|du an|ket qua|website|video|su kien|trien lam) )?cuoi(?: cung)?(?:$| (?:cua|co|thi|o|la|thuoc|con|khi))/.test(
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
    !/\b(tac pham|du an|bai|video|web|app)\b/.test(q)
  )
    return ordinal(q, context.eventIds?.length ?? 0);
}

function requestedDetail(q: string): WorkDetail | undefined {
  if (/\b(bao nhieu|may|so) (luot )?(binh chon|vote|thich|tim)\b/.test(q)) return "votes";
  if (/\b(binh chon|vote|tha tim)\b/.test(q)) return "voteGuide";
  if (/\b(bao nhieu|may|so) (tam |hinh )?anh\b/.test(q)) return "images";
  if (/\b(link|duong dan|truy cap|trai nghiem)\b/.test(q)) return "link";
  if (/\bchu de\b/.test(q)) return "theme";
  if (/\b(o dau|vi tri|trung bay|dia diem|phong nao)\b/.test(q)) return "location";
  if (/\bkhoa\b/.test(q)) return "department";
  if (/\bsu kien\b/.test(q)) return "event";
  if (/\b(ai|tac gia)\b/.test(q)) return "author";
  if (/\b(mo ta|lam ve|noi dung|y tuong|chi tiet|gioi thieu)\b/.test(q)) return "description";
}

export function workFollowUp(
  question: string,
  context: ChatContext,
  works: SearchWork[],
  votes: (work: SearchWork) => number,
  themes: { id: string; name: string }[] = [],
) {
  const q = normalize(question);
  const intent = interpret(question).intent;
  const detail = requestedDetail(q);
  if (
    (intent === "submit" && (detail !== "images" || /\b(nop|gui|tai|upload)\b/.test(q))) ||
    intent === "ranking" ||
    intent === "help" ||
    (/\btim\b/.test(q) && detail !== "voteGuide" && detail !== "votes") ||
    /\b(goi y|lan dau tien|nam (?:19|20)\d{2}|(?:su kien|trien lam|ky) (?:nay|do|ay|thu|so))\b/.test(q)
  )
    return null;

  const position = ordinal(q, context.ids.length);
  const reference =
    /\b(?:cai|bai|anh|tac pham|du an|website|app|video|bo suu tap) (?:nay|do|ay)\b|^no\b|\bcua no\b/.test(
      q,
    );
  const short =
    /^(?:(?:con|vay|cho minh|cho toi|minh|xin|xem|co|duoc|thuoc|gui minh) )*(?:link|duong dan|trai nghiem|mo ta|lam ve|noi dung|y tuong|chu de|chi tiet|cua ai|ai lam|tac gia|khoa nao|vi tri|dia diem|o dau|trung bay o dau|su kien nao|(?:bao nhieu|may|so) (?:luot )?(?:binh chon|vote|thich|tim|anh))(?: trai nghiem| la ai| la gi| gi| nao| dau| o dau| khong| ko| voi| di| duoc khong| website| app| cua no| vay| the| a| nhi| nha)*$/.test(
      q,
    );
  if (position === undefined && !reference && !short) return null;
  if (position === undefined && !detail && !/\bthi sao\b/.test(q)) return null;
  if (!context.ids.length && detail === "images" && !reference && position === undefined) return null;
  const target =
    detail ??
    context.pendingIntent ??
    (/^(?:(?:the|vay) )?con\b|\bthi sao$/.test(q) ? context.lastDetail : undefined) ??
    (/\bthi sao\b/.test(q) ? "description" : "author");
  const offset = context.search?.offset ?? 0;
  const index = position === undefined ? -1 : position - 1 - (position > offset ? offset : 0);
  const id = position === undefined ? context.selected : context.ids[index];
  const work = works.find((item) => item.isRealDbRecord && item.id === id);
  if (!work) {
    if (!context.ids.length)
      return { text: "Bạn muốn hỏi tác phẩm nào? Hãy cho mình biết tên tác phẩm.", context };
    if (!id)
      return {
        text:
          "Bạn chọn tác phẩm số mấy trong danh sách vừa rồi (" +
          (offset + 1) +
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
  const url = target === "link" ? work.project?.url : null;
  const names = themes.filter((t) => work.themeIds?.includes(t.id)).map((t) => t.name);
  const count = work.imageCount ?? work.images?.length ?? (work.mediaType === "VIDEO" ? 0 : 1);
  let text: string;
  switch (target) {
    case "author":
      text = "Tác giả: " + [work.studentName, ...(work.project?.teammates ?? [])].join(", ");
      break;
    case "link":
      text = url
        ? "Bạn có thể mở liên kết do tác giả cung cấp."
        : "Tác phẩm này chưa có liên kết trải nghiệm.";
      break;
    case "votes":
      text = votes(work) + " lượt bình chọn";
      break;
    case "voteGuide":
      text =
        "Mở tác phẩm bên dưới và nhấn biểu tượng trái tim trong thời gian bình chọn." +
        (count > 1 && !work.project ? " Lượt bình chọn được tính cho cả bộ sưu tập." : "");
      break;
    case "images":
      text = work.mediaType === "VIDEO" ? "Đây là video." : count + " ảnh";
      break;
    case "theme":
      text = names.join(", ") || "Chưa cập nhật chủ đề.";
      break;
    case "description":
      text = work.description || "Chưa cập nhật mô tả.";
      break;
    case "location":
      text = work.displayLocation || "Chưa cập nhật vị trí trưng bày";
      break;
    case "department":
      text = work.departmentName || "Chưa cập nhật khoa";
      break;
    case "event":
      text = work.eventName || "Chưa cập nhật sự kiện";
      break;
  }
  return {
    text,
    links: url
      ? [
          {
            href: url,
            label: work.project?.kind === "APP" ? "Trải nghiệm App" : "Truy cập Website",
            external: true,
          },
        ]
      : undefined,
    items: [{ work, detail: work.eventName ?? undefined }],
    context: {
      ...context,
      selected: work.id,
      eventId: work.eventId ?? undefined,
      pendingIntent: undefined,
      lastDetail: target,
    },
  };
}

export function eventFollowUp(question: string) {
  const q = normalize(question);
  if (
    /\b(?:su kien|trien lam|ky) (?:nay|do|ay)\b/.test(q) ||
    /^(?:con |vay )?(?:khi nao|bao gio|ngay nao|luc nao|bat dau|ket thuc|han nop|con nhan bai|con nop|con binh chon|han binh chon|den khi nao)\b/.test(
      q,
    )
  ) {
    if (/\b(xep hang|dan dau|top)\b/.test(q)) return "ranking";
    if (/\b(nop|nhan bai|gui bai)\b/.test(q)) return "submit";
    if (/\b(binh chon|vote)\b/.test(q)) return "vote";
    if (/\b(tac pham|du an|website|web|video|app|bo suu tap)\b/.test(q)) return "search";
    return "events";
  }
  return null;
}

export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function sensitive(text: string) {
  return (
    /@|\d{5,}|\b\d{2}[a-z]{1,5}\d{3,}\b|\b(mssv|ma so sinh vien|email|so dien thoai|mat khau)\b/i.test(
      normalize(text),
    ) ||
    text.includes("@") ||
    /(?:^|\D)(?:0|\+?84)(?:[\s.-]*\d){9}\b/.test(text)
  );
}

export function interpret(text: string): Plan {
  const q = normalize(text);
  let intent: Intent = "search";
  if (/^(xin chao|chao|hi|hello|tro giup|ban lam duoc gi|cam on)( ban)?$/.test(q)) intent = "help";
  else if (
    /\b(nop|gui bai|dang tai|nhan bai|dang bai|tham gia|dung luong|upload|deploy|bao nhieu anh)\b/.test(
      q,
    )
  )
    intent = "submit";
  else if (
    /\b(top|xep hang|dan dau|dung (?:thu |hang )?(?:nhat|1)|hang nhat|(?<!bao )nhieu (luot )?(vote|binh chon)|yeu thich nhat)\b/.test(
      q,
    )
  )
    intent = "ranking";
  else if (/\b(binh chon|vote|tha tim)\b/.test(q)) intent = "vote";
  else if (/\b(o dau|vi tri|dia diem|phong nao|noi trung bay)\b/.test(q)) intent = "location";
  else if (
    (q === "lich" || /\b(su kien|trien lam|dang dien ra)\b/.test(q)) &&
    !/\b(tac pham|du an|tim|website|video|app|bo suu tap)\b/.test(q)
  )
    intent = "events";
  return { intent, keywords: q };
}

export async function understand(
  question: string,
  hasMatch: () => boolean | Promise<boolean>,
): Promise<Plan> {
  const local = interpret(question);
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
      signal: AbortSignal.timeout(12_000),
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

function splitKeywords(keywords: string) {
  const q = normalize(keywords).replace(/\bcntt\b/g, "cong nghe thong tin");
  const format =
    /\b(bo suu tap|bst|album|collection|video|youtube|web(?:site)?|app|ung dung|anh don|tac pham don)\b/.exec(
      q,
    )?.[0];
  const kind = !format
    ? null
    : format.startsWith("web")
      ? "WEBSITE"
      : /app|ung dung/.test(format)
        ? "APP"
        : /youtube|video/.test(format)
          ? "VIDEO"
          : format.endsWith("don")
            ? "IMAGE"
            : "COLLECTION";
  const terms = q
    .replace(format ?? "", " ")
    .replace(
      /\b(cho minh|giup minh|toi muon|minh muon|o dau|vi tri|dia diem|phong nao|noi trung bay|dang trung bay|duoc trung bay|trung bay|su kien|trien lam|tac gia|chu de|sinh vien|tim kiem|goi y|tat ca|co nhung|nhung|tac pham|du an|thuoc|khoa|cua|xem|tim|giup|voi|nhe|nha|nao|la|ve|cac|hien co|dang co|khong|cho toi|co|tai|theo)\b/g,
      " ",
    )
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return { kind, terms };
}

export function findWorks(
  works: GalleryArtwork[],
  themes: { id: string; name: string }[],
  keywords: string,
) {
  const { kind, terms } = splitKeywords(keywords);
  const names = new Map(themes.map((t) => [t.id, t.name]));
  return works
    .flatMap((work) => {
      if (!work.isRealDbRecord) return [];
      const type =
        work.project?.kind ??
        (work.mediaType === "VIDEO" ? "VIDEO" : (work.images?.length ?? 0) > 1 ? "COLLECTION" : "IMAGE");
      if (kind && type !== kind) return [];
      const title = normalize(work.title);
      const index = normalize(
        [
          title,
          work.studentName,
          ...(work.project?.teammates ?? []),
          work.departmentName,
          work.eventName,
          work.exhibitCode,
          work.displayLocation,
          ...(work.themeIds ?? []).map((id) => names.get(id)),
        ].join(" "),
      );
      const all = index + " " + normalize(work.description ?? "");
      if (!terms.every((term) => all.includes(term))) return [];
      return [
        {
          work,
          score: terms.reduce(
            (n, term) => n + (title.includes(term) ? 3 : index.includes(term) ? 2 : 1),
            0,
          ),
        },
      ];
    })
    .sort((a, b) => b.score - a.score)
    .map((result) => result.work);
}

type Named = { id: string; name: string };
export type SearchScope = {
  eventId?: string;
  eventName?: string;
  departmentId?: string;
  year?: string;
  themeId?: string;
  departments: Named[];
  themes: Named[];
};

export const chatPageSize = 4;

export function moreResults(question: string) {
  return /^(?:(?:cho minh|cho toi|minh muon|cho xem) )?(?:xem them|them nua|tiep|tiep theo|xem tiep|con nua|con gi nua|con ket qua nao|con tac pham nao|trang tiep theo)(?: tac pham| ket qua| nua| khong| ko| di| voi| nha| nhe| vay| a)*$/.test(
    normalize(question),
  );
}

// Only explicit refinements inherit previous filters. A new search starts from the homepage scope.
export function refineSearch(question: string, scope: SearchScope, previous?: ChatSearch) {
  if (!previous) return;
  const q = normalize(question);
  const rest = q
    .replace(/^(?:the con|vay con|the|vay|con|doi sang|chuyen sang|chi xem|loc theo|loc|chi) /, "")
    .replace(/ (?:thi sao|nua|nhe|nha|di|thoi|duoc khong)$/, "");
  if (rest === q && !/^(?:khoa |chu de |nam (?:19|20)\d\d|website$|app$|video$|bo suu tap$)/.test(q))
    return;
  if (/\b(?:nop|binh chon|xep hang|han|tac gia|cua ai|link|ket thuc|bat dau|tim)\b/.test(rest)) return;
  const changes = searchParams(rest, {
    ...scope,
    departmentId: undefined,
    themeId: undefined,
    eventId: undefined,
    year: undefined,
  });
  if (!["type", "themeId", "departmentId", "year"].some((k) => changes.has(k))) return;
  const params = new URLSearchParams(previous.params);
  for (const [key, value] of changes) params.set(key, value);
  params.delete("offset");
  return params;
}

export function nextSearch(previous: ChatSearch) {
  const params = new URLSearchParams(previous.params);
  const offset = previous.offset + chatPageSize;
  if (offset >= previous.total) return;
  params.set("offset", String(offset));
  return params;
}

export function searchParams(keywords: string, scope: SearchScope) {
  let phrase = " " + normalize(keywords).replace(/\bcntt\b/g, "cong nghe thong tin") + " ";
  phrase = phrase.replace(/\b(?:trong|o|tai) (?=(?:su kien|trien lam|ky)\b)/g, "");
  const params = new URLSearchParams({ limit: String(chatPageSize) });
  if (scope.eventId) params.set("eventId", scope.eventId);
  if (scope.eventName) phrase = phrase.replace(" " + normalize(scope.eventName) + " ", " ");
  const year = /\b(?:nam )?((?:19|20)\d{2})\b/.exec(phrase);
  const yearFilter = year?.[1] ?? scope.year;
  if (yearFilter) params.set("year", yearFilter);
  if (year) phrase = phrase.replace(year[0], " ");
  function extract(options: Named[]) {
    const option = options
      .filter((o) => phrase.includes(" " + normalize(o.name) + " "))
      .sort((a, b) => b.name.length - a.name.length)[0];
    if (option) phrase = phrase.replace(" " + normalize(option.name) + " ", " ");
    return option?.id;
  }
  const department = extract(scope.departments) ?? scope.departmentId;
  const theme = extract(scope.themes) ?? scope.themeId;
  if (department) params.set("departmentId", department);
  if (theme) params.set("themeId", theme);
  const { kind, terms } = splitKeywords(phrase);
  if (kind) params.set("type", kind);
  if (terms.length) params.set("q", terms.join(" "));
  return params;
}

export async function lookupWorks(
  params: URLSearchParams,
  scope: SearchScope,
  works: GalleryArtwork[],
  localOnly = false,
): Promise<SearchResults & { offline?: boolean }> {
  if (!localOnly) {
    try {
      const response = await fetch("/api/artworks/search?" + params, {
        signal: AbortSignal.timeout(5500),
        cache: "no-store",
      });
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data?.items) && Number.isInteger(data.total)) return data;
      }
    } catch {
      // Keep the loaded public gallery usable during an outage.
    }
  }
  const type = params.get("type");
  const format = type === "IMAGE" ? "anh don" : (type ?? "");
  const filtered = works.filter(
    (w) =>
      (!params.has("eventId") || w.eventId === params.get("eventId")) &&
      (!params.has("themeId") || w.themeIds?.includes(params.get("themeId")!)) &&
      (!params.has("departmentId") || w.departmentId === params.get("departmentId")) &&
      (!params.has("year") || w.year === params.get("year")),
  );
  const matches = findWorks(filtered, scope.themes, format + " " + (params.get("q") ?? ""));
  const offset = Number(params.get("offset") ?? 0);
  return { items: matches.slice(offset, offset + chatPageSize), total: matches.length, offline: true };
}

export function submissionGuide(text: string) {
  const q = normalize(text);
  const format = /\b(web|website|app|cntt|ung dung|du an|deploy)\b/.test(q)
    ? "Chọn Website hoặc App và tải 1–8 ảnh giao diện. Link sản phẩm không bắt buộc."
    : /\b(youtube|video)\b/.test(q)
      ? "Chọn Video, dán link YouTube và lấy thông tin video để xem trước."
      : /\b(bo suu tap|bst|album)\b/.test(q)
        ? "Chọn Bộ sưu tập, tải 2–8 ảnh và đặt ảnh bìa."
        : "Chọn hình thức mà khoa hỗ trợ. Ảnh đơn cần 1 ảnh, bộ sưu tập 2–8 ảnh, video dùng link YouTube. Website/App cần 1–8 ảnh giao diện, link sản phẩm tùy chọn.";
  return (
    "1. Đăng nhập, mở Tác phẩm của tôi → Nộp tác phẩm. Chọn sự kiện đang nhận bài và khoa.\n2. " +
    format +
    (/\b(youtube|video)\b/.test(q) ? "" : " Mỗi ảnh tối đa 15 MB, tổng tối đa 60 MB.") +
    "\n3. Điền tên, chọn 1–3 chủ đề, mô tả ý tưởng và kiểm tra thông tin sinh viên. Nhấn Nộp tác phẩm rồi theo dõi kết quả ở Tác phẩm của tôi."
  );
}
