-- Early-access waitlist and public live counters for the pitch page.
--
-- Privacy model:
--   * waitlist and site_visitors hold personal or behavioural data. RLS is on with NO policies, so the
--     anon key can neither read nor write them. The only way in is two SECURITY DEFINER functions with
--     validation and rate limits: join_waitlist() and track_visit(). The admin console reads the
--     waitlist through the admin-api edge function (service role).
--   * public_stats is one row of aggregate numbers. Anyone may read it, and it is in the Realtime
--     publication, so open pages get every change pushed to them without refreshing.
--   * IP addresses are never stored. Rate limits use md5(secret salt + day + ip), which changes every day.

create schema if not exists private;

-- Secret salt for IP hashes. Lives outside the API schema, so PostgREST never exposes it.
create table private.app_salt (
  id   smallint primary key default 1 check (id = 1),
  salt text not null default gen_random_uuid()::text
);
insert into private.app_salt default values;

create or replace function private.client_ip_hash() returns text
language plpgsql stable security definer set search_path = public, private as $$
declare h jsonb; ip text; s text;
begin
  begin h := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then h := null; end;
  ip := btrim(coalesce(h ->> 'cf-connecting-ip', h ->> 'x-real-ip', split_part(h ->> 'x-forwarded-for', ',', 1), ''));
  if ip = '' then return null; end if;
  select salt into s from private.app_salt where id = 1;
  return md5(s || ':' || current_date::text || ':' || ip);
end $$;

-- ---------------------------------------------------------------------------
-- Waitlist
-- ---------------------------------------------------------------------------
create table waitlist (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  full_name   text not null check (char_length(full_name) between 2 and 120),
  email       text check (email is null or (char_length(email) <= 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  phone_e164  text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  location    text check (char_length(location) <= 120),
  role        text not null check (role in ('respondent', 'orderer', 'both', 'partner', 'other')),
  occupation  text check (char_length(occupation) <= 120),
  comment     text check (char_length(comment) <= 2000),
  lang        text not null default 'ru' check (lang in ('ky', 'ru', 'en')),
  source      text check (char_length(source) <= 300),
  consent_at  timestamptz not null,
  ip_hash     text,
  status      text not null default 'new' check (status in ('new', 'contacted', 'onboarded', 'spam')),
  admin_notes text check (char_length(admin_notes) <= 2000),
  check (email is not null or phone_e164 is not null)
);
comment on table waitlist is 'Early-access sign-ups from jooop.me. Written only by join_waitlist(); read only by the admin console.';
create unique index waitlist_email_uq on waitlist (lower(email)) where email is not null;
create unique index waitlist_phone_uq on waitlist (phone_e164) where phone_e164 is not null;
create index waitlist_ip_recent on waitlist (ip_hash, created_at);
alter table waitlist enable row level security;

-- ---------------------------------------------------------------------------
-- Unique visitors: one row per browser (random id kept in the visitor's localStorage, no cookies)
-- ---------------------------------------------------------------------------
create table site_visitors (
  visitor_id uuid primary key,
  first_seen timestamptz not null default now(),
  ip_hash    text
);
create index site_visitors_ip_recent on site_visitors (ip_hash, first_seen);
alter table site_visitors enable row level security;

-- ---------------------------------------------------------------------------
-- Public aggregate counters (one row)
-- ---------------------------------------------------------------------------
create table public_stats (
  id                   smallint primary key default 1 check (id = 1),
  visitors             integer not null default 0,
  respondents          integer not null default 0,  -- verified respondents in the Telegram bot
  orderers             integer not null default 0,  -- orderer accounts created in the cabinet
  waitlist_respondents integer not null default 0,  -- waitlist: wants to earn (respondent or both)
  waitlist_orderers    integer not null default 0,  -- waitlist: wants to order surveys (orderer or both)
  waitlist_total       integer not null default 0,
  updated_at           timestamptz not null default now()
);
insert into public_stats default values;
alter table public_stats enable row level security;
create policy public_stats_read on public_stats for select to anon, authenticated using (true);

create or replace function private.refresh_public_stats() returns void
language plpgsql security definer set search_path = public, private as $$
begin
  update public_stats set
    respondents          = (select count(*) from respondents where status <> 'deleted' and phone_verified_at is not null),
    orderers             = (select count(*) from orderers where auth_user_id is not null),
    waitlist_respondents = (select count(*) from waitlist where status <> 'spam' and role in ('respondent', 'both')),
    waitlist_orderers    = (select count(*) from waitlist where status <> 'spam' and role in ('orderer', 'both')),
    waitlist_total       = (select count(*) from waitlist where status <> 'spam'),
    updated_at           = now()
  where id = 1;
end $$;

create or replace function private.on_counted_change() returns trigger
language plpgsql security definer set search_path = public, private as $$
begin perform private.refresh_public_stats(); return null; end $$;

create trigger public_stats_waitlist    after insert or update or delete on waitlist    for each statement execute function private.on_counted_change();
create trigger public_stats_respondents after insert or update or delete on respondents for each statement execute function private.on_counted_change();
create trigger public_stats_orderers    after insert or update or delete on orderers    for each statement execute function private.on_counted_change();

select private.refresh_public_stats();

-- Push changes to open pages (Supabase Realtime). Skipped where Realtime does not exist (local tests).
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public_stats;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Public entry points
-- ---------------------------------------------------------------------------

-- Counts a browser once. At most 20 new visitor ids per IP per day, so a script can't inflate the number.
create or replace function track_visit(p_visitor uuid) returns void
language plpgsql security definer set search_path = public, private as $$
declare v_ip text := private.client_ip_hash();
begin
  if p_visitor is null then return; end if;
  if v_ip is not null and (select count(*) from site_visitors where ip_hash = v_ip and first_seen > now() - interval '1 day') >= 20 then
    return;
  end if;
  insert into site_visitors (visitor_id, ip_hash) values (p_visitor, v_ip) on conflict do nothing;
  if found then
    update public_stats set visitors = visitors + 1, updated_at = now() where id = 1;
  end if;
end $$;

-- Early-access form. Errors come back as short codes the page translates:
-- bad_name, bad_email, bad_phone, need_contact, bad_role, need_consent, too_long, too_many.
-- Bots (honeypot filled, or submitted in under 2.5 s) get {"ok":true} and nothing is stored.
-- The same email or phone twice updates the earlier entry instead of adding a duplicate.
create or replace function join_waitlist(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, private as $$
declare
  v_name   text := btrim(regexp_replace(coalesce(p ->> 'full_name', ''), '\s+', ' ', 'g'));
  v_email  text := nullif(lower(btrim(coalesce(p ->> 'email', ''))), '');
  v_raw    text := btrim(coalesce(p ->> 'phone', ''));
  v_digits text := regexp_replace(coalesce(p ->> 'phone', ''), '\D', '', 'g');
  v_phone  text;
  v_role   text := coalesce(p ->> 'role', '');
  v_loc    text := nullif(btrim(coalesce(p ->> 'location', '')), '');
  v_occ    text := nullif(btrim(coalesce(p ->> 'occupation', '')), '');
  v_cmt    text := nullif(btrim(coalesce(p ->> 'comment', '')), '');
  v_lang   text := case when p ->> 'lang' in ('ky', 'ru', 'en') then p ->> 'lang' else 'ru' end;
  v_src    text := left(nullif(btrim(coalesce(p ->> 'source', '')), ''), 300);
  v_ms     int  := case when coalesce(p ->> 'elapsed_ms', '') ~ '^[0-9]{1,9}$' then (p ->> 'elapsed_ms')::int else 0 end;
  v_ip     text := private.client_ip_hash();
  v_id     uuid;
begin
  if coalesce(p ->> 'website', '') <> '' or v_ms < 2500 then
    return jsonb_build_object('ok', true);
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 120 then raise exception 'bad_name'; end if;
  if v_email is not null and (char_length(v_email) > 254 or v_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then
    raise exception 'bad_email';
  end if;
  -- Phone: accepts +996 555 123 456, 0555 123 456, 555123456, or any +country number.
  if v_digits = '' then v_phone := null;
  elsif v_raw like '+%' then v_phone := '+' || v_digits;
  elsif char_length(v_digits) = 9 then v_phone := '+996' || v_digits;
  elsif char_length(v_digits) = 10 and v_digits like '0%' then v_phone := '+996' || substr(v_digits, 2);
  else v_phone := '+' || v_digits;
  end if;
  if v_phone is not null and v_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'bad_phone'; end if;
  if v_email is null and v_phone is null then raise exception 'need_contact'; end if;
  if v_role not in ('respondent', 'orderer', 'both', 'partner', 'other') then raise exception 'bad_role'; end if;
  if coalesce(p ->> 'consent', '') <> 'true' then raise exception 'need_consent'; end if;
  if char_length(v_loc) > 120 or char_length(v_occ) > 120 or char_length(v_cmt) > 2000 then raise exception 'too_long'; end if;
  if v_ip is not null and (select count(*) from waitlist where ip_hash = v_ip and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'too_many';
  end if;

  select id into v_id from waitlist
   where (v_email is not null and lower(email) = v_email) or (v_phone is not null and phone_e164 = v_phone)
   order by created_at limit 1;

  begin
    if v_id is null then
      insert into waitlist (full_name, email, phone_e164, location, role, occupation, comment, lang, source, consent_at, ip_hash)
      values (v_name, v_email, v_phone, v_loc, v_role, v_occ, v_cmt, v_lang, v_src, now(), v_ip);
    else
      update waitlist set full_name = v_name, email = coalesce(v_email, email), phone_e164 = coalesce(v_phone, phone_e164),
             location = coalesce(v_loc, location), role = v_role, occupation = coalesce(v_occ, occupation),
             comment = coalesce(v_cmt, comment), lang = v_lang, consent_at = now(), updated_at = now(),
             status = case when status = 'spam' then 'new' else status end
       where id = v_id;
    end if;
  exception when unique_violation then
    null; -- the email belongs to one earlier entry and the phone to another: keep both as they are
  end;
  return jsonb_build_object('ok', true, 'again', v_id is not null);
end $$;

grant usage on schema private to service_role;
grant select on public_stats to anon, authenticated;
grant execute on function track_visit(uuid) to anon, authenticated;
grant execute on function join_waitlist(jsonb) to anon, authenticated;
