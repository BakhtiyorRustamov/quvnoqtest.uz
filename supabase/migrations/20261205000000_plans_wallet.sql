-- Plans (free / pro / pro_plus), a UZS wallet charged per 24h block, and
-- per-user usage quotas (lessons, mock tests, Mufassal requests).
--
-- `users.paid_until` keeps its meaning: end of the current funded (or granted)
-- block, so isPaid/isActive and the admin "extend" tools keep working.
-- Every money/quota mutation is a single SQL function so concurrent requests
-- cannot lose updates (same approach as grant_days / rate_limit_hit).

alter table users add column if not exists plan text not null default 'free';
alter table users add column if not exists balance bigint not null default 0;
alter table users add column if not exists auto_renew boolean not null default true;
alter table users add column if not exists next_plan text;
alter table users drop constraint if exists users_plan_check;
alter table users add constraint users_plan_check check (plan in ('free', 'pro', 'pro_plus'));
alter table users drop constraint if exists users_next_plan_check;
alter table users add constraint users_next_plan_check check (next_plan is null or next_plan in ('pro', 'pro_plus'));

alter table payments add column if not exists plan text;

create table if not exists wallet_ledger (
  id bigserial primary key,
  user_id uuid not null references users (id) on delete cascade,
  kind text not null check (kind in ('topup', 'charge', 'clawback', 'adjust')),
  amount bigint not null,            -- signed: + credit, - debit
  balance_after bigint not null,
  plan text,
  payment_id uuid references payments (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists wallet_ledger_user_idx on wallet_ledger (user_id, created_at desc);
-- a payment can be credited to the wallet only once
create unique index if not exists wallet_ledger_topup_payment_uniq
  on wallet_ledger (payment_id) where kind = 'topup' and payment_id is not null;
alter table wallet_ledger enable row level security;

create table if not exists usage_events (
  id bigserial primary key,
  user_id uuid not null references users (id) on delete cascade,
  kind text not null check (kind in ('lesson', 'test', 'detailed')),
  item_key text not null default '',
  day date not null,                 -- Asia/Tashkent calendar day
  created_at timestamptz not null default now()
);
create index if not exists usage_events_user_idx on usage_events (user_id, kind, created_at desc);
-- re-opening the same lesson on the same day is not a second lesson
create unique index if not exists usage_events_lesson_once
  on usage_events (user_id, item_key, day) where kind = 'lesson';
alter table usage_events enable row level security;

-- Existing paying users keep full access until the date they already paid for.
update users set plan = 'pro_plus' where paid_until is not null and paid_until > now() and plan = 'free';

-- Granting free days (admin "extend", promo codes) on a free account makes it Pro.
create or replace function grant_days(p_user uuid, p_days int)
returns timestamptz
language plpgsql
security invoker
set search_path = public
as $$
declare v_new timestamptz;
begin
  if p_days is null or p_days <= 0 or p_days > 3650 then
    raise exception 'invalid days';
  end if;

  update users
     set paid_until = greatest(coalesce(paid_until, now()), now())
                      + make_interval(days => p_days),
         plan = case when plan = 'free' then 'pro' else plan end
   where id = p_user
   returning paid_until into v_new;

  return v_new;
end;
$$;

-- Adds (or, for clawbacks, removes) money. Top-ups are idempotent per payment.
create or replace function wallet_credit(
  p_user uuid, p_amount bigint, p_kind text, p_payment uuid default null, p_note text default null
)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare v_bal bigint;
begin
  if p_amount is null or p_amount = 0 then raise exception 'invalid amount'; end if;
  if p_kind not in ('topup', 'clawback', 'adjust') then raise exception 'invalid kind'; end if;

  if p_kind = 'topup' and p_payment is not null
     and exists (select 1 from wallet_ledger where payment_id = p_payment and kind = 'topup') then
    select balance into v_bal from users where id = p_user;
    return v_bal;
  end if;

  update users set balance = balance + p_amount where id = p_user returning balance into v_bal;
  if v_bal is null then raise exception 'no such user'; end if;

  insert into wallet_ledger (user_id, kind, amount, balance_after, payment_id, note)
  values (p_user, p_kind, p_amount, v_bal, p_payment, p_note);

  -- a clawback that leaves the wallet negative also ends the current block
  if p_kind = 'clawback' and v_bal < 0 then
    update users set paid_until = least(coalesce(paid_until, now()), now()) where id = p_user;
  end if;

  return v_bal;
end;
$$;

-- Starts the next 24h block when the previous one has ended and the wallet can pay.
-- Prices are passed in from src/lib/plans.ts (single source of truth).
create or replace function wallet_settle(p_user uuid, p_price_pro int, p_price_plus int)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  u users%rowtype;
  v_price int;
  v_charged boolean := false;
begin
  select * into u from users where id = p_user for update;
  if not found then return null; end if;

  if u.plan <> 'free' and u.auto_renew and u.disabled_at is null
     and (u.paid_until is null or u.paid_until <= now()) then
    -- a plan change requested mid-block takes effect at renewal
    if u.next_plan is not null then
      update users set plan = u.next_plan, next_plan = null where id = p_user returning * into u;
    end if;
    v_price := case u.plan when 'pro' then p_price_pro else p_price_plus end;
    if u.balance >= v_price then
      update users
         set balance = balance - v_price, paid_until = now() + interval '24 hours'
       where id = p_user returning * into u;
      insert into wallet_ledger (user_id, kind, amount, balance_after, plan, note)
      values (p_user, 'charge', -v_price, u.balance, u.plan, '24h ' || u.plan);
      v_charged := true;
    end if;
  end if;

  return jsonb_build_object(
    'plan', u.plan, 'paid_until', u.paid_until, 'balance', u.balance, 'charged', v_charged
  );
end;
$$;

-- User picks a plan (or turns auto-renew off with 'free').
--   * no running block  -> the plan starts now (charged if the wallet covers it)
--   * a block is running -> it finishes as it is; the new plan starts at renewal
create or replace function wallet_set_plan(p_user uuid, p_plan text, p_price_pro int, p_price_plus int)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  u users%rowtype;
  v_active boolean;
begin
  if p_plan not in ('free', 'pro', 'pro_plus') then raise exception 'invalid plan'; end if;
  select * into u from users where id = p_user for update;
  if not found then return null; end if;

  if p_plan = 'free' then
    update users set auto_renew = false, next_plan = null where id = p_user;
  else
    v_active := u.paid_until is not null and u.paid_until > now();
    if v_active and u.plan <> 'free' then
      if p_plan = u.plan then
        update users set auto_renew = true, next_plan = null where id = p_user;
      else
        update users set auto_renew = true, next_plan = p_plan where id = p_user;
      end if;
    elsif v_active then
      -- running block without a plan (legacy/granted days): switch at renewal
      update users set auto_renew = true, next_plan = p_plan where id = p_user;
    else
      update users set plan = p_plan, auto_renew = true, next_plan = null where id = p_user;
    end if;
  end if;

  return wallet_settle(p_user, p_price_pro, p_price_plus);
end;
$$;

-- Atomically counts and records one quota event. `p_limit` null = unlimited.
-- Returns {allowed, used, oldest, event_id}; the caller works out the reset time.
create or replace function consume_quota(
  p_user uuid, p_kind text, p_key text, p_limit int, p_since timestamptz, p_day date
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_count int;
  v_oldest timestamptz;
  v_id bigint;
begin
  if p_kind not in ('lesson', 'test', 'detailed') then raise exception 'invalid kind'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_kind, 0));

  select count(*), min(created_at) into v_count, v_oldest
    from usage_events where user_id = p_user and kind = p_kind and created_at >= p_since;

  -- a lesson already opened today is free to open again
  if p_kind = 'lesson' and exists (
    select 1 from usage_events
     where user_id = p_user and kind = 'lesson' and item_key = coalesce(p_key, '') and day = p_day
  ) then
    return jsonb_build_object('allowed', true, 'used', v_count, 'oldest', v_oldest, 'event_id', null);
  end if;

  if p_limit is not null and v_count >= p_limit then
    return jsonb_build_object('allowed', false, 'used', v_count, 'oldest', v_oldest, 'event_id', null);
  end if;

  insert into usage_events (user_id, kind, item_key, day)
  values (p_user, p_kind, coalesce(p_key, ''), p_day)
  returning id into v_id;

  return jsonb_build_object(
    'allowed', true, 'used', v_count + 1, 'oldest', coalesce(v_oldest, now()), 'event_id', v_id
  );
end;
$$;

create or replace function refund_quota(p_event bigint)
returns void
language sql
security invoker
set search_path = public
as $$ delete from usage_events where id = p_event; $$;

revoke execute on function grant_days(uuid, int) from anon, authenticated;
revoke execute on function wallet_credit(uuid, bigint, text, uuid, text) from anon, authenticated;
revoke execute on function wallet_settle(uuid, int, int) from anon, authenticated;
revoke execute on function wallet_set_plan(uuid, text, int, int) from anon, authenticated;
revoke execute on function consume_quota(uuid, text, text, int, timestamptz, date) from anon, authenticated;
revoke execute on function refund_quota(bigint) from anon, authenticated;
