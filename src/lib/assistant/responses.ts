import type { SearchWork, SearchResults } from "@/lib/artwork-search";
import type { Answer, ChatContext, ChatSearch, WorkDetail } from "@/lib/assistant/types";
import { normalize } from "@/lib/assistant/intent";
import { chatPageSize } from "@/lib/assistant/config";
import {
  MAX_COLLECTION_IMAGES,
  MAX_IMAGE_MB,
  MAX_COLLECTION_TOTAL_MB,
} from "@/lib/artwork-collection-limits";
import { MAX_THEMES } from "@/lib/themes";
import { authorCredit } from "@/lib/public-project";
import { formatEventTimeRange, getEventPhase, lifecycleLabel, receiving } from "@/lib/events";
import { submissionLink } from "@/lib/submission-link";
import type { ExhibitionEvent } from "@/types/database";

export const welcome =
  "Chào bạn! Mình có thể tìm tác phẩm theo tên, tác giả, khoa hoặc chủ đề. Bạn cũng có thể hỏi mình về lịch triển lãm và cách nộp bài.";

export function workResponse(
  target: Exclude<WorkDetail, "rank">,
  work: SearchWork,
  context: ChatContext,
  votes: (work: SearchWork) => number,
  themes: { id: string; name: string }[],
): Answer {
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

export function submissionGuide(text: string) {
  const q = normalize(text);
  const format = /\b(web|website|app|cntt|ung dung|du an|deploy)\b/.test(q)
    ? `Chọn Website hoặc App và tải 1–${MAX_COLLECTION_IMAGES} ảnh giao diện. Link sản phẩm không bắt buộc.`
    : /\b(youtube|video)\b/.test(q)
      ? "Chọn Video, dán link YouTube và lấy thông tin video để xem trước."
      : /\b(bo suu tap|bst|album)\b/.test(q)
        ? `Chọn Bộ sưu tập, tải 2–${MAX_COLLECTION_IMAGES} ảnh và đặt ảnh bìa.`
        : `Chọn hình thức mà khoa hỗ trợ. Ảnh đơn cần 1 ảnh, bộ sưu tập 2–${MAX_COLLECTION_IMAGES} ảnh, video dùng link YouTube. Website/App cần 1–${MAX_COLLECTION_IMAGES} ảnh giao diện, link sản phẩm tùy chọn.`;
  return (
    "1. Đăng nhập, mở Tác phẩm của tôi → Nộp tác phẩm. Chọn sự kiện đang nhận bài và khoa.\n2. " +
    format +
    (/\b(youtube|video)\b/.test(q)
      ? ""
      : ` Mỗi ảnh tối đa ${MAX_IMAGE_MB} MB, tổng tối đa ${MAX_COLLECTION_TOTAL_MB} MB.`) +
    `\n3. Điền tên, chọn 1–${MAX_THEMES} chủ đề, mô tả ý tưởng và kiểm tra thông tin sinh viên. Nhấn Nộp tác phẩm rồi theo dõi kết quả ở Tác phẩm của tôi.`
  );
}

type EventRequest = {
  events: ExhibitionEvent[];
  specific?: ExhibitionEvent;
  eventIds?: string[];
  followUp: boolean;
};
export function eventResponse(
  intent: "events" | "submit" | "vote",
  question: string,
  context: ChatContext,
  { events, specific, eventIds, followUp }: EventRequest,
): Answer {
  const q = normalize(question);
  const now = Date.now();
  const eventContext = (eventId?: string): ChatContext => ({ ids: [], eventId, eventIds });
  switch (intent) {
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
          eventIds: list.length === 1 && eventIds?.length ? eventIds : list.map((e) => e.id),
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
      if (specific && (followUp || /\b(han nop|con nhan bai|con nop|nhan bai den)\b/.test(q))) {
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
  }
}

export function searchResponse(
  { items: matches, total, offline }: SearchResults & { offline?: boolean },
  context: ChatContext & { search: ChatSearch },
): Answer {
  const { offset, location } = context.search;
  const end = offset + matches.length;
  const hasMore = end < total;
  const heading = location ? "Vị trí trưng bày" : "Tác phẩm";
  const text =
    total > chatPageSize || offset
      ? heading + " " + (offset + 1) + "–" + end + " trong " + total + (hasMore ? "" : " · Đã xem hết")
      : location
        ? heading
        : "Mình tìm thấy " + matches.length + " tác phẩm phù hợp.";
  return {
    context,
    text: offline ? text + "\nĐang dùng dữ liệu đã tải." : text,
    more: hasMore,
    items: matches.map((work, i) => ({
      work,
      number: offset + i + 1,
      detail: location ? work.displayLocation || "Chưa cập nhật vị trí" : authorCredit(work),
    })),
  };
}
