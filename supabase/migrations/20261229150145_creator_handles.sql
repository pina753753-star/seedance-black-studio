-- Pending migration SQL. Isolated handle reservation, no backfill/publication.
-- Apply only after isolated tests and explicit release instructions.
create table public.creator_handles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint creator_handles_format check (
    username ~ '^[a-z0-9][a-z0-9_]{2,23}$'
    and username not in ('admin','administrator','support','official','pina','pinastudio','pina_studio','system','moderator','root','api','www','login','logout','profile','community','settings','help','billing')
  )
);
alter table public.creator_handles enable row level security;
revoke all on table public.creator_handles from public,anon,authenticated,service_role;
grant select,insert,update on table public.creator_handles to service_role;
-- No policies allowing public/authenticated clients to list, read or write.
-- Existing confirmed-auth server endpoint resolves ownership from its verified bearer token.
