import { TriangleAlert } from "lucide-react";

export interface AuthorIdentityWarningProps {
  studentId: string;
  currentName: string;
  otherNames: string[];
}

export function AuthorIdentityWarning({
  studentId,
  currentName,
  otherNames,
}: AuthorIdentityWarningProps) {
  if (otherNames.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-w-0 items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12.5px] leading-relaxed text-amber-900 [[data-gallery-theme=dark]_&]:border-[#745421] [[data-gallery-theme=dark]_&]:bg-[#362a16] [[data-gallery-theme=dark]_&]:text-[#ffd489]"
    >
      <TriangleAlert
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-amber-700 [[data-gallery-theme=dark]_&]:text-[#ffd489]"
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="font-semibold wrap-anywhere">
          MSSV{" "}
          <span className="font-mono font-bold wrap-anywhere">{studentId}</span>{" "}
          đang gắn với tên tác giả khác
        </p>

        <dl className="grid min-w-0 grid-cols-1 gap-x-2 gap-y-0.5 text-[12px] sm:grid-cols-[auto_1fr]">
          <dt className="font-medium text-amber-800 [[data-gallery-theme=dark]_&]:text-[#ffd489]">
            Tên hiện tại
          </dt>
          <dd className="min-w-0 font-semibold wrap-anywhere">{currentName}</dd>

          <dt className="font-medium text-amber-800 [[data-gallery-theme=dark]_&]:text-[#ffd489]">
            Tên khác
          </dt>
          <dd className="min-w-0 wrap-anywhere">
            <ul className="flex min-w-0 flex-wrap gap-x-1.5 gap-y-0.5">
              {otherNames.map((name, index) => (
                <li
                  key={`${name}-${index}`}
                  className="max-w-full font-medium wrap-anywhere"
                >
                  {name}
                  {index < otherNames.length - 1 ? "," : ""}
                </li>
              ))}
            </ul>
          </dd>
        </dl>

        <p className="text-[11.5px] text-amber-800 wrap-anywhere [[data-gallery-theme=dark]_&]:text-[#ffd489]">
          Hãy kiểm tra lại họ tên và MSSV trước khi duyệt
        </p>
      </div>
    </div>
  );
}
