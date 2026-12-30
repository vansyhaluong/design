import { connection } from "next/server";
import { pool } from "@/lib/db";
import { parseFilters, type SearchFilters } from "@/lib/artwork-search";
import { galleryPage, galleryOverview } from "@/lib/gallery-pages";
import { galleryCatalog } from "@/lib/gallery-catalog";
import { Suspense } from "react";
import { getHomeGalleryArtworks } from "@/lib/gallery-data";
import { ExhibitionGalleryHome, LinkedExhibitionGallery } from "@/components/home/ExhibitionGalleryHome";
import { HomeProfileServer, TopRightProfileSkeleton } from "@/components/home/HomeProfileServer";

async function firstPage(filters: SearchFilters) {
  if (!process.env.DATABASE_URL) return null;
  const client = await pool.connect();
  try {
    return await galleryPage(client, filters);
  } finally {
    client.release();
  }
}

async function HomeGalleryStream() {
  await connection();
  const filters = parseFilters(new URLSearchParams("view=gallery"))!;
  const catalog = galleryCatalog();
  const page = await firstPage(filters).catch(() => null);
  // Include warm filters in the initial HTML. A slow catalog or overview
  // travels in the same React stream without blocking the first image URLs.
  const ready = page ? await Promise.race([catalog, undefined]) : await catalog;
  const initial = page ? {
    page,
    details: catalog.then(async (data) => {
      const overview = await galleryOverview(filters, data.events, data.themeCatalog, false, page.items)
        .catch(() => null);
      return { catalog: data, overview, fallback: overview ? undefined : await getHomeGalleryArtworks() };
    }),
  } : undefined;
  return (
    <LinkedExhibitionGallery
      {...ready}
      initial={initial}
      artworks={page ? page.items : await getHomeGalleryArtworks()}
      profileSlot={
        <Suspense fallback={<TopRightProfileSkeleton home />}>
          <HomeProfileServer />
        </Suspense>
      }
    />
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <ExhibitionGalleryHome
          loading
          artworks={[]}
          events={[]}
          profileSlot={<TopRightProfileSkeleton home />}
        />
      }
    >
      <HomeGalleryStream />
    </Suspense>
  );
}
