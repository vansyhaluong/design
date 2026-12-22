"use client";

import { EventAwards } from "@/components/shared/EventAwards";
import { useSearchParams } from "next/navigation";
import { rankingStatus, resolveRankingEvent } from "@/lib/events";
import { rankedEntries, rankingHref } from "@/lib/ranking";
import { useReducedMotion } from "@/hooks/useReducedMotion";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  ChevronUp,
  Expand,
  Heart,
  ListOrdered,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  X,
} from "lucide-react";
import type { GalleryArtwork } from "@/lib/gallery-data";
import type { ExhibitionEvent } from "@/types/database";
import { CollectionBadge, CollectionVoteNote, quickVoteProps, voteLabel, votePhase } from "@/components/shared/ArtworkVote";
import { useArtworkVoting } from "@/hooks/useArtworkVoting";
import { useClientNow } from "@/hooks/useClientNow";
import { ArtworkLightbox } from "@/components/home/ArtworkLightbox";

import { GalleryThemeToggle, useGalleryDarkMode } from "@/components/shared/GalleryThemeToggle";

interface SpatialRankingExperienceProps {
  artworks: GalleryArtwork[];
  events?: ExhibitionEvent[];
  profileSlot: ReactNode;
}

interface RankedEntry {
  artwork: GalleryArtwork;
  rank: number; // 1 = highest votes (#01 at top of tower)
  votes: number;
  isLiked: boolean;
  rgb: [number, number, number];
}

const HELIX_ANGLE_STEP = 44; // degrees between consecutive ranks
const HELIX_Y_STEP = 144; // vertical step between ranks
const HELIX_RADIUS = 368; // base desktop spiral radius
const HELIX_CENTER_Z = -440; // tower central axis depth

function parseRgbFromGlow(glowColor: string): [number, number, number] {
  const match = glowColor.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (match) {
    return [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  return [234, 76, 137];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function SpatialRankingExperience({
  artworks,
  events = [],
  profileSlot,
}: SpatialRankingExperienceProps) {
  const isDark = useGalleryDarkMode();
  const clientNowMs = useClientNow(15000);
  const requestedEvent = useSearchParams().get("event");
  const selectedEvent = resolveRankingEvent(events, requestedEvent, clientNowMs);
  const selectedEventId = selectedEvent?.id ?? "ALL";
  const status = rankingStatus(selectedEvent, clientNowMs);
  const [isEventMenuOpen, setIsEventMenuOpen] = useState(false);
  const eventMenuRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState<number>(0); // 0 = #01 (apex), N-1 = #10 (base)
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [isAutoTouring, setIsAutoTouring] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [lightboxArtworkId, setLightboxArtworkId] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();


  const {
    likedIds,
    votingIds,
    voteErrorMsg,
    clearVoteError,
    getDisplayVotes,
    toggleVote,
  } = useArtworkVoting(artworks);

  // Close event filter menu on outside click
  useEffect(() => {
    if (!isEventMenuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (
        eventMenuRef.current &&
        !eventMenuRef.current.contains(e.target as Node)
      ) {
        setIsEventMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isEventMenuOpen]);

  const toggleLike = useCallback(
    (id: string) => {
      void toggleVote(id);
    },
    [toggleVote]
  );

  const rankedList = useMemo<RankedEntry[]>(() =>
    rankedEntries(artworks, selectedEventId, getDisplayVotes, selectedEvent?.award_results).slice(0, 10)
      .map(entry => ({
        ...entry,
        isLiked: Boolean(likedIds[entry.artwork.id]),
        rgb: parseRgbFromGlow(entry.artwork.glowColor),
      })),
    [artworks, selectedEventId, likedIds, getDisplayVotes, selectedEvent?.award_results]);

  const count = rankedList.length;
  const maxProgress = Math.max(0, count - 1);

  // Refs for 60fps 3D scene rendering without React re-render churn
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const ambientBgRef = useRef<HTMLDivElement>(null);
  const ambientHaloRef = useRef<HTMLDivElement>(null);
  const ringsGroupRef = useRef<HTMLDivElement>(null);
  const cardElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const snapTimerRef = useRef<number | null>(null);

  // Physics / Camera State Ref
  // Starts with a subtle 24° architectural sweep that settles onto #01!
  const animRef = useRef({
    progress: 0.35,
    targetProgress: 0,
    orbitYaw: 26,
    targetOrbitYaw: 0,
    yawVelocity: 0,
    orbitPitch: -10,
    targetOrbitPitch: -5.5,
    currentRgb: [234, 76, 137] as [number, number, number],
    dragging: false,
    dragMoved: false,
    lastX: 0,
    lastY: 0,
    focusedIdx: -1,
    autoTour: false,
    autoDir: 1,
    clock: 0,
    lastReportedIdx: 0,
    isDark,
    reducedMotion: false,
    count: 10,
  });

  useEffect(() => {
    animRef.current.focusedIdx = focusedIndex === null ? -1 : focusedIndex;
  }, [focusedIndex]);

  useEffect(() => {
    animRef.current.autoTour = isAutoTouring;
  }, [isAutoTouring]);

  useEffect(() => {
    animRef.current.isDark = isDark;
  }, [isDark]);

  useEffect(() => {
    animRef.current.reducedMotion = reducedMotion;
    if (reducedMotion) {
      animRef.current.progress = animRef.current.targetProgress;
      animRef.current.orbitYaw = 0;
      animRef.current.targetOrbitYaw = 0;
    }
  }, [reducedMotion]);

  useEffect(() => {
    animRef.current.count = count;
  }, [count]);

  function selectEvent(id: string) {
    window.history.replaceState(null, "", rankingHref(id));
    setActiveIndex(0);
    setFocusedIndex(null);
    setIsAutoTouring(false);
    setIsEventMenuOpen(false);
    Object.assign(animRef.current, { progress: 0, targetProgress: 0, targetOrbitYaw: 0 });
  }

  const scheduleSnap = useCallback(() => {
    if (snapTimerRef.current !== null) {
      window.clearTimeout(snapTimerRef.current);
    }
    snapTimerRef.current = window.setTimeout(() => {
      const a = animRef.current;
      if (!a.dragging && !a.autoTour) {
        a.targetProgress = clamp(
          Math.round(a.targetProgress),
          0,
          Math.max(0, a.count - 1)
        );
      }
    }, 280);
  }, []);

  const flyToRankIndex = useCallback(
    (idx: number, focusCard = false) => {
      const clamped = clamp(idx, 0, maxProgress);
      setIsAutoTouring(false);
      animRef.current.targetProgress = clamped;
      animRef.current.targetOrbitYaw = 0;
      animRef.current.yawVelocity = 0;
      setFocusedIndex(focusCard ? clamped : null);
      setActiveIndex(clamped);
    },
    [maxProgress]
  );

  // Wheel & 360° inertial orbit drag interaction
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    function handleWheel(e: WheelEvent) {
      if (isDrawerOpen || lightboxArtworkId) return;
      e.preventDefault();
      setIsAutoTouring(false);
      setFocusedIndex(null);

      const a = animRef.current;
      const delta =
        Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      // Scroll down = descend from #01 -> #10; scroll up = climb back to #01
      a.targetProgress = clamp(
        a.targetProgress + delta * 0.0036,
        0,
        Math.max(0, a.count - 1)
      );
      scheduleSnap();
    }

    function handlePointerDown(e: PointerEvent) {
      const target = e.target as HTMLElement;
      if (
        target.closest("button") ||
        target.closest("a") ||
        target.closest("[data-ui-overlay]")
      ) {
        return;
      }
      const a = animRef.current;
      a.dragging = true;
      a.dragMoved = false;
      a.yawVelocity = 0;
      a.lastX = e.clientX;
      a.lastY = e.clientY;
    }

    function handlePointerMove(e: PointerEvent) {
      const a = animRef.current;
      if (!a.dragging) return;
      const dx = e.clientX - a.lastX;
      const dy = e.clientY - a.lastY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        a.dragMoved = true;
      }
      a.lastX = e.clientX;
      a.lastY = e.clientY;
      setIsAutoTouring(false);

      // Horizontal drag spins the 3D tower freely with momentum
      const yawDelta = dx * 0.42;
      a.targetOrbitYaw += yawDelta;
      a.yawVelocity = yawDelta * 0.65;
      // Vertical drag tilts architectural pitch smoothly
      a.targetOrbitPitch = clamp(a.targetOrbitPitch - dy * 0.14, -22, 16);
    }

    function handlePointerUp() {
      animRef.current.dragging = false;
    }

    stageEl.addEventListener("wheel", handleWheel, { passive: false });
    stageEl.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);

    return () => {
      stageEl.removeEventListener("wheel", handleWheel);
      stageEl.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      if (snapTimerRef.current !== null) {
        window.clearTimeout(snapTimerRef.current);
      }
    };
  }, [isDrawerOpen, lightboxArtworkId, scheduleSnap]);

  // Keyboard navigation
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (lightboxArtworkId || document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") {
        if (isEventMenuOpen) setIsEventMenuOpen(false);
        else if (isDrawerOpen) setIsDrawerOpen(false);
        else setFocusedIndex(null);
        return;
      }
      if (isDrawerOpen || isEventMenuOpen || !count) return;
      if (e.code === "Space" && e.target instanceof HTMLElement && e.target.closest("button, a")) return;

      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        flyToRankIndex(Math.round(animRef.current.targetProgress) + 1);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        flyToRankIndex(Math.round(animRef.current.targetProgress) - 1);
      } else if (e.code === "Space") {
        e.preventDefault();
        setIsAutoTouring((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [count, flyToRankIndex, isDrawerOpen, isEventMenuOpen, lightboxArtworkId]);

  // Master 60fps 3D Helix Animation Loop
  useEffect(() => {
    let rafId = 0;

    function tick() {
      const a = animRef.current;
      const n = rankedList.length;
      const maxP = Math.max(0, n - 1);
      a.clock += 0.016;

      // Auto-tour mode: smoothly glides down #01 -> #10 and gracefully climbs back
      if (a.autoTour) {
        a.targetProgress += 0.0068 * a.autoDir;
        if (a.targetProgress >= maxP) {
          a.targetProgress = maxP;
          a.autoDir = -1;
        } else if (a.targetProgress <= 0) {
          a.targetProgress = 0;
          a.autoDir = 1;
        }
        // Subtle exhibition breathing sway
        a.targetOrbitYaw = Math.sin(a.clock * 0.45) * 9;
      } else if (!a.dragging && Math.abs(a.yawVelocity) > 0.02) {
        // Inertial coast after drag spin
        a.targetOrbitYaw += a.yawVelocity;
        a.yawVelocity *= 0.92;
      }

      const ease = a.reducedMotion ? 0.4 : 0.085;
      a.progress += (a.targetProgress - a.progress) * ease;
      a.orbitYaw += (a.targetOrbitYaw - a.orbitYaw) * 0.095;
      a.orbitPitch += (a.targetOrbitPitch - a.orbitPitch) * 0.095;

      const nearestIdx = clamp(Math.round(a.progress), 0, maxP);
      if (nearestIdx !== a.lastReportedIdx) {
        a.lastReportedIdx = nearestIdx;
        setActiveIndex(nearestIdx);
      }

      // Dynamic Mood-Based Ambient Lighting blended from active artwork's glowColor
      const nearestArt = rankedList[nearestIdx];
      if (nearestArt) {
        a.currentRgb[0] += (nearestArt.rgb[0] - a.currentRgb[0]) * 0.055;
        a.currentRgb[1] += (nearestArt.rgb[1] - a.currentRgb[1]) * 0.055;
        a.currentRgb[2] += (nearestArt.rgb[2] - a.currentRgb[2]) * 0.055;
      }

      const [r, g, b] = a.currentRgb.map((v) => Math.round(v));
      const isDark = a.isDark;

      if (ambientBgRef.current) {
        ambientBgRef.current.style.background = isDark
          ? `radial-gradient(ellipse at 50% 42%, rgba(${r},${g},${b},0.18) 0%, #101010 68%)`
          : `radial-gradient(ellipse at 50% 42%, rgba(${r},${g},${b},0.14) 0%, #ffffff 68%)`;
      }
      if (ambientHaloRef.current) {
        ambientHaloRef.current.style.background = isDark
          ? `radial-gradient(circle at 50% 46%, rgba(${r},${g},${b},0.12), transparent 52%)`
          : `radial-gradient(circle at 50% 46%, rgba(${r},${g},${b},0.11), transparent 52%)`;
      }

      // Global pitch tilt on the 3D scene
      if (sceneRef.current) {
        sceneRef.current.style.transform = `rotateX(${a.orbitPitch.toFixed(2)}deg)`;
      }

      // Translate architectural orbital rings vertically with tower elevation
      if (ringsGroupRef.current) {
        const ringOffsetY = -a.progress * HELIX_Y_STEP;
        ringsGroupRef.current.style.transform = `translate3d(0, ${ringOffsetY.toFixed(1)}px, ${HELIX_CENTER_Z}px)`;
      }

      const viewportW = stageRef.current?.clientWidth ?? 1280;
      const responsiveRadius =
        viewportW < 640 ? 205 : viewportW < 1024 ? 290 : HELIX_RADIUS;

      // Position each artwork card along the sculptural 3D Helix
      for (let i = 0; i < n; i++) {
        const el = cardElsRef.current[i];
        if (!el) continue;

        const isApex = i === 0;
        const isFocused = a.focusedIdx === i;

        const thetaDeg = (i - a.progress) * HELIX_ANGLE_STEP + a.orbitYaw;
        const thetaRad = (thetaDeg * Math.PI) / 180;
        const cosT = Math.cos(thetaRad);
        const sinT = Math.sin(thetaRad);

        const radius = isFocused ? responsiveRadius + 195 : responsiveRadius;
        const x = sinT * radius;
        const y = (i - a.progress) * HELIX_Y_STEP;
        const z = HELIX_CENTER_Z + cosT * radius + (isFocused ? 180 : 0);

        // Front cards stand crisp & larger; back cards softly recede into depth
        const depthNorm = clamp((cosT + 1) / 2, 0, 1);
        const distIdx = Math.abs(i - a.progress);
        const scale = isFocused
          ? 1.17
          : isApex
            ? lerp(0.88, 1.08, depthNorm)
            : lerp(0.82, 0.98, depthNorm);

        const baseOp = clamp(
          lerp(0.24, 1.0, depthNorm) *
            (1 - Math.max(0, distIdx - 2.8) * 0.22),
          0.14,
          1
        );
        const opacity =
          a.focusedIdx >= 0 && !isFocused ? baseOp * 0.28 : baseOp;
        const blur =
          a.reducedMotion || isFocused
            ? 0
            : clamp((1 - cosT) * 1.45, 0, 2.4);

        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${thetaDeg.toFixed(2)}deg) scale3d(${scale.toFixed(3)}, ${scale.toFixed(3)}, 1)`;
        el.style.opacity = opacity.toFixed(3);
        el.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : "none";
        el.style.zIndex = String(Math.round(5000 + z));
        el.style.pointerEvents = opacity > 0.25 ? "auto" : "none";
      }

      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [rankedList]);

  const activeEntry = rankedList[activeIndex] ?? rankedList[0];
  const focusedEntry =
    focusedIndex !== null ? rankedList[focusedIndex] ?? null : null;
  const displayEntry = focusedEntry ?? activeEntry;

  const lightboxIndex = useMemo(
    () =>
      lightboxArtworkId
        ? rankedList.findIndex((item) => item.artwork.id === lightboxArtworkId)
        : -1,
    [lightboxArtworkId, rankedList]
  );
  const lightboxEntry = lightboxIndex >= 0 ? rankedList[lightboxIndex] : null;



  return (
    <div
      className={`ranking-stage gallery-surface relative h-dvh w-screen overflow-hidden select-none transition-colors duration-500 ${
        isDark ? "bg-[#101010] text-white" : "bg-[#ffffff] text-[#0d0c22]"
      }`}
    >
      {/* Dynamic Mood-Based Room Atmosphere */}
      <div
        ref={ambientBgRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      />
      <div
        ref={ambientHaloRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      />

      {/* =================================================================== */}
      {/* FLOATING TOP STUDIO BAR                                             */}
      {/* =================================================================== */}
      <header
        data-ui-overlay
        className={`fixed inset-x-0 top-0 z-40 flex h-[66px] items-center justify-between gap-3 px-4 sm:px-6 backdrop-blur-xl transition-colors duration-300 ${
          isDark
            ? "border-b border-white/[0.08] bg-[#101010]/90"
            : "border-b border-black/[0.06] bg-white/78"
        }`}
      >
        {/* Left: Back to Gallery + Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            aria-label="Về trang chủ"
            className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors ${
              isDark
                ? "bg-white/[0.08] text-white/85 hover:bg-white/[0.15] hover:text-white"
                : "bg-black/[0.05] text-[#0d0c22] hover:bg-black/[0.09]"
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Back</span>
          </Link>

          <Link
            href="/"
            className={`school-name hidden min-w-0 items-center gap-2.5 text-[16px] lg:inline-flex xl:text-[17px] ${
              isDark ? "text-white" : "text-[#0d0c22]"
            }`}
          >
            <Image
              src="/images/logo-fit-tdc.png"
              alt="Logo Khoa Công nghệ Thông tin - Trường Cao Đẳng Công Nghệ Thủ Đức"
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 object-contain"
            />
            <span>Trường Cao Đẳng Công Nghệ Thủ Đức</span>
          </Link>
        </div>

        {/* Center: Clean Exhibition Ranking Status Pill + Event Filter */}
        <div className="flex min-w-0 items-center gap-2">
          <div
            className={`hidden items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors xl:flex ${
              isDark
                ? "bg-white/[0.07] text-white/90 ring-1 ring-white/[0.1]"
                : "bg-black/[0.05] text-[#0d0c22] ring-1 ring-black/[0.06]"
            }`}
          >
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Trophy className="h-3.5 w-3.5 shrink-0 text-[#ea4c89]" />
              <span>Bảng Xếp hạng</span>
            </span>
          </div>

          {events.length > 0 && (
            <div ref={eventMenuRef} className="relative min-w-0">
              <button
                type="button"
                aria-expanded={isEventMenuOpen}
                title={selectedEvent?.name ?? "Tất cả sự kiện"}
                aria-label={`Lọc bảng xếp hạng theo sự kiện · ${selectedEvent?.name ?? "Tất cả sự kiện"}`}
                onClick={() => setIsEventMenuOpen((prev) => !prev)}
                className={`inline-flex w-full max-w-[min(42vw,210px)] cursor-pointer items-center gap-2 rounded-full px-3 text-[12px] font-medium transition-colors h-11 sm:max-w-[250px] ${
                  isDark
                    ? "bg-white/[0.08] text-white ring-1 ring-white/[0.12] hover:bg-white/[0.14]"
                    : "bg-black/[0.05] text-[#0d0c22] ring-1 ring-black/[0.06] hover:bg-black/[0.09]"
                }`}
              >
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#ea4c89]" />
                <span className="min-w-0 flex-1 text-left">
                  <span className="block truncate">{selectedEvent?.name ?? "Tất cả sự kiện"}</span>
                  <span className="block truncate text-[10px] opacity-75">{status}</span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                    isEventMenuOpen ? "rotate-180" : ""
                  } ${isDark ? "text-white/65" : "text-[#6e6d7a]"}`}
                />
              </button>

              {isEventMenuOpen && (
                <div
                  className={`absolute left-1/2 z-50 mt-2 max-h-[65dvh] w-[min(76vw,300px)] -translate-x-1/2 overflow-y-auto rounded-xl p-1.5 shadow-xl ring-1 backdrop-blur-xl ${
                    isDark
                      ? "bg-[#191919]/95 text-white ring-white/12"
                      : "bg-white text-[#0d0c22] ring-black/[0.08]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectEvent("ALL")}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-[12.5px] transition-colors ${
                      selectedEventId === "ALL"
                        ? isDark
                          ? "bg-white/12 font-semibold text-white"
                          : "bg-[#f3f3f6] font-semibold text-[#0d0c22]"
                        : isDark
                          ? "text-white/75 hover:bg-white/[0.07] hover:text-white"
                          : "text-[#524b63] hover:bg-[#faf9fb] hover:text-[#0d0c22]"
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
                      onClick={() => selectEvent(ev.id)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[12.5px] transition-colors ${
                        selectedEventId === ev.id
                          ? isDark
                            ? "bg-white/12 font-semibold text-white"
                            : "bg-[#f3f3f6] font-semibold text-[#0d0c22]"
                          : isDark
                            ? "text-white/75 hover:bg-white/[0.07] hover:text-white"
                            : "text-[#524b63] hover:bg-[#faf9fb] hover:text-[#0d0c22]"
                      }`}
                    >
                      <span className="min-w-0 break-words">
                        {ev.name}
                        <span className="block text-[11px] opacity-75">{rankingStatus(ev, clientNowMs)}</span>
                      </span>
                      {selectedEventId === ev.id && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#ea4c89]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Right: Theme Toggle + Drawer + Profile */}
        <div className="flex items-center gap-2">
          <div className="gallery-controls flex">
            <GalleryThemeToggle />
          </div>

          <button
            type="button"
            aria-label="Mở bảng xếp hạng"
            disabled={!count}
            onClick={() => setIsDrawerOpen(true)}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors ${
              isDark
                ? "bg-white/[0.08] text-white/85 hover:bg-white/[0.15] hover:text-white"
                : "bg-black/[0.05] text-[#0d0c22] hover:bg-black/[0.09]"
            }`}
          >
            <ListOrdered className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Bảng xếp hạng</span>
          </button>

          <div className="gallery-controls hidden lg:block">{profileSlot}</div>
        </div>
      </header>
      {selectedEvent && (
        <div data-ui-overlay className="fixed top-[78px] right-4 z-30 sm:right-6">
          <EventAwards key={selectedEvent.id} event={selectedEvent} artworks={artworks}/>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3D HELIX SCULPTURAL TOWER STAGE                                     */}
      {/* =================================================================== */}
      <div
        ref={stageRef}
        className="relative h-full w-full cursor-grab overflow-hidden active:cursor-grabbing"
        style={{
          perspective: "1260px",
          perspectiveOrigin: "50% 49%",
        }}
      >
        <div
          ref={sceneRef}
          hidden={!count}
          className="absolute inset-0"
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* Central Architectural Spine & 3D Orbital Halo Rings */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ transformStyle: "preserve-3d" }}
          >
            {/* Luminous vertical spine */}
            <div
              className={`absolute left-1/2 top-14 bottom-14 w-px -translate-x-1/2 bg-gradient-to-b from-transparent ${
                isDark ? "via-white/25" : "via-black/15"
              } to-transparent`}
              style={{ transform: `translateZ(${HELIX_CENTER_Z}px)` }}
            />

            {/* True 3D horizontal orbital guide rings orbiting with elevation */}
            <div
              ref={ringsGroupRef}
              className="absolute left-1/2 top-1/2"
              style={{ transformStyle: "preserve-3d" }}
            >
              {[0, 3, 6, 9].map((level) => {
                const ringDiameter = level === 0 ? 780 : 740;
                return (
                  <div
                    key={`orbital-${level}`}
                    className={`absolute rounded-full border ${
                      level === 0
                        ? isDark
                          ? "border-[#f082ac]/30"
                          : "border-[#ea4c89]/25"
                        : isDark
                          ? "border-white/[0.08]"
                          : "border-black/[0.07]"
                    }`}
                    style={{
                      width: `${ringDiameter}px`,
                      height: `${ringDiameter}px`,
                      marginLeft: `${-ringDiameter / 2}px`,
                      marginTop: `${-ringDiameter / 2}px`,
                      transform: `translateY(${level * HELIX_Y_STEP}px) rotateX(90deg)`,
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Ranked Artwork Cards Arranged Along the 3D Helix */}
          {rankedList.map((entry, idx) => {
            const isApex = entry.rank === 1;
            const isSelected = focusedIndex === idx;
            const cardW = isApex ? 308 : 254;
            const cardH = Math.round(cardW * 1.26);
            const isPortraitSubject =
              entry.artwork.id === "art-6" || entry.artwork.id === "art-2";

            return (
              <div
                key={entry.artwork.id}
                ref={(el) => {
                  cardElsRef.current[idx] = el;
                }}
                onClick={() => {
                  if (animRef.current.dragMoved) return;
                  if (focusedIndex === idx) {
                    setLightboxArtworkId(entry.artwork.id);
                  } else {
                    flyToRankIndex(idx, true);
                  }
                }}
                style={{
                  width: `${cardW}px`,
                  height: `${cardH}px`,
                  marginLeft: `${-cardW / 2}px`,
                  marginTop: `${-cardH / 2}px`,
                  transformStyle: "preserve-3d",
                  willChange: "transform, opacity, filter",
                }}
                className="group absolute left-1/2 top-1/2 cursor-pointer"
              >
                <div
                  className={`relative h-full w-full overflow-hidden rounded-[20px] transition-shadow duration-300 ${
                    isDark
                      ? isApex
                        ? "bg-[#191919] ring-1 ring-[#f082ac]/65 shadow-[0_30px_85px_rgba(0,0,0,0.68)] group-hover:ring-[#f082ac]"
                        : isSelected
                          ? "bg-[#191919] ring-2 ring-white/85 shadow-[0_32px_90px_rgba(0,0,0,0.75)]"
                          : "bg-[#191919] ring-1 ring-white/15 shadow-[0_24px_65px_rgba(0,0,0,0.55)] group-hover:ring-white/45"
                      : isApex
                        ? "bg-white ring-2 ring-[#ea4c89]/75 shadow-[0_24px_64px_rgba(15,23,42,0.18)]"
                        : isSelected
                          ? "bg-white ring-2 ring-[#0d0c22] shadow-[0_28px_72px_rgba(15,23,42,0.22)]"
                          : "bg-white ring-1 ring-black/10 shadow-[0_20px_50px_rgba(15,23,42,0.12)] group-hover:ring-black/25"
                  }`}
                >
                  <Image
                    src={entry.artwork.imageUrl}
                    alt={entry.artwork.title}
                    fill
                    sizes="340px"
                    priority={entry.rank <= 4}
                    className={`object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] ${
                      isPortraitSubject ? "object-top" : "object-center"
                    }`}
                  />

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/10" />

                  {/* Top Badges: Rank + 1-Click Vote */}
                  <div className="absolute inset-x-3.5 top-3.5 z-10 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold tabular-nums backdrop-blur-md ${
                        isApex
                          ? "bg-[#ea4c89] text-white shadow-[0_6px_18px_rgba(234,76,137,0.45)]"
                          : "bg-black/55 text-white ring-1 ring-white/20"
                      }`}
                    >
                      <span>{String(entry.rank).padStart(2, "0")}</span>
                      {isApex && <span className="font-normal text-white/90">Dẫn đầu</span>}
                    </span>

                    <button
                      type="button"
                      {...quickVoteProps(entry, clientNowMs, Boolean(votingIds[entry.artwork.id]))}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLike(entry.artwork.id);
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold tabular-nums backdrop-blur-md transition-all active:scale-95 ${
                        entry.isLiked
                          ? "bg-[#ea4c89] text-white shadow-[0_4px_14px_rgba(234,76,137,0.45)]"
                          : "bg-black/55 text-white ring-1 ring-white/20 hover:bg-white hover:text-[#0d0c22]"
                      }`}
                    >
                      <Heart
                        className={`h-3 w-3 ${
                          entry.isLiked
                            ? "fill-current"
                            : "fill-[#f082ac] text-[#f082ac]"
                        }`}
                      />
                      <span>{entry.votes}</span>
                    </button>
                  </div>

                  {/* Bottom Artwork Metadata */}
                  <div className="absolute inset-x-0 bottom-0 z-10 p-4">
                    <CollectionBadge artwork={entry.artwork} overlay />
                    <p className="truncate text-[15.5px] font-semibold tracking-[-0.015em] text-white">
                      {entry.artwork.title}
                    </p>
                    <p className="mt-0.5 truncate text-[12px] font-normal text-white/75">
                      {[entry.artwork.studentName, entry.artwork.studentClass, entry.artwork.category].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {!count && (
        <div role="status" className="absolute inset-0 grid place-content-center gap-2 px-6 text-center">
          <Trophy className="mx-auto h-7 w-7 text-[#ea4c89]" />
          <h2 className="max-w-md text-lg font-semibold break-words">{selectedEvent?.name ?? "Bảng xếp hạng"}</h2>
          <p className="text-sm opacity-75">{selectedEvent ? "Sự kiện chưa có tác phẩm được duyệt" : "Chưa có tác phẩm để xếp hạng"}</p>
        </div>
      )}
      {/* FLOATING LEFT TELEMETRY CARD (ACTIVE / FOCUSED ARTWORK)             */}
      {/* =================================================================== */}
      {displayEntry && (
        <aside
          data-ui-overlay
          className={`fixed bottom-24 left-4 z-30 hidden max-h-[calc(100dvh-11rem)] w-[300px] overflow-y-auto rounded-2xl p-4 backdrop-blur-xl transition-all duration-300 md:block sm:left-6 ${
            isDark
              ? "border border-white/10 bg-[#191919]/95 shadow-[0_18px_50px_rgba(0,0,0,0.4)]"
              : "border border-black/[0.07] bg-white/84 shadow-[0_14px_40px_rgba(15,23,42,0.08)]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-[12px] font-semibold tabular-nums tracking-[-0.005em] ${
                displayEntry.rank === 1
                  ? "text-[#f082ac]"
                  : isDark
                    ? "text-white/65"
                    : "text-[#524b63]"
              }`}
            >
              {displayEntry.rank === 1 && (
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#ea4c89]" />
              )}
              <span>Hạng {String(displayEntry.rank).padStart(2, "0")} / {selectedEvent?.award_results?.standings.length ?? count}</span>
            </span>
            <CollectionBadge artwork={displayEntry.artwork} overlay={isDark} />
          </div>

          <h1
            className={`mt-1.5 line-clamp-1 text-[16px] font-semibold tracking-[-0.015em] ${
              isDark ? "text-white" : "text-[#0d0c22]"
            }`}
          >
            {displayEntry.artwork.title}
          </h1>
          <p
            className={`mt-0.5 text-[12px] font-normal ${
              isDark ? "text-white/65" : "text-[#7b7194]"
            }`}
          >
            {displayEntry.artwork.studentName} ·{" "}
            {[displayEntry.artwork.studentClass, displayEntry.artwork.category].filter(Boolean).join(" · ")}
          </p>
          <p
            className={`mt-2 line-clamp-2 text-[12px] font-normal leading-[1.6] ${
              isDark ? "text-white/55" : "text-[#524b63]"
            }`}
          >
            {displayEntry.artwork.description}
          </p>

          <div className="mt-3.5 flex items-center gap-2">
            {(() => {
              const phase = votePhase(displayEntry.artwork, clientNowMs);
              const voteOpen = phase === "ACTIVE";
              return (
                <button
                  type="button"
                  aria-pressed={displayEntry.isLiked}
                  disabled={!voteOpen || Boolean(votingIds[displayEntry.artwork.id])}
                  onClick={() => toggleLike(displayEntry.artwork.id)}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-[12px] font-semibold tabular-nums transition-all ${
                    !voteOpen
                      ? isDark
                        ? "cursor-not-allowed bg-white/10 text-white/45"
                        : "cursor-not-allowed bg-black/[0.06] text-[#98959f]"
                      : displayEntry.isLiked
                        ? "cursor-pointer bg-[#ea4c89] text-white shadow-[0_6px_18px_rgba(234,76,137,0.38)] active:scale-95"
                        : isDark
                          ? "cursor-pointer bg-white text-[#0d0c22] hover:bg-white/90 active:scale-95"
                          : "cursor-pointer bg-[#0d0c22] text-white hover:bg-[#3a3546] active:scale-95"
                  }`}
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${
                      displayEntry.isLiked ? "fill-current" : ""
                    }`}
                  />
                  <span>
                    {voteLabel(displayEntry.artwork, displayEntry.isLiked, phase)}{" "}
                    · {displayEntry.votes}
                  </span>
                </button>
              );
            })()}

            <button
              type="button"
              onClick={() => setLightboxArtworkId(displayEntry.artwork.id)}
              title="Xem chi tiết tác phẩm"
              aria-label="Xem chi tiết tác phẩm"
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
                isDark
                  ? "bg-white/10 text-white hover:bg-white/20"
                  : "bg-black/[0.06] text-[#0d0c22] hover:bg-black/10"
              }`}
            >
              <Expand className="h-3.5 w-3.5" />
            </button>
          </div>

          <CollectionVoteNote artwork={displayEntry.artwork} dark={isDark} />

          {focusedEntry && (
            <button
              type="button"
              onClick={() => setFocusedIndex(null)}
              className={`mt-2 w-full cursor-pointer rounded-full py-1.5 text-[11px] font-medium transition-colors ${
                isDark
                  ? "bg-white/[0.06] text-white/65 hover:bg-white/12 hover:text-white"
                  : "bg-black/[0.04] text-[#524b63] hover:bg-black/[0.08] hover:text-[#0d0c22]"
              }`}
            >
              Thả tác phẩm về lại quỹ đạo tháp
            </button>
          )}
        </aside>
      )}

      {/* =================================================================== */}
      {count > 0 && <>
      {/* RIGHT VERTICAL TOWER ALTIMETER (#01 AT TOP -> #10 AT BASE)          */}
      {/* =================================================================== */}
      <div
        data-ui-overlay
        className="fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-1 sm:flex sm:right-6"
      >
        <button
          type="button"
          onClick={() => flyToRankIndex(activeIndex - 1)}
          disabled={activeIndex <= 0}
          aria-label="Leo lên hạng cao hơn"
          className={`mb-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition disabled:opacity-30 ${
            isDark
              ? "bg-white/[0.08] text-white hover:bg-white/20"
              : "bg-black/[0.06] text-[#0d0c22] hover:bg-black/10"
          }`}
        >
          <ChevronUp className="h-3.5 w-3.5" />
        </button>

        {rankedList.map((entry, idx) => {
          const isCurrent = idx === activeIndex;
          return (
            <button
              key={`alt-${entry.artwork.id}`}
              type="button"
              onClick={() => flyToRankIndex(idx, false)}
              className={`group flex cursor-pointer items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums tracking-[-0.01em] transition-all ${
                isCurrent
                  ? "bg-[#ea4c89] text-white shadow-[0_4px_14px_rgba(234,76,137,0.45)]"
                  : isDark
                    ? "text-white/40 hover:bg-white/10 hover:text-white"
                    : "text-[#7b7194] hover:bg-black/[0.06] hover:text-[#0d0c22]"
              }`}
            >
              <span>{String(entry.rank).padStart(2, "0")}</span>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isCurrent ? "bg-white" : "bg-current opacity-60"
                }`}
              />
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => flyToRankIndex(activeIndex + 1)}
          disabled={activeIndex >= maxProgress}
          aria-label="Xuống hạng thấp hơn"
          className={`mt-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition disabled:opacity-30 ${
            isDark
              ? "bg-white/[0.08] text-white hover:bg-white/20"
              : "bg-black/[0.06] text-[#0d0c22] hover:bg-black/10"
          }`}
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* =================================================================== */}
      {/* BOTTOM FLOATING COCKPIT BAR                                         */}
      {/* =================================================================== */}
      <div
        data-ui-overlay
        className={`fixed bottom-5 left-1/2 z-30 flex w-max max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2 rounded-full px-3 py-2 backdrop-blur-xl transition-colors ${
          isDark
            ? "border border-white/12 bg-[#191919]/95 shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
            : "border border-black/[0.08] bg-white/88 shadow-[0_14px_38px_rgba(15,23,42,0.1)]"
        }`}
      >
        <button
          type="button"
          onClick={() => setIsAutoTouring((prev) => !prev)}
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[11.5px] font-semibold transition ${
            isAutoTouring
              ? "bg-[#ea4c89] text-white"
              : isDark
                ? "bg-white/12 text-white hover:bg-white/20"
                : "bg-[#0d0c22] text-white hover:bg-[#3a3546]"
          }`}
        >
          {isAutoTouring ? (
            <>
              <Pause className="h-3 w-3" />
              <span>Dừng lại</span>
            </>
          ) : (
            <>
              <Play className="h-3 w-3 fill-current" />
              <span>Tự động</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => flyToRankIndex(0)}
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition ${
            activeIndex === 0
              ? isDark
                ? "bg-white text-[#0d0c22]"
                : "bg-[#ea4c89] text-white"
              : isDark
                ? "bg-white/[0.07] text-white/80 hover:bg-white/15"
                : "bg-black/[0.05] text-[#0d0c22] hover:bg-black/10"
          }`}
        >
          <Trophy className="h-3 w-3" />
          <span>Đỉnh 01</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setFocusedIndex(null);
            animRef.current.targetOrbitYaw = 0;
            animRef.current.targetOrbitPitch = -5.5;
            animRef.current.yawVelocity = 0;
          }}
          title="Cân chỉnh lại góc nhìn tháp"
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1.5 text-[11.5px] font-medium transition ${
            isDark
              ? "bg-white/[0.07] text-white/75 hover:bg-white/15 hover:text-white"
              : "bg-black/[0.05] text-[#524b63] hover:bg-black/10 hover:text-[#0d0c22]"
          }`}
        >
          <RotateCcw className="h-3 w-3" />
          <span className="hidden sm:inline">Cân góc</span>
        </button>
      </div>

      {/* =================================================================== */}
      </>}
      {/* ACCESSIBLE RANKING DRAWER (#01 - #10 QUICK JUMP & VOTE)             */}
      {/* =================================================================== */}
      {isDrawerOpen && (
        <div
          data-ui-overlay
          role="dialog"
          aria-modal="true"
          aria-label="Bảng xếp hạng đầy đủ"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsDrawerOpen(false);
          }}
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
        >
          <div
            className={`flex h-full w-full max-w-md flex-col overflow-hidden shadow-2xl ${
              isDark
                ? "border-l border-white/10 bg-[#191919] text-white"
                : "border-l border-black/10 bg-white text-[#0d0c22]"
            }`}
          >
            <div
              className={`flex items-center justify-between border-b px-5 py-4 ${
                isDark ? "border-white/10" : "border-[#ecebf0]"
              }`}
            >
              <div>
                <h2 className="text-[15.5px] font-semibold tracking-[-0.01em]">Bảng xếp hạng · {status}</h2>
                <p
                  className={`text-[11.5px] ${
                    isDark ? "text-white/55" : "text-[#6e6d7a]"
                  }`}
                >
                  {selectedEvent?.name ?? "Tất cả sự kiện"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Đóng bảng xếp hạng"
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition ${
                  isDark
                    ? "bg-white/10 text-white hover:bg-white/20"
                    : "bg-black/[0.05] text-[#0d0c22] hover:bg-black/10"
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 pt-3 pb-8 space-y-1.5">
              {rankedList.map((entry, idx) => {
                const isCurrent = idx === activeIndex;
                return (
                  <div
                    key={`drawer-${entry.artwork.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      flyToRankIndex(idx, true);
                      setIsDrawerOpen(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        flyToRankIndex(idx, true);
                        setIsDrawerOpen(false);
                      }
                    }}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl p-2.5 transition ${
                      isCurrent
                        ? isDark
                          ? "bg-white/12 ring-1 ring-white/20"
                          : "bg-[#f3f3f6] ring-1 ring-black/10"
                        : isDark
                          ? "hover:bg-white/[0.06]"
                          : "hover:bg-[#faf9fb]"
                    }`}
                  >
                    <span
                      className={`w-7 shrink-0 text-[13px] font-semibold tabular-nums ${
                        entry.rank === 1
                          ? "text-[#ea4c89]"
                          : isDark
                            ? "text-white/50"
                            : "text-[#98959f]"
                      }`}
                    >
                      {String(entry.rank).padStart(2, "0")}
                    </span>

                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-black/10">
                      <Image
                        src={entry.artwork.imageUrl}
                        alt={entry.artwork.title}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <CollectionBadge artwork={entry.artwork} />
                      <p className="truncate text-[13px] font-semibold">
                        {entry.artwork.title}
                      </p>
                      <p
                        className={`truncate text-[11.5px] ${
                          isDark ? "text-white/55" : "text-[#6e6d7a]"
                        }`}
                      >
                        {entry.artwork.studentName} · {entry.artwork.category}
                      </p>
                    </div>

                    <button
                      type="button"
                      {...quickVoteProps(entry, clientNowMs, Boolean(votingIds[entry.artwork.id]))}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLike(entry.artwork.id);
                      }}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold tabular-nums transition ${
                        entry.isLiked
                          ? "bg-[#ea4c89] text-white"
                          : isDark
                            ? "bg-white/10 text-white/85 hover:bg-white/20"
                            : "bg-black/[0.05] text-[#0d0c22] hover:bg-black/10"
                      }`}
                    >
                      <Heart
                        className={`h-3 w-3 ${
                          entry.isLiked ? "fill-current" : ""
                        }`}
                      />
                      <span>{entry.votes}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* FULL ARTWORK LIGHTBOX                                               */}
      {/* =================================================================== */}
      <ArtworkLightbox
        artwork={lightboxEntry?.artwork ?? null}
        isLiked={lightboxEntry?.isLiked ?? false}
        displayVotesOverride={lightboxEntry?.votes}
        isVoting={
          lightboxEntry ? Boolean(votingIds[lightboxEntry.artwork.id]) : false
        }
        voteErrorMsg={voteErrorMsg}
        onToggleLike={toggleLike}
        onClose={() => {
          clearVoteError();
          setLightboxArtworkId(null);
        }}
        onPrev={() => {
          if (lightboxIndex > 0) {
            clearVoteError();
            setLightboxArtworkId(rankedList[lightboxIndex - 1].artwork.id);
          }
        }}
        onNext={() => {
          if (lightboxIndex >= 0 && lightboxIndex < rankedList.length - 1) {
            clearVoteError();
            setLightboxArtworkId(rankedList[lightboxIndex + 1].artwork.id);
          }
        }}
        hasPrev={lightboxIndex > 0}
        hasNext={lightboxIndex >= 0 && lightboxIndex < rankedList.length - 1}
      />
    </div>
  );
}
