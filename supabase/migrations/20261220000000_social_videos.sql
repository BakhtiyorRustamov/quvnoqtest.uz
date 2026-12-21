-- Separate from legacy board_videos. Never backfill raw student conversations.
create table if not exists public.social_videos (
  id uuid primary key default gen_random_uuid(),
  dedupe text not null unique,
  payload jsonb not null,
  state text not null default 'queued' check (state in ('queued','working','review','done')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  lease uuid,
  pending text,
  youtube_id text,
  instagram_id text,
  last_error text
);
alter table public.social_videos enable row level security;
revoke all on public.social_videos from public, anon, authenticated;
grant select,insert,update on public.social_videos to service_role;
create index if not exists social_videos_ready on public.social_videos(state, available_at);

create or replace function public.claim_social_video()
returns setof public.social_videos language plpgsql security invoker set search_path = public as $$
begin
  -- If a process stopped during a publish, reconcile it before attempting a second upload.
  update public.social_videos set state='review', lease=null, last_error='Interrupted upload. Check platform before requeue.'
    where state='working' and available_at <= now() and pending is not null;
  return query
    update public.social_videos set state='working', attempts=attempts+1,
      available_at=now()+interval '90 minutes', lease=gen_random_uuid()
    where id=(
      select id from public.social_videos
      where state in ('queued','working') and available_at <= now() and pending is null
      order by created_at for update skip locked limit 1
    ) returning *;
end;
$$;
revoke all on function public.claim_social_video() from public, anon, authenticated;
grant execute on function public.claim_social_video() to service_role;
insert into storage.buckets (id,name,public) values ('social-renders','social-renders',false) on conflict (id) do nothing;
