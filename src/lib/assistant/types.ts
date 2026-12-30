import type { SearchWork } from "@/lib/artwork-search";
import type { GalleryArtwork } from "@/lib/gallery-data";
import type { ExhibitionEvent } from "@/types/database";

export const intents = ["search", "location", "events", "submit", "ranking", "vote", "help"] as const;
export type Intent = (typeof intents)[number];
export type Plan = { intent: Intent; keywords: string };

export type WorkDetail =
  | "author"
  | "link"
  | "theme"
  | "description"
  | "votes"
  | "rank"
  | "voteGuide"
  | "location"
  | "department"
  | "event"
  | "images";
export type ChatSearch = {
  params: string;
  offset: number;
  total: number;
  location: boolean;
  offline?: boolean;
};
export type ChatContext = {
  ids: string[];
  results?: SearchWork[];
  // Previous pages of this search only, in display order.
  earlier?: SearchWork[];
  selected?: string;
  eventId?: string;
  eventIds?: string[];
  pendingEvent?: Plan;
  pendingIntent?: WorkDetail;
  lastDetail?: WorkDetail;
  search?: ChatSearch;
};

type Named = { id: string; name: string };
export type SearchScope = {
  eventId?: string;
  eventName?: string;
  departmentId?: string;
  year?: string;
  themeId?: string;
  departments: Named[];
  themes: Named[];
};

export type Catalog = SearchScope & {
  paged?: boolean;
  works: GalleryArtwork[];
  archive: GalleryArtwork[];
  events: ExhibitionEvent[];
  ranking: ExhibitionEvent | null;
  votes: (work: GalleryArtwork) => number;
};
export type Answer = {
  text: string;
  context?: ChatContext;
  more?: boolean;
  items?: { number?: number; work: SearchWork; detail?: string }[];
  links?: { href: string; label: string; external?: boolean }[];
};
