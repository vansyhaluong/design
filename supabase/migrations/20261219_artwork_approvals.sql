-- Only a pending submission becoming public is an approval.
-- Old reviewed_by / reviewed_at may describe an edit or a visibility change.
create table if not exists public.artwork_approvals (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks(id) on delete cascade,
  approved_by uuid not null,
  approver_name text not null,
  approved_at timestamptz not null
);

create index if not exists artwork_approvals_history_idx
  on public.artwork_approvals (artwork_id, approved_at desc);

alter table public.artwork_approvals enable row level security;
revoke all on public.artwork_approvals from public, anon, authenticated, service_role;
grant select, insert on public.artwork_approvals to service_role;

create or replace function public.record_artwork_approval()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  insert into public.artwork_approvals (artwork_id, approved_by, approver_name, approved_at)
  values (
    new.id, new.reviewed_by,
    (select coalesce(nullif(btrim(p.full_name), ''), p.email, p.id::text)
       from public.profiles p where p.id = new.reviewed_by),
    new.reviewed_at
  );
  return new;
end;
$$;

create or replace trigger record_artwork_approval
after update of status on public.artworks
for each row when (old.status = 'PENDING' and new.status = 'PUBLISHED')
execute function public.record_artwork_approval();

notify pgrst, 'reload schema';
