"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { Calendar, ChevronLeft, ChevronRight, Heart, Images, Play, X } from "lucide-react";
import type { ArtworkAspect, GalleryArtwork } from "@/lib/gallery-data";
import type { ExhibitionEvent } from "@/types/database";
import { formatVideoDuration } from "@/lib/youtube";
import { useArtworkVoting } from "@/hooks/useArtworkVoting";
import {
  type ExhibitionTheme,
  matchesExhibitionTheme,
} from "@/lib/gallery-bento";
import { ArtworkLightbox } from "@/components/home/ArtworkLightbox";
import { TopLeaderboardSection } from "@/components/home/TopLeaderboardSection";
import { StudentSpotlightSection } from "@/components/home/StudentSpotlightSection";
import { ExhibitionKineticRibbon } from "@/components/home/ExhibitionKineticRibbon";
import { ExhibitionFooter } from "@/components/home/ExhibitionFooter";
import { ExhibitionBanner } from "@/components/home/ExhibitionBanner";
import { GriflanScrollStage } from "@/components/home/GriflanScrollStage";
import {
  ThemeDropdownMenu,
  type ThemeDropdownItem,
} from "@/components/home/ThemeDropdownMenu";
import {
  AlbumsSolidIcon,
  CaretDownSolidIcon,
  LocationsSolidIcon,
  PeopleSolidIcon,
  PhotosSolidIcon,
  RankingSolidIcon,
  SearchSolidIcon,
} from "@/components/home/GalleryIcons";

export type SidebarNavId =
  | "photos"
  | "albums"
  | "memories"
  | "people"
  | "locations";

interface ExhibitionGalleryHomeProps {
  artworks: GalleryArtwork[];
  themes?: ExhibitionTheme[];
  events?: ExhibitionEvent[];
  profileSlot: ReactNode;
}

const SECONDARY_NAV_ITEMS: Array<{
  id: Exclude<SidebarNavId, "photos" | "memories">;
  label: string;
  icon: typeof PhotosSolidIcon;
}> = [
  { id: "albums", label: "Bộ sưu tập", icon: AlbumsSolidIcon },
  { id: "people", label: "Tác giả", icon: PeopleSolidIcon },
  { id: "locations", label: "Không gian", icon: LocationsSolidIcon },
];

function getMasonryAspectClass(
  aspect: ArtworkAspect,
  mediaType?: GalleryArtwork["mediaType"]
): string {
  if (mediaType === "VIDEO") {
    return "aspect-video";
  }
  switch (aspect) {
    case "square":
      return "aspect-square";
    case "portrait":
      return "aspect-[4/5]";
    case "tall":
      return "aspect-[3/4]";
    case "landscape":
      return "aspect-[4/3]";
    case "wide":
      return "aspect-[3/2]";
    case "compact":
      return "aspect-[5/4]";
    default:
      return "aspect-[4/5]";
  }
}

function getMasonryColumnsClass(count: number): string {
  if (count <= 4) {
    return "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 xl:gap-6 items-start";
  }
  return "columns-2 sm:columns-3 lg:columns-5 gap-x-5 xl:gap-x-6";
}

export function ExhibitionGalleryHome({
  artworks,
  themes = [],
  events = [],
  profileSlot,
}: ExhibitionGalleryHomeProps) {
  const [activeNav, setActiveNav] = useState<SidebarNavId>("photos");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedYear, setSelectedYear] = useState<string>("2026");
  const [selectedEventId, setSelectedEventId] = useState<string>("ALL");
  const [isEventOpen, setIsEventOpen] = useState(false);
  const [isYearOpen, setIsYearOpen] = useState(false);
  const [selectedThemeId, setSelectedThemeId] = useState<string | null>(null);
  const [selectedChip, setSelectedChip] = useState<string | null>(null);

  const {
    likedIds,
    votingIds,
    voteErrorMsg,
    clearVoteError,
    getDisplayVotes,
    toggleVote,
  } = useArtworkVoting(artworks);

  const [activeArtworkId, setActiveArtworkId] = useState<string | null>(null);

  // Auto-open ArtworkLightbox when redirected from QR scan (?artwork=<slug>)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const artworkParam = params.get("artwork");
    if (!artworkParam) return;
    const matched = artworks.find(
      (a) => a.slug === artworkParam || a.id === artworkParam
    );
    if (matched) {
      setActiveArtworkId(matched.id);
    }
  }, [artworks]);

  const handleCloseLightbox = useCallback(() => {
    setActiveArtworkId(null);
    clearVoteError();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.has("artwork")) {
        params.delete("artwork");
        const nextUrl =
          window.location.pathname +
          (params.toString() ? `?${params.toString()}` : "") +
          window.location.hash;
        window.history.replaceState({}, "", nextUrl);
      }
    }
  }, [clearVoteError]);
  const [canScrollThemesLeft, setCanScrollThemesLeft] = useState(false);
  const [canScrollThemesRight, setCanScrollThemesRight] = useState(true);

  const yearRef = useRef<HTMLDivElement>(null);
  const eventRef = useRef<HTMLDivElement>(null);
  const themesRailRef = useRef<HTMLDivElement>(null);

  const updateThemesScrollState = useCallback(() => {
    const rail = themesRailRef.current;
    if (!rail) return;
    setCanScrollThemesLeft(rail.scrollLeft > 4);
    setCanScrollThemesRight(
      rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 4
    );
  }, []);

  useEffect(() => {
    const rail = themesRailRef.current;
    if (!rail) return;

    updateThemesScrollState();

    const observer = new ResizeObserver(() => {
      updateThemesScrollState();
    });
    observer.observe(rail);

    return () => observer.disconnect();
  }, [updateThemesScrollState, activeNav, searchQuery]);

  function handleScrollThemes(direction: "prev" | "next") {
    const rail = themesRailRef.current;
    if (!rail) return;
    const firstCard = rail.firstElementChild as HTMLElement | null;
    const gap = window.innerWidth >= 1024 ? 24 : 20;
    const step = firstCard ? firstCard.offsetWidth + gap : rail.clientWidth * 0.8;
    rail.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  }

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (yearRef.current && !yearRef.current.contains(target)) {
        setIsYearOpen(false);
      }
      if (eventRef.current && !eventRef.current.contains(target)) {
        setIsEventOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const availableYears = useMemo(() => {
    const years = Array.from(new Set(artworks.map((a) => a.year))).sort((a, b) =>
      b.localeCompare(a)
    );
    return ["Tất cả", ...years];
  }, [artworks]);

  const activeTheme = useMemo(
    () => themes.find((t) => t.id === selectedThemeId) ?? null,
    [selectedThemeId, themes]
  );

  const themeDropdownItems = useMemo<ThemeDropdownItem[]>(() => {
    return themes.map((theme) => {
      const thumbs = theme.thumbnails;
      const count = artworks.filter((art) =>
        matchesExhibitionTheme(art, theme)
      ).length;
      return {
        theme,
        count,
        preview: thumbs[0],
      };
    });
  }, [artworks, themes]);

  const secondaryGroups = useMemo(() => {
    if (activeNav === "albums") {
      return Array.from(new Set(artworks.map((a) => a.album)));
    }
    if (activeNav === "people") {
      return Array.from(new Set(artworks.map((a) => a.studentName)));
    }
    if (activeNav === "locations") {
      return Array.from(new Set(artworks.map((a) => a.location)));
    }
    return [];
  }, [activeNav, artworks]);

  const filteredArtworks = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return artworks.filter((item) => {
      if (selectedEventId !== "ALL" && item.eventId !== selectedEventId) {
        return false;
      }

      if (activeTheme) {
        if (!matchesExhibitionTheme(item, activeTheme)) return false;
      } else if (selectedYear !== "Tất cả" && item.year !== selectedYear) {
        return false;
      }

      if (selectedChip) {
        if (activeNav === "albums" && item.album !== selectedChip) return false;
        if (activeNav === "people" && item.studentName !== selectedChip) return false;
        if (activeNav === "locations" && item.location !== selectedChip) return false;
      }

      if (!normalizedQuery) return true;

      return (
        item.title.toLowerCase().includes(normalizedQuery) ||
        item.studentName.toLowerCase().includes(normalizedQuery) ||
        themes.some(t => matchesExhibitionTheme(item,t) && t.label.toLowerCase().includes(normalizedQuery)) ||
        item.category.toLowerCase().includes(normalizedQuery) ||
        item.album.toLowerCase().includes(normalizedQuery) ||
        item.location.toLowerCase().includes(normalizedQuery) ||
        (item.eventName ?? "").toLowerCase().includes(normalizedQuery)
      );
    });
  }, [
    artworks,
    searchQuery,
    selectedYear,
    selectedEventId,
    activeNav,
    selectedChip,
    activeTheme,
    themes,
  ]);

  const activeArtworkIndex = useMemo(() => {
    if (!activeArtworkId) return -1;
    return artworks.findIndex((a) => a.id === activeArtworkId);
  }, [activeArtworkId, artworks]);

  const activeArtwork =
    activeArtworkIndex >= 0 ? artworks[activeArtworkIndex] : null;

  function handleSelectNav(id: SidebarNavId) {
    setActiveNav(id);
    setSelectedChip(null);
    if (id !== "memories") {
      setSelectedThemeId(null);
    }
    if (id !== "photos" && selectedYear !== "Tất cả") {
      setSelectedYear("Tất cả");
    }
  }

  function handleSelectThemeFromDropdown(themeId: string) {
    setActiveNav("memories");
    setSelectedThemeId(themeId);
    setSelectedChip(null);
    setSearchQuery("");
    setSelectedYear("Tất cả");
    setTimeout(() => {
      document.getElementById("photos-heading")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 60);
  }

  function handleSelectAllThemesFromDropdown() {
    setActiveNav("memories");
    setSelectedThemeId(null);
    setSelectedChip(null);
    setSearchQuery("");
    setSelectedYear("Tất cả");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleToggleLike(id: string) {
    void toggleVote(id);
  }

  const sectionHeading = useMemo(() => {
    switch (activeNav) {
      case "albums":
        return "Bộ sưu tập";
      case "memories":
        return activeTheme ? `Chủ đề: ${activeTheme.label}` : "Tất cả tác phẩm theo chủ đề";
      case "people":
        return "Tác giả sinh viên";
      case "locations":
        return "Không gian trưng bày";
      default:
        return activeTheme ? `Chủ đề: ${activeTheme.label}` : "Tác phẩm";
    }
  }, [activeNav, activeTheme]);

  const totalVotes = useMemo(
    () => artworks.reduce((sum, item) => sum + getDisplayVotes(item), 0),
    [artworks, getDisplayVotes]
  );

  const showThemesRow = themes.length > 0 &&
    (activeNav === "photos" || activeNav === "memories") &&
    searchQuery.trim().length === 0;

  const isGalleryHome = activeNav === "photos" && searchQuery.trim().length === 0;
  const bannerArtworks = useMemo(() => {
    const prints: GalleryArtwork[] = [];
    for (const art of artworks) {
      if (art.mediaType === "VIDEO" || !art.imageUrl) continue;
      if (prints.some((print) => print.imageUrl === art.imageUrl)) continue;
      prints.push(art);
      if (prints.length === 3) break;
    }
    return prints;
  }, [artworks]);

  function openArtwork(id: string) {
    clearVoteError();
    setActiveArtworkId(id);
  }

  const ThemesHeading = isGalleryHome ? "h2" : "h1";
  const showDiscoverySections = isGalleryHome && !activeTheme;

  function handleSelectStudentFromSpotlight(studentName: string) {
    setActiveNav("people");
    setSelectedThemeId(null);
    setSelectedYear("Tất cả");
    setSelectedChip(studentName);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleViewAllStudents() {
    setActiveNav("people");
    setSelectedThemeId(null);
    setSelectedYear("Tất cả");
    setSelectedChip(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSelectThemeFromFooter(themeId: string) {
    setActiveNav("photos");
    setSearchQuery("");
    setSelectedChip(null);
    setSelectedThemeId(themeId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSelectLocationFromFooter(location: string) {
    setActiveNav("locations");
    setSearchQuery("");
    setSelectedThemeId(null);
    setSelectedYear("Tất cả");
    setSelectedChip(location);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleJumpToSection(sectionId: string) {
    if (activeNav !== "photos" || activeTheme || searchQuery.trim()) {
      setActiveNav("photos");
      setSelectedThemeId(null);
      setSelectedChip(null);
      setSearchQuery("");
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 60);
      return;
    }

    document.getElementById(sectionId)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function handleResetToAllWorks() {
    setActiveNav("photos");
    setSelectedThemeId(null);
    setSelectedChip(null);
    setSearchQuery("");
    setSelectedYear("2026");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="gallery-surface min-h-screen w-full bg-white text-[#0d0c22] selection:bg-[#fdedf3] selection:text-[#0d0c22]">
      {/* Sticky Top Navbar — Full-width Dribbble / Behance Gallery Header */}
      <header className="sticky top-0 z-40 border-b border-[#e7e7e9] bg-white/95 backdrop-blur-md">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10">
          {/* Row 1: Brand Lockup (Left) + Search Pill (Center) + Settings & Profile (Right) */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 py-3 sm:flex-nowrap sm:gap-5">
            {/* Official FIT-TDC Logo + Dancing Script School Name */}
            <button
              type="button"
              onClick={handleResetToAllWorks}
              className="group flex min-w-0 shrink-0 cursor-pointer items-center gap-2.5 text-left focus:outline-none"
            >
              <Image
                src="/images/logo-fit-tdc.png"
                alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
                width={38}
                height={38}
                priority
                className="h-9 w-9 shrink-0 object-contain transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none motion-reduce:transform-none sm:h-[38px] sm:w-[38px]"
              />
              <span className="min-w-0 leading-[1.15]">
                <span className="brand-title block whitespace-nowrap text-[17px] font-bold text-[#0d0c22] sm:hidden">
                  TDC
                </span>
                <span className="brand-title hidden whitespace-nowrap text-[19px] font-bold text-[#0d0c22] sm:block lg:text-[21px]">
                  Trường Cao Đẳng Công Nghệ Thủ Đức
                </span>
                <span className="brand-subtitle mt-0.5 block truncate text-[10.5px] font-medium text-[#6e6d7a] sm:hidden">
                  Khoa CNTT
                </span>
                <span className="brand-subtitle mt-0.5 hidden truncate text-[11px] font-medium text-[#6e6d7a] sm:block">
                  Khoa Công nghệ Thông tin
                </span>
              </span>
            </button>

            {/* Soft Pill Search Input — Row 2 full-width on mobile, inline center on sm+ */}
            <div className="order-3 w-full sm:order-2 sm:min-w-0 sm:flex-1 sm:max-w-[460px]">
              <div className="relative w-full">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm tác phẩm, tác giả, chủ đề..."
                  aria-label="Tìm kiếm tác phẩm"
                  className="h-10 w-full rounded-full bg-[#f3f3f6] pr-11 pl-4.5 text-[13.5px] font-normal text-[#060318] placeholder:text-[#6e6d7a] transition-all duration-200 hover:bg-[#faf9fb] hover:ring-1 hover:ring-[#e7e7e9] focus:bg-white focus:ring-2 focus:ring-[#f9ccdd] focus:outline-none sm:h-[42px]"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Xóa từ khóa"
                    className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#ecebf0] text-[#524b63] transition-colors hover:bg-[#0d0c22] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-[#ea4c89] text-white sm:h-8 sm:w-8"
                  >
                    <SearchSolidIcon className="h-[13px] w-[13px] sm:h-[14px] sm:w-[14px]" />
                  </span>
                )}
              </div>
            </div>

            {/* Right Controls: Single Mounted ProfileSlot */}
            <div className="order-2 flex shrink-0 items-center gap-1.5 sm:order-3 sm:gap-2">
              {profileSlot}
            </div>
          </div>

          {/* Row 2: Clean Horizontal Navigation Tabs (Scrollable on Mobile) */}
          <nav
            aria-label="Điều hướng triển lãm"
            className="no-scrollbar -mx-1 flex items-center gap-1 overflow-x-auto border-t border-[#f3f3f6] px-1 py-2 sm:gap-1.5"
          >
            {/* Primary tab: Tác phẩm */}
            <button
              type="button"
              onClick={() => handleSelectNav("photos")}
              className={`inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] transition-colors duration-150 ${
                activeNav === "photos" && !selectedThemeId
                  ? "bg-[#0d0c22] font-semibold text-white"
                  : "font-medium text-[#524b63] hover:bg-[#f3f3f6] hover:text-[#0d0c22]"
              }`}
            >
              <PhotosSolidIcon
                className={`h-[14px] w-[14px] shrink-0 ${
                  activeNav === "photos" && !selectedThemeId
                    ? "text-white"
                    : "text-[#98959f]"
                }`}
              />
              <span>Tác phẩm</span>
            </button>

            {/* Interactive dropdown component: Chủ đề */}
            {themes.length > 0 && <ThemeDropdownMenu
              items={themeDropdownItems}
              totalArtworksCount={artworks.length}
              selectedThemeId={selectedThemeId}
              isNavActive={activeNav === "memories"}
              onSelectTheme={handleSelectThemeFromDropdown}
              onSelectAllThemes={handleSelectAllThemesFromDropdown}
            />}

            {/* Secondary tabs: Bộ sưu tập, Tác giả, Không gian */}
            {SECONDARY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  className={`inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] transition-colors duration-150 ${
                    isActive
                      ? "bg-[#0d0c22] font-semibold text-white"
                      : "font-medium text-[#524b63] hover:bg-[#f3f3f6] hover:text-[#0d0c22]"
                  }`}
                >
                  <Icon
                    className={`h-[14px] w-[14px] shrink-0 ${
                      isActive ? "text-white" : "text-[#98959f]"
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <span
              aria-hidden="true"
              className="mx-1 hidden h-4 w-px shrink-0 bg-[#e7e7e9] sm:inline-block"
            />

            <Link
              href="/ranking"
              className="group inline-flex h-8.5 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#fdedf3]/75 px-3.5 text-[13px] font-semibold text-[#0d0c22] transition-colors duration-150 hover:bg-[#fdedf3]"
            >
              <RankingSolidIcon className="h-[14px] w-[14px] shrink-0 text-[#ea4c89]" />
              <span>Xếp hạng 3D</span>
              <span className="rounded-full bg-[#ea4c89] px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-white">
                Mới
              </span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Full-Width Gallery Workspace */}
      <main className="mx-auto min-w-0 w-full max-w-[1440px] px-4 pt-6 pb-10 sm:px-6 lg:px-10">
          {isGalleryHome && (
            <ExhibitionBanner artworks={bannerArtworks} onSelectArtwork={openArtwork} />
          )}

          {/* Interactive 3D Perspective Infinite Grid Stage — exclusively inside Bộ sưu tập tab */}
          {activeNav === "albums" && searchQuery.trim().length === 0 && (
            <GriflanScrollStage
              artworks={filteredArtworks.length >= 6 ? filteredArtworks : artworks}
              onSelectArtwork={openArtwork}
              onExploreBelow={() => {
                document.getElementById("photos-heading")?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                });
              }}
            />
          )}

          {/* Section 1: Chủ đề (Themes) — Smooth horizontal scroll-snap rail (3 visible on desktop) */}
          {showThemesRow && (
            <section aria-labelledby="themes-heading" className="mt-1">
              <div className="mb-4 flex items-center justify-between gap-3">
                <ThemesHeading
                  id="themes-heading"
                  className="text-[20px] font-bold tracking-[-0.015em] text-[#0d0c22]"
                >
                  Chủ đề
                </ThemesHeading>

                <div className="flex items-center gap-2">
                  {activeTheme && (
                    <button
                      type="button"
                      onClick={() => setSelectedThemeId(null)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f3f6] px-3 py-1 text-[12px] font-medium text-[#524b63] transition-colors hover:bg-[#ecebf0] hover:text-[#0d0c22]"
                    >
                      <span>Đang xem: {activeTheme.label}</span>
                      <X className="h-3 w-3" />
                    </button>
                  )}

                  {/* Subtle circular navigation arrows for horizontal themes rail */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleScrollThemes("prev")}
                      disabled={!canScrollThemesLeft}
                      aria-label="Chủ đề trước"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-all duration-200 hover:bg-[#ecebf0] disabled:cursor-default disabled:opacity-35 disabled:hover:bg-[#f3f3f6]"
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleScrollThemes("next")}
                      disabled={!canScrollThemesRight}
                      aria-label="Chủ đề tiếp theo"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f3f6] text-[#0d0c22] transition-all duration-200 hover:bg-[#ecebf0] disabled:cursor-default disabled:opacity-35 disabled:hover:bg-[#f3f3f6]"
                    >
                      <ChevronRight className="h-4 w-4" strokeWidth={2} />
                    </button>
                  </div>
                </div>
              </div>

              <div
                ref={themesRailRef}
                onScroll={updateThemesScrollState}
                className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-5 overflow-x-auto px-1 py-1.5 scroll-smooth lg:gap-6"
              >
                {themes.map((theme, themeIdx) => {
                  const isSelected = selectedThemeId === theme.id;
                  const matchCount = artworks.filter((art) =>
                    matchesExhibitionTheme(art, theme)
                  ).length;

                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() =>
                        setSelectedThemeId((prev) =>
                          prev === theme.id ? null : theme.id
                        )
                      }
                      aria-pressed={isSelected}
                      className="group relative block w-[86%] shrink-0 snap-start text-left focus:outline-none sm:w-[calc((100%-20px)/2)] lg:w-[calc((100%-48px)/3)]"
                    >
                      {/* 3-image horizontal collage frame with crisp white hairline dividers */}
                      <div
                        className={`relative grid aspect-[2.3/1] w-full grid-flow-col auto-cols-fr gap-[2.5px] overflow-hidden rounded-[15px] bg-white shadow-[0_6px_22px_rgba(15,23,42,0.06)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isSelected
                            ? "-translate-y-0.5 ring-2 ring-[#ea4c89] ring-offset-2"
                            : "ring-1 ring-black/[0.04] group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_28px_rgba(15,23,42,0.10)]"
                        }`}
                      >
                        {theme.thumbnails.map((thumb, thumbIdx) => (
                          <div
                            key={`${theme.id}-${thumbIdx}`}
                            className="relative h-full w-full overflow-hidden bg-[#f3f3f6]"
                          >
                            <Image
                              src={thumb.imageUrl}
                              alt={thumb.alt}
                              fill
                              priority={themeIdx < 3 && thumbIdx === 0}
                              sizes="(max-width: 640px) 32vw, (max-width: 1024px) 18vw, 12vw"
                              className={`object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] ${
                                thumb.objectPosition === "top"
                                  ? "object-top"
                                  : "object-center"
                              }`}
                            />
                          </div>
                        ))}
                      </div>

                      {/* Clean editorial label & count below the collage */}
                      <div className="mt-2.5 flex items-baseline justify-between gap-2 px-1">
                        <span
                          className={`truncate text-[13.5px] font-semibold tracking-[-0.01em] transition-colors ${
                            isSelected
                              ? "text-[#ea4c89]"
                              : "text-[#0d0c22] group-hover:text-[#0d0c22]"
                          }`}
                        >
                          {theme.label}
                        </span>
                        <span className="shrink-0 text-[12px] font-normal text-[#98959f] tabular-nums">
                          {matchCount} tác phẩm
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Section 2: Tác phẩm (Photos) — Balanced 5-column editorial bento grid */}
          <section
            aria-labelledby="photos-heading"
            className={showThemesRow ? "mt-9" : "mt-7"}
          >
            <div className="mb-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="flex items-center gap-2.5">
                <h2
                  id="photos-heading"
                  className="scroll-mt-44 text-[20px] font-bold tracking-[-0.015em] text-[#0d0c22] sm:scroll-mt-36"
                >
                  {sectionHeading}
                </h2>
                {searchQuery.trim() && (
                  <span className="text-[12.5px] font-normal text-[#98959f]">
                    ({filteredArtworks.length} kết quả)
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {events.length > 0 && (
                  <div ref={eventRef} className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEventOpen((prev) => !prev);
                        setIsYearOpen(false);
                      }}
                      aria-expanded={isEventOpen}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#f3f3f6] px-3.5 py-1.5 text-[12.5px] font-medium text-[#0d0c22] transition-colors duration-200 hover:bg-[#ecebf0]"
                    >
                      <Calendar className="h-3.5 w-3.5 text-[#ea4c89]" />
                      <span className="max-w-[160px] truncate">
                        {selectedEventId === "ALL"
                          ? "Tất cả sự kiện"
                          : (events.find((ev) => ev.id === selectedEventId)
                              ?.name ?? "Tất cả sự kiện")}
                      </span>
                      <CaretDownSolidIcon
                        className={`h-2.5 w-2.5 text-[#0d0c22] transition-transform duration-200 ${
                          isEventOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {isEventOpen && (
                      <div className="absolute left-0 z-40 mt-2 w-60 origin-top-left rounded-xl bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.09)] ring-1 ring-black/[0.06] sm:right-0 sm:left-auto sm:origin-top-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEventId("ALL");
                            setIsEventOpen(false);
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-1.5 text-left text-[12.5px] transition-colors ${
                            selectedEventId === "ALL"
                              ? "bg-[#f3f3f6] font-medium text-[#0d0c22]"
                              : "text-[#7b7194] hover:bg-[#faf9fb] hover:text-[#0d0c22]"
                          }`}
                        >
                          <span className="truncate">Tất cả sự kiện</span>
                          {selectedEventId === "ALL" && (
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#ea4c89]" />
                          )}
                        </button>
                        {events.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => {
                              setSelectedEventId(ev.id);
                              setIsEventOpen(false);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left text-[12.5px] transition-colors ${
                              selectedEventId === ev.id
                                ? "bg-[#f3f3f6] font-medium text-[#0d0c22]"
                                : "text-[#7b7194] hover:bg-[#faf9fb] hover:text-[#0d0c22]"
                            }`}
                          >
                            <span className="truncate">{ev.name}</span>
                            {selectedEventId === ev.id && (
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#ea4c89]" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Compact Soft-Gray Pill Year Dropdown ("2026 ▾") */}
                <div ref={yearRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsYearOpen((prev) => !prev)}
                  aria-expanded={isYearOpen}
                  className="inline-flex items-center gap-2 rounded-full bg-[#f3f3f6] px-3.5 py-1.5 text-[12.5px] font-medium text-[#0d0c22] transition-colors duration-200 hover:bg-[#ecebf0]"
                >
                  <span className="tabular-nums">{selectedYear}</span>
                  <CaretDownSolidIcon
                    className={`h-2.5 w-2.5 text-[#0d0c22] transition-transform duration-200 ${
                      isYearOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isYearOpen && (
                  <div className="absolute right-0 z-40 mt-2 w-32 origin-top-right rounded-xl bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.09)] ring-1 ring-black/[0.06]">
                    {availableYears.map((year) => (
                      <button
                        key={year}
                        type="button"
                        onClick={() => {
                          setSelectedYear(year);
                          setIsYearOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-[12.5px] transition-colors ${
                          selectedYear === year
                            ? "bg-[#f3f3f6] font-medium text-[#0d0c22]"
                            : "text-[#7b7194] hover:bg-[#faf9fb] hover:text-[#0d0c22]"
                        }`}
                      >
                        <span className="tabular-nums">{year}</span>
                        {selectedYear === year && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#ea4c89]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              </div>
            </div>

            {/* Subtle Filter Pills for Secondary Sidebar Tabs */}
            {secondaryGroups.length > 0 && (
              <div className="mb-6 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedChip(null)}
                  className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                    selectedChip === null
                      ? "bg-[#0d0c22] text-white"
                      : "bg-[#f3f3f6] text-[#7b7194] hover:bg-[#ecebf0] hover:text-[#0d0c22]"
                  }`}
                >
                  Tất cả
                </button>
                {secondaryGroups.map((group) => (
                  <button
                    key={group}
                    type="button"
                    onClick={() =>
                      setSelectedChip((prev) => (prev === group ? null : group))
                    }
                    className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                      selectedChip === group
                        ? "bg-[#0d0c22] text-white"
                        : "bg-[#f3f3f6] text-[#7b7194] hover:bg-[#ecebf0] hover:text-[#0d0c22]"
                    }`}
                  >
                    {group}
                  </button>
                ))}
              </div>
            )}

            {/* Natural 5-Column Organic Masonry Gallery (Cosmos / Savee inspired) */}
            {filteredArtworks.length > 0 ? (
              <div
                className={getMasonryColumnsClass(filteredArtworks.length)}
              >
                {filteredArtworks.map((item) => {
                  const displayVotes = getDisplayVotes(item);
                  const isVideo = item.mediaType === "VIDEO";
                  const durationLabel = isVideo
                    ? formatVideoDuration(item.youtubeDurationSec)
                    : null;
                  const isPortraitSubject =
                    item.id === "art-6" || item.id === "art-2";
                  const useGridLayout = filteredArtworks.length <= 4;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openArtwork(item.id)}
                      aria-label={`${item.title} — ${item.studentName} (${displayVotes} bình chọn)`}
                      className={`group block w-full cursor-pointer break-inside-avoid text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] focus-visible:ring-offset-2 ${
                        useGridLayout ? "" : "mb-5 xl:mb-6"
                      }`}
                    >
                      <div
                        className={`relative w-full overflow-hidden bg-[#f3f3f6] ring-1 ring-black/[0.05] ${
                          isVideo ? "rounded-[10px]" : "rounded-[6px]"
                        } ${getMasonryAspectClass(item.aspect, item.mediaType)}`}
                      >
                        <Image
                          src={item.imageUrl}
                          alt={item.title}
                          fill
                          sizes="(max-width: 640px) 92vw, (max-width: 1024px) 32vw, 24vw"
                          className={`object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] ${
                            isPortraitSubject ? "object-top" : "object-center"
                          }`}
                        />
                        {!isVideo && (item.images?.length ?? 0) > 1 && (
                          <span className="pointer-events-none absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-[#0d0c22]/80 px-2 py-0.5 text-[10.5px] font-semibold text-white">
                            <Images aria-hidden className="size-3.5" /> {item.images!.length} ảnh
                          </span>
                        )}

                        {isVideo && (
                          <>
                            {/* Subtle vignette & centered crisp Play glass disc */}
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10 transition-opacity duration-300 group-hover:from-black/45" />
                            <span className="pointer-events-none absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-[#0d0c22] shadow-[0_8px_24px_rgba(13,12,34,0.28)] backdrop-blur-xs transition-transform duration-300 group-hover:scale-110 group-hover:bg-[#ea4c89] group-hover:text-white">
                              <Play className="ml-0.5 h-4 w-4 fill-current" />
                            </span>
                            {durationLabel && (
                              <span className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-md bg-[#0d0c22]/85 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-white tabular-nums backdrop-blur-xs">
                                {durationLabel}
                              </span>
                            )}
                          </>
                        )}

                        {!isVideo && (
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/62 via-black/22 to-transparent p-3 opacity-0 transition-opacity duration-250 group-hover:opacity-100">
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-medium text-white">
                                {item.title}
                              </p>
                              <p className="truncate text-[10.5px] font-normal text-white/80">
                                {item.studentName}
                              </p>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-medium text-white/90 tabular-nums">
                              <Heart className="h-2.5 w-2.5 fill-white/90 text-white/90" />
                              {displayVotes}
                            </span>
                          </div>
                        )}
                      </div>

                      {isVideo && (
                        <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold text-[#0d0c22] transition-colors group-hover:text-[#ea4c89]">
                              {item.title}
                            </p>
                            <p className="mt-0.5 flex items-center gap-2 truncate text-[12px] text-[#6e6d7a]">
                              <span className="truncate">{item.studentName}</span>
                              {item.studentClass && (
                                <span className="shrink-0 text-[#98959f]">
                                  {item.studentClass}
                                </span>
                              )}
                            </p>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-medium text-[#6e6d7a] tabular-nums">
                            <Heart className="h-3 w-3 fill-[#ea4c89] text-[#ea4c89]" />
                            {displayVotes}
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl bg-[#faf9fb] px-6 py-16 text-center">
                <p className="text-[14.5px] font-medium text-[#0d0c22]">
                  Không tìm thấy tác phẩm phù hợp
                </p>
                <p className="mt-1 text-[12.5px] text-[#98959f]">
                  Thử thay đổi từ khóa tìm kiếm hoặc chọn năm hiển thị khác.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedYear("Tất cả");
                    setSelectedEventId("ALL");
                    setSelectedThemeId(null);
                    setSelectedChip(null);
                  }}
                  className="mt-4 rounded-full bg-[#0d0c22] px-4 py-2 text-[12.5px] font-medium text-white transition-colors hover:bg-[#3a3546]"
                >
                  Đặt lại bộ lọc
                </button>
              </div>
            )}
          </section>

          {/* Section 3 & 4: Top Bình chọn & Gương mặt Tác giả */}
          {showDiscoverySections && (
            <>
              <TopLeaderboardSection
                artworks={artworks}
                likedIds={likedIds}
                getDisplayVotes={getDisplayVotes}
                onToggleLike={handleToggleLike}
                onSelectArtwork={(id) => {
                  clearVoteError();
                  setActiveArtworkId(id);
                }}
              />

              <StudentSpotlightSection
                artworks={artworks}
                likedIds={likedIds}
                onSelectStudent={handleSelectStudentFromSpotlight}
                onSelectArtwork={(id) => setActiveArtworkId(id)}
                onViewAllStudents={handleViewAllStudents}
              />

              <ExhibitionKineticRibbon
                artworks={artworks}
                onSelectArtwork={(id) => setActiveArtworkId(id)}
              />
            </>
          )}

      </main>

      {/* Full-Bleed Landscape Editorial Footer */}
      <ExhibitionFooter
        themes={themes}
        artworksCount={artworks.length}
        totalVotes={totalVotes}
        onSelectTheme={handleSelectThemeFromFooter}
        onSelectLocation={handleSelectLocationFromFooter}
        onJumpToSection={handleJumpToSection}
        onResetToAllWorks={handleResetToAllWorks}
      />

      <ArtworkLightbox
        artwork={activeArtwork}
        isLiked={activeArtwork ? Boolean(likedIds[activeArtwork.id]) : false}
        displayVotesOverride={
          activeArtwork ? getDisplayVotes(activeArtwork) : undefined
        }
        isVoting={activeArtwork ? Boolean(votingIds[activeArtwork.id]) : false}
        voteErrorMsg={voteErrorMsg}
        onToggleLike={handleToggleLike}
        onClose={handleCloseLightbox}
        onPrev={() => {
          if (activeArtworkIndex > 0) {
            clearVoteError();
            setActiveArtworkId(artworks[activeArtworkIndex - 1].id);
          }
        }}
        onNext={() => {
          if (activeArtworkIndex >= 0 && activeArtworkIndex < artworks.length - 1) {
            clearVoteError();
            setActiveArtworkId(artworks[activeArtworkIndex + 1].id);
          }
        }}
        hasPrev={activeArtworkIndex > 0}
        hasNext={
          activeArtworkIndex >= 0 && activeArtworkIndex < artworks.length - 1
        }
      />
    </div>
  );
}
