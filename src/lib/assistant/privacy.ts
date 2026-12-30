import { normalize } from "@/lib/assistant/intent";

export function sensitive(text: string) {
  return (
    /@|\d{5,}|\b\d{2}[a-z]{1,5}\d{3,}\b|\b(mssv|ma so sinh vien|email|so dien thoai|mat khau)\b/i.test(
      normalize(text),
    ) ||
    text.includes("@") ||
    /(?:^|\D)(?:0|\+?84)(?:[\s.-]*\d){9}\b/.test(text)
  );
}
