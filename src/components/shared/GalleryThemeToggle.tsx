"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

const storageKey = "tdc.home.theme";

function isDark() {
  return document.documentElement.dataset.galleryTheme === "dark";
}

function subscribe(notify: () => void) {
  function sync(event: StorageEvent) {
    if (event.key !== storageKey && event.key !== null) return;
    document.documentElement.dataset.galleryTheme = event.newValue === "dark" ? "dark" : "light";
    notify();
  }
  window.addEventListener("storage", sync);
  window.addEventListener(storageKey, notify);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(storageKey, notify);
  };
}

export function useGalleryDarkMode() {
  return useSyncExternalStore(subscribe, isDark, () => false);
}

export function GalleryThemeToggle() {
  const dark = useGalleryDarkMode();

  function toggle() {
    const next = isDark() ? "light" : "dark";
    document.documentElement.dataset.galleryTheme = next;
    window.dispatchEvent(new Event(storageKey));
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // Keep the selected theme for this page if browser storage is unavailable.
    }
  }

  return (
    <button
      type="button"
      className="gallery-theme-toggle"
      onClick={toggle}
      aria-label="Chế độ tối"
      aria-pressed={dark}
      title={dark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
    >
      <Moon aria-hidden size={18} />
      <Sun aria-hidden size={19} />
    </button>
  );
}
