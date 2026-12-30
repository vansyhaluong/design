"use client";

import { useAssistantSession } from "@/components/home/AssistantSession";
import { answer } from "@/lib/assistant/conversation";
import { sensitive } from "@/lib/assistant/privacy";
import type { Catalog } from "@/lib/assistant/types";

export function useExhibitionAssistant(catalog: Catalog) {
  const { history, context, start, finish, selectWork } = useAssistantSession(
    [catalog.eventId, catalog.departmentId, catalog.year, catalog.themeId].join("|"),
  );

  const busy = history.length > 0 && !history.at(-1)?.reply;

  async function ask(value: string) {
    const question = value.trim();
    if (!question || busy) return;
    const privateData = sensitive(question);
    const shown = privateData ? "Thông tin cá nhân đã được ẩn" : question;

    start(shown);

    try {
      const response = privateData
        ? {
            text: "Bạn không cần gửi thông tin cá nhân. Hãy nhập tên tác phẩm hoặc hỏi cách nộp bài.",
            context,
          }
        : await answer(question, catalog, context);
      finish(shown, response);
    } catch {
      finish(shown, { text: "Mình chưa tra cứu được lúc này. Bạn thử lại nhé.", context });
    }
  }

  return { history, context, busy, selectWork, send: ask };
}
