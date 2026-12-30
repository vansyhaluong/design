"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { GalleryArtwork } from "@/lib/gallery-data";
import type { GalleryOverview } from "@/lib/gallery-pages";
import type { GalleryCatalog } from "@/lib/gallery-catalog";
import { loadGalleryPage, mergeGalleryPage, type GalleryPage } from "@/lib/gallery-search";

type GalleryDetails = {
  catalog: GalleryCatalog;
  overview: GalleryOverview | null;
  fallback?: GalleryArtwork[];
};
export type InitialGallery = { page: GalleryPage; details: Promise<GalleryDetails> };

// Keep the page identity stable while the visitor filters or loads another page.
export function useGalleryDetails(initial?: InitialGallery) {
  const [result, setResult] = useState<{ initial: InitialGallery; data: GalleryDetails | null }>();
  useEffect(() => {
    if (!initial) return;
    let active = true;
    initial.details.then(
      data => { if (active) setResult({ initial, data }); },
      () => {
        // A navigation or lost connection can interrupt the React stream.
        // Leave the already rendered SQL page usable.
        if (active) setResult({ initial, data: null });
      },
    );
    return () => { active = false; };
  }, [initial]);
  return result && result.initial === initial ? result.data : undefined;
}

type Entry = { page: GalleryPage; expires: number };
type RequestKey = { key: string; initial?: InitialGallery; debounce: boolean };
type Result = {
  request: RequestKey;
  page: GalleryPage | null;
  error?: boolean;
  busy?: boolean;
};

export function useGallerySearch(key: string, initial: InitialGallery | undefined, debounce: boolean) {
  const cache = useRef(new Map<string, Entry>());
  const request = useMemo(() => ({ key, initial, debounce }), [key, initial, debounce]);
  const [result, setResult] = useState<Result>();
  const lastLoaded = useRef<GalleryArtwork[]>([]);
  const [fallback, setFallback] = useState<GalleryArtwork[]>([]);
  const [retry, setRetry] = useState(0);
  const ongoing = useRef<AbortController | null>(null);
  const seed = key === "view=gallery" ? initial?.page : undefined;
  const current = result?.request === request ? result : undefined;
  const page = current ? current.page : seed;

  useLayoutEffect(() => {
    cache.current.clear();
    lastLoaded.current = [];
  }, [initial]);
  useLayoutEffect(() => {
    const controller = new AbortController();
    const entries = cache.current;
    const hit = entries.get(request.key);
    let timer: number | undefined;
    if (seed || (hit && hit.expires > Date.now())) {
      setResult({ request, page: seed ?? hit!.page });
    } else if (request.initial) {
      timer = window.setTimeout(
        async () => {
          try {
            const page = await loadGalleryPage(
              request.key,
              AbortSignal.any([controller.signal, AbortSignal.timeout(5500)]),
            );
            if (controller.signal.aborted) return;
            entries.delete(request.key);
            if (entries.size >= 20) entries.delete(entries.keys().next().value!);
            entries.set(request.key, { page, expires: Date.now() + 60000 });
            setResult({ request, page });
          } catch {
            if (!controller.signal.aborted) {
              const loaded = new Map(lastLoaded.current.map((item) => [item.id, item]));
              for (const entry of entries.values()) {
                if (entry.expires > Date.now())
                  for (const item of entry.page.items) loaded.set(item.id, item);
              }
              setFallback([...loaded.values()]);
              setResult({ request, page: null, error: true });
            }
          }
        },
        request.debounce ? 200 : 0,
      );
    }
    return () => {
      window.clearTimeout(timer);
      controller.abort();
      ongoing.current?.abort();
      ongoing.current = null;
    };
  }, [request, seed, retry]);

  const loadMore = useCallback(async () => {
    if (ongoing.current || !page?.nextCursor) return;
    const controller = new AbortController();
    ongoing.current = controller;
    setResult({ request, page, busy: true });
    try {
      const next = await loadGalleryPage(
        request.key,
        AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        page.nextCursor,
      );
      if (controller.signal.aborted) return;
      const merged = mergeGalleryPage(page, next);
      lastLoaded.current = merged.items;
      setResult({ request, page: merged });
      return merged.items[page.items.length];
    } catch {
      if (!controller.signal.aborted) setResult({ request, page, error: true });
    } finally {
      if (ongoing.current === controller) ongoing.current = null;
    }
  }, [request, page]);

  return {
    page,
    fallback: page === null ? fallback : undefined,
    pending: !!initial && page === undefined,
    error: current?.error,
    busy: current?.busy,
    loadMore,
    retry: () => {
      setResult(undefined);
      setRetry((n) => n + 1);
    },
  };
}

export function useGalleryOverview(key: string, initial?: InitialGallery, streamed?: GalleryOverview) {
  const [revision, refresh] = useState(0);
  const request = useMemo(() => ({ key, initial, revision }), [key, initial, revision]);
  const [result, setResult] = useState<{ request: typeof request; overview: GalleryOverview }>();
  const seed = !key ? streamed : undefined;
  useEffect(() => {
    if (!request.initial || (!request.key && !request.revision)) return;
    const controller = new AbortController();
    fetch("/api/artworks/gallery?" + request.key, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const overview = await response.json();
        if (!controller.signal.aborted) setResult({ request, overview });
      })
      .catch(() => {
        /* Keep local controls usable while offline. */
      });
    return () => controller.abort();
  }, [request]);
  return {
    overview:
      result && result.request.key === key && result.request.initial === initial
        ? result.overview
        : seed,
    refresh: () => refresh((n) => n + 1),
  };
}

export function useLinkedCard(slug?: string | null) {
  const [result, setResult] = useState<{ slug: string; item: GalleryArtwork }>();
  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    fetch("/api/artworks/gallery?artwork=" + encodeURIComponent(slug), { signal: controller.signal })
      .then(async (response) => {
        if (response.ok) setResult({ slug, item: await response.json() });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [slug]);
  return result && result.slug === slug ? result.item : undefined;
}
