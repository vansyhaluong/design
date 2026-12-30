import { query } from "./db";

export async function recordInteraction(id: string, kind: "IMAGE" | "ZIP") {
  await query(
    `insert into public.artwork_interactions (artwork_id, kind)
     select id, $2 from public.artworks
     where id=$1 and status='PUBLISHED'
       and (event_id is null or exists(select 1 from public.events e where e.id=event_id and e.is_published and e.starts_at<=now()))
       and media_type <> 'VIDEO'
       and ($2 <> 'ZIP' or (select count(*) from public.artwork_images where artwork_id=$1) >= 2)`,
    [id, kind],
  );
}
