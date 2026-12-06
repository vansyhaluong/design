"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { ArrowRight, Heart, MapPin, Sparkles } from "lucide-react";
import type { GalleryArtwork } from "@/lib/gallery-data";
import { getStudentBioMeta, type StudentBioMeta } from "@/lib/student-profiles";

interface StudentSpotlightSectionProps {
  artworks: GalleryArtwork[];
  likedIds: Record<string, boolean>;
  onSelectStudent: (studentName: string) => void;
  onSelectArtwork: (artworkId: string) => void;
  onViewAllStudents: () => void;
}

interface RankedStudent {
  name: string;
  studentClass: string;
  primaryCategory: string;
  location: string;
  totalVotes: number;
  artworks: GalleryArtwork[];
  meta: StudentBioMeta;
}

export function StudentSpotlightSection({
  artworks,
  likedIds,
  onSelectStudent,
  onSelectArtwork,
  onViewAllStudents,
}: StudentSpotlightSectionProps) {
  const [selectedName, setSelectedName] = useState<string | null>(null);

  const rankedStudents = useMemo<RankedStudent[]>(() => {
    const grouped = new Map<string, GalleryArtwork[]>();

    for (const item of artworks) {
      const existing = grouped.get(item.studentName) ?? [];
      existing.push(item);
      grouped.set(item.studentName, existing);
    }

    return Array.from(grouped.entries())
      .map(([name, items]) => {
        const sortedItems = [...items].sort(
          (a, b) =>
            b.votesCount +
            (likedIds[b.id] ? 1 : 0) -
            (a.votesCount + (likedIds[a.id] ? 1 : 0))
        );
        const topWork = sortedItems[0];
        const totalVotes = sortedItems.reduce(
          (sum, art) => sum + art.votesCount + (likedIds[art.id] ? 1 : 0),
          0
        );

        return {
          name,
          studentClass: topWork?.studentClass || "Đồ họa",
          primaryCategory: topWork?.category || "Thiết kế Đồ họa",
          location: topWork?.location || "Sảnh trưng bày A",
          totalVotes,
          artworks: sortedItems,
          meta: getStudentBioMeta(
            name,
            topWork?.category || "Thiết kế Đồ họa",
            topWork?.imageUrl || "/images/login-posters/poster-1.webp"
          ),
        };
      })
      .sort((a, b) => b.totalVotes - a.totalVotes);
  }, [artworks, likedIds]);

  if (rankedStudents.length === 0) return null;

  const topFour = rankedStudents.slice(0, 4);
  const activeIndex = selectedName
    ? Math.max(
        0,
        topFour.findIndex((s) => s.name === selectedName)
      )
    : 0;
  const activeStudent = topFour[activeIndex] ?? rankedStudents[0];
  const featuredWork = activeStudent.artworks[0];
  const rankLabel = String(activeIndex + 1).padStart(2, "0");

  return (
    <section aria-labelledby="students-heading" className="mt-14">
      {/* Header Row */}
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h2
            id="students-heading"
            className="text-[18.5px] font-semibold tracking-[-0.005em] text-[#23272F]"
          >
            Gương mặt tác giả
          </h2>
          <span className="hidden text-[12px] font-normal text-[#98A0AE] sm:inline">
            Tác giả dẫn đầu bình chọn
          </span>
        </div>

        <button
          type="button"
          onClick={onViewAllStudents}
          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#7E8594] transition-colors hover:text-[#181B22]"
        >
          <span>Tất cả {rankedStudents.length} tác giả</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Main Editorial Author Spotlight Card */}
      <div className="overflow-hidden rounded-[16px] bg-[#FAFBFD] ring-1 ring-black/[0.05]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Top Author Portrait Photo */}
          <div className="relative min-h-[280px] overflow-hidden bg-[#ECEEF2] sm:min-h-[320px] lg:col-span-4 lg:min-h-[348px]">
            <Image
              key={activeStudent.meta.portraitUrl}
              src={activeStudent.meta.portraitUrl}
              alt={`Chân dung tác giả ${activeStudent.name}`}
              fill
              sizes="(max-width: 1024px) 92vw, 32vw"
              className="object-cover object-top transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.02]"
            />

            <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/25 to-transparent" />

            <div className="absolute top-3.5 left-3.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1 text-[11.5px] font-semibold text-[#181B22] shadow-[0_2px_10px_rgba(15,23,42,0.10)] backdrop-blur-md">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#EF4444]"
                />
                <span className="tabular-nums">Top {rankLabel}</span>
                {activeIndex === 0 && (
                  <span className="font-normal text-[#6B7280]">· Dẫn đầu</span>
                )}
              </span>
            </div>
          </div>

          {/* Right: Author Personal Information & Featured Work */}
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-8">
            <div>
              {/* Name, Class & Handle */}
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-[22px] font-semibold tracking-[-0.025em] text-[#181B22] sm:text-[26px]">
                    {activeStudent.name}
                  </h3>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-[#5B6270] ring-1 ring-black/[0.06]">
                    {activeStudent.studentClass}
                  </span>
                </div>

                <span className="text-[12.5px] font-normal text-[#98A0AE]">
                  {activeStudent.meta.portfolioHandle}
                </span>
              </div>

              {/* Bio / Artist Statement */}
              <p className="mt-3 max-w-2xl text-[13.5px] leading-[1.7] text-[#5B6270]">
                {activeStudent.meta.bio}
              </p>

              {/* Personal Info Grid */}
              <dl className="my-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-[#ECEEF2] py-5 sm:grid-cols-4">
                <div>
                  <dt className="text-[11px] font-medium text-[#98A0AE]">
                    Chuyên ngành
                  </dt>
                  <dd className="mt-1 text-[13px] font-semibold text-[#1F242D]">
                    {activeStudent.meta.major}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium text-[#98A0AE]">
                    Sở trường
                  </dt>
                  <dd className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-[#1F242D]">
                    <Sparkles className="h-3 w-3 shrink-0 text-[#EF4444]" />
                    <span className="truncate">{activeStudent.meta.specialty}</span>
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium text-[#98A0AE]">
                    Quê quán
                  </dt>
                  <dd className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-[#1F242D]">
                    <MapPin className="h-3 w-3 shrink-0 text-[#98A0AE]" />
                    <span className="truncate">{activeStudent.meta.hometown}</span>
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium text-[#98A0AE]">
                    Tổng bình chọn
                  </dt>
                  <dd className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1F242D] tabular-nums">
                    <Heart className="h-3 w-3 fill-[#EF4444] text-[#EF4444]" />
                    <span>{activeStudent.totalVotes} lượt</span>
                  </dd>
                </div>
              </dl>
            </div>

            {/* Bottom Row: Top Work Quick Preview + Action Button */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              {featuredWork && (
                <button
                  type="button"
                  onClick={() => onSelectArtwork(featuredWork.id)}
                  className="group flex min-w-0 items-center gap-3 rounded-xl bg-white p-2 pr-4 text-left ring-1 ring-black/[0.05] transition-all duration-200 hover:ring-black/[0.12]"
                >
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[7px] bg-[#F5F6F8]">
                    <Image
                      src={featuredWork.imageUrl}
                      alt={featuredWork.title}
                      fill
                      sizes="48px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-normal text-[#98A0AE]">
                      Tác phẩm tiêu biểu · {activeStudent.location}
                    </p>
                    <p className="truncate text-[13px] font-semibold text-[#1F242D] group-hover:text-[#EF4444] transition-colors">
                      {featuredWork.title}
                    </p>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => onSelectStudent(activeStudent.name)}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[#181B22] px-5 text-[12.5px] font-medium text-white transition-all duration-200 hover:bg-[#2B303C] active:scale-[0.98]"
              >
                <span>Xem tác phẩm của tác giả</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Switcher for Top 4 Authors */}
      {topFour.length > 1 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          {topFour.map((student, idx) => {
            const isCurrent = student.name === activeStudent.name;
            return (
              <button
                key={student.name}
                type="button"
                onClick={() => setSelectedName(student.name)}
                aria-pressed={isCurrent}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] transition-all duration-200 ${
                  isCurrent
                    ? "bg-[#181B22] font-medium text-white"
                    : "bg-[#F5F6F8] font-normal text-[#6B7280] hover:bg-[#ECEEF2] hover:text-[#181B22]"
                }`}
              >
                <span
                  className={`tabular-nums ${
                    isCurrent ? "text-white/70" : "text-[#A5ABB7]"
                  }`}
                >
                  0{idx + 1}
                </span>
                <span>{student.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
