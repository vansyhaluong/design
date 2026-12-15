"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowUp, Globe, Mail, Phone } from "lucide-react";
import type { ExhibitionTheme } from "@/lib/gallery-bento";

interface ExhibitionFooterProps {
  themes: ExhibitionTheme[];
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
  themes,
  artworksCount,
  totalVotes,
  onSelectTheme,
  onSelectLocation,
  onJumpToSection,
  onResetToAllWorks,
}: ExhibitionFooterProps) {
  return (
    <footer
      aria-label="Chân trang Trường Cao Đẳng Công Nghệ Thủ Đức"
      className="relative isolate mt-8 w-full overflow-hidden border-t border-[#e7e7e9] bg-white text-[#0d0c22]"
    >
      {/* Full-bleed panoramic graphic design landscape artwork with soft top fade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[300px] select-none sm:h-[440px] lg:h-[520px] [mask-image:linear-gradient(to_bottom,transparent_0%,rgba(0,0,0,0.12)_28%,black_78%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,rgba(0,0,0,0.12)_28%,black_78%)]"
      >
        <Image
          src="/images/footer-graphic-landscape.jpg"
          alt=""
          fill
          sizes="100vw"
          quality={90}
          className="object-cover object-bottom"
        />
      </div>

      {/* Upper Navigation & Brand Grid — generous bottom padding reveals the full graphic landscape */}
      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 pt-14 pb-52 sm:px-6 sm:pb-64 lg:px-10 lg:pb-[320px]">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[1.6fr_repeat(4,minmax(0,1fr))] lg:gap-x-8">
          {/* Brand Column */}
          <div className="col-span-2 max-w-sm lg:col-span-1">
            <button
              type="button"
              onClick={onResetToAllWorks}
              className="group inline-flex cursor-pointer items-center gap-2.5 text-left focus:outline-none"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e7e7e9] bg-white p-1 transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none motion-reduce:transform-none">
                <Image
                  src="/images/logo-fit-tdc.png"
                  alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
                  width={28}
                  height={28}
                  className="h-7 w-7 object-contain"
                />
              </span>
              <span className="brand-title text-[21px] font-bold leading-tight text-[#0d0c22] sm:text-[23px]">
                Trường Cao Đẳng Công Nghệ Thủ Đức
              </span>
            </button>

            <p className="mt-4 text-[13.5px] leading-6 text-[#6e6d7a]">
              Không gian trưng bày và bình chọn trực tuyến các đồ án thiết kế đồ
              họa của sinh viên Khoa Công nghệ Thông tin.
            </p>

            <p className="mt-3.5 text-[13px] leading-5 text-[#6e6d7a]">
              Tổ chức bởi{" "}
              <span className="font-medium text-[#0d0c22]">
                Khoa Công nghệ Thông tin
              </span>
            </p>
            <p className="mt-1 text-[12.5px] leading-5 text-[#6e6d7a]">
              53 Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức, TP. HCM
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#6e6d7a] tabular-nums">
              <span>
                <strong className="font-semibold text-[#0d0c22]">
                  {artworksCount}
                </strong>{" "}
                tác phẩm
              </span>
              <span>
                <strong className="font-semibold text-[#0d0c22]">
                  {totalVotes.toLocaleString("vi-VN")}
                </strong>{" "}
                lượt bình chọn
              </span>
            </div>

            {/* Minimal circular ghost contact icons (matching BeUI Landscape Footer) */}
            <div className="mt-4 flex items-center gap-1">
              <a
                href="mailto:tdc@tdc.edu.vn"
                aria-label="Gửi email tới tdc@tdc.edu.vn"
                title="tdc@tdc.edu.vn"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#6e6d7a] transition-colors duration-150 hover:bg-[#f3f3f6] hover:text-[#0d0c22]"
              >
                <Mail className="h-4 w-4" />
              </a>
              <a
                href="https://tdc.edu.vn/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Trang chủ Trường Cao Đẳng Công Nghệ Thủ Đức"
                title="tdc.edu.vn"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#6e6d7a] transition-colors duration-150 hover:bg-[#f3f3f6] hover:text-[#0d0c22]"
              >
                <Globe className="h-4 w-4" />
              </a>
              <a
                href="tel:02838966825"
                aria-label="Gọi điện thoại (028) 3896 6825"
                title="(028) 3896 6825"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#6e6d7a] transition-colors duration-150 hover:bg-[#f3f3f6] hover:text-[#0d0c22]"
              >
                <Phone className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                aria-label="Lên đầu trang"
                title="Lên đầu trang"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#6e6d7a] transition-colors duration-150 hover:bg-[#f3f3f6] hover:text-[#0d0c22]"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Column 1: Khám phá */}
          <nav aria-label="Khám phá triển lãm">
            <h3 className="text-[11.5px] font-medium tracking-[0.06em] text-[#6e6d7a] uppercase">
              Khám phá
            </h3>
            <ul className="mt-3.5 space-y-0.5 text-[13.5px] text-[#6e6d7a]">
              <li>
                <button
                  type="button"
                  onClick={onResetToAllWorks}
                  className="inline-flex min-h-8 cursor-pointer items-center text-left transition-colors duration-150 hover:text-[#0d0c22]"
                >
                  Tất cả tác phẩm
                </button>
              </li>
              {themes.length > 0 && <li>
                <button
                  type="button"
                  onClick={() => onJumpToSection("themes-heading")}
                  className="inline-flex min-h-8 cursor-pointer items-center text-left transition-colors duration-150 hover:text-[#0d0c22]"
                >
                  Chủ đề trưng bày
                </button>
              </li>}
              <li>
                <button
                  type="button"
                  onClick={() => onJumpToSection("leaderboard-heading")}
                  className="inline-flex min-h-8 cursor-pointer items-center text-left transition-colors duration-150 hover:text-[#0d0c22]"
                >
                  Top bình chọn
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onJumpToSection("students-heading")}
                  className="inline-flex min-h-8 cursor-pointer items-center text-left transition-colors duration-150 hover:text-[#0d0c22]"
                >
                  Gương mặt tác giả
                </button>
              </li>
              <li>
                <Link
                  href="/ranking"
                  className="inline-flex min-h-8 items-center font-medium text-[#0d0c22] transition-colors duration-150 hover:text-[#ea4c89]"
                >
                  Xếp hạng 3D
                </Link>
              </li>
            </ul>
          </nav>

          {/* Column 2: Chủ đề */}
          {themes.length > 0 && <nav aria-label="Chủ đề nổi bật">
            <h3 className="text-[11.5px] font-medium tracking-[0.06em] text-[#6e6d7a] uppercase">
              Chủ đề
            </h3>
            <ul className="mt-3.5 space-y-0.5 text-[13.5px] text-[#6e6d7a]">
              {themes.map((theme) => (
                <li key={theme.id}>
                  <button
                    type="button"
                    onClick={() => onSelectTheme(theme.id)}
                    className="inline-flex min-h-8 cursor-pointer items-center text-left transition-colors duration-150 hover:text-[#0d0c22]"
                  >
                    {theme.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>}

          {/* Column 3: Không gian */}
          <nav aria-label="Không gian trưng bày">
            <h3 className="text-[11.5px] font-medium tracking-[0.06em] text-[#6e6d7a] uppercase">
              Không gian
            </h3>
            <ul className="mt-3.5 space-y-0.5 text-[13.5px] text-[#6e6d7a]">
              {EXHIBITION_HALLS.map((hall) => (
                <li key={hall}>
                  <button
                    type="button"
                    onClick={() => onSelectLocation(hall)}
                    className="inline-flex min-h-8 cursor-pointer items-center text-left transition-colors duration-150 hover:text-[#0d0c22]"
                  >
                    {hall}
                  </button>
                </li>
              ))}
              <li>
                <Link
                  href="/my-artworks"
                  prefetch={false}
                  className="inline-flex min-h-8 items-center font-medium text-[#0d0c22] transition-colors duration-150 hover:text-[#ea4c89]"
                >
                  Nộp tác phẩm sinh viên
                </Link>
              </li>
            </ul>
          </nav>

          {/* Column 4: Liên hệ TDC */}
          <nav aria-label="Liên hệ Trường TDC">
            <h3 className="text-[11.5px] font-medium tracking-[0.06em] text-[#6e6d7a] uppercase">
              Liên hệ TDC
            </h3>
            <ul className="mt-3.5 space-y-0.5 text-[13.5px] text-[#6e6d7a]">
              <li>
                <a
                  href="tel:02838966825"
                  className="inline-flex min-h-8 items-center tabular-nums transition-colors duration-150 hover:text-[#0d0c22]"
                >
                  (028) 3896 6825
                </a>
              </li>
              <li>
                <a
                  href="tel:02838970023"
                  className="inline-flex min-h-8 items-center tabular-nums transition-colors duration-150 hover:text-[#0d0c22]"
                >
                  (028) 3897 0023
                </a>
              </li>
              <li>
                <a
                  href="mailto:tdc@tdc.edu.vn"
                  className="inline-flex min-h-8 items-center transition-colors duration-150 hover:text-[#0d0c22]"
                >
                  tdc@tdc.edu.vn
                </a>
              </li>
              <li>
                <a
                  href="https://tdc.edu.vn/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-8 items-center transition-colors duration-150 hover:text-[#0d0c22]"
                >
                  tdc.edu.vn
                </a>
              </li>
              <li>
                <Link
                  href="/admin"
                  prefetch={false}
                  className="inline-flex min-h-8 items-center font-medium text-[#0d0c22] transition-colors duration-150 hover:text-[#ea4c89]"
                >
                  Quản trị và duyệt bài
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
