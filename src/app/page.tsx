import { listDepartments } from "@/lib/department-data";
import { listThemes } from "@/lib/theme-server";
import { Suspense } from "react";
import {
  getHomeGalleryArtworks,
  getPublicExhibitionEvents,
} from "@/lib/gallery-data";
import { ExhibitionGalleryHome, LinkedExhibitionGallery } from "@/components/home/ExhibitionGalleryHome";
import {
  HomeProfileServer,
  TopRightProfileSkeleton,
} from "@/components/home/HomeProfileServer";

async function HomeGalleryStream() {
  const [artworks, events, themes, departments] = await Promise.all([
    getHomeGalleryArtworks(),
    getPublicExhibitionEvents(),
    listThemes().catch(() => []),
    listDepartments().catch(() => []),
  ]);

  return (
    <LinkedExhibitionGallery
      departments={departments.filter(d => d.active).map(({id,name}) => ({id,name}))}
      themeCatalog={themes.map(({id,name,covers,department_ids}) => ({id,name,covers,department_ids}))}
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
