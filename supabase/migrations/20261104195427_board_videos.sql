create table if not exists public.board_videos (
  id bigint generated always as identity primary key,
  question text not null check (char_length(question) between 1 and 500),
  lesson jsonb not null,
  lang text not null default 'uz',
  model text,
  status text not null default 'new' check (status in ('new','recorded','published','skipped')),
  youtube_id text,
  instagram_id text,
  created_at timestamptz not null default now()
);
create index if not exists board_videos_status_idx on public.board_videos (status, created_at desc);
alter table public.board_videos enable row level security;
revoke all on public.board_videos from anon, authenticated;
insert into storage.buckets (id, name, public) values ('videos', 'videos', true) on conflict (id) do nothing;
