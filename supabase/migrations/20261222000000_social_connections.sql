create table if not exists public.social_connections (
  platform text primary key check (platform in ('youtube','instagram')),
  ciphertext text not null,
  label text not null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.social_connections enable row level security;
revoke all on public.social_connections from public, anon, authenticated;
grant select,insert,update,delete on public.social_connections to service_role;
