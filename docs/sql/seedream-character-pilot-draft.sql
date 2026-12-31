begin;
create table public.seedream_character_pilot_control (
  control_key text primary key check(control_key='owner_pilot'),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.seedream_character_pilot_control enable row level security;
revoke all on public.seedream_character_pilot_control from public,anon,authenticated;
grant select,insert,update,delete on public.seedream_character_pilot_control to service_role;
create table public.seedream_character_pilot_requests (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  day_jst date not null,
  status text not null check(status in ('reserved','ready','rejected','uncertain')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  media_type text check(media_type in ('image/jpeg','image/png')),
  sha256 text check(sha256 ~ '^[0-9a-f]{64}$'),
  actual_cost_usd numeric check(actual_cost_usd>=0),
  unique(user_id,day_jst),
  check(status<>'ready' or (media_type is not null and sha256 is not null ))
);
alter table public.seedream_character_pilot_requests enable row level security;
revoke all on public.seedream_character_pilot_requests from public,anon,authenticated;
grant select,insert,update,delete on public.seedream_character_pilot_requests to service_role;
commit;
