"use client";

import { motion } from "motion/react";
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { usePopoverPortalPosition } from "@/components/beui/popover-position";
import { SPRING_MORPH } from "@/components/beui/lib/ease";
import { cn } from "@/components/beui/lib/utils";

export type ListboxPanelSide = "top" | "bottom";
export type ListboxPanelAlign = "start" | "center" | "end";

const VIEWPORT_PADDING = 8;

export interface ListboxPanelPlacement {
  /** Preferred side of the field to open on. Default: "bottom" */
  side?: ListboxPanelSide;
  /** Horizontal alignment against the field. Default: "start" */
  align?: ListboxPanelAlign;
  /** Gap between the field and the panel, in px. Default: 6 */
  sideOffset?: number;
  /** Flip to the other side when there is more room there. Default: true */
  avoidCollisions?: boolean;
  /** Classes merged onto the panel element. */
  className?: string;
}

/**
 * The portaled panel Combobox and Multi Select open into: anchored to the
 * field, flipped to the side with room, and revealed from the field's edge on
 * one spring. Each component passes its own open state and refs, and `name` keeps
 * its `data-<name>-content` attribute and `--<name>-trigger-width` variable.
 */
export function ListboxPanel({
  name,
  open,
  reduce,
  triggerRef,
  contentRef,
  children,
  side = "bottom",
  align = "start",
  sideOffset = 6,
  avoidCollisions = true,
  className,
}: ListboxPanelPlacement & {
  name: "combobox" | "multi-select";
  open: boolean;
  reduce: boolean;
  triggerRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const portalReady = !!container;
  const [actualSide, setActualSide] = useState<ListboxPanelSide>(side);
  const [morphReady, setMorphReady] = useState(false);
  // Fully closed: the close animation has finished, or nothing has opened yet.
  const [settledClosed, setSettledClosed] = useState(!open);
  if (open && settledClosed) setSettledClosed(false);
  const layout = usePopoverPortalPosition(triggerRef, measureRef, portalReady && !settledClosed);

  useEffect(() => {
    const target = triggerRef.current?.closest("dialog") ?? document.body;
    const frame = requestAnimationFrame(() => setContainer(target));
    return () => cancelAnimationFrame(frame);
  }, [triggerRef]);
  useLayoutEffect(() => {
    if (!portalReady) return;
    const readyFrame = requestAnimationFrame(() => setMorphReady(true));
    return () => cancelAnimationFrame(readyFrame);
  }, [portalReady]);

  if (!portalReady) return null;

  // Keep the last side during the exit animation.
  const below = layout ? window.innerHeight - layout.trigger.top - layout.trigger.height : 0;
  const above = layout?.trigger.top ?? 0;
  let placement = side;
  if (avoidCollisions && layout) {
    const space = layout.content.height + sideOffset;
    if (side === "bottom" && below < space && above > below) placement = "top";
    if (side === "top" && above < space && below > above) placement = "bottom";
  }
  if (open && placement !== actualSide) setActualSide(placement);

  const triggerLeft = layout?.trigger.left ?? 0;
  const triggerWidth = layout?.trigger.width ?? 0;
  const contentWidth = layout?.content.width ?? triggerWidth;
  const desiredLeft =
    align === "end"
      ? triggerLeft + triggerWidth - contentWidth
      : align === "center"
        ? triggerLeft + (triggerWidth - contentWidth) / 2
        : triggerLeft;
  const maxLeft = Math.max(VIEWPORT_PADDING, window.innerWidth - contentWidth - VIEWPORT_PADDING);
  const left = Math.min(Math.max(desiredLeft, VIEWPORT_PADDING), maxLeft);
  const transition = reduce || !morphReady ? { duration: 0 } : SPRING_MORPH;
  // Revealed from the field's edge by a clip, so the panel keeps its size and
  // nothing reflows while it opens. Percentages throughout, so motion can
  // interpolate every edge.
  const clipClosed =
    actualSide === "bottom" ? "inset(0% 0% 100% 0% round 16px)" : "inset(100% 0% 0% 0% round 16px)";
  const clipOpen = "inset(0% 0% 0% 0% round 16px)";

  return createPortal(
    <motion.div
      ref={contentRef}
      {...{ [`data-${name}-content`]: "" }}
      data-side={actualSide}
      aria-hidden={!open}
      inert={!open}
      initial={false}
      animate={{
        clipPath: open ? clipOpen : clipClosed,
        opacity: open ? 1 : 0,
        y: open ? (actualSide === "bottom" ? sideOffset : -sideOffset) : 0,
      }}
      transition={transition}
      onAnimationComplete={() => {
        if (!open) setSettledClosed(true);
      }}
      style={
        {
          left,
          top:
            actualSide === "bottom" && layout ? layout.trigger.top + layout.trigger.height : undefined,
          bottom: actualSide === "top" && layout ? window.innerHeight - layout.trigger.top : undefined,
          minWidth: Math.min(triggerWidth, window.innerWidth - 2 * VIEWPORT_PADDING),
          pointerEvents: open ? "auto" : "none",
          transformOrigin: actualSide === "bottom" ? "top" : "bottom",
          visibility: layout ? "visible" : "hidden",
          "--listbox-trigger-width": `${triggerWidth}px`,
          [`--${name}-trigger-width`]: `${triggerWidth}px`,
        } as CSSProperties
      }
      className={cn(
        "fixed z-[9999] w-(--listbox-trigger-width) overflow-hidden rounded-2xl border border-border bg-background text-popover-foreground outline-none will-change-[clip-path,transform]",
        className,
      )}
    >
      <motion.div ref={measureRef} initial={false} animate={{ opacity: open ? 1 : 0 }} transition={transition}>
        {children}
      </motion.div>
    </motion.div>,
    container,
  );
}
