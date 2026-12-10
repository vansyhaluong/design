"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ArrowDown, Pause, Play } from "lucide-react";
import type { GalleryArtwork } from "@/lib/gallery-data";

interface GriflanScrollStageProps {
  artworks: GalleryArtwork[];
  onSelectArtwork: (id: string) => void;
  onExploreBelow: () => void;
}

interface MosaicCluster {
  id: string;
  label: string;
  items: GalleryArtwork[];
}

interface GridSlot {
  slotId: string;
  baseX: number;
  baseY: number;
  cluster: MosaicCluster;
}

const COLS = 4;
const ROWS = 3;
const STEP_X = 490;
const STEP_Y = 315;
const WORLD_W = COLS * STEP_X;
const WORLD_H = ROWS * STEP_Y;
const CLUSTER_W = 366;
const CLUSTER_H = 194;
const GRID_CELL = 52;

function wrapCentered(value: number, span: number): number {
  const half = span / 2;
  let wrapped = ((value + half) % span + span) % span - half;
  if (wrapped === -half) wrapped = half;
  return wrapped;
}

function positiveMod(value: number, mod: number): number {
  return ((value % mod) + mod) % mod;
}

export function GriflanScrollStage({
  artworks,
  onSelectArtwork,
  onExploreBelow,
}: GriflanScrollStageProps) {
  const [isPaused, setIsPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredArtwork, setHoveredArtwork] = useState<GalleryArtwork | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const planeRef = useRef<HTMLDivElement>(null);
  const gridBgRef = useRef<HTMLDivElement>(null);
  const clusterRefs = useRef<Array<HTMLDivElement | null>>([]);
  const coordXRef = useRef<HTMLSpanElement>(null);
  const coordYRef = useRef<HTMLSpanElement>(null);

  // Mutable animation state (zero React re-renders per frame)
  const animRef = useRef({
    offsetX: -120,
    offsetY: 40,
    vx: 0,
    vy: 0,
    isPointerDown: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    totalDragDist: 0,
    isHovering: false,
    tiltX: 43,
    tiltY: 0,
  });

  // Group real project artworks into flush 3x2 (6-artwork) mosaic clusters
  const clusters = useMemo<MosaicCluster[]>(() => {
    if (artworks.length === 0) return [];
    // Prioritize image artworks first for crispest visual mosaics, interspersed with video covers
    const sorted = [...artworks].sort((a, b) => b.votesCount - a.votesCount);
    const clusterCount = Math.max(4, Math.ceil(sorted.length / 6));
    const result: MosaicCluster[] = [];

    for (let c = 0; c < clusterCount; c++) {
      const items: GalleryArtwork[] = [];
      for (let i = 0; i < 6; i++) {
        const idx = (c * 6 + i) % sorted.length;
        items.push(sorted[idx]);
      }
      const primaryCategory = items[0]?.category || `Cụm ${c + 1}`;
      result.push({
        id: `cluster-${c}`,
        label: primaryCategory,
        items,
      });
    }
    return result;
  }, [artworks]);

  // Lay out 4x3 staggered checkerboard cluster slots across the infinite 3D plane
  const slots = useMemo<GridSlot[]>(() => {
    if (clusters.length === 0) return [];
    const list: GridSlot[] = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const idx = row * COLS + col;
        const rowShift = row % 2 === 1 ? STEP_X * 0.5 : 0;
        const baseX = (col - COLS / 2) * STEP_X + rowShift + STEP_X * 0.25;
        const baseY = (row - ROWS / 2) * STEP_Y + STEP_Y * 0.45;
        list.push({
          slotId: `slot-${row}-${col}`,
          baseX,
          baseY,
          cluster: clusters[idx % clusters.length],
        });
      }
    }
    return list;
  }, [clusters]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // 60fps physics + toroidal wrapping loop
  useEffect(() => {
    if (slots.length === 0) return;
    let rafId = 0;
    let frameCount = 0;

    const tick = () => {
      const s = animRef.current;

      if (!s.isPointerDown) {
        // Apply inertia velocity
        s.offsetX += s.vx;
        s.offsetY += s.vy;
        s.vx *= 0.935;
        s.vy *= 0.935;

        if (Math.abs(s.vx) < 0.01) s.vx = 0;
        if (Math.abs(s.vy) < 0.01) s.vy = 0;

        // Gentle diagonal studio drift when active & not paused/hovered
        if (!isPaused && !prefersReducedMotion && !s.isHovering) {
          s.offsetX -= 0.42;
          s.offsetY -= 0.24;
        }
      }

      // Dynamic velocity tilt (subtle barrel-plane physical feel)
      const targetTiltY = Math.max(-5, Math.min(5, -s.vx * 0.22));
      const targetTiltX = 43 + Math.max(-4, Math.min(4, s.vy * 0.16));
      s.tiltY += (targetTiltY - s.tiltY) * 0.1;
      s.tiltX += (targetTiltX - s.tiltX) * 0.1;

      if (planeRef.current) {
        planeRef.current.style.transform = `translate3d(-50%, -44%, 0) rotateX(${s.tiltX.toFixed(2)}deg) rotateY(${s.tiltY.toFixed(2)}deg)`;
      }

      // Sync hairline grid lines with exact offset
      if (gridBgRef.current) {
        const gx = positiveMod(s.offsetX, GRID_CELL);
        const gy = positiveMod(s.offsetY, GRID_CELL);
        gridBgRef.current.style.backgroundPosition = `${gx.toFixed(1)}px ${gy.toFixed(1)}px`;
      }

      // Wrap each cluster toroidally across the 3D plane
      for (let i = 0; i < slots.length; i++) {
        const el = clusterRefs.current[i];
        if (!el) continue;
        const slot = slots[i];
        const x = wrapCentered(slot.baseX + s.offsetX, WORLD_W) - CLUSTER_W / 2;
        const y = wrapCentered(slot.baseY + s.offsetY, WORLD_H) - CLUSTER_H / 2;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      }

      // Update architectural telemetry coordinates every 3 frames
      frameCount += 1;
      if (frameCount % 3 === 0) {
        if (coordXRef.current) {
          coordXRef.current.textContent = (s.offsetX / 12).toFixed(6);
        }
        if (coordYRef.current) {
          coordYRef.current.textContent = (s.offsetY / 12).toFixed(6);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [slots, isPaused, prefersReducedMotion]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const s = animRef.current;
    s.isPointerDown = true;
    s.pointerId = e.pointerId;
    s.startX = e.clientX;
    s.startY = e.clientY;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    s.totalDragDist = 0;
    s.vx = 0;
    s.vy = 0;
    setIsDragging(true);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const s = animRef.current;
    if (!s.isPointerDown || s.pointerId !== e.pointerId) return;
    const dx = e.clientX - s.lastX;
    const dy = e.clientY - s.lastY;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    s.totalDragDist += Math.hypot(dx, dy);

    // Slight perspective multiplier on Y so dragging feels 1:1 on the tilted floor
    s.offsetX += dx * 1.15;
    s.offsetY += dy * 1.45;
    s.vx = dx * 0.95;
    s.vy = dy * 1.15;
  }, []);

  const handlePointerEnd = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const s = animRef.current;
    if (!s.isPointerDown || s.pointerId !== e.pointerId) return;
    s.isPointerDown = false;
    s.pointerId = -1;
    setIsDragging(false);
  }, []);

  // Horizontal trackpad/Shift+wheel pans the canvas without hijacking vertical page scroll
  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    const isHorizontalGesture = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (!isHorizontalGesture && !e.shiftKey) return;
    e.preventDefault();
    const s = animRef.current;
    const dx = isHorizontalGesture ? -e.deltaX : -e.deltaY;
    s.vx = dx * 0.28;
  }, []);

  const handleTileClick = useCallback(
    (artworkId: string) => {
      if (animRef.current.totalDragDist > 8) return;
      onSelectArtwork(artworkId);
    },
    [onSelectArtwork]
  );

  if (slots.length === 0) return null;

  return (
    <section
      aria-label="Không gian trình diễn lưới 3D bộ sưu tập sinh viên"
      className="mx-auto mb-9 w-full max-w-[1060px] overflow-hidden rounded-[22px] bg-[#0e0e11] text-[#f5f5f7] shadow-[0_24px_64px_rgba(13,12,34,0.16)] ring-1 ring-black/15"
    >
      {/* Top Studio Header Bar */}
      <div className="relative z-20 flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#111115]/95 px-4 py-3 sm:px-6">
        {/* Brand Lockup */}
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[16px] font-bold tracking-[-0.02em] text-white sm:text-[18.5px]">
            Bộ sưu tập
          </span>
          <span className="brand-title shrink-0 text-[20px] font-bold text-[#ea4c89] sm:text-[22px]">
            Đồ họa TDC
          </span>
        </div>

        {/* Right Controls — Sleek Pill Pair with Comfortable Margin */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            aria-label={isPaused ? "Tiếp tục chuyển động sàn 3D" : "Tạm dừng chuyển động sàn 3D"}
            className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full bg-white/[0.06] px-3 text-[12px] font-medium text-white/80 ring-1 ring-white/[0.1] transition-colors duration-150 hover:bg-white/[0.13] hover:text-white sm:px-3.5"
          >
            {isPaused ? (
              <Play className="h-3 w-3 fill-current" />
            ) : (
              <Pause className="h-3 w-3" />
            )}
            <span className="hidden sm:inline">
              {isPaused ? "Chạy" : "Tạm dừng"}
            </span>
          </button>

          <button
            type="button"
            onClick={onExploreBelow}
            className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#0d0c22] shadow-[0_2px_10px_rgba(0,0,0,0.22)] transition-colors duration-150 hover:bg-[#f3f3f6] sm:px-4"
          >
            <span>Khám phá</span>
            <ArrowDown className="h-3.5 w-3.5 text-[#ea4c89]" />
          </button>
        </div>
      </div>

      {/* 3D Perspective Infinite Grid Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={(e) => {
          animRef.current.isHovering = false;
          setHoveredArtwork(null);
          handlePointerEnd(e);
        }}
        onPointerEnter={() => {
          animRef.current.isHovering = true;
        }}
        onWheel={handleWheel}
        style={{
          perspective: "920px",
          perspectiveOrigin: "50% 16%",
          touchAction: "pan-y",
        }}
        className={`relative h-[380px] w-full overflow-hidden bg-[#0e0e11] select-none sm:h-[460px] lg:h-[520px] ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        {/* Top-left & Top-right Live Spatial Coordinate Readouts */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-3.5 z-20 flex items-center justify-between text-[10.5px] font-medium text-white/35 tabular-nums sm:inset-x-6"
        >
          <span ref={coordXRef}>-10.000000</span>
          <span className="hidden text-white/45 sm:inline">
            {hoveredArtwork
              ? `${hoveredArtwork.title} — ${hoveredArtwork.studentName}`
              : "Kéo tự do để dạo quanh không gian trưng bày"}
          </span>
          <span ref={coordYRef}>3.333333</span>
        </div>

        {/* Tilted 3D Floor Plane */}
        <div
          ref={planeRef}
          style={{
            width: `${WORLD_W + 600}px`,
            height: `${WORLD_H + 600}px`,
            transformStyle: "preserve-3d",
            transform: "translate3d(-50%, -44%, 0) rotateX(43deg) rotateY(0deg)",
          }}
          className="absolute top-1/2 left-1/2 will-change-transform"
        >
          {/* Moving Hairline Architectural Grid Floor */}
          <div
            ref={gridBgRef}
            aria-hidden="true"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(255,255,255,0.065) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.065) 1px, transparent 1px)",
              backgroundSize: `${GRID_CELL}px ${GRID_CELL}px`,
            }}
            className="pointer-events-none absolute inset-0"
          />

          {/* Center Origin Anchor for Toroidal 3x2 Artwork Clusters */}
          <div className="absolute top-1/2 left-1/2">
            {slots.map((slot, slotIdx) => (
              <div
                key={slot.slotId}
                ref={(el) => {
                  clusterRefs.current[slotIdx] = el;
                }}
                style={{
                  width: `${CLUSTER_W}px`,
                  height: `${CLUSTER_H}px`,
                }}
                className="absolute top-0 left-0 will-change-transform"
              >
                {/* Flush 3x2 Mosaic Cluster of 6 Real Project Artworks */}
                <div className="grid h-full w-full grid-cols-3 grid-rows-2 gap-[2px] bg-[#0e0e11] p-[2px] shadow-[0_18px_40px_rgba(0,0,0,0.55)] ring-1 ring-white/[0.09]">
                  {slot.cluster.items.map((art, tileIdx) => (
                    <button
                      key={`${slot.slotId}-${art.id}-${tileIdx}`}
                      type="button"
                      onClick={() => handleTileClick(art.id)}
                      onMouseEnter={() => setHoveredArtwork(art)}
                      onFocus={() => setHoveredArtwork(art)}
                      aria-label={`Xem tác phẩm ${art.title} của ${art.studentName}`}
                      className="group relative h-full w-full cursor-pointer overflow-hidden bg-[#19191f] text-left focus:z-10 focus:ring-2 focus:ring-[#ea4c89] focus:outline-none"
                    >
                      <Image
                        src={art.imageUrl}
                        alt={art.title}
                        fill
                        sizes="180px"
                        draggable={false}
                        className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.07]"
                      />
                      {/* Subtle hover reveal */}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                      <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5 translate-y-1 opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                        <p className="truncate text-[10.5px] font-semibold leading-tight text-white">
                          {art.title}
                        </p>
                        <p className="truncate text-[9.5px] text-white/75">
                          {art.studentName}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Atmospheric Horizon & Side Vignettes (Smooth Depth Fade Under Header) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-32 bg-gradient-to-b from-[#0e0e11] via-[#0e0e11]/75 to-transparent sm:h-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-20 bg-gradient-to-t from-[#0e0e11]/90 via-[#0e0e11]/35 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-[#0e0e11]/80 to-transparent sm:w-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-[#0e0e11]/80 to-transparent sm:w-20"
        />
      </div>
    </section>
  );
}
