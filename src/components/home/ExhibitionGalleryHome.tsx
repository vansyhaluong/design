"use client";

import { useExhibitionOpening } from "@/hooks/useExhibitionOpening";
import { useGalleryDetails, useGallerySearch, useGalleryOverview, useLinkedCard, type InitialGallery } from "@/hooks/useGallerySearch";
import { galleryPageSize } from "@/lib/artwork-search";
import { gallerySearchKey, localGallerySearch } from "@/lib/gallery-search";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { submissionLink } from "@/lib/submission-link";
import { lifecycleLabel, formatEventTimeRange, homepageArtworks, receiving, resolveRankingEvent, showsHomepageArtworks } from "@/lib/events";
import { rankingHref } from "@/lib/ranking";
import { useClientNow } from "@/hooks/useClientNow";
import { GalleryNavigation } from "./GalleryNavigation";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Heart, Images, Play, X } from "lucide-react";
import type { ArtworkAspect, GalleryArtwork } from "@/lib/gallery-data";
import type { GalleryOverview } from "@/lib/gallery-pages";
import type { ExhibitionEvent } from "@/types/database";
import { formatVideoDuration } from "@/lib/youtube";
import { useArtworkVoting } from "@/hooks/useArtworkVoting";
import {
  galleryThemes, type PublicTheme,
  matchesExhibitionTheme,
} from "@/lib/gallery-bento";
import { authorCredit } from "@/lib/public-project";
import { collectionSize } from "@/components/shared/ArtworkVote";
import { ProjectCard } from "./ProjectCard";
import { GalleryPreview, gridSizes, masonrySizes, themePreviewSizes } from "./GalleryPreview";
import { FilterSkeleton, GallerySkeleton, ThemeRailSkeleton } from "./GallerySkeleton";
import { DownloadImage } from "@/components/shared/DownloadImage";
import { ArtworkLightbox } from "@/components/home/ArtworkLightbox";
import { TopLeaderboardSection } from "@/components/home/TopLeaderboardSection";
import { ExhibitionKineticRibbon } from "@/components/home/ExhibitionKineticRibbon";
import { ExhibitionFooter } from "@/components/home/ExhibitionFooter";
import { ExhibitionAssistant } from "./ExhibitionAssistant";
import { EventBanners } from "@/components/home/EventBanners";
import { GriflanScrollStage } from "@/components/home/GriflanScrollStage";
import { GalleryCombobox } from "@/components/shared/GalleryCombobox";

export type SidebarNavId =
  | "photos"
  | "albums"
  | "memories"
  | "people"
  | "locations";

const emptyEvents: ExhibitionEvent[] = [];

interface ExhibitionGalleryHomeProps {
  loading?: boolean;
  detailsPending?: boolean;
  initial?: InitialGallery;
  initialOverview?: GalleryOverview;
  artworks: GalleryArtwork[];
  themeCatalog?: PublicTheme[];
  departments?: {id:string; name:string}[];
  events?: ExhibitionEvent[];
  profileSlot: ReactNode;
}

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

// The first card is eager in the HTML. CSS balances the other columns by
// height, so their leading cards can only be identified after layout.
function prioritizeFirstRow(batch: HTMLDivElement | null) {
  if (!batch) return;
  const update = () => {
    const cards = Array.from(batch.children).slice(0, galleryPageSize);
    const top = cards[0]?.getBoundingClientRect().top;
    const firstRow = cards.map(card => Math.abs(card.getBoundingClientRect().top - top) < 2);
    cards.forEach((card, index) => {
      if (index === 0) return;
      for (const image of card.querySelectorAll("img")) {
        image.fetchPriority = firstRow[index] ? "high" : "auto";
        image.loading = firstRow[index] ? "eager" : "lazy";
      }
    });
  };
  const observer = new ResizeObserver(update);
  observer.observe(batch);
  return () => observer.disconnect();
}

// Keep the static Suspense fallback independent of the request URL.
export function LinkedExhibitionGallery(props: ExhibitionGalleryHomeProps) {
  const details = useGalleryDetails(props.initial);
  const artworkParam = useSearchParams().get("artwork");
  const router = useRouter();
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("tdc-events");
    channel.onmessage = () => router.refresh();
    return () => channel.close();
  }, [router]);
  return (
    <ExhibitionGalleryHome
      {...props}
      {...details?.catalog}
      detailsPending={!!props.initial && details === undefined}
      initial={details?.fallback ? undefined : props.initial}
      initialOverview={details?.overview ?? undefined}
      artworks={details?.fallback ?? props.artworks}
      artworkParam={artworkParam}
    />
  );
}

export function ExhibitionGalleryHome({
  artworkParam,
  loading = false,
  detailsPending = false,
  artworks: source, initial, initialOverview,
  themeCatalog, departments = [],
  events: eventCatalog,
  profileSlot,
}: ExhibitionGalleryHomeProps & { artworkParam?: string | null }) {
  const events = eventCatalog ?? emptyEvents;
  const waitingForEvents = !!initial && !eventCatalog;
  const [activeNav, setActiveNav] = useState<SidebarNavId>("photos");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedYear, setSelectedYear] = useState<string>("Tất cả");
  const [selectedEventId, setSelectedEventId] = useState<string>("ALL");
  const now = useClientNow(15000);
  useExhibitionOpening(events, now);
  const rankingEvent = selectedEventId === "ALL"
    ? resolveRankingEvent(events.filter(event => showsHomepageArtworks(event, now)), null, now)
    : events.find(event => event.id === selectedEventId) ?? null;
  const rankingUrl = rankingHref(rankingEvent?.id);
  const [departmentId, setDepartmentId] = useState("");
  const [selectedThemeId, setSelectedThemeId] = useState<string | null>(null);
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const scope = new URLSearchParams();
  if (selectedEventId !== "ALL") scope.set("eventId",selectedEventId);
  if (departmentId) scope.set("departmentId",departmentId);
  if (selectedYear !== "Tất cả") scope.set("year",selectedYear);
  if (activeNav === "people") scope.set("people","1");
  const {overview,refresh} = useGalleryOverview(scope.toString(),initial,initialOverview);
  const searchKey = gallerySearchKey(searchQuery, {
    eventId: selectedEventId, departmentId, year: selectedYear,
    themeId: selectedThemeId ?? undefined, albums: activeNav === "albums",
    author: activeNav === "people" && selectedChip || undefined,
    location: activeNav === "locations" && selectedChip || undefined,
  });
  const { page, pending, error, busy, loadMore, retry, fallback } = useGallerySearch(
    searchKey, initial, !!searchQuery.trim()
  );
  const allArtworks = useMemo(() => {
    if (!initial) return source;
    const cards = [...source,...(page?.items ?? fallback ?? []),...(overview?.highlights ?? [])];
    return [...new Map(cards.map(a=>[a.id,a])).values()];
  },[initial,source,page,overview,fallback]);
  const artworks = useMemo(() => homepageArtworks(allArtworks, events, selectedEventId, now),
    [allArtworks, events, selectedEventId, now]);
  const scopedWorks = useMemo(() => artworks.filter(a =>
    (!departmentId || a.departmentId === departmentId) &&
    (selectedYear === "Tất cả" || a.year === selectedYear)
  ), [artworks, departmentId, selectedYear]);
  const themes = useMemo(() => overview?.themes ?? galleryThemes(themeCatalog ?? [], scopedWorks, departmentId),
    [themeCatalog, scopedWorks, departmentId, overview]);

  const {
    likedIds,
    votingIds,
    voteErrorMsg,
    clearVoteError,
    getDisplayVotes,
    toggleVote,
  } = useArtworkVoting(allArtworks);

  const [initialImageIndex, setInitialImageIndex] = useState(0);
  const [activeArtworkId, setActiveArtworkId] = useState<string | null>(null);

  const handleCloseLightbox = useCallback(() => {
    setInitialImageIndex(0);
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
  }, [clearVoteError, setActiveArtworkId, setInitialImageIndex]);
  const [canScrollThemesLeft, setCanScrollThemesLeft] = useState(false);
  const [canScrollThemesRight, setCanScrollThemesRight] = useState(true);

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
  }, [updateThemesScrollState, activeNav, searchQuery, themes]);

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

  const availableYears = useMemo(() => {
    const years = overview?.years ?? Array.from(new Set(artworks.map((a) => a.year))).sort((a, b) =>
      b.localeCompare(a)
    );
    return ["Tất cả", ...years];
  }, [artworks,overview]);

  const activeTheme = useMemo(
    () => themes.find((t) => t.id === selectedThemeId) ?? null,
    [selectedThemeId, themes]
  );

  const secondaryGroups = useMemo(() => {
    if (overview && activeNav === "people") return overview.people;
    if (overview && activeNav === "locations") return overview.locations;
    if (activeNav === "people") {
      const groups = new Map<string, GalleryArtwork>();
      const names = new Set<string>();
      const repeated = new Set<string>();
      for (const item of scopedWorks) {
        const key = item.authorGroup ?? item.id;
        if (groups.has(key)) continue;
        groups.set(key, item);
        if (names.has(item.studentName)) repeated.add(item.studentName);
        names.add(item.studentName);
      }
      return Array.from(groups, ([key, item]) => ({
        key, label: repeated.has(item.studentName) ? item.studentName + " · " + item.title : item.studentName,
      }));
    }
    if (activeNav === "locations") {
      return Array.from(new Set(scopedWorks.map((a) => a.location)), key => ({key,label:key}));
    }
    return [];
  }, [activeNav, scopedWorks,overview]);

  const eligible = useMemo(() => {
    return scopedWorks.filter((item) => {
      if (activeNav === "albums") {
        if (!item.isRealDbRecord || !collectionSize(item)) return false;
        const sample = item.slug.startsWith("mau-bst-") || item.title.startsWith("[Mẫu]");
        if (sample && !item.slug.startsWith("kt-demo-")) return false;
      }
      if (activeTheme) {
        if (!matchesExhibitionTheme(item, activeTheme)) return false;
      }
      if (selectedChip) {
        if (activeNav === "people" && (item.authorGroup ?? item.id) !== selectedChip) return false;
        if (activeNav === "locations" && item.location !== selectedChip) return false;
      }

      return true;
    });
  }, [scopedWorks, activeNav, selectedChip, activeTheme]);

  const filteredArtworks = useMemo(() => {
    if (pending) return [];
    // The SQL page already enforces publication, opening and homepage visibility.
    // Only trust this exact server result while its event catalog is in flight.
    if (page) return waitingForEvents ? page.items : homepageArtworks(page.items,events,selectedEventId,now);
    if (!searchQuery.trim()) return eligible;
    return localGallerySearch(eligible, searchQuery, activeNav === "albums", themes);
  }, [eligible, page, pending, searchQuery, activeNav, themes,events,selectedEventId,now,waitingForEvents]);

  const shown = filteredArtworks.length;
  const total = page?.nextCursor ? page.total ?? initialOverview?.count : shown;
  const showProgress = !!page && (!!page.nextCursor || shown > galleryPageSize);
  const projectsOnly = filteredArtworks.every(item => !!item.project);
  const useGridLayout = projectsOnly || filteredArtworks.length <= 4;
  // CSS columns rebalance all preceding cards on append. Keep each masonry
  // batch independent so the current row stays in view as the next page arrives.
  const batches = useGridLayout ? [filteredArtworks] :
    Array.from({length: Math.ceil(filteredArtworks.length / galleryPageSize)}, (_,i) =>
      filteredArtworks.slice(i*galleryPageSize,(i+1)*galleryPageSize));
  const navigation = activeArtworkId && !filteredArtworks.some(a=>a.id===activeArtworkId) ? artworks : filteredArtworks;
  const activeArtworkIndex = navigation.findIndex(a=>activeArtworkId ? a.id===activeArtworkId :
    a.slug===artworkParam || a.id===artworkParam);
  const known = allArtworks.find(a=>activeArtworkId ? a.id===activeArtworkId : a.slug===artworkParam || a.id===artworkParam);
  const linked = useLinkedCard(initial && !known ? activeArtworkId ?? artworkParam : null);
  const activeArtwork = known ?? linked ?? null;

  function handleSelectNav(id: SidebarNavId, eventId = "ALL") {
    setActiveNav(id);
    setSelectedThemeId(null);
    setSelectedChip(null);
    setSearchQuery("");
    setSelectedYear("Tất cả");
    setDepartmentId("");
    setSelectedEventId(eventId);
    if (id === "photos") {
      requestAnimationFrame(() => document.getElementById("photos-heading")?.scrollIntoView());
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleSelectEvent(id: string) {
    handleSelectNav("photos", id);
  }

  function handleToggleLike(id: string) {
    void toggleVote(id).then(saved => { if (saved && initial) refresh(); });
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
    () => overview?.votes ?? artworks.reduce((sum, item) => sum + getDisplayVotes(item), 0),
    [artworks, getDisplayVotes,overview]
  );

  const showThemesRow = themes.length > 0 &&
    (activeNav === "photos" || activeNav === "memories") &&
    searchQuery.trim().length === 0;

  const isGalleryHome = activeNav === "photos" && searchQuery.trim().length === 0;
  const loadingCatalog = loading || (detailsPending && waitingForEvents);
  const loadingThemes = loadingCatalog && isGalleryHome;
  const loadingWorks = loading || pending || (detailsPending && !shown && !error && searchKey === "view=gallery");

  function openArtwork(id: string, imageIndex = 0) {
    setInitialImageIndex(imageIndex);
    clearVoteError();
    setActiveArtworkId(id);
  }

  const ThemesHeading = isGalleryHome ? "h2" : "h1";
  const showDiscoverySections = isGalleryHome && !activeTheme && !departmentId && artworks.length > 0
    && (!initial || !!initialOverview || !!overview);
  const archive = selectedEventId === "ALL" && !artworks.length && isGalleryHome && !departmentId
    ? events.find(event => event.is_published && (overview ? event.id===overview.archiveId : allArtworks.some(a => a.eventId === event.id)))
    : undefined;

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
    setSelectedYear("Tất cả");
    setDepartmentId("");
    setSelectedEventId("ALL");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const upcoming = selectedEventId !== "ALL" && rankingEvent && (now === null
    ? rankingEvent.phase === "UPCOMING" : now < Date.parse(rankingEvent.starts_at)) ? rankingEvent : null;

  return (
    <div className="gallery-page gallery-surface min-h-screen w-full bg-white text-[#0d0c22] selection:bg-[#fdedf3] selection:text-[#0d0c22]">
      {/* Sticky Top Navbar — Full-width Dribbble / Behance Gallery Header */}
      <header className="sticky top-0 z-40 border-b border-[#e7e7e9] bg-white/95 backdrop-blur-md">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-1 py-2.5 sm:gap-4 md:py-3.5 xl:gap-8">
            {/* Official FIT-TDC logo and school name */}
            <button
              type="button"
              onClick={handleResetToAllWorks}
              className="group flex min-w-0 shrink-0 cursor-pointer items-center gap-2.5 text-left focus-visible:outline-[#ea4c89]"
            >
              <Image
                src="/images/logo-fit-tdc.png"
                alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
                width={38}
                height={38}
                priority
                className="h-9 w-9 shrink-0 object-contain transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none motion-reduce:transform-none sm:h-[38px] sm:w-[38px]"
              />
              <span className="min-w-0 leading-[1.15] max-[365px]:hidden">
                <span className="school-name block whitespace-nowrap text-[17px] text-[#0d0c22] lg:hidden">
                  TDC
                </span>
                <span className="school-name hidden whitespace-nowrap text-[17px] text-[#0d0c22] lg:block xl:w-[326px] xl:text-[19px] xl:leading-6">
                  Trường Cao Đẳng Công Nghệ Thủ Đức
                </span>
              </span>
            </button>

            <GalleryNavigation
              rankingUrl={rankingUrl}
              active={selectedThemeId ? "memories" : activeNav}
              onSelect={handleSelectNav}
              events={events}
              selectedEventId={selectedEventId}
              onEvent={handleSelectEvent}
              query={searchQuery}
              onQuery={(value) => {
                setSearchQuery(value);
                // The banner and showcase collapse when a search starts. Keep results in view.
                if (value.trim()) window.scrollTo({ top: 0, behavior: "instant" });
              }}
            />
            {profileSlot}
          </div>
        </div>
      </header>

      {/* Main Full-Width Gallery Workspace */}
      <main className="mx-auto min-w-0 w-full max-w-[1440px] px-4 pt-6 pb-4 sm:px-6 lg:px-10">
          {isGalleryHome && <EventBanners events={events} onSelect={handleSelectEvent} />}

          {/* Interactive 3D Perspective Infinite Grid Stage — exclusively inside Bộ sưu tập tab */}
          {activeNav === "albums" && filteredArtworks.length > 0 && !searchQuery.trim() && (
            <GriflanScrollStage
              artworks={filteredArtworks}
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
          {loadingThemes && <ThemeRailSkeleton />}
          {showThemesRow && (
            <section aria-labelledby="themes-heading" className="mt-1">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <ThemesHeading
                  id="themes-heading"
                  className="text-[20px] font-bold tracking-[-0.015em] text-[#0d0c22]"
                >
                  Chủ đề
                </ThemesHeading>

                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {activeTheme && (
                    <button
                      type="button"
                      onClick={() => setSelectedThemeId(null)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f3f6] px-3 py-1 text-[12px] font-medium text-[#524b63] transition-colors hover:bg-[#ecebf0] hover:text-[#0d0c22]"
                    >
                      <span className="truncate">Đang xem: {activeTheme.label}</span>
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
                  const matchCount = overview?.themes.find(t=>t.id===theme.id)?.count ?? scopedWorks.filter((art) =>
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
                            <GalleryPreview
                              image={thumb}
                              alt={thumb.alt}
                              priority={themeIdx < 3 && thumbIdx === 0}
                              sizes={themePreviewSizes(theme.thumbnails.length)}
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
            aria-busy={loadingWorks || busy}
            className={showThemesRow || loadingThemes ? "mt-9" : "mt-7"}
          >
            <div className="mb-3.5 flex flex-col gap-2.5 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-4">
              <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                <h2
                  id="photos-heading"
                  className="scroll-mt-24 text-[20px] font-bold tracking-[-0.015em] text-[#0d0c22]"
                >
                  {sectionHeading}
                </h2>
                {searchQuery.trim() && (
                  <span role="status" className="text-[12.5px] font-normal text-[#7b7194]">
                    {pending ? "Đang tìm…" : `(${page?.total ?? filteredArtworks.length} kết quả)`}
                  </span>
                )}
              </div>

              {loadingCatalog ? <FilterSkeleton /> : (
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                {events.length > 0 && (
                  <GalleryCombobox
                    label="Sự kiện" variant="filter" className="flex-1 sm:w-56 sm:flex-none"
                    value={selectedEventId}
                    options={[
                      { value: "ALL", label: "Tất cả sự kiện" },
                      ...events.map(event => ({ value: event.id, label: event.name })),
                    ]}
                    onChange={id => {
                      setSelectedChip(null);
                      setSelectedThemeId(null);
                      setDepartmentId("");
                      setSelectedEventId(id);
                      setSelectedYear("Tất cả");
                    }}
                  />
                )}
                {!!departments.length && <GalleryCombobox label="Khoa" variant="filter" className="order-last w-full sm:order-none sm:w-52"
                  value={departmentId}
                  options={[{ value: "", label: "Tất cả khoa" },
                    ...departments.filter(d => {
                      const scope = events.find(e => e.id === selectedEventId)?.department_ids;
                      return !scope || scope.includes(d.id);
                    }).map(d => ({ value: d.id, label: d.name }))]}
                  onChange={id => {
                    setDepartmentId(id);
                    setSelectedChip(null);
                    setSelectedThemeId(null);
                  }} />}
                <GalleryCombobox
                  label="Năm" variant="year" className="w-24 shrink-0"
                  value={selectedYear}
                  options={availableYears.map(year => ({ value: year, label: year }))}
                  onChange={year => { setSelectedYear(year); setSelectedChip(null); setSelectedThemeId(null); }}
                />
              </div>
              )}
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
                {secondaryGroups.map(({key: group, label}) => (
                  <button
                    key={group}
                    type="button"
                    onClick={() =>
                      setSelectedChip((prev) => (prev === group ? null : group))
                    }
                    title={label}
                    aria-pressed={selectedChip === group}
                    className={`max-w-full truncate rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                      selectedChip === group
                        ? "bg-[#0d0c22] text-white"
                        : "bg-[#f3f3f6] text-[#7b7194] hover:bg-[#ecebf0] hover:text-[#0d0c22]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {/* Natural 5-Column Organic Masonry Gallery (Cosmos / Savee inspired) */}
            {loadingWorks ? (
              <>
                {!searchQuery.trim() && <span className="sr-only" role="status">Đang tải tác phẩm</span>}
                <GallerySkeleton />
              </>
            ) : filteredArtworks.length > 0 ? (
              batches.map((batch, batchIndex) => (
              <div key={batch[0].id}
                ref={batchIndex === 0 ? prioritizeFirstRow : undefined}
                className={projectsOnly
                  ? "grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3 lg:gap-10 xl:gap-12"
                  : getMasonryColumnsClass(filteredArtworks.length)}
              >
                {batch.map((item, index) => {
                  const lead = batchIndex === 0 && index === 0;
                  const displayVotes = getDisplayVotes(item);
                  if (item.project) {
                    return (
                      <ProjectCard key={item.id} item={item} project={item.project}
                        displayVotes={displayVotes} onOpen={() => openArtwork(item.id)}
                        inGrid={useGridLayout} projectsOnly={projectsOnly} lead={lead} />
                    );
                  }
                  const isVideo = item.mediaType === "VIDEO";
                  const durationLabel = isVideo
                    ? formatVideoDuration(item.youtubeDurationSec)
                    : null;
                  const isPortraitSubject =
                    item.id === "art-6" || item.id === "art-2";

                  return (
                    <div key={item.id} className={`download-stage group relative w-full break-inside-avoid ${useGridLayout ? "" : "mb-5 xl:mb-6"}`}>
                      <button
                        type="button"
                        onClick={() => openArtwork(item.id)}
                        aria-label={`${item.title} — ${item.studentName} (${displayVotes} bình chọn)`}
                        className="block w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89] focus-visible:ring-offset-2"
                      >
                        <div
                          className={`relative w-full overflow-hidden bg-[#f3f3f6] ring-1 ring-black/[0.05] ${
                            isVideo ? "rounded-[10px]" : "rounded-[6px]"
                          } ${getMasonryAspectClass(item.aspect, item.mediaType)}`}
                        >
                          <GalleryPreview
                            image={item}
                            lead={lead}
                            alt={item.title}
                            sizes={useGridLayout ? gridSizes : masonrySizes}
                            className={`object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] ${
                              isPortraitSubject ? "object-top" : "object-center"
                            }`}
                          />
                          {!!collectionSize(item) && (
                            <span className="pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-[#0d0c22]/80 px-2 py-0.5 text-[10.5px] font-semibold text-white">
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

                          {!isVideo && activeNav !== "albums" && (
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

                        {(isVideo || activeNav === "albums") && (
                          <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-semibold text-[#0d0c22] transition-colors group-hover:text-[#ea4c89]">
                                {item.title}
                              </p>
                              <p className="mt-0.5 flex items-center gap-2 truncate text-[12px] text-[#6e6d7a]">
                                <span className="truncate">{authorCredit(item)}</span>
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
                      <DownloadImage artwork={item} index={0} />
                    </div>
                  );
                })}
              </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl bg-[#faf9fb] px-6 py-16 text-center">
                <p className="text-[14.5px] font-medium text-[#0d0c22]">
                  {archive ? "Chưa có tác phẩm trong danh sách mặc định"
                    : upcoming ? upcoming.name + " · " + lifecycleLabel(upcoming, now)
                    : activeNav === "albums" ? "Không tìm thấy bộ sưu tập phù hợp" : "Không tìm thấy tác phẩm phù hợp"}
                </p>
                <p className="mt-1 text-[12.5px] text-[#98959f]">
                  {archive ? "Chọn một sự kiện trong bộ lọc để xem các tác phẩm đã trưng bày."
                    : upcoming ? "Thời gian trưng bày · " + formatEventTimeRange(upcoming.starts_at, upcoming.ends_at)
                    : "Thử thay đổi từ khóa tìm kiếm hoặc chọn năm hiển thị khác."}
                </p>
                {upcoming && receiving(upcoming, now) && (
                  <Link href={submissionLink(upcoming.id)} prefetch={false} className="mt-4 rounded-full bg-[#ba225d] px-4 py-2 text-sm font-medium text-white">
                    Nộp tác phẩm
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (archive) return handleSelectEvent(archive.id);
                    setSearchQuery("");
                    setSelectedYear("Tất cả");
                    setDepartmentId("");
                    setSelectedEventId("ALL");
                    setSelectedThemeId(null);
                    setSelectedChip(null);
                  }}
                  className="mt-4 max-w-full rounded-full bg-[#0d0c22] px-4 py-2 text-[12.5px] font-medium wrap-anywhere text-white transition-colors hover:bg-[#3a3546]"
                >
                  {archive ? "Xem tác phẩm · " + archive.name : "Đặt lại bộ lọc"}
                </button>
              </div>
            )}
            {(showProgress || error) && (
              <div className="mt-7 flex flex-col items-center gap-2" aria-live="polite">
                {error && <p role="status" className="text-center text-sm text-[#6e6d7a]">
                  {page ? "Chưa tải được trang tiếp theo" : "Mất kết nối · Chỉ hiển thị tác phẩm đã tải"}
                </p>}
                {(page?.nextCursor || error) && (
                  <button type="button" disabled={busy}
                    onClick={() => page ? void loadMore() : retry()}
                    className="min-h-11 w-full cursor-pointer rounded-full border border-[#e7e7e9] bg-white px-6 py-2.5 text-sm font-medium text-[#0d0c22] transition-colors hover:bg-[#f3f3f6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ea4c89] disabled:cursor-wait sm:w-auto">
                    {busy ? "Đang tải…" : error ? "Thử lại" : "Xem thêm tác phẩm"}
                  </button>
                )}
                {showProgress && (
                  <p className="text-center text-[13px] tabular-nums text-[#6e6d7a]">
                    Đã hiển thị {shown}{total != null && total >= shown ? "/" + total : ""} tác phẩm
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Top bình chọn */}
          {showDiscoverySections && (
            <>
              <TopLeaderboardSection
                event={rankingEvent}
                now={now}
                artworks={artworks}
                likedIds={likedIds}
                getDisplayVotes={getDisplayVotes}
                onToggleLike={handleToggleLike}
                onSelectArtwork={(id) => {
                  clearVoteError();
                  setActiveArtworkId(id);
                }}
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
        rankingUrl={rankingUrl}
        themes={themes}
        artworksCount={overview?.count ?? artworks.length}
        totalVotes={totalVotes}
        onSelectTheme={handleSelectThemeFromFooter}
        onSelectLocation={handleSelectLocationFromFooter}
        onJumpToSection={handleJumpToSection}
        onResetToAllWorks={handleResetToAllWorks}
      />

      {!activeArtwork && <ExhibitionAssistant themeId={selectedThemeId ?? undefined} paged={!!initial} works={artworks} archive={allArtworks}
        eventId={selectedEventId === "ALL" ? undefined : selectedEventId}
        departments={departments} departmentId={departmentId || undefined}
        year={selectedYear === "Tất cả" ? undefined : selectedYear}
        themes={themeCatalog ?? []} events={events} ranking={rankingEvent} votes={getDisplayVotes} />}
      <ArtworkLightbox
        artwork={activeArtwork}
        initialImageIndex={initialImageIndex}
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
            setInitialImageIndex(0);
            setActiveArtworkId(navigation[activeArtworkIndex - 1].id);
          }
        }}
        onNext={async () => {
          if (activeArtworkIndex < 0) return;
          const next = navigation[activeArtworkIndex+1] ?? (navigation === filteredArtworks && await loadMore());
          if (!next) return;
          clearVoteError();
          setInitialImageIndex(0);
          setActiveArtworkId(current=>current===activeArtworkId ? next.id : current);
        }}
        hasPrev={activeArtworkIndex > 0}
        hasNext={activeArtworkIndex >= 0 && (activeArtworkIndex < navigation.length - 1 || (navigation === filteredArtworks && !!page?.nextCursor))}
      />
    </div>
  );
}
