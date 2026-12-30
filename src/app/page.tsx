import { connection } from "next/server";
import { pool } from "@/lib/db";
import { parseFilters } from "@/lib/artwork-search";
import { galleryPage, galleryOverview } from "@/lib/gallery-pages";
import { listDepartments } from "@/lib/department-data";
import { listThemes } from "@/lib/theme-server";
import { Suspense } from "react";
import { getHomeGalleryArtworks, getPublicExhibitionEvents } from "@/lib/gallery-data";
import { ExhibitionGalleryHome, LinkedExhibitionGallery } from "@/components/home/ExhibitionGalleryHome";
import { HomeProfileServer, TopRightProfileSkeleton } from "@/components/home/HomeProfileServer";

async function HomeGalleryStream() {
  await connection();
  const filters = parseFilters(new URLSearchParams("view=gallery"))!;
  const [events, themes, departments, page] = await Promise.all([
    getPublicExhibitionEvents(),
    listThemes().catch(() => []),
    listDepartments().catch(() => []),
    process.env.DATABASE_URL
      ? pool
          .connect()
          .then(async (client) => {
            try {
              return await galleryPage(client, filters);
            } finally {
              client.release();
            }
          })
          .catch(() => null)
      : null,
  ]);
  const overview = page
    ? await galleryOverview(filters, events, themes, false, page.items).catch(() => null)
    : null;
  const artworks = page && overview ? page.items : await getHomeGalleryArtworks();

  return (
    <LinkedExhibitionGallery
      departments={departments.filter((d) => d.active).map(({ id, name }) => ({ id, name }))}
      themeCatalog={themes.map(({ id, name, covers, department_ids }) => ({
        id,
        name,
        covers,
        department_ids,
      }))}
      initial={page && overview ? { page: { ...page, total: overview.count }, overview } : undefined}
      artworks={artworks}
      events={events}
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
