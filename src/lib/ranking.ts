import type { Results } from "@/lib/awards";
import type { GalleryArtwork } from "@/lib/gallery-data";
import type { ExhibitionEvent } from "@/types/database";

export function eventStandings(event?: Pick<ExhibitionEvent, "award_results" | "report_standings"> | null) {
  return event?.award_results?.standings ?? event?.report_standings;
}

export function rankingHref(eventId?: string | null) {
  return "/ranking?event=" + encodeURIComponent(eventId || "ALL");
}

export function rankedEntries(
  artworks: GalleryArtwork[],
  eventId: string,
  getVotes: (item: GalleryArtwork) => number = item => item.votesCount,
  results?: Results | Results["standings"] | null,
) {
  const standings = Array.isArray(results) ? results : results?.standings;
  if (eventId !== "ALL" && standings) {
    const visible = new Map(artworks.filter(item => item.isRealDbRecord && item.eventId === eventId)
      .map(item => [item.id, item]));
    return standings.flatMap(({ id, votes }, index) => {
      const artwork = visible.get(id);
      return artwork ? [{ artwork, votes, rank: index + 1 }] : [];
    });
  }
  return artworks
    .filter(item => item.isRealDbRecord && (eventId === "ALL" || item.eventId === eventId))
    .map(artwork => ({ artwork, votes: getVotes(artwork) }))
    // Preserve the gallery's newest-first order for equal vote totals.
    .sort((a, b) => b.votes - a.votes)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}
