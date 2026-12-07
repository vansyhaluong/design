"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Heart, X } from "lucide-react";
import type { ArtworkAspect, GalleryArtwork } from "@/lib/gallery-data";
import {
  EXHIBITION_THEMES,
  matchesExhibitionTheme,
} from "@/lib/gallery-bento";
import { ArtworkLightbox } from "@/components/home/ArtworkLightbox";
import { TopLeaderboardSection } from "@/components/home/TopLeaderboardSection";
import { StudentSpotlightSection } from "@/components/home/StudentSpotlightSection";
import { ExhibitionKineticRibbon } from "@/components/home/ExhibitionKineticRibbon";
import { ExhibitionFooter } from "@/components/home/ExhibitionFooter";
import {
  AlbumsSolidIcon,
  CaretDownSolidIcon,
  FoldersSolidIcon,
  HamburgerSoftIcon,
  LocationsSolidIcon,
  MemoriesSolidIcon,
  PeopleSolidIcon,
  PhotosSolidIcon,
  RankingSolidIcon,
  SearchSolidIcon,
  SettingsSolidIcon,
} from "@/components/home/GalleryIcons";

export type SidebarNavId =
  | "photos"
  | "albums"
  | "folders"
  | "memories"
  | "people"
  | "locations";

interface ExhibitionGalleryHomeProps {
  artworks: GalleryArtwork[];
  profileSlot: ReactNode;
}

const LIBRARY_ITEMS: Array<{
  id: SidebarNavId;
  label: string;
  icon: typeof PhotosSolidIcon;
}> = [
  { id: "photos", label: "Tác phẩm", icon: PhotosSolidIcon },
  { id: "albums", label: "Bộ sưu tập", icon: AlbumsSolidIcon },
  { id: "folders", label: "Hạng mục", icon: FoldersSolidIcon },
];

const COLLECTION_ITEMS: Array<{
  id: SidebarNavId;
  label: string;
  icon: typeof MemoriesSolidIcon;
}> = [
  { id: "memories", label: "Chủ đề", icon: MemoriesSolidIcon },
  { id: "people", label: "Tác giả", icon: PeopleSolidIcon },
  { id: "locations", label: "Không gian", icon: LocationsSolidIcon },
];

function getMasonryAspectClass(aspect: ArtworkAspect): string {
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

function getMasonryColumnsClass(count: number, compact: boolean): string {
  if (count <= 2) return "columns-1 sm:columns-2";
  if (count <= 4) return "columns-2 sm:columns-3 lg:columns-4";
  return compact
    ? "columns-2 sm:columns-3 lg:columns-6"
    : "columns-2 sm:columns-3 lg:columns-5";
}

export function ExhibitionGalleryHome({
  artworks,
  profileSlot,
}: ExhibitionGalleryHomeProps) {
  const [activeNav, setActiveNav] = useState<SidebarNavId>("photos");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedYear, setSelectedYear] = useState<string>("2026");
  const [isYearOpen, setIsYearOpen] = useState(false);
  const [selectedThemeId, setSelectedThemeId] = useState<string | null>(null);
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showHoverCaptions, setShowHoverCaptions] = useState(true);
  const [compactGrid, setCompactGrid] = useState(false);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("tdc-exhibition-liked-ids");
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, boolean>;
        if (parsed && typeof parsed === "object") {
          setLikedIds(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);
  const [activeArtworkId, setActiveArtworkId] = useState<string | null>(null);
  const [canScrollThemesLeft, setCanScrollThemesLeft] = useState(false);
  const [canScrollThemesRight, setCanScrollThemesRight] = useState(true);

  const yearRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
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
  }, [updateThemesScrollState, activeNav, searchQuery, isSidebarCollapsed]);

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
      if (settingsRef.current && !settingsRef.current.contains(target)) {
        setIsSettingsOpen(false);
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
    () => EXHIBITION_THEMES.find((t) => t.id === selectedThemeId) ?? null,
    [selectedThemeId]
  );

  const secondaryGroups = useMemo(() => {
    if (activeNav === "albums") {
      return Array.from(new Set(artworks.map((a) => a.album)));
    }
    if (activeNav === "folders") {
      return Array.from(new Set(artworks.map((a) => a.category)));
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
      if (activeTheme) {
        if (!matchesExhibitionTheme(item, activeTheme)) return false;
      } else if (selectedYear !== "Tất cả" && item.year !== selectedYear) {
        return false;
      }

      if (selectedChip) {
        if (activeNav === "albums" && item.album !== selectedChip) return false;
        if (activeNav === "folders" && item.category !== selectedChip) return false;
        if (activeNav === "people" && item.studentName !== selectedChip) return false;
        if (activeNav === "locations" && item.location !== selectedChip) return false;
      }

      if (!normalizedQuery) return true;

      return (
        item.title.toLowerCase().includes(normalizedQuery) ||
        item.studentName.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery) ||
        item.album.toLowerCase().includes(normalizedQuery) ||
        item.location.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [artworks, searchQuery, selectedYear, activeNav, selectedChip, activeTheme]);

  const activeArtworkIndex = useMemo(() => {
    if (!activeArtworkId) return -1;
    return artworks.findIndex((a) => a.id === activeArtworkId);
  }, [activeArtworkId, artworks]);

  const activeArtwork =
    activeArtworkIndex >= 0 ? artworks[activeArtworkIndex] : null;

  function handleSelectNav(id: SidebarNavId) {
    setActiveNav(id);
    setSelectedChip(null);
    if (id !== "photos" && id !== "memories") {
      setSelectedThemeId(null);
    }
    setIsMobileSidebarOpen(false);
    if (id !== "photos" && selectedYear !== "Tất cả") {
      setSelectedYear("Tất cả");
    }
  }

  function handleToggleLike(id: string) {
    setLikedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(
          "tdc-exhibition-liked-ids",
          JSON.stringify(next)
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const sectionHeading = useMemo(() => {
    switch (activeNav) {
      case "albums":
        return "Bộ sưu tập";
      case "folders":
        return "Hạng mục";
      case "memories":
        return activeTheme ? `Chủ đề: ${activeTheme.label}` : "Tất cả tác phẩm theo chủ đề";
      case "people":
        return "Tác giả sinh viên";
      case "locations":
        return "Không gian trưng bày";
      default:
        return "Tác phẩm";
    }
  }, [activeNav]);

  const totalVotes = useMemo(
    () =>
      artworks.reduce(
        (sum, item) => sum + item.votesCount + (likedIds[item.id] ? 1 : 0),
        0
      ),
    [artworks, likedIds]
  );

  const showThemesRow =
    (activeNav === "photos" || activeNav === "memories") &&
    searchQuery.trim().length === 0;

  const showDiscoverySections =
    activeNav === "photos" &&
    searchQuery.trim().length === 0 &&
    !activeTheme;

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
    <div className="gallery-surface min-h-screen w-full bg-white text-[#23272F] selection:bg-[#FFE4E6] selection:text-[#9F1239]">
      {/* Mobile Sidebar Backdrop */}
      {isMobileSidebarOpen && (
        <div
          aria-hidden="true"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <div className="mx-auto flex min-h-screen w-full max-w-[1520px]">
        {/* Left Sidebar — Pure white, airy whitespace, inset active red bar matching Dribbble sample */}
        <aside
          aria-label="Điều hướng triển lãm"
          className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-0 lg:z-30 lg:h-screen lg:translate-x-0 ${
            isMobileSidebarOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
          } ${isSidebarCollapsed ? "w-[80px]" : "w-[236px]"}`}
        >
          {/* Top-Left Hamburger + Project Name Lockup */}
          <div
            className={`flex h-[72px] items-center justify-between pt-3 ${
              isSidebarCollapsed ? "px-6" : "pr-5 pl-6"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (window.innerWidth < 1024) {
                    setIsMobileSidebarOpen(false);
                  } else {
                    setIsSidebarCollapsed((prev) => !prev);
                  }
                }}
                aria-label={
                  isSidebarCollapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"
                }
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#A5ABB7] transition-colors duration-200 hover:bg-[#F5F6F8] hover:text-[#1F242D]"
              >
                <HamburgerSoftIcon className="h-[17px] w-[17px]" />
              </button>

              {!isSidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveNav("photos");
                    setSelectedThemeId(null);
                    setSelectedChip(null);
                    setSearchQuery("");
                    setSelectedYear("2026");
                    setIsMobileSidebarOpen(false);
                  }}
                  className="group min-w-0 text-left focus:outline-none"
                >
                  <span className="inline-flex origin-left -rotate-[2deg] items-baseline gap-1.5 py-0.5 leading-none transition-transform duration-200 group-hover:rotate-0">
                    <span className="brand-display text-[21px] font-normal tracking-[0.01em] text-[#111318]">
                      Đồ Họa TDC
                    </span>
                  </span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(false)}
              aria-label="Đóng menu"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#A5ABB7] hover:bg-[#F5F6F8] hover:text-[#1F242D] lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Navigation Groups */}
          <nav className="mt-8 flex-1 overflow-y-auto py-1">
            {/* Group 1: Thư viện (Library) */}
            <div>
              {!isSidebarCollapsed && (
                <h2 className="mb-3.5 px-7 text-[13.5px] font-semibold tracking-[-0.01em] text-[#1F242D]">
                  Thư viện
                </h2>
              )}
              <ul className="space-y-1">
                {LIBRARY_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.id;
                  return (
                    <li key={item.id} className="relative">
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className={`absolute top-1/2 h-6 w-[2.5px] -translate-y-1/2 rounded-full bg-[#EF4444] ${
                            isSidebarCollapsed ? "left-2.5" : "left-7"
                          }`}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => handleSelectNav(item.id)}
                        title={isSidebarCollapsed ? item.label : undefined}
                        className={`flex w-full items-center gap-3 py-2.5 transition-colors duration-200 ${
                          isSidebarCollapsed ? "justify-center px-4" : "pr-6 pl-10"
                        } ${
                          isActive
                            ? "font-semibold text-[#1F242D]"
                            : "font-medium text-[#98A0AE] hover:text-[#4B5563]"
                        }`}
                      >
                        <Icon
                          className={`h-[15px] w-[15px] shrink-0 transition-colors ${
                            isActive ? "text-[#1F242D]" : "text-[#A0A8B6]"
                          }`}
                        />
                        {!isSidebarCollapsed && (
                          <span className="truncate text-[13.5px] leading-snug tracking-[-0.005em]">
                            {item.label}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Group 2: Khám phá (Collections) */}
            <div className="mt-9">
              {!isSidebarCollapsed && (
                <h2 className="mb-3.5 px-7 text-[13.5px] font-semibold tracking-[-0.01em] text-[#1F242D]">
                  Khám phá
                </h2>
              )}
              <ul className="space-y-1">
                {COLLECTION_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.id;
                  return (
                    <li key={item.id} className="relative">
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className={`absolute top-1/2 h-6 w-[2.5px] -translate-y-1/2 rounded-full bg-[#EF4444] ${
                            isSidebarCollapsed ? "left-2.5" : "left-7"
                          }`}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => handleSelectNav(item.id)}
                        title={isSidebarCollapsed ? item.label : undefined}
                        className={`flex w-full items-center gap-3 py-2.5 transition-colors duration-200 ${
                          isSidebarCollapsed ? "justify-center px-4" : "pr-6 pl-10"
                        } ${
                          isActive
                            ? "font-semibold text-[#1F242D]"
                            : "font-medium text-[#98A0AE] hover:text-[#4B5563]"
                        }`}
                      >
                        <Icon
                          className={`h-[15px] w-[15px] shrink-0 transition-colors ${
                            isActive ? "text-[#1F242D]" : "text-[#A0A8B6]"
                          }`}
                        />
                        {!isSidebarCollapsed && (
                          <span className="truncate text-[13.5px] leading-snug tracking-[-0.005em]">
                            {item.label}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
                <li className="relative pt-1">
                  <Link
                    href="/ranking"
                    title={isSidebarCollapsed ? "Xếp hạng 3D" : undefined}
                    className={`group flex w-full items-center gap-3 py-2.5 font-medium text-[#98A0AE] transition-colors duration-200 hover:text-[#1F242D] ${
                      isSidebarCollapsed ? "justify-center px-4" : "pr-6 pl-10"
                    }`}
                  >
                    <RankingSolidIcon className="h-[15px] w-[15px] shrink-0 text-[#EF4444]/85 transition-colors group-hover:text-[#EF4444]" />
                    {!isSidebarCollapsed && (
                      <span className="flex items-center gap-2 truncate text-[13.5px] leading-snug tracking-[-0.005em]">
                        <span>Xếp hạng 3D</span>
                        <span className="rounded-full bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#EF4444]">
                          Mới
                        </span>
                      </span>
                    )}
                  </Link>
                </li>
              </ul>
            </div>
          </nav>

          {/* Bottom-left Settings Action */}
          <div ref={settingsRef} className="relative mt-auto pb-8 pt-4">
            <button
              type="button"
              onClick={() => setIsSettingsOpen((prev) => !prev)}
              title={isSidebarCollapsed ? "Cài đặt" : undefined}
              className={`flex w-full items-center gap-3 py-2 text-[#98A0AE] transition-colors duration-200 hover:text-[#1F242D] ${
                isSidebarCollapsed ? "justify-center px-4" : "px-7"
              }`}
            >
              <SettingsSolidIcon className="h-[15px] w-[15px] shrink-0" />
              {!isSidebarCollapsed && (
                <span className="text-[13.5px] font-medium leading-snug tracking-[-0.005em]">
                  Cài đặt
                </span>
              )}
            </button>

            {isSettingsOpen && (
              <div className="absolute bottom-16 left-5 z-50 w-60 rounded-2xl bg-white p-3.5 shadow-[0_14px_38px_rgba(15,23,42,0.10)] ring-1 ring-black/[0.06]">
                <p className="mb-2.5 text-[12.5px] font-semibold text-[#23272F]">
                  Hiển thị thư viện
                </p>
                <div className="space-y-2.5">
                  <label className="flex cursor-pointer items-center justify-between text-[12.5px] text-[#5B6270]">
                    <span>Hiện tên khi rê chuột</span>
                    <input
                      type="checkbox"
                      checked={showHoverCaptions}
                      onChange={(e) => setShowHoverCaptions(e.target.checked)}
                      className="h-4 w-4 accent-[#EF4444]"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between text-[12.5px] text-[#5B6270]">
                    <span>Lưới ảnh dày hơn</span>
                    <input
                      type="checkbox"
                      checked={compactGrid}
                      onChange={(e) => setCompactGrid(e.target.checked)}
                      className="h-4 w-4 accent-[#EF4444]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Main Gallery Workspace */}
        <main className="min-w-0 flex-1 px-5 pt-4 pb-16 sm:px-9 lg:pr-14 lg:pl-7 lg:pt-5">
          {/* Top Bar: Pill Search Bar (Left) + Bell & Profile (Top-Right) */}
          <header className="flex items-center justify-between gap-4 py-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {/* Mobile Sidebar Trigger */}
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                aria-label="Mở menu điều hướng"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F6F8] text-[#7E8594] transition-colors hover:text-[#23272F] lg:hidden"
              >
                <HamburgerSoftIcon className="h-[17px] w-[17px]" />
              </button>

              {/* Soft Pill Borderless Search Input */}
              <div className="relative w-full max-w-[560px]">
                <SearchSolidIcon className="pointer-events-none absolute top-1/2 left-4 h-[14px] w-[14px] -translate-y-1/2 text-[#A5ABB7]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm tác phẩm"
                  aria-label="Tìm kiếm tác phẩm"
                  className="h-10 w-full rounded-full bg-[#F5F6F8] pr-10 pl-10 text-[13px] font-normal text-[#23272F] placeholder:text-[#A5ABB7] transition-colors duration-200 focus:bg-[#EEF0F4] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Xóa từ khóa"
                    className="absolute top-1/2 right-3 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#A5ABB7] hover:bg-white hover:text-[#23272F]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Top-Right Notification Bell & Profile Section */}
            {profileSlot}
          </header>

          {/* Section 1: Chủ đề (Themes) — Smooth horizontal scroll-snap rail (3 visible on desktop) */}
          {showThemesRow && (
            <section aria-labelledby="themes-heading" className="mt-7">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h1
                  id="themes-heading"
                  className="text-[18.5px] font-semibold tracking-[-0.005em] text-[#23272F]"
                >
                  Chủ đề
                </h1>

                <div className="flex items-center gap-2">
                  {activeTheme && (
                    <button
                      type="button"
                      onClick={() => setSelectedThemeId(null)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F6F8] px-3 py-1 text-[12px] font-medium text-[#5B6270] transition-colors hover:bg-[#ECEEF2] hover:text-[#1F242D]"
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
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F6F8] text-[#23272F] transition-all duration-200 hover:bg-[#ECEEF2] disabled:cursor-default disabled:opacity-35 disabled:hover:bg-[#F5F6F8]"
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleScrollThemes("next")}
                      disabled={!canScrollThemesRight}
                      aria-label="Chủ đề tiếp theo"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F6F8] text-[#23272F] transition-all duration-200 hover:bg-[#ECEEF2] disabled:cursor-default disabled:opacity-35 disabled:hover:bg-[#F5F6F8]"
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
                {EXHIBITION_THEMES.map((theme, themeIdx) => {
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
                        className={`relative grid aspect-[2.3/1] w-full grid-cols-3 gap-[2.5px] overflow-hidden rounded-[15px] bg-white shadow-[0_6px_22px_rgba(15,23,42,0.06)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isSelected
                            ? "-translate-y-0.5 ring-2 ring-[#EF4444] ring-offset-2"
                            : "ring-1 ring-black/[0.04] group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_28px_rgba(15,23,42,0.10)]"
                        }`}
                      >
                        {theme.thumbnails.map((thumb, thumbIdx) => (
                          <div
                            key={`${theme.id}-${thumbIdx}`}
                            className="relative h-full w-full overflow-hidden bg-[#F5F6F8]"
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
                              ? "text-[#EF4444]"
                              : "text-[#1F242D] group-hover:text-[#111827]"
                          }`}
                        >
                          {theme.label}
                        </span>
                        <span className="shrink-0 text-[12px] font-normal text-[#98A0AE] tabular-nums">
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
            <div className="mb-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <h2
                  id="photos-heading"
                  className="text-[18.5px] font-semibold tracking-[-0.005em] text-[#23272F]"
                >
                  {sectionHeading}
                </h2>
                {searchQuery.trim() && (
                  <span className="text-[12.5px] font-normal text-[#A5ABB7]">
                    ({filteredArtworks.length} kết quả)
                  </span>
                )}
              </div>

              {/* Compact Soft-Gray Pill Year Dropdown ("2026 ▾") */}
              <div ref={yearRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsYearOpen((prev) => !prev)}
                  aria-expanded={isYearOpen}
                  className="inline-flex items-center gap-2 rounded-full bg-[#F5F6F8] px-3.5 py-1.5 text-[12.5px] font-medium text-[#23272F] transition-colors duration-200 hover:bg-[#ECEEF2]"
                >
                  <span className="tabular-nums">{selectedYear}</span>
                  <CaretDownSolidIcon
                    className={`h-2.5 w-2.5 text-[#23272F] transition-transform duration-200 ${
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
                            ? "bg-[#F5F6F8] font-medium text-[#23272F]"
                            : "text-[#7E8594] hover:bg-[#F9FAFB] hover:text-[#23272F]"
                        }`}
                      >
                        <span className="tabular-nums">{year}</span>
                        {selectedYear === year && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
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
                      ? "bg-[#23272F] text-white"
                      : "bg-[#F5F6F8] text-[#7E8594] hover:bg-[#ECEEF2] hover:text-[#23272F]"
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
                        ? "bg-[#23272F] text-white"
                        : "bg-[#F5F6F8] text-[#7E8594] hover:bg-[#ECEEF2] hover:text-[#23272F]"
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
                className={`${getMasonryColumnsClass(filteredArtworks.length, compactGrid)} ${
                  compactGrid ? "gap-x-3.5" : "gap-x-5 xl:gap-x-6"
                }`}
              >
                {filteredArtworks.map((item) => {
                  const isLiked = Boolean(likedIds[item.id]);
                  const displayVotes = item.votesCount + (isLiked ? 1 : 0);
                  const isPortraitSubject =
                    item.id === "art-6" || item.id === "art-2";

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveArtworkId(item.id)}
                      aria-label={`${item.title} — ${item.studentName} (${displayVotes} bình chọn)`}
                      className={`group relative block w-full break-inside-avoid overflow-hidden rounded-[6px] bg-[#F5F6F8] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444] focus-visible:ring-offset-2 ${
                        compactGrid ? "mb-3.5" : "mb-5 xl:mb-6"
                      } ${getMasonryAspectClass(item.aspect)}`}
                    >
                      <Image
                        src={item.imageUrl}
                        alt={item.title}
                        fill
                        sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 19vw"
                        className={`object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.025] ${
                          isPortraitSubject ? "object-top" : "object-center"
                        }`}
                      />

                      {showHoverCaptions && (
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
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl bg-[#F8F9FB] px-6 py-16 text-center">
                <p className="text-[14.5px] font-medium text-[#23272F]">
                  Không tìm thấy tác phẩm phù hợp
                </p>
                <p className="mt-1 text-[12.5px] text-[#A5ABB7]">
                  Thử thay đổi từ khóa tìm kiếm hoặc chọn năm hiển thị khác.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedYear("Tất cả");
                    setSelectedThemeId(null);
                    setSelectedChip(null);
                  }}
                  className="mt-4 rounded-full bg-[#23272F] px-4 py-2 text-[12.5px] font-medium text-white transition-colors hover:bg-[#3B404C]"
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
                onToggleLike={handleToggleLike}
                onSelectArtwork={(id) => setActiveArtworkId(id)}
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

          {/* Full Editorial Exhibition Footer */}
          <ExhibitionFooter
            artworksCount={artworks.length}
            totalVotes={totalVotes}
            onSelectTheme={handleSelectThemeFromFooter}
            onSelectLocation={handleSelectLocationFromFooter}
            onJumpToSection={handleJumpToSection}
            onResetToAllWorks={handleResetToAllWorks}
          />
        </main>
      </div>

      <ArtworkLightbox
        artwork={activeArtwork}
        isLiked={activeArtwork ? Boolean(likedIds[activeArtwork.id]) : false}
        onToggleLike={handleToggleLike}
        onClose={() => setActiveArtworkId(null)}
        onPrev={() => {
          if (activeArtworkIndex > 0) {
            setActiveArtworkId(artworks[activeArtworkIndex - 1].id);
          }
        }}
        onNext={() => {
          if (activeArtworkIndex >= 0 && activeArtworkIndex < artworks.length - 1) {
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
