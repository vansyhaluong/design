import type { Intent, Plan, WorkDetail } from "@/lib/assistant/types";

export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const voteCount =
  /\b(?:bao nhieu|may|so) (?:luot )?(?:binh chon|vote|thich|tim|phieu(?: bau| binh chon)?)\b/;
const voteAction = /\b(binh chon|vote|tha tim|bo phieu)\b/;

// Remove the question before matching titles: "mấy" and the project "Mây"
// become the same word once accents are removed.
const rankQuestion =
  /\b(?:(?:(?:xep |dung )?hang|top)(?: thu)?|(?:dung|xep|vi tri) thu|thu hang)(?: la)? (?:bao nhieu|may|nao)\b|\b(?:thu hang|(?<!bang )xep hang) cua\b/;

export function rankSubject(q: string) {
  if (!rankQuestion.test(q)) return;
  return q
    .replace(rankQuestion, " ")
    .replace(/\b(?:trong|tren|tai|cua) (?:bang xep hang|bxh|(?:su kien|trien lam) (?:nay|do))\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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
    /\b(top|xep hang|dan dau|dung (?:thu |hang )?(?:nhat|1)|hang nhat|(?<!bao )nhieu (luot )?(vote|binh chon|phieu)|yeu thich nhat)\b/.test(
      q,
    )
  )
    intent = "ranking";
  else if (voteAction.test(q)) intent = "vote";
  else if (/\b(o dau|vi tri|dia diem|phong nao|noi trung bay)\b/.test(q)) intent = "location";
  else if (
    (q === "lich" || /\b(su kien|trien lam|dang dien ra)\b/.test(q)) &&
    !/\b(tac pham|du an|tim|website|video|app|bo suu tap)\b/.test(q)
  )
    intent = "events";
  return { intent, keywords: q };
}

export function requestedDetail(q: string): WorkDetail | undefined {
  if (rankQuestion.test(q)) return "rank";
  if (voteCount.test(q)) return "votes";
  if (voteAction.test(q)) return "voteGuide";
  if (/\b(bao nhieu|may|so) (tam |hinh )?anh\b/.test(q)) return "images";
  if (/\b(link|duong dan|truy cap|trai nghiem)\b/.test(q)) return "link";
  if (/\bchu de\b/.test(q)) return "theme";
  if (/\b(o dau|vi tri|trung bay|dia diem|phong nao)\b/.test(q)) return "location";
  if (/\bkhoa\b/.test(q)) return "department";
  if (/\bsu kien\b/.test(q)) return "event";
  if (/\b(ai|tac gia)\b/.test(q)) return "author";
  if (/\b(mo ta|lam ve|noi dung|y tuong|chi tiet|gioi thieu)\b/.test(q)) return "description";
}

export function isShortDetail(q: string, detail?: WorkDetail) {
  // Reduce vote-count variants to one phrase before matching conversational fillers.
  const phrase = detail === "votes" ? q.replace(voteCount, "so phieu") : q;
  return /^(?:(?:con|vay|cho minh|cho toi|minh|xin|xem|co|duoc|thuoc|gui minh) )*(?:link|duong dan|trai nghiem|mo ta|lam ve|noi dung|y tuong|chu de|chi tiet|cua ai|ai lam|tac gia|khoa nao|vi tri|dia diem|o dau|trung bay o dau|su kien nao|so phieu|(?:bao nhieu|may|so) anh)(?: trai nghiem| la ai| la gi| gi| nao| dau| o dau| khong| ko| voi| di| duoc khong| website| app| cua no| vay| the| a| nhi| nha)*$/.test(
    phrase,
  );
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

export function moreResults(question: string) {
  return /^(?:(?:cho minh|cho toi|minh muon|cho xem) )?(?:xem them|them nua|tiep|tiep theo|xem tiep|con nua|con gi nua|con ket qua nao|con tac pham nao|trang tiep theo)(?: tac pham| ket qua| nua| khong| ko| di| voi| nha| nhe| vay| a)*$/.test(
    normalize(question),
  );
}
