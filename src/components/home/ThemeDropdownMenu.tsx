"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Check, LayoutGrid } from "lucide-react";
import type { ExhibitionTheme, ThemeThumbnail } from "@/lib/gallery-bento";
import { CaretDownSolidIcon, MemoriesSolidIcon } from "@/components/home/GalleryIcons";

export interface ThemeDropdownItem {
  theme: ExhibitionTheme;
  count: number;
  preview: ThemeThumbnail;
}

interface ThemeDropdownMenuProps {
  items: ThemeDropdownItem[];
  totalArtworksCount: number;
  selectedThemeId: string | null;
  isNavActive: boolean;
  onSelectTheme: (themeId: string) => void;
  onSelectAllThemes: () => void;
}

interface MenuPosition {
  top: number;
  left: number;
  width: number;
}

export function ThemeDropdownMenu({
  items,
  totalArtworksCount,
  selectedThemeId,
  isNavActive,
  onSelectTheme,
  onSelectAllThemes,
}: ThemeDropdownMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedItem = items.find((entry) => entry.theme.id === selectedThemeId) ?? null;
  const isHighlighted = isNavActive || Boolean(selectedItem);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const margin = 16;

    if (viewportWidth < 640) {
      setPosition({
        top: rect.bottom + 8,
        left: margin,
        width: viewportWidth - margin * 2,
      });
      return;
    }

    const menuWidth = 324;
    const clampedLeft = Math.max(
      margin,
      Math.min(rect.left, viewportWidth - menuWidth - margin)
    );
    setPosition({
      top: rect.bottom + 8,
      left: clampedLeft,
      width: menuWidth,
    });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleViewportChange() {
      updatePosition();
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [isOpen, updatePosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Chọn chủ đề triển lãm"
        className={`inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] transition-colors duration-150 ${
          isHighlighted
            ? "bg-[#0d0c22] font-semibold text-white"
            : isOpen
              ? "bg-[#f3f3f6] font-medium text-[#0d0c22]"
              : "font-medium text-[#524b63] hover:bg-[#f3f3f6] hover:text-[#0d0c22]"
        }`}
      >
        <MemoriesSolidIcon
          className={`h-[14px] w-[14px] shrink-0 ${
            isHighlighted ? "text-white" : "text-[#98959f]"
          }`}
        />
        <span className="max-w-[168px] truncate">
          {selectedItem ? selectedItem.theme.label : "Chủ đề"}
        </span>
        <CaretDownSolidIcon
          className={`h-2.5 w-2.5 shrink-0 transition-transform duration-200 ${
            isHighlighted ? "text-white/90" : "text-[#6e6d7a]"
          } ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen &&
        position &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Danh sách chủ đề triển lãm"
            style={{
              top: position.top,
              left: position.left,
              width: position.width,
            }}
            className="fixed z-50 overflow-hidden rounded-2xl bg-white p-2 shadow-[0_18px_48px_rgba(13,12,34,0.14)] ring-1 ring-black/[0.06]"
          >
            <div className="flex items-center justify-between px-2.5 pt-1 pb-2">
              <span className="text-[11px] font-semibold tracking-[0.02em] text-[#6e6d7a] uppercase">
                Chủ đề triển lãm
              </span>
              <span className="text-[11px] font-medium text-[#98959f] tabular-nums">
                {items.length} chủ đề
              </span>
            </div>

            {/* Option 0: All themes */}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onSelectAllThemes();
                setIsOpen(false);
              }}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 ${
                isNavActive && !selectedThemeId
                  ? "bg-[#fdedf3]/75 text-[#0d0c22]"
                  : "text-[#0d0c22] hover:bg-[#f3f3f6]"
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${
                  isNavActive && !selectedThemeId
                    ? "bg-[#ea4c89] text-white"
                    : "bg-[#f3f3f6] text-[#524b63]"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold leading-tight text-[#0d0c22]">
                  Tất cả chủ đề
                </span>
                <span className="mt-0.5 block text-[11.5px] font-normal text-[#6e6d7a] tabular-nums">
                  {totalArtworksCount} tác phẩm trưng bày
                </span>
              </span>
              {isNavActive && !selectedThemeId && (
                <Check className="h-4 w-4 shrink-0 text-[#ea4c89]" />
              )}
            </button>

            <div className="my-1.5 h-px bg-[#f3f3f6]" />

            {/* Curated theme list */}
            <div className="max-h-[320px] space-y-0.5 overflow-y-auto pr-0.5">
              {items.map(({ theme, count, preview }) => {
                const isSelected = selectedThemeId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectTheme(theme.id);
                      setIsOpen(false);
                    }}
                    className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 ${
                      isSelected
                        ? "bg-[#fdedf3]/75"
                        : "hover:bg-[#f3f3f6]"
                    }`}
                  >
                    <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-[10px] bg-[#f3f3f6] ring-1 ring-black/[0.06]">
                      <Image
                        src={preview.imageUrl}
                        alt={preview.alt}
                        fill
                        sizes="36px"
                        className={`object-cover transition-transform duration-300 group-hover:scale-105 ${
                          preview.objectPosition === "top"
                            ? "object-top"
                            : "object-center"
                        }`}
                      />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-[13px] font-semibold leading-tight ${
                          isSelected ? "text-[#ea4c89]" : "text-[#0d0c22]"
                        }`}
                      >
                        {theme.label}
                      </span>
                      <span className="mt-0.5 block text-[11.5px] font-normal text-[#6e6d7a] tabular-nums">
                        {count} tác phẩm
                      </span>
                    </span>

                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-[#ea4c89]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
