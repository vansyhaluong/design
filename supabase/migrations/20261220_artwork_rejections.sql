-- Snapshot the reason before a resubmission clears artworks.rejection_reason.
create table if not exists public.artwork_rejections (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks(id) on delete cascade,
  rejected_by uuid not null,
  reviewer_name text not null,
  rejected_at timestamptz not null,
  reason text not null check (btrim(reason) <> '')
);

create index if not exists artwork_rejections_history_idx
  on public.artwork_rejections (artwork_id, rejected_at desc);

alter table public.artwork_rejections enable row level security;
revoke all on public.artwork_rejections from public, anon, authenticated, service_role;
grant select, insert on public.artwork_rejections to service_role;

create or replace function public.record_artwork_rejection()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.status = 'REJECTED' then
    return new;
  end if;

  insert into public.artwork_rejections (artwork_id, rejected_by, reviewer_name, rejected_at, reason)
  values (
    new.id, new.reviewed_by,
    (select coalesce(nullif(btrim(p.full_name), ''), p.email, p.id::text)
       from public.profiles p where p.id = new.reviewed_by),
    new.reviewed_at, btrim(new.rejection_reason)
  );
  return new;
end;
$$;

create or replace trigger record_artwork_rejection
after insert or update of status on public.artworks
for each row when (new.status = 'REJECTED')
execute function public.record_artwork_rejection();

notify pgrst, 'reload schema';
