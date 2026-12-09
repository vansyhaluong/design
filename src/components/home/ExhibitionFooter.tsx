"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowUp, Clock, Globe, Mail, MapPin, Phone } from "lucide-react";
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
      aria-label="Chân trang Trường Cao đẳng Công nghệ Thủ Đức"
      className="mt-16 border-t border-[#e7e7e9] pt-10 pb-6"
    >
      {/* Layer 1: TDC College & Exhibition Visit Strip */}
      <div className="rounded-[16px] bg-[#faf9fb] p-6 ring-1 ring-black/[0.045] sm:p-8">
        <div className="flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <div className="flex items-center gap-3.5">
              <Image
                src="/images/logo-fit-tdc.png"
                alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
                width={48}
                height={48}
                className="h-12 w-12 shrink-0 object-contain"
              />
              <div className="brand-title min-w-0">
                <p className="text-[18px] font-bold leading-snug tracking-[-0.015em] text-[#0d0c22] sm:text-[20px]">
                  Trường Cao Đẳng Công Nghệ Thủ Đức
                </p>
                <p className="mt-0.5 text-[13px] font-semibold text-[#524b63]">
                  Khoa Công nghệ Thông tin
                </p>
              </div>
            </div>

            <p className="mt-3.5 text-[14px] leading-[1.65] text-[#524b63]">
              Không gian trưng bày và bình chọn trực tuyến các đồ án thiết kế đồ
              họa của sinh viên Khoa Công nghệ Thông tin, Trường Cao Đẳng Công
              Nghệ Thủ Đức (Thu Duc College of Technology), nơi giới thiệu sản
              phẩm sáng tạo về nhận diện, in ấn, nhiếp ảnh và truyền thông thị
              giác.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-[#6e6d7a]">
              <span>
                <strong className="font-semibold text-[#0d0c22] tabular-nums">
                  {artworksCount}
                </strong>{" "}
                tác phẩm trưng bày
              </span>
              <span
                aria-hidden="true"
                className="hidden h-3.5 w-px bg-[#e7e7e9] sm:inline-block"
              />
              <span>
                <strong className="font-semibold text-[#0d0c22] tabular-nums">
                  {totalVotes.toLocaleString("vi-VN")}
                </strong>{" "}
                lượt bình chọn
              </span>
              <span
                aria-hidden="true"
                className="hidden h-3.5 w-px bg-[#e7e7e9] sm:inline-block"
              />
              <span>
                <strong className="font-semibold text-[#0d0c22] tabular-nums">
                  {EXHIBITION_THEMES.length}
                </strong>{" "}
                chủ đề sáng tạo
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:items-end">
            <div className="space-y-2 text-[13px] text-[#524b63] lg:text-right">
              <p className="inline-flex items-start gap-2 lg:flex-row-reverse">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ea4c89]" />
                <span>
                  53 Võ Văn Ngân, Phường Linh Chiểu, TP. Thủ Đức, TP. Hồ Chí
                  Minh
                </span>
              </p>
              <p className="inline-flex items-center gap-2 lg:flex-row-reverse">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#6e6d7a]" />
                <span>Mở cửa tham quan 08:00 đến 17:30 (Thứ 2 đến Thứ 7)</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onJumpToSection("photos-heading")}
                className="inline-flex h-9 cursor-pointer items-center justify-center rounded-full bg-[#0d0c22] px-4.5 text-[13px] font-medium text-white transition-[background-color,transform] duration-200 hover:bg-[#3a3546] active:scale-[0.98]"
              >
                Khám phá tác phẩm
              </button>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-medium text-[#0d0c22] ring-1 ring-black/[0.07] transition-colors hover:bg-[#f3f3f6]"
              >
                <span>Lên đầu trang</span>
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Layer 2: Structured 4-Column Directory */}
      <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 px-1 sm:grid-cols-4">
        {/* Column 1: Explore */}
        <div>
          <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-[#0d0c22]">
            Khám phá
          </h3>
          <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#6e6d7a]">
            <li>
              <button
                type="button"
                onClick={onResetToAllWorks}
                className="cursor-pointer transition-colors hover:text-[#0d0c22]"
              >
                Tất cả tác phẩm
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onJumpToSection("themes-heading")}
                className="cursor-pointer transition-colors hover:text-[#0d0c22]"
              >
                Chủ đề trưng bày
              </button>
            </li>
            <li>
              <Link
                href="/ranking"
                className="transition-colors hover:text-[#0d0c22]"
              >
                Xếp hạng 3D
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onJumpToSection("leaderboard-heading")}
                className="cursor-pointer transition-colors hover:text-[#0d0c22]"
              >
                Top bình chọn
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onJumpToSection("students-heading")}
                className="cursor-pointer transition-colors hover:text-[#0d0c22]"
              >
                Gương mặt tác giả
              </button>
            </li>
          </ul>
        </div>

        {/* Column 2: Themes */}
        <div>
          <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-[#0d0c22]">
            Chủ đề nổi bật
          </h3>
          <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#6e6d7a]">
            {EXHIBITION_THEMES.slice(0, 4).map((theme) => (
              <li key={theme.id}>
                <button
                  type="button"
                  onClick={() => onSelectTheme(theme.id)}
                  className="cursor-pointer text-left transition-colors hover:text-[#0d0c22]"
                >
                  {theme.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3: Exhibition Spaces & Submission */}
        <div>
          <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-[#0d0c22]">
            Không gian &amp; Nộp bài
          </h3>
          <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#6e6d7a]">
            {EXHIBITION_HALLS.map((hall) => (
              <li key={hall}>
                <button
                  type="button"
                  onClick={() => onSelectLocation(hall)}
                  className="cursor-pointer text-left transition-colors hover:text-[#0d0c22]"
                >
                  {hall}
                </button>
              </li>
            ))}
            <li>
              <Link
                href="/my-artworks"
                prefetch={false}
                className="font-medium text-[#0d0c22] transition-colors hover:text-[#ea4c89]"
              >
                Nộp tác phẩm sinh viên
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 4: Official TDC College Contact */}
        <div>
          <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-[#0d0c22]">
            Liên hệ Trường TDC
          </h3>
          <ul className="mt-3.5 space-y-2.5 text-[13px] text-[#6e6d7a]">
            <li>
              <a
                href="tel:02838966825"
                className="inline-flex items-center gap-2 transition-colors hover:text-[#0d0c22] tabular-nums"
              >
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#6e6d7a]" />
                <span>(028) 3896 6825</span>
              </a>
            </li>
            <li>
              <a
                href="tel:02838970023"
                className="inline-flex items-center gap-2 transition-colors hover:text-[#0d0c22] tabular-nums"
              >
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#6e6d7a]" />
                <span>(028) 3897 0023</span>
              </a>
            </li>
            <li>
              <a
                href="mailto:tdc@tdc.edu.vn"
                className="inline-flex items-center gap-2 transition-colors hover:text-[#0d0c22]"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#6e6d7a]" />
                <span>tdc@tdc.edu.vn</span>
              </a>
            </li>
            <li>
              <a
                href="https://tdc.edu.vn"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 transition-colors hover:text-[#0d0c22]"
              >
                <Globe className="h-3.5 w-3.5 shrink-0 text-[#6e6d7a]" />
                <span>tdc.edu.vn</span>
              </a>
            </li>
            <li>
              <Link
                href="/admin"
                prefetch={false}
                className="transition-colors hover:text-[#0d0c22]"
              >
                Khu vực quản trị &amp; duyệt bài
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Layer 3: Official College Copyright Bar */}
      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#e7e7e9] px-1 pt-5 text-[13px] text-[#6e6d7a]">
        <p>© 2026 Trường Cao Đẳng Công Nghệ Thủ Đức — Khoa Công nghệ Thông tin</p>
        <p>53 Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức, TP. Hồ Chí Minh</p>
      </div>
    </footer>
  );
}
