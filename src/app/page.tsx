import { Suspense } from "react";
import { CURATED_ARTWORKS, getHomeGalleryArtworks } from "@/lib/gallery-data";
import { ExhibitionGalleryHome } from "@/components/home/ExhibitionGalleryHome";
import {
  HomeProfileServer,
  TopRightProfileSkeleton,
} from "@/components/home/HomeProfileServer";

async function HomeGalleryStream() {
  const artworks = await getHomeGalleryArtworks();

  return (
    <ExhibitionGalleryHome
      artworks={artworks}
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
          profileSlot={<TopRightProfileSkeleton />}
        />
      }
    >
      <HomeGalleryStream />
    </Suspense>
  );
}
