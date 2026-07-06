create table if not exists public.ronda_rooms (
  code text primary key,
  mode text not null check (mode in ('classic', 'hez2')),
  state jsonb not null,
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_ronda_rooms_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists ronda_rooms_updated_at on public.ronda_rooms;
create trigger ronda_rooms_updated_at
before update on public.ronda_rooms
for each row
execute function public.set_ronda_rooms_updated_at();

alter table public.ronda_rooms enable row level security;

drop policy if exists "ronda rooms can be read by clients" on public.ronda_rooms;
create policy "ronda rooms can be read by clients"
on public.ronda_rooms
for select
to anon
using (true);

drop policy if exists "ronda rooms can be created by clients" on public.ronda_rooms;
create policy "ronda rooms can be created by clients"
on public.ronda_rooms
for insert
to anon
with check (true);

drop policy if exists "ronda rooms can be updated by clients" on public.ronda_rooms;
create policy "ronda rooms can be updated by clients"
on public.ronda_rooms
for update
to anon
using (true)
with check (true);
