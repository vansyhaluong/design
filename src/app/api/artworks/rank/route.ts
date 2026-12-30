import { query } from "@/lib/db";

type Position = { rank: number | null; votes: number | null };

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))
    return new Response(null, { status: 400 });

  // Count all public entries ahead of this work in the event, even if the
  // gallery only loaded a page. Resolve ties in the same order as rankedEntries.
  try {
    const [position] = await query<Position>(
      `with target as (
        select a.id, a.event_id, a.created_at, coalesce(a.vote_count,0) as votes,
          coalesce(e.award_results->'standings', e.report_standings) as standings
        from public.artworks a join public.events e on e.id=a.event_id
        where a.id=$1::uuid and a.status='PUBLISHED' and e.is_published and e.starts_at<=now()
      )
      select case when t.standings is not null then frozen.ordinality::int else
        (select count(*)::int + 1 from public.artworks w
          where w.status='PUBLISHED' and w.event_id=t.event_id and (
            coalesce(w.vote_count,0)>t.votes or
            (coalesce(w.vote_count,0)=t.votes and
              (w.created_at>t.created_at or (w.created_at=t.created_at and w.id<t.id)))
          ))
        end as rank,
        case when t.standings is not null then (frozen.value->>'votes')::int else t.votes end as votes
      from target t
      left join lateral jsonb_array_elements(t.standings) with ordinality frozen
        on frozen.value->>'id'=t.id::text`,
      [id],
    );
    if (!position) return new Response(null, { status: 404 });
    return Response.json(position, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
