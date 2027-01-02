create table if not exists public.learning_counts(
 day date not null default (now() at time zone 'Asia/Tashkent')::date,
 event text not null, hits bigint not null default 1, primary key(day,event));
alter table public.learning_counts enable row level security;
revoke all on public.learning_counts from public,anon,authenticated;
grant select,insert,update on public.learning_counts to service_role;
create or replace function public.count_learning_event(label text) returns void
language sql security invoker set search_path='' as $$
 insert into public.learning_counts(event) values(label)
 on conflict(day,event) do update set hits=public.learning_counts.hits+1;
$$;
revoke all on function public.count_learning_event(text) from public,anon,authenticated;
grant execute on function public.count_learning_event(text) to service_role;
