import { galleryThemes } from "@/lib/gallery-bento";
import { listThemes } from "@/lib/theme-server";
import { Suspense } from "react";
import {
  CURATED_ARTWORKS,
  getHomeGalleryArtworks,
  getPublicExhibitionEvents,
} from "@/lib/gallery-data";
import { ExhibitionGalleryHome, LinkedExhibitionGallery } from "@/components/home/ExhibitionGalleryHome";
import {
  HomeProfileServer,
  TopRightProfileSkeleton,
} from "@/components/home/HomeProfileServer";

async function HomeGalleryStream() {
  const [artworks, events, themes] = await Promise.all([
    getHomeGalleryArtworks(),
    getPublicExhibitionEvents(),
    listThemes().catch(() => []),
  ]);

  return (
    <LinkedExhibitionGallery
      themes={galleryThemes(themes, artworks)}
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
          artworks={CURATED_ARTWORKS}
          events={[]}
          profileSlot={<TopRightProfileSkeleton home />}
        />
      }
    >
      <HomeGalleryStream />
    </Suspense>
  );
}
