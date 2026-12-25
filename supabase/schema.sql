create table if not exists public.rooms (
  code          text primary key check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(code) between 3 and 24),
  plan          jsonb not null check (jsonb_typeof(plan -> 'zones') = 'array' and length(plan::text) < 8000),
  owner_hash    text not null check (length(owner_hash) = 64),
  created_at    timestamptz not null default now(),
  last_nudge_at timestamptz
);

create table if not exists public.room_readings (
  id            bigint generated always as identity primary key,
  room_code     text not null references public.rooms (code) on delete cascade,
  zone_id       text not null check (length(zone_id) between 1 and 24),
  avg_db        real not null check (avg_db between 0 and 130),
  speech_energy real not null check (speech_energy between 0 and 1),
  created_at    timestamptz not null default now()
);

create unique index if not exists room_readings_one_per_zone_minute
  on public.room_readings (room_code, zone_id, date_trunc('minute', created_at at time zone 'utc'));

create index if not exists room_readings_room_time
  on public.room_readings (room_code, created_at);

-- The phone that listens in each zone. While it does, no other phone can report for that zone.
create table if not exists public.room_phones (
  room_code  text not null references public.rooms (code) on delete cascade,
  zone_id    text not null,
  phone_hash text not null check (length(phone_hash) = 64),
  set_up     boolean not null,
  seen_at    timestamptz not null default now(),
  primary key (room_code, zone_id)
);

-- Requests per network. The network address is stored as a hash.
create table if not exists public.request_counts (
  caller   text primary key check (length(caller) = 64),
  count    integer not null default 1,
  reset_at timestamptz not null default now() + interval '10 minutes'
);

create or replace function public.count_request(p_caller text)
returns integer
language sql
set search_path = ''
as $$
  delete from public.request_counts where reset_at < now();
  insert into public.request_counts as kept (caller) values (p_caller)
  on conflict (caller) do update set count = kept.count + 1
  returning count;
$$;

-- A phone loses its zone after 7 seconds without a reading, which is when the map drops it too.
-- A phone the owner set up shows the hash of the owner key, and takes the zone from one that cannot.
create or replace function public.hold_zone(
  p_room_code text,
  p_zone_id text,
  p_phone_hash text,
  p_pass text
)
returns text
language sql
set search_path = ''
as $$
  with room as (
    select r.code, coalesce(r.owner_hash = p_pass, false) as set_up
    from public.rooms r
    where r.code = p_room_code
      and r.plan -> 'zones' @> jsonb_build_array(jsonb_build_object('id', p_zone_id))
  ), held as (
    insert into public.room_phones as kept (room_code, zone_id, phone_hash, set_up)
    select room.code, p_zone_id, p_phone_hash, room.set_up from room
    on conflict (room_code, zone_id) do update
      set phone_hash = excluded.phone_hash, set_up = excluded.set_up, seen_at = now()
      where kept.seen_at < now() - interval '7 seconds'
         or (kept.phone_hash = excluded.phone_hash and kept.seen_at < now() - interval '1 second')
         or (excluded.set_up and not kept.set_up)
    returning 1
  )
  select case
    when exists (select 1 from held) then 'held'
    when not exists (select 1 from room) then 'missing'
    when exists (
      select 1 from public.room_phones p
      where p.room_code = p_room_code and p.zone_id = p_zone_id and p.phone_hash = p_phone_hash
    ) then 'early'
    else 'taken'
  end;
$$;

create or replace function public.room_week(
  p_room_code text,
  p_time_zone text,
  p_talk_at real,
  p_loud_at real
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(cell)), '[]'::jsonb)
  from (
    select r.zone_id as "zoneId",
           extract(isodow from r.created_at at time zone p_time_zone)::integer as day,
           extract(hour from r.created_at at time zone p_time_zone)::integer as hour,
           round(avg(r.avg_db)::numeric, 1) as "avgDb",
           round(avg(r.speech_energy)::numeric, 3) as "speechEnergy",
           count(*)::integer as minutes,
           (count(*) filter (where r.speech_energy >= p_talk_at))::integer as talk,
           (count(*) filter (where r.speech_energy >= p_loud_at))::integer as loud
    from public.room_readings r
    where r.room_code = p_room_code
      and r.created_at > now() - interval '28 days'
    group by 1, 2, 3
  ) cell;
$$;

alter table public.rooms enable row level security;
alter table public.room_readings enable row level security;
alter table public.room_phones enable row level security;
alter table public.request_counts enable row level security;

revoke all on table public.rooms, public.room_readings, public.room_phones, public.request_counts
  from anon, authenticated;
revoke all on function
  public.room_week(text, text, real, real),
  public.hold_zone(text, text, text, text),
  public.count_request(text)
  from public, anon, authenticated;

grant select, insert, update, delete
  on table public.rooms, public.room_readings, public.room_phones, public.request_counts
  to service_role;
grant execute on function
  public.room_week(text, text, real, real),
  public.hold_zone(text, text, text, text),
  public.count_request(text)
  to service_role;

-- Browsers may listen to a room and share a seat in it. Everything else in a room comes from the server.
drop policy if exists "Tala rooms can be heard" on realtime.messages;
create policy "Tala rooms can be heard" on realtime.messages
  for select to anon
  using (realtime.topic() like 'tala:%');

drop policy if exists "Tala seats can be shared" on realtime.messages;
create policy "Tala seats can be shared" on realtime.messages
  for insert to anon
  with check (realtime.topic() like 'tala:%' and extension = 'presence');
