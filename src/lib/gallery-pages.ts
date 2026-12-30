import type { PoolClient } from "pg";
import { pool } from "./db";
import { cursorFor, type GalleryCursor, type SearchFilters } from "./artwork-search";
import { searchQuery } from "./artwork-search-sql";
import { galleryCard, type DbArtworkRow, type GalleryArtwork } from "./gallery-data";
import type { ArtworkImage } from "@/types/database";
import type { GalleryPage } from "./gallery-search";
import { publicAuthorGroups } from "./author-identity";
import { galleryThemes, type PublicTheme } from "./gallery-bento";
import type { ExhibitionEvent } from "@/types/database";
import { eventStandings } from "./ranking";
import { resolveRankingEvent, showsHomepageArtworks, homepageArtworks } from "./events";

const publicRows = `from public.artworks a left join public.events e on e.id=a.event_id
  where a.status='PUBLISHED' and (a.event_id is null or (e.is_published and e.starts_at <= now()))`;

type CardRow = DbArtworkRow & { images: ArtworkImage[] };

// A short-lived ordinal lookup only controls legacy fallback labels and card
// proportions. Never use this cache for visibility, identity or page membership.
let layout: { expires: number; positions: Map<string, number> } | undefined;
function rememberPositions(rows: { id: string }[]) {
  const positions = new Map(rows.map(({ id }, i) => [id, i]));
  layout = { expires: Date.now() + 60000, positions };
  return positions;
}
async function positionsFor(client: PoolClient, rows: { id: string }[]) {
  if (layout && layout.expires > Date.now() && rows.every((r) => layout!.positions.has(r.id)))
    return layout.positions;
  const ordered = await client.query<{ id: string }>(
    `select a.id ${publicRows} order by a.created_at desc,a.id`,
  );
  return rememberPositions(ordered.rows);
}

const cardFields = `a.id,a.department_id,a.project,a.theme_ids,a.title,a.slug,a.concept_description,
      a.author_name,a.class_name,a.cover_image_url,a.cover_thumb_url,a.media_type,a.youtube_url,a.youtube_video_id,
      a.youtube_duration_sec,a.event_id,a.exhibit_code,a.exhibit_location_note,a.qr_token,
      a.vote_count,a.created_at,json_build_object('name',d.name) departments,
      json_build_object('name',c.name) courses,
      json_build_object('name',e.name,'code',e.code,'voting_starts_at',e.voting_starts_at,'voting_ends_at',e.voting_ends_at) events,
      array(select json_build_object('image_url',i.image_url,'thumb_url',i.thumb_url,
        'title',i.title,'caption',i.caption) from public.artwork_images i
        where i.artwork_id=a.id order by i.sort_order,i.id) images`;
const cardTables = `from public.artworks a
    left join public.departments d on d.id=a.department_id
    left join public.courses c on c.id=a.course_id
    left join public.events e on e.id=a.event_id`;

// Only hydrate the requested public records. Keep exact gallery positions for the
// alternating layout and legacy location labels even after filtering or sorting.
async function cards(client: PoolClient, ids: string[], slug?: string) {
  if (!ids.length && !slug) return [];
  const { rows } = await client.query<CardRow>(
    `select ${cardFields} ${cardTables}
    where a.status='PUBLISHED' and (a.event_id is null or (e.is_published and e.starts_at <= now()))
      and (${slug ? "a.slug=$1 or a.id::text=$1" : "a.id=any($1::uuid[])"})
    order by a.created_at desc,a.id`,
    [slug ?? ids],
  );
  const positions = await positionsFor(client, rows);
  return rows.map((row, i) => galleryCard(row, positions.get(row.id) ?? i, row.images));
}

export async function linkedCard(slug: string) {
  const client = await pool.connect();
  try {
    return (await cards(client, [], slug))[0] ?? null;
  } finally {
    client.release();
  }
}

type IndexRow = {
  id: string;
  student_id: string | null;
  author_name: string;
  title: string;
  eventId: string | null;
  departmentId: string | null;
  year: string;
  themeIds: string[];
  imageUrl: string;
  thumbUrl: string | null;
  mediaType: GalleryArtwork["mediaType"];
  votes: number;
  location: string;
};

// A lightweight server-only projection for discovery. Do not send private identity
// keys, or a full list of card bodies and collection images, to the browser.
async function galleryIndex(client: PoolClient, includeAuthors: boolean) {
  const { rows } = await client.query<IndexRow>(`
    select a.id,${includeAuthors ? "a.student_id,a.author_name,a.title," : ""}a.event_id "eventId",a.department_id "departmentId",
      to_char(a.created_at at time zone 'UTC','YYYY') as year,a.theme_ids "themeIds",
      a.cover_image_url "imageUrl",a.cover_thumb_url "thumbUrl",a.media_type "mediaType",coalesce(a.vote_count,0) votes,
      coalesce(nullif(a.exhibit_location_note,''),case when a.project is not null then 'Triển lãm trực tuyến'
        when row_number() over(order by a.created_at desc,a.id)%2=1 then 'Sảnh trưng bày A'
        else 'Phòng triển lãm B2' end) location
    ${publicRows} order by a.created_at desc,a.id`);
  rememberPositions(rows);
  return { rows, groups: includeAuthors ? publicAuthorGroups(rows) : new Map<string, string>() };
}

export async function galleryPage(client: PoolClient, filters: SearchFilters): Promise<GalleryPage> {
  let chipIds: string[] | undefined;
  if (filters.author || filters.location) {
    const { rows, groups } = await galleryIndex(client, !!filters.author);
    chipIds = rows
      .filter(
        (row) =>
          (!filters.author || groups.get(row.id) === filters.author) &&
          (!filters.location || row.location === filters.location),
      )
      .map((row) => row.id);
  }
  // Seek and hydrate in the same statement and snapshot. The extra row is
  // only a cursor sentinel, so don't load its collection or project data.
  const query = searchQuery(filters, chipIds);
  const { rows } = await client.query<CardRow & GalleryCursor & { total: number | null; more: boolean }>(
    `with matches as (${query.text}),
      page as (
        select *, count(*) over () > $${query.values.length + 1} as more
        from matches order by score desc,created_at desc,id limit $${query.values.length + 1}
      )
      select p.score,p.stamp,p.total,p.more,${cardFields}
      ${cardTables} join page p on p.id=a.id
      order by p.score desc,a.created_at desc,a.id`,
    [...query.values, filters.limit],
  );
  const positions = rows.length ? await positionsFor(client, rows) : new Map<string, number>();
  return {
    items: rows.map((row, i) => galleryCard(row, positions.get(row.id) ?? i, row.images)),
    nextCursor: rows[0]?.more ? cursorFor(rows[rows.length - 1]) : null,
    total: rows.length ? rows[0].total : 0,
  };
}

export async function galleryOverview(
  filters: SearchFilters,
  events: ExhibitionEvent[],
  catalog: PublicTheme[],
  people = false,
  loaded: GalleryArtwork[] = [],
) {
  const client = await pool.connect();
  try {
    const { rows, groups } = await galleryIndex(client, people);
    const now = Date.now();
    const works = homepageArtworks(rows, events, filters.eventId ?? "ALL", now);
    const scoped = works.filter(
      (a) =>
        (!filters.departmentId || a.departmentId === filters.departmentId) &&
        (!filters.year || a.year === filters.year),
    );
    const themes = galleryThemes(catalog, scoped, filters.departmentId ?? "").map((theme) => ({
      ...theme,
      count: scoped.filter((a) => a.themeIds?.includes(theme.id)).length,
    }));
    const authors = new Map<string, { key: string; name: string; title: string }>();
    const repeated = new Set<string>();
    const names = new Set<string>();
    if (people)
      for (const item of scoped) {
        const key = groups.get(item.id)!;
        if (authors.has(key)) continue;
        authors.set(key, { key, name: item.author_name, title: item.title });
        if (names.has(item.author_name)) repeated.add(item.author_name);
        names.add(item.author_name);
      }

    const ranking = filters.eventId
      ? events.find((e) => e.id === filters.eventId)
      : resolveRankingEvent(
          events.filter((e) => showsHomepageArtworks(e, now)),
          null,
          now,
        );
    const ranked = works.filter((w) => !ranking || w.eventId === ranking.id);
    const standings = eventStandings(ranking);
    const visible = new Set(ranked.map((w) => w.id));
    const top = standings
      ? standings.filter((w) => visible.has(w.id))
      : ranked.sort((a, b) => b.votes - a.votes);
    const ids = new Set([
      ...top.slice(0, 6).map((w) => w.id),
      ...(ranking?.award_results?.winners.flat() ?? []).filter((id) => visible.has(id)),
    ]);
    const loadedIds = new Set(loaded.map((card) => card.id));
    const missing = await cards(
      client,
      [...ids].filter((id) => !loadedIds.has(id)),
    );
    const byId = new Map([...loaded, ...missing].map((card) => [card.id, card]));
    const highlights = works.flatMap((row) => (ids.has(row.id) ? (byId.get(row.id) ?? []) : []));
    return {
      count: works.length,
      votes: works.reduce((sum, w) => sum + w.votes, 0),
      archiveId: events.find((e) => rows.some((w) => w.eventId === e.id))?.id,
      years: [...new Set(works.map((w) => w.year))].sort().reverse(),
      themes,
      locations: [...new Set(scoped.map((w) => w.location))].map((key) => ({ key, label: key })),
      people: [...authors.values()].map(({ key, name, title }) => ({
        key,
        label: repeated.has(name) ? name + " · " + title : name,
      })),
      highlights,
    };
  } finally {
    client.release();
  }
}

export type GalleryOverview = Awaited<ReturnType<typeof galleryOverview>>;
