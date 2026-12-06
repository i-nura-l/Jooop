-- Survey invitations go through a queue instead of one long loop in the request that launched the survey.
--
-- Why: the old loop sent ~10 messages a second inside one edge function call. Supabase Free stops a call after
-- 150 s, so a launch reached about 1,400 people at most, and a crash part-way left no record of who got one.
--
-- How it works:
--   1. launch / "Re-invite" calls enqueue_survey_invites(): one row per matched respondent (never twice per survey).
--   2. pg_cron runs private.kick_invite_worker() every minute, and enqueue calls it right away. It POSTs (pg_net) to
--      the invite-worker edge function when there is work and no worker holds the lease.
--   3. invite-worker takes the lease (only one sender at a time, so Telegram's ~30 msg/s bot limit holds), claims
--      batches with claim_invites(), sends ~25 a second for ~50 s, records each result with finish_invites().
--   4. Rows a dead worker left in 'sending' are claimed again after 3 minutes (at-least-once delivery).
--
-- Works on plain PostgreSQL for tests: without pg_cron / pg_net the queue and functions still exist, only the
-- automatic kick is skipped.

create schema if not exists private;

create table if not exists private.invite_queue (
  id               bigint generated always as identity primary key,
  survey_id        uuid not null references surveys (id) on delete cascade,
  respondent_id    uuid not null references respondents (id) on delete cascade,
  telegram_user_id bigint not null,
  lang             text not null default 'ru',
  status           text not null default 'pending'
                   check (status in ('pending', 'sending', 'sent', 'failed', 'blocked', 'skipped')),
  attempts         int not null default 0,
  next_attempt_at  timestamptz not null default now(),
  claimed_at       timestamptz,
  sent_at          timestamptz,
  last_error       text,
  created_at       timestamptz not null default now(),
  unique (survey_id, respondent_id)
);
create index if not exists invite_queue_due on private.invite_queue (next_attempt_at) where status = 'pending';
create index if not exists invite_queue_stuck on private.invite_queue (claimed_at) where status = 'sending';
create index if not exists invite_queue_respondent on private.invite_queue (respondent_id);

-- Single row: where the worker lives, the shared secret cron sends it, and the one-sender lease.
create table if not exists private.invite_worker (
  id          int primary key default 1 check (id = 1),
  worker_url  text,
  secret      text not null default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  lease_owner uuid,
  lease_until timestamptz not null default '-infinity'
);
insert into private.invite_worker default values on conflict (id) do nothing;

-- Refuses API callers other than the service role. On Supabase the default privileges already keep anon and
-- authenticated from executing new functions; this check makes that hold on any Postgres too (plain Postgres
-- grants EXECUTE to PUBLIC by default). Direct database sessions (pg_cron, SQL editor) carry no JWT and pass.
create or replace function private.require_service_role() returns void
language plpgsql stable as $$
begin
  if coalesce(auth.role(), 'service_role') <> 'service_role' then
    raise exception 'service role only' using errcode = 'insufficient_privilege';
  end if;
end $$;

-- Fires the worker if there is due work and nobody is sending. Safe to call often.
create or replace function private.kick_invite_worker() returns boolean
language plpgsql security definer set search_path = public, private as $$
declare w private.invite_worker;
begin
  select * into w from private.invite_worker where id = 1;
  if w.worker_url is null or w.lease_until > now() then return false; end if;
  if not exists (select 1 from private.invite_queue q join surveys s on s.id = q.survey_id
                 where (q.status = 'pending' and q.next_attempt_at <= now() and s.status = 'live')
                    or (q.status = 'sending' and q.claimed_at < now() - interval '3 minutes')) then
    return false;
  end if;
  if to_regnamespace('net') is null then return false; end if;  -- pg_net not installed (local tests)
  execute 'select net.http_post(url := $1, body := ''{}''::jsonb, headers := $2, timeout_milliseconds := 5000)'
    using w.worker_url, jsonb_build_object('content-type', 'application/json', 'x-worker-secret', w.secret);
  return true;
end $$;

-- Queues an invitation for every matched respondent not invited to this survey yet, and puts earlier failures
-- back in line. Returns how many rows were queued. p_worker_url is the invite-worker function's URL.
create or replace function enqueue_survey_invites(p_survey uuid, p_worker_url text default null) returns int
language plpgsql security definer set search_path = public, private as $$
declare n int;
begin
  perform private.require_service_role();
  if p_worker_url is not null then
    update private.invite_worker set worker_url = p_worker_url where id = 1 and worker_url is distinct from p_worker_url;
  end if;
  with ins as (
    insert into private.invite_queue (survey_id, respondent_id, telegram_user_id, lang)
    select p_survey, l.respondent_id, l.telegram_user_id, coalesce(l.ui_language, 'ru')
    from survey_notify_list(p_survey) l
    on conflict (survey_id, respondent_id) do update
      set status = 'pending', attempts = 0, next_attempt_at = now(), last_error = null,
          telegram_user_id = excluded.telegram_user_id, lang = excluded.lang
      where private.invite_queue.status in ('failed', 'skipped')
    returning 1)
  select count(*) into n from ins;
  perform private.kick_invite_worker();
  return n;
end $$;

-- Checks the secret cron sends; the worker refuses every call without it.
create or replace function invite_worker_auth(p_secret text) returns boolean
language plpgsql stable security definer set search_path = public, private as $$
begin
  perform private.require_service_role();
  return coalesce(p_secret <> '' and p_secret = (select secret from private.invite_worker where id = 1), false);
end $$;

-- Takes (or renews) the one-sender lease. False when another worker holds it.
create or replace function invite_lease(p_owner uuid, p_seconds int) returns boolean
language plpgsql security definer set search_path = public, private as $$
begin
  perform private.require_service_role();
  update private.invite_worker set lease_owner = p_owner, lease_until = now() + make_interval(secs => p_seconds)
   where id = 1 and (lease_until <= now() or lease_owner = p_owner);
  return found;
end $$;

create or replace function invite_lease_release(p_owner uuid) returns void
language plpgsql security definer set search_path = public, private as $$
begin
  perform private.require_service_role();
  update private.invite_worker set lease_until = '-infinity' where id = 1 and lease_owner = p_owner;
end $$;

-- Claims up to p_limit due invitations for live surveys and returns what the message needs.
-- Rows for closed/cancelled surveys, and people who no longer qualify (answered, quota full), are skipped.
-- Paused surveys keep their rows waiting.
create or replace function claim_invites(p_limit int)
returns table (id bigint, survey_id uuid, telegram_user_id bigint, lang text, attempts int,
               title text, est_minutes smallint, reward_per_complete_som numeric, payout_mode text, payout_config jsonb)
language plpgsql security definer set search_path = public, private as $$
declare ids bigint[];
begin
  perform private.require_service_role();
  update private.invite_queue q set status = 'skipped', last_error = 'survey ' || s.status::text
    from surveys s
   where s.id = q.survey_id and q.status = 'pending' and s.status in ('closed', 'settled', 'cancelled');

  select array_agg(c.id) into ids from (
    select q.id from private.invite_queue q join surveys s on s.id = q.survey_id
     where s.status = 'live'
       and ((q.status = 'pending' and q.next_attempt_at <= now())
         or (q.status = 'sending' and q.claimed_at < now() - interval '3 minutes'))
     order by q.next_attempt_at, q.id
     limit greatest(p_limit, 0)
     for update of q skip locked) c;
  if ids is null then return; end if;

  update private.invite_queue q set status = 'skipped', last_error = 'no longer eligible'
   where q.id = any (ids) and eligible_quota(q.respondent_id, q.survey_id) is null;

  return query
    update private.invite_queue q set status = 'sending', claimed_at = now(), attempts = q.attempts + 1
      from surveys s
     where q.id = any (ids) and q.status <> 'skipped' and s.id = q.survey_id
    returning q.id, q.survey_id, q.telegram_user_id, q.lang, q.attempts,
              s.title, s.est_minutes, s.reward_per_complete_som, s.payout_mode::text, s.payout_config;
end $$;

-- Records send results: [{id, status: sent|retry|failed|blocked, error?, retry_after?}].
-- 'retry' goes back to pending after retry_after seconds (default: 30 s doubled per attempt, max 30 min);
-- after 6 attempts it becomes 'failed'. Only rows still in 'sending' change, so a late duplicate is harmless.
create or replace function finish_invites(p_results jsonb) returns int
language plpgsql security definer set search_path = public, private as $$
declare n int;
begin
  perform private.require_service_role();
  with r as (
    select (x->>'id')::bigint as id, x->>'status' as st, left(x->>'error', 300) as err,
           nullif(x->>'retry_after', '')::int as ra
    from jsonb_array_elements(coalesce(p_results, '[]'::jsonb)) x)
  update private.invite_queue q set
    status = case when r.st = 'sent' then 'sent'
                  when r.st = 'blocked' then 'blocked'
                  when r.st = 'retry' and q.attempts < 6 then 'pending'
                  else 'failed' end,
    sent_at = case when r.st = 'sent' then now() else q.sent_at end,
    last_error = case when r.st = 'sent' then null else r.err end,
    next_attempt_at = case when r.st = 'retry'
                           then now() + make_interval(secs => coalesce(r.ra, least(1800, 30 * power(2, q.attempts - 1))::int))
                           else q.next_attempt_at end
  from r
  where q.id = r.id and q.status = 'sending' and r.st in ('sent', 'retry', 'failed', 'blocked');
  get diagnostics n = row_count;
  return n;
end $$;

-- Per-survey progress for the admin console.
create or replace function invite_progress()
returns table (survey_id uuid, total int, pending int, sending int, sent int, failed int, blocked int, skipped int,
               last_sent_at timestamptz, next_attempt_at timestamptz)
language plpgsql stable security definer set search_path = public, private as $$
begin
  perform private.require_service_role();
  return query
  select q.survey_id, count(*)::int,
         count(*) filter (where q.status = 'pending')::int,
         count(*) filter (where q.status = 'sending')::int,
         count(*) filter (where q.status = 'sent')::int,
         count(*) filter (where q.status = 'failed')::int,
         count(*) filter (where q.status = 'blocked')::int,
         count(*) filter (where q.status = 'skipped')::int,
         max(q.sent_at), min(q.next_attempt_at) filter (where q.status = 'pending')
  from private.invite_queue q
  group by q.survey_id;
end $$;

grant usage on schema private to service_role;
grant all on private.invite_queue, private.invite_worker to service_role;
grant execute on function enqueue_survey_invites(uuid, text), invite_worker_auth(text), invite_lease(uuid, int),
  invite_lease_release(uuid), claim_invites(int), finish_invites(jsonb), invite_progress(),
  private.kick_invite_worker(), private.require_service_role() to service_role;

-- Every minute: start the worker if invitations are waiting. Needs pg_cron + pg_net (both on Supabase Free).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('jooop-invite-worker', '* * * * *', 'select private.kick_invite_worker()');
  end if;
end $$;
