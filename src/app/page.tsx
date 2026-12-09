import { Suspense } from "react";
import {
  CURATED_ARTWORKS,
  getHomeGalleryArtworks,
  getPublicExhibitionEvents,
} from "@/lib/gallery-data";
import { ExhibitionGalleryHome } from "@/components/home/ExhibitionGalleryHome";
import {
  HomeProfileServer,
  TopRightProfileSkeleton,
} from "@/components/home/HomeProfileServer";

async function HomeGalleryStream() {
  const [artworks, events] = await Promise.all([
    getHomeGalleryArtworks(),
    getPublicExhibitionEvents(),
  ]);

  return (
    <ExhibitionGalleryHome
      artworks={artworks}
      events={events}
      profileSlot={
        <Suspense fallback={<TopRightProfileSkeleton />}>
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
          artworks={CURATED_ARTWORKS}
          events={[]}
          profileSlot={<TopRightProfileSkeleton />}
        />
      }
    >
      <HomeGalleryStream />
    </Suspense>
  );
}
