"use client";

import Link from "next/link";
import { ArrowUp, Calendar, Mail, MapPin } from "lucide-react";
import { EXHIBITION_THEMES } from "@/lib/gallery-bento";

interface ExhibitionFooterProps {
  artworksCount: number;
  totalVotes: number;
  onSelectTheme: (themeId: string) => void;
  onSelectLocation: (location: string) => void;
  onJumpToSection: (sectionId: string) => void;
  onResetToAllWorks: () => void;
}

const EXHIBITION_HALLS = [
  "Sảnh trưng bày A",
  "Phòng triển lãm B2",
  "Studio Đồ họa C1",
  "Khu trưng bày ngoài trời",
];

export function ExhibitionFooter({
  artworksCount,
  totalVotes,
  onSelectTheme,
  onSelectLocation,
  onJumpToSection,
  onResetToAllWorks,
}: ExhibitionFooterProps) {
  return (
    <footer
      aria-label="Chân trang Triển lãm Đồ Họa TDC"
      className="mt-16 border-t border-[#F0F1F4] pt-10 pb-6"
    >
      {/* Layer 1: Exhibition Brand & Visit Strip */}
      <div className="rounded-[16px] bg-[#FAFBFD] p-6 ring-1 ring-black/[0.045] sm:p-8">
        <div className="flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="max-w-lg">
            <div className="flex flex-wrap items-center gap-3">
              <span className="brand-display inline-block -rotate-[1.5deg] text-[25px] font-normal leading-none tracking-[0.01em] text-[#111318]">
                Đồ Họa TDC
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#5B6270] ring-1 ring-black/[0.06]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#EF4444]"
                />
                Đang mở bình chọn 2026
              </span>
            </div>

            <p className="mt-3 text-[13.5px] leading-[1.65] text-[#5B6270]">
              Không gian trưng bày và bình chọn trực tuyến các đồ án thiết kế đồ
              họa tiêu biểu của sinh viên TDC — nơi tôn vinh tư duy thị giác,
              chữ viết và nghệ thuật in ấn đương đại.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-[12.5px] text-[#98A0AE]">
              <span>
                <strong className="font-semibold text-[#1F242D] tabular-nums">
                  {artworksCount}
                </strong>{" "}
                tác phẩm trưng bày
              </span>
              <span aria-hidden="true" className="h-3.5 w-px bg-[#E5E7EB]" />
              <span>
                <strong className="font-semibold text-[#1F242D] tabular-nums">
                  {totalVotes.toLocaleString("vi-VN")}
                </strong>{" "}
                lượt bình chọn
              </span>
              <span aria-hidden="true" className="h-3.5 w-px bg-[#E5E7EB]" />
              <span>
                <strong className="font-semibold text-[#1F242D] tabular-nums">
                  {EXHIBITION_THEMES.length}
                </strong>{" "}
                chủ đề sáng tạo
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:items-end">
            <div className="space-y-1.5 text-[12.5px] text-[#5B6270] lg:text-right">
              <p className="inline-flex items-center gap-2 lg:flex-row-reverse">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#98A0AE]" />
                <span>Sảnh A &amp; Phòng B2 · Cao đẳng Công nghệ Thủ Đức</span>
              </p>
              <p className="inline-flex items-center gap-2 lg:flex-row-reverse">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#98A0AE]" />
                <span>08:00 – 17:30 · Mở bình chọn đến 15 Thg 4, 2026</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onJumpToSection("photos-heading")}
                className="inline-flex h-9 items-center justify-center rounded-full bg-[#181B22] px-4.5 text-[12.5px] font-medium text-white transition-all duration-200 hover:bg-[#2B303C] active:scale-[0.98]"
              >
                Khám phá tác phẩm
              </button>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-medium text-[#23272F] ring-1 ring-black/[0.07] transition-colors hover:bg-[#F5F6F8]"
              >
                <span>Lên đầu trang</span>
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Layer 2: Structured 4-Column Gallery Directory */}
      <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 px-1 sm:grid-cols-4">
        {/* Column 1: Explore */}
        <div>
          <h3 className="text-[12.5px] font-semibold tracking-[-0.01em] text-[#1F242D]">
            Khám phá
          </h3>
          <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#7E8594]">
            <li>
              <button
                type="button"
                onClick={onResetToAllWorks}
                className="transition-colors hover:text-[#181B22]"
              >
                Tất cả tác phẩm
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onJumpToSection("themes-heading")}
                className="transition-colors hover:text-[#181B22]"
              >
                Chủ đề trưng bày
              </button>
            </li>
            <li>
              <Link
                href="/ranking"
                className="transition-colors hover:text-[#181B22]"
              >
                Xếp hạng 3D
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onJumpToSection("leaderboard-heading")}
                className="transition-colors hover:text-[#181B22]"
              >
                Top bình chọn
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onJumpToSection("students-heading")}
                className="transition-colors hover:text-[#181B22]"
              >
                Gương mặt tác giả
              </button>
            </li>
          </ul>
        </div>

        {/* Column 2: Themes */}
        <div>
          <h3 className="text-[12.5px] font-semibold tracking-[-0.01em] text-[#1F242D]">
            Chủ đề nổi bật
          </h3>
          <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#7E8594]">
            {EXHIBITION_THEMES.slice(0, 4).map((theme) => (
              <li key={theme.id}>
                <button
                  type="button"
                  onClick={() => onSelectTheme(theme.id)}
                  className="text-left transition-colors hover:text-[#181B22]"
                >
                  {theme.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3: Exhibition Spaces */}
        <div>
          <h3 className="text-[12.5px] font-semibold tracking-[-0.01em] text-[#1F242D]">
            Không gian trưng bày
          </h3>
          <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#7E8594]">
            {EXHIBITION_HALLS.map((hall) => (
              <li key={hall}>
                <button
                  type="button"
                  onClick={() => onSelectLocation(hall)}
                  className="text-left transition-colors hover:text-[#181B22]"
                >
                  {hall}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 4: Account & Contact */}
        <div>
          <h3 className="text-[12.5px] font-semibold tracking-[-0.01em] text-[#1F242D]">
            Liên hệ &amp; Tài khoản
          </h3>
          <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#7E8594]">
            <li>
              <Link
                href="/login"
                prefetch={false}
                className="transition-colors hover:text-[#181B22]"
              >
                Đăng nhập bình chọn
              </Link>
            </li>
            <li>
              <Link
                href="/admin"
                prefetch={false}
                className="transition-colors hover:text-[#181B22]"
              >
                Khu vực quản trị
              </Link>
            </li>
            <li>
              <a
                href="mailto:dohoa@tdc.edu.vn"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-[#181B22]"
              >
                <Mail className="h-3.5 w-3.5 text-[#A5ABB7]" />
                <span>dohoa@tdc.edu.vn</span>
              </a>
            </li>
          </ul>

          {/* Clean Monochrome Social Links */}
          <div className="mt-4 flex items-center gap-2">
            <a
              href="https://www.behance.net"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Behance Đồ Họa TDC"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F6F8] text-[11px] font-bold text-[#6B7280] transition-colors hover:bg-[#181B22] hover:text-white"
            >
              Bē
            </a>
            <a
              href="https://www.instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram Đồ Họa TDC"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F6F8] text-[#6B7280] transition-colors hover:bg-[#181B22] hover:text-white"
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="14" height="14" rx="4" />
                <circle cx="10" cy="10" r="3.2" />
                <circle cx="14.2" cy="5.8" r="0.8" fill="currentColor" stroke="none" />
              </svg>
            </a>
            <a
              href="https://www.facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook Đồ Họa TDC"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F6F8] text-[#6B7280] transition-colors hover:bg-[#181B22] hover:text-white"
            >
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path d="M11.35 17v-6.15h2.06l.31-2.4h-2.37V6.92c0-.7.2-1.17 1.2-1.17h1.27V3.6c-.22-.03-.98-.1-1.86-.1-1.84 0-3.1 1.12-3.1 3.18v1.77H6.8v2.4h2.06V17h2.49Z" />
              </svg>
            </a>
          </div>
        </div>
      </div>

      {/* Layer 3: Quiet Bottom Copyright Bar */}
      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0F1F4] px-1 pt-5 text-[11.5px] text-[#A5ABB7]">
        <p>© 2026 Đồ Họa TDC · Triển lãm Đồ họa Sinh viên.</p>
        <p>Trưng bày &amp; bình chọn trực tuyến · Khóa 2022 – 2026</p>
      </div>
    </footer>
  );
}
