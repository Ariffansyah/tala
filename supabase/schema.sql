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

revoke all on table public.rooms, public.room_readings from anon, authenticated;
revoke all on function public.room_week(text, text, real, real) from public, anon, authenticated;

grant select, insert, update, delete on table public.rooms, public.room_readings to service_role;
grant execute on function public.room_week(text, text, real, real) to service_role;
