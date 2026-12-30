import type { GalleryArtwork } from "@/lib/gallery-data";
import type { SearchResults } from "@/lib/artwork-search";
import type { ChatSearch, SearchScope } from "@/lib/assistant/types";
import { normalize } from "@/lib/assistant/intent";
import { chatPageSize, lookupTimeoutMs } from "@/lib/assistant/config";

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
      /\b(cho minh|giup minh|toi muon|minh muon|o dau|vi tri|dia diem|phong nao|noi trung bay|dang trung bay|duoc trung bay|trung bay|su kien|trien lam|tac gia|chu de|sinh vien|tim kiem|goi y|tat ca|co nhung|nhung|tac pham|san pham|du an|thuoc|khoa|cua|xem|tim|giup|voi|nhe|nha|nao|la|ve|cac|hien co|dang co|khong|cho toi|co|tai|theo)\b/g,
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
  function extract(options: SearchScope["themes"]) {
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
        signal: AbortSignal.timeout(lookupTimeoutMs),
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
