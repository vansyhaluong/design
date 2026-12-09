"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { Calendar, ChevronLeft, ChevronRight, Heart, Play, X } from "lucide-react";
import type { ArtworkAspect, GalleryArtwork } from "@/lib/gallery-data";
import type { ExhibitionEvent } from "@/types/database";
import { formatVideoDuration } from "@/lib/youtube";
import { useArtworkVoting } from "@/hooks/useArtworkVoting";
import {
  EXHIBITION_THEMES,
  matchesExhibitionTheme,
  resolveThemeThumbnails,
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
  events?: ExhibitionEvent[];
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

function getMasonryColumnsClass(count: number, compact: boolean): string {
  if (count <= 4) {
    return "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 xl:gap-6 items-start";
  }
  return compact
    ? "columns-2 sm:columns-3 lg:columns-6 gap-x-3.5"
    : "columns-2 sm:columns-3 lg:columns-5 gap-x-5 xl:gap-x-6";
}

export function ExhibitionGalleryHome({
  artworks,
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
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showHoverCaptions, setShowHoverCaptions] = useState(true);
  const [compactGrid, setCompactGrid] = useState(false);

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
      if (eventRef.current && !eventRef.current.contains(target)) {
        setIsEventOpen(false);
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

  const themeThumbnailsMap = useMemo(() => {
    const usedUrls = new Set<string>();
    const map = new Map<
      string,
      ReturnType<typeof resolveThemeThumbnails>
    >();
    for (const theme of EXHIBITION_THEMES) {
      map.set(theme.id, resolveThemeThumbnails(theme, artworks, usedUrls));
    }
    return map;
  }, [artworks]);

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
    if (id !== "photos" && id !== "memories") {
      setSelectedThemeId(null);
    }
    setIsMobileSidebarOpen(false);
    if (id !== "photos" && selectedYear !== "Tất cả") {
      setSelectedYear("Tất cả");
    }
  }

  function handleToggleLike(id: string) {
    void toggleVote(id);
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
    () => artworks.reduce((sum, item) => sum + getDisplayVotes(item), 0),
    [artworks, getDisplayVotes]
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
    <div className="gallery-surface min-h-screen w-full bg-white text-[#0d0c22] selection:bg-[#fdedf3] selection:text-[#0d0c22]">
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
          } ${isSidebarCollapsed ? "w-[80px]" : "w-[260px]"}`}
        >
          {/* Top-Left Hamburger + Official FIT TDC Logo & Title Lockup */}
          <div
            className={`flex min-h-[76px] items-center justify-between pt-3 pb-1 ${
              isSidebarCollapsed ? "px-6" : "pr-3.5 pl-4"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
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
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#98959f] transition-colors duration-200 hover:bg-[#f3f3f6] hover:text-[#0d0c22] lg:flex"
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
                  className="group flex min-w-0 cursor-pointer items-center gap-2.5 text-left focus:outline-none"
                >
                  <Image
                    src="/images/logo-fit-tdc.png"
                    alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
                    width={36}
                    height={36}
                    priority
                    className="h-9 w-9 shrink-0 object-contain transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none motion-reduce:transform-none"
                  />
                  <span className="min-w-0 leading-[1.2]">
                    <span className="brand-title block text-[15.5px] font-bold tracking-[0.005em] text-[#0d0c22]">
                      Trường Cao Đẳng
                      <br />
                      Công Nghệ Thủ Đức
                    </span>
                    <span className="brand-subtitle mt-0.5 block truncate text-[10.5px] font-medium text-[#6e6d7a]">
                      Khoa Công nghệ Thông tin
                    </span>
                  </span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(false)}
              aria-label="Đóng menu"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#98959f] hover:bg-[#f3f3f6] hover:text-[#0d0c22] lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Navigation Groups */}
          <nav className="mt-8 flex-1 overflow-y-auto py-1">
            {/* Group 1: Thư viện (Library) */}
            <div>
              {!isSidebarCollapsed && (
                <h2 className="mb-3.5 px-7 text-[13.5px] font-semibold tracking-[-0.01em] text-[#0d0c22]">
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
                          className={`absolute top-1/2 h-6 w-[2.5px] -translate-y-1/2 rounded-full bg-[#ea4c89] ${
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
                            ? "font-semibold text-[#0d0c22]"
                            : "font-medium text-[#98959f] hover:text-[#524b63]"
                        }`}
                      >
                        <Icon
                          className={`h-[15px] w-[15px] shrink-0 transition-colors ${
                            isActive ? "text-[#0d0c22]" : "text-[#98959f]"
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
                <h2 className="mb-3.5 px-7 text-[13.5px] font-semibold tracking-[-0.01em] text-[#0d0c22]">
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
                          className={`absolute top-1/2 h-6 w-[2.5px] -translate-y-1/2 rounded-full bg-[#ea4c89] ${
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
                            ? "font-semibold text-[#0d0c22]"
                            : "font-medium text-[#98959f] hover:text-[#524b63]"
                        }`}
                      >
                        <Icon
                          className={`h-[15px] w-[15px] shrink-0 transition-colors ${
                            isActive ? "text-[#0d0c22]" : "text-[#98959f]"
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
                    className={`group flex w-full items-center gap-3 py-2.5 font-medium text-[#98959f] transition-colors duration-200 hover:text-[#0d0c22] ${
                      isSidebarCollapsed ? "justify-center px-4" : "pr-6 pl-10"
                    }`}
                  >
                    <RankingSolidIcon className="h-[15px] w-[15px] shrink-0 text-[#ea4c89]/85 transition-colors group-hover:text-[#ea4c89]" />
                    {!isSidebarCollapsed && (
                      <span className="flex items-center gap-2 truncate text-[13.5px] leading-snug tracking-[-0.005em]">
                        <span>Xếp hạng 3D</span>
                        <span className="rounded-full bg-[#fdedf3] px-1.5 py-0.5 text-[10px] font-semibold text-[#ea4c89]">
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
              className={`flex w-full items-center gap-3 py-2 text-[#98959f] transition-colors duration-200 hover:text-[#0d0c22] ${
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
                <p className="mb-2.5 text-[12.5px] font-semibold text-[#0d0c22]">
                  Hiển thị thư viện
                </p>
                <div className="space-y-2.5">
                  <label className="flex cursor-pointer items-center justify-between text-[12.5px] text-[#524b63]">
                    <span>Hiện tên khi rê chuột</span>
                    <input
                      type="checkbox"
                      checked={showHoverCaptions}
                      onChange={(e) => setShowHoverCaptions(e.target.checked)}
                      className="h-4 w-4 accent-[#ea4c89]"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between text-[12.5px] text-[#524b63]">
                    <span>Lưới ảnh dày hơn</span>
                    <input
                      type="checkbox"
                      checked={compactGrid}
                      onChange={(e) => setCompactGrid(e.target.checked)}
                      className="h-4 w-4 accent-[#ea4c89]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Main Gallery Workspace */}
        <main className="min-w-0 flex-1 px-5 pt-4 pb-16 sm:px-9 lg:pr-14 lg:pl-7 lg:pt-5">
          {/* Top Bar: Mobile 2-row (Brand/Profile + Full-Width Search), Desktop 1-row */}
          <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 py-1.5 sm:flex-nowrap sm:gap-4">
            {/* Mobile & Tablet Hamburger + Mobile Compact Brand */}
            <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                aria-label="Mở menu điều hướng"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f3f3f6] text-[#7b7194] transition-colors hover:text-[#0d0c22]"
              >
                <HamburgerSoftIcon className="h-[17px] w-[17px]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveNav("photos");
                  setSelectedThemeId(null);
                  setSelectedChip(null);
                  setSearchQuery("");
                  setSelectedYear("2026");
                }}
                className="flex min-w-0 items-center gap-2 text-left sm:hidden"
              >
                <Image
                  src="/images/logo-fit-tdc.png"
                  alt="Logo Khoa Công nghệ Thông tin TDC"
                  width={30}
                  height={30}
                  className="h-[30px] w-[30px] shrink-0 object-contain"
                />
                <span className="min-w-0 leading-[1.12]">
                  <span className="brand-title block truncate text-[16px] font-bold text-[#0d0c22]">
                    TDC
                  </span>
                  <span className="brand-subtitle block truncate text-[10.5px] font-medium text-[#6e6d7a]">
                    Khoa CNTT
                  </span>
                </span>
              </button>
            </div>

            {/* Soft Pill Search Input — Full-width row 2 on mobile, inline on sm+ */}
            <div className="order-3 w-full sm:order-2 sm:min-w-0 sm:flex-1">
              <div className="relative w-full sm:max-w-[560px]">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm tác phẩm, tác giả, hạng mục..."
                  aria-label="Tìm kiếm tác phẩm"
                  className="h-11 w-full rounded-full bg-[#f3f3f6] pr-12 pl-5 text-[14px] font-normal text-[#060318] placeholder:text-[#6e6d7a] transition-all duration-200 hover:bg-[#faf9fb] hover:ring-1 hover:ring-[#e7e7e9] focus:bg-white focus:ring-2 focus:ring-[#f9ccdd] focus:outline-none"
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
                    className="pointer-events-none absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#ea4c89] text-white"
                  >
                    <SearchSolidIcon className="h-[14px] w-[14px]" />
                  </span>
                )}
              </div>
            </div>

            {/* Single Mounted ProfileSlot (Bell + Profile/Login) */}
            <div className="order-2 shrink-0 sm:order-3">{profileSlot}</div>
          </header>

          {/* Section 1: Chủ đề (Themes) — Smooth horizontal scroll-snap rail (3 visible on desktop) */}
          {showThemesRow && (
            <section aria-labelledby="themes-heading" className="mt-7">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h1
                  id="themes-heading"
                  className="text-[20px] font-bold tracking-[-0.015em] text-[#0d0c22]"
                >
                  Chủ đề
                </h1>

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
                            ? "-translate-y-0.5 ring-2 ring-[#ea4c89] ring-offset-2"
                            : "ring-1 ring-black/[0.04] group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_28px_rgba(15,23,42,0.10)]"
                        }`}
                      >
                        {(
                          themeThumbnailsMap.get(theme.id) ?? theme.thumbnails
                        ).map((thumb, thumbIdx) => (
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
                  className="whitespace-nowrap text-[20px] font-bold tracking-[-0.015em] text-[#0d0c22]"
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
                className={getMasonryColumnsClass(
                  filteredArtworks.length,
                  compactGrid
                )}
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
                      onClick={() => {
                        clearVoteError();
                        setActiveArtworkId(item.id);
                      }}
                      aria-label={`${item.title} — ${item.studentName} (${displayVotes} bình chọn)`}
                      className={`group block w-full cursor-pointer break-inside-avoid text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] focus-visible:ring-offset-2 ${
                        useGridLayout
                          ? ""
                          : compactGrid
                            ? "mb-3.5"
                            : "mb-5 xl:mb-6"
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

                        {!isVideo && showHoverCaptions && (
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
