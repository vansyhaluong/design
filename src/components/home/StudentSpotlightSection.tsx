"use client";

import { projectLabel } from "@/lib/public-project";

import { useMemo, useState } from "react";
import Image from "next/image";
import { ArrowRight, Heart, MapPin, Sparkles } from "lucide-react";
import type { GalleryArtwork } from "@/lib/gallery-data";
import { artworkFormatLabel } from "@/components/shared/ArtworkVote";
import { getStudentBioMeta, type StudentBioMeta } from "@/lib/student-profiles";

interface StudentSpotlightSectionProps {
  artworks: GalleryArtwork[];
  getDisplayVotes: (artwork: GalleryArtwork) => number;
  onSelectStudent: (authorGroup: string) => void;
  onSelectArtwork: (artworkId: string) => void;
  onViewAllStudents: () => void;
}

interface RankedStudent {
  id: string;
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
  getDisplayVotes,
  onSelectStudent,
  onSelectArtwork,
  onViewAllStudents,
}: StudentSpotlightSectionProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const rankedStudents = useMemo<RankedStudent[]>(() => {
    const grouped = new Map<string, GalleryArtwork[]>();

    for (const item of artworks) {
      const key = item.authorGroup ?? item.id;
      const existing = grouped.get(key) ?? [];
      existing.push(item);
      grouped.set(key, existing);
    }

    return Array.from(grouped.entries())
      .map(([id, items]) => {
        const name = items[0].studentName;
        const sortedItems = [...items].sort(
          (a, b) => getDisplayVotes(b) - getDisplayVotes(a)
        );
        const topWork = sortedItems[0];
        const totalVotes = sortedItems.reduce(
          (sum, art) => sum + getDisplayVotes(art),
          0
        );

        return {
          id, name,
          studentClass: topWork?.studentClass ?? "",
          primaryCategory: topWork.category,
          location: topWork?.location || "Sảnh trưng bày A",
          totalVotes,
          artworks: sortedItems,
          meta: getStudentBioMeta(
            name,
            topWork.category,
            topWork.imageUrl,
            topWork.isRealDbRecord
          ),
        };
      })
      .sort((a, b) => b.totalVotes - a.totalVotes);
  }, [artworks, getDisplayVotes]);

  if (rankedStudents.length === 0) return null;

  const topFour = rankedStudents.slice(0, 4);
  const activeIndex = selectedId
    ? Math.max(
        0,
        topFour.findIndex((s) => s.id === selectedId)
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
            className="text-[20px] font-bold tracking-[-0.015em] text-[#0d0c22]"
          >
            Gương mặt tác giả
          </h2>
          <span className="hidden text-[12px] font-normal text-[#98959f] sm:inline">
            Tác giả dẫn đầu bình chọn
          </span>
        </div>

        <button
          type="button"
          onClick={onViewAllStudents}
          className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#7b7194] transition-colors hover:text-[#0d0c22]"
        >
          <span>Tất cả {rankedStudents.length} tác giả</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Main Editorial Author Spotlight Card */}
      <div className="overflow-hidden rounded-[16px] bg-[#faf9fb] ring-1 ring-black/[0.05]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Top Author Portrait Photo */}
          <div className="relative min-h-[280px] overflow-hidden bg-[#ecebf0] sm:min-h-[320px] lg:col-span-4 lg:min-h-[348px]">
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
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1 text-[11.5px] font-semibold text-[#0d0c22] shadow-[0_2px_10px_rgba(15,23,42,0.10)] backdrop-blur-md">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[#ea4c89]"
                />
                <span className="tabular-nums">Top {rankLabel}</span>
                {activeIndex === 0 && (
                  <span className="font-normal text-[#6e6d7a]">· Dẫn đầu</span>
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
                  <h3 className="text-[22px] font-semibold tracking-[-0.025em] text-[#0d0c22] sm:text-[26px]">
                    {activeStudent.name}
                  </h3>
                  {activeStudent.studentClass && (
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-[#524b63] ring-1 ring-black/[0.06]">
                      {activeStudent.studentClass}
                    </span>
                  )}
                </div>

                <span className="text-[12.5px] font-normal text-[#98959f]">
                  {activeStudent.meta.portfolioHandle}
                </span>
              </div>

              {/* Bio / Artist Statement */}
              <p className="mt-3 max-w-2xl text-[13.5px] leading-[1.7] text-[#524b63]">
                {activeStudent.meta.bio}
              </p>

              {/* Personal Info Grid */}
              <dl className="my-6 grid grid-cols-2 gap-x-4 gap-y-4 border-y border-[#ecebf0] py-5 sm:grid-cols-4 sm:gap-x-6">
                <div className="min-w-0">
                  <dt className="text-[11px] font-medium text-[#98959f]">
                    {featuredWork.isRealDbRecord ? "Khoa" : "Chuyên ngành"}
                  </dt>
                  <dd className="mt-1 text-[13px] font-semibold wrap-anywhere text-[#0d0c22]">
                    {featuredWork.isRealDbRecord ? featuredWork.departmentName || "Chưa gán khoa" : activeStudent.meta.major}
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-[11px] font-medium text-[#98959f]">
                    {featuredWork.isRealDbRecord ? "Định dạng" : "Sở trường"}
                  </dt>
                  <dd className="mt-1 flex min-w-0 items-center gap-1 text-[13px] font-semibold text-[#0d0c22]">
                    <Sparkles className="h-3 w-3 shrink-0 text-[#ea4c89]" />
                    <span className="truncate">{featuredWork.isRealDbRecord ? artworkFormatLabel(featuredWork) : activeStudent.meta.specialty}</span>
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-[11px] font-medium text-[#98959f]">
                    {featuredWork.isRealDbRecord ? "Tác phẩm" : "Quê quán"}
                  </dt>
                  <dd className="mt-1 flex min-w-0 items-center gap-1 text-[13px] font-semibold text-[#0d0c22]">
                    {!featuredWork.isRealDbRecord && <MapPin className="h-3 w-3 shrink-0 text-[#98959f]" />}
                    <span className="truncate">{featuredWork.isRealDbRecord ? activeStudent.artworks.length : activeStudent.meta.hometown}</span>
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-[11px] font-medium text-[#98959f]">
                    Tổng bình chọn
                  </dt>
                  <dd className="mt-1 flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-[#0d0c22] tabular-nums">
                    <Heart className="h-3 w-3 shrink-0 fill-[#ea4c89] text-[#ea4c89]" />
                    <span className="truncate">{activeStudent.totalVotes} lượt</span>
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
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[7px] bg-[#f3f3f6]">
                    <Image
                      src={featuredWork.imageUrl}
                      alt={featuredWork.title}
                      fill
                      sizes="48px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-normal text-[#98959f]">
                      {featuredWork.project ? projectLabel(featuredWork.project.kind) : "Tác phẩm tiêu biểu"} · {activeStudent.location}
                    </p>
                    <p className="truncate text-[13px] font-semibold text-[#0d0c22] group-hover:text-[#ea4c89] transition-colors">
                      {featuredWork.title}
                    </p>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => onSelectStudent(activeStudent.id)}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[#0d0c22] px-5 text-[12.5px] font-medium text-white transition-all duration-200 hover:bg-[#3a3546] active:scale-[0.98]"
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
            const isCurrent = student.id === activeStudent.id;
            return (
              <button
                key={student.id}
                type="button"
                onClick={() => setSelectedId(student.id)}
                aria-pressed={isCurrent}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] transition-all duration-200 ${
                  isCurrent
                    ? "bg-[#0d0c22] font-medium text-white"
                    : "bg-[#f3f3f6] font-normal text-[#6e6d7a] hover:bg-[#ecebf0] hover:text-[#0d0c22]"
                }`}
              >
                <span
                  className={`tabular-nums ${
                    isCurrent ? "text-white/70" : "text-[#98959f]"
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
