-- Jooop Stage 1 schema (Supabase free tier)
--
-- Two kinds of users:
--   * Respondents join through Telegram. Their verified phone number is their unique key and payout
--     address. They are NOT Supabase auth users: edge functions (service role) act for them after
--     validating Telegram data.
--   * Orderers (clients) sign in with Supabase Auth (email). RLS lets them see only their own data.
--
-- Orderers never get respondent identities. They read results through orderer_results(), which
-- returns a pseudonymous key, answers, quality score and only the demographics the respondent
-- consented to share (as bands, not exact values).
--
-- Money is a double-entry ledger. Every transaction's entries sum to zero (checked by a deferred
-- constraint trigger). Balance of an account = sum(amount). Convention: positive = Jooop owes this
-- account money (wallets, escrow, revenue); the 'external' account goes negative as cash enters.

-- gen_random_uuid() and sha256() are built into PostgreSQL 13+; no extension needed.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type gender_t as enum ('male', 'female', 'other', 'prefer_not');
create type kg_region as enum ('bishkek', 'osh_city', 'chui', 'osh', 'jalal_abad', 'issyk_kul', 'naryn', 'talas', 'batken', 'abroad');
create type mobile_operator as enum ('o', 'beeline', 'megacom', 'other');
create type account_status as enum ('active', 'suspended', 'banned', 'deleted');
create type verification_method as enum ('telegram_contact', 'sms_otp', 'manual');
create type consent_purpose as enum (
  'platform_terms',                  -- required to use Jooop at all
  'profile_targeting',               -- use age/gender/region/language/profession to match surveys
  'operator_bank_targeting',         -- also use mobile operator and bank for matching (separate opt-in)
  'share_demographics_with_orderer', -- orderer may see age band, gender, region next to answers
  'cross_border_transfer',           -- data stored outside Kyrgyzstan (Supabase regions are abroad)
  'marketing'
);
create type orderer_kind as enum ('ngo', 'agency', 'business', 'university', 'student', 'government', 'individual');
create type survey_status as enum ('draft', 'pending_moderation', 'changes_requested', 'approved', 'live', 'paused', 'closed', 'settled', 'cancelled');
create type payout_mode as enum ('fixed_per_valid', 'best_answers', 'random_draw');
create type response_status as enum ('in_progress', 'submitted', 'accepted', 'rejected', 'expired');
create type moderation_reviewer as enum ('ai', 'human');
create type moderation_verdict as enum ('approved', 'flagged', 'rejected');
create type ledger_account_kind as enum ('external', 'survey_escrow', 'respondent_wallet', 'payout_clearing', 'orderer_credit', 'platform_revenue');
create type deposit_status as enum ('pending', 'confirmed', 'cancelled', 'refunded');
create type payout_provider as enum ('mbank', 'odengi', 'optima', 'bakai', 'other');
create type payout_status as enum ('requested', 'processing', 'paid', 'failed', 'cancelled');
create type addon_kind as enum ('analysis_report', 'data_audit', 'census_weighting', 'translation', 'questionnaire_design');
create type addon_status as enum ('requested', 'quoted', 'paid', 'in_progress', 'delivered', 'cancelled');

-- ---------------------------------------------------------------------------
-- Respondents
-- ---------------------------------------------------------------------------
create table respondents (
  id                  uuid primary key default gen_random_uuid(),
  phone_e164          text unique check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'), -- null only after deletion
  phone_verified_at   timestamptz,
  verification_method verification_method,
  telegram_user_id    bigint unique,
  telegram_username   text,
  ui_language         text not null default 'ru' check (ui_language in ('ky', 'ru', 'en')),
  status              account_status not null default 'active',
  trust_score         smallint not null default 50 check (trust_score between 0 and 100),
  tier                text not null default 'bronze' check (tier in ('bronze', 'silver', 'gold')),
  referred_by         uuid references respondents (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (status = 'deleted' or phone_e164 is not null)
);
comment on table respondents is 'One row per verified phone number. Phone = unique key + payout address. Never exposed to orderers.';

create table respondent_profiles (
  respondent_id   uuid primary key references respondents (id) on delete cascade,
  birth_year      smallint check (birth_year between 1920 and 2015),
  gender          gender_t,
  region          kg_region,
  district        text,
  languages       text[] not null default '{}' check (languages <@ array['ky', 'ru', 'uz', 'en']::text[]),
  occupation      text,          -- free list for now, e.g. 'teacher', 'student', 'it', 'medical'
  education       text,
  income_band     text,
  mobile_operator mobile_operator,
  banks           text[] not null default '{}', -- e.g. {'mbank','optima'}
  interests       text[] not null default '{}',
  completed_at    timestamptz,   -- set when the onboarding questions are all answered
  updated_at      timestamptz not null default now()
);

-- Append-only consent log: latest row per (respondent, purpose) wins. Keeps proof required by the Digital Code.
create table consents (
  id            bigint generated always as identity primary key,
  respondent_id uuid not null references respondents (id) on delete cascade,
  purpose       consent_purpose not null,
  granted       boolean not null,
  text_version  text not null,             -- version of the consent text shown
  channel       text not null default 'telegram',
  evidence      jsonb not null default '{}', -- e.g. telegram message id, ip/user agent for web
  created_at    timestamptz not null default now()
);
create index consents_lookup on consents (respondent_id, purpose, created_at desc);

-- Signals used to catch one person with many SIMs / accounts. Store hashes, not raw values.
create table fraud_signals (
  id            bigint generated always as identity primary key,
  respondent_id uuid not null references respondents (id) on delete cascade,
  kind          text not null,  -- 'device_hash', 'ip_hash', 'tg_language', 'referral_ring', ...
  value_hash    text not null,
  created_at    timestamptz not null default now()
);
create index fraud_signals_value on fraud_signals (kind, value_hash);

-- ---------------------------------------------------------------------------
-- Orderers (clients)
-- ---------------------------------------------------------------------------
create table orderers (
  id           uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  org_name     text not null,
  kind         orderer_kind not null default 'business',
  contact_name text,
  contact_email text,
  verified     boolean not null default false,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Surveys (own engine: questions stored as JSON)
-- ---------------------------------------------------------------------------
-- questions format (see docs/survey-format.md):
--   [{"id":"q1","type":"single|multi|text|scale|number","text":"...","text_ky":"...",
--     "options":[{"id":"a","text":"..."}],"required":true,"min":1,"max":5,
--     "attention_check":{"expected":"b"}}]
-- targeting / quota filters (same format):
--   {"age_min":18,"age_max":45,"genders":["female"],"regions":["bishkek","chui"],
--    "languages":["ky"],"occupations":["teacher"],"operators":["megacom"],"banks":["mbank"]}
-- quotas: [{"name":"women 18-45","filter":{...},"target":200}]
create table surveys (
  id                       uuid primary key default gen_random_uuid(),
  orderer_id               uuid not null references orderers (id),
  title                    text not null,
  description              text,
  language                 text not null default 'ru' check (language in ('ky', 'ru', 'en', 'ky+ru')),
  est_minutes              smallint not null check (est_minutes between 1 and 90),
  questions                jsonb not null default '[]' check (jsonb_typeof(questions) = 'array'),
  targeting                jsonb not null default '{}' check (jsonb_typeof(targeting) = 'object'),
  quotas                   jsonb not null default '[]' check (jsonb_typeof(quotas) = 'array'),
  target_completes         int not null check (target_completes > 0),
  price_per_complete_som   numeric(12, 2) not null check (price_per_complete_som > 0),  -- what orderer pays
  reward_per_complete_som  numeric(12, 2) not null check (reward_per_complete_som > 0), -- respondent pool share
  replacement_buffer_pct   numeric(5, 2) not null default 15,
  payout_mode              payout_mode not null default 'fixed_per_valid',
  -- best_answers: {"base_share":0.7,"top_fraction":0.1}; random_draw: {"base_share":0.5,"winner_every":20}
  payout_config            jsonb not null default '{}',
  auto_accept              boolean not null default true, -- accept responses with no quality flags immediately
  status                   survey_status not null default 'draft',
  google_form_url          text,  -- optional: imported/linked form (nice-to-have, not used by the engine)
  starts_at                timestamptz,
  ends_at                  timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  check (reward_per_complete_som < price_per_complete_som)
);
create index surveys_status on surveys (status);

-- True when the survey filters on operator or bank: only respondents with that opt-in may match.
create or replace function survey_uses_sensitive_targeting(s surveys) returns boolean
language sql immutable as $$
  select (s.targeting ? 'operators') or (s.targeting ? 'banks')
      or exists (select 1 from jsonb_array_elements(s.quotas) q
                 where (q->'filter') ? 'operators' or (q->'filter') ? 'banks');
$$;

create table moderation_reviews (
  id         bigint generated always as identity primary key,
  survey_id  uuid not null references surveys (id) on delete cascade,
  reviewer   moderation_reviewer not null,
  model      text,              -- which AI model / rule set, or the human reviewer's name
  verdict    moderation_verdict not null,
  flags      jsonb not null default '[]', -- [{"question_id":"q7","kind":"personal_identifier","note":"..."}]
  notes      text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Responses
-- ---------------------------------------------------------------------------
create table responses (
  id               uuid primary key default gen_random_uuid(),
  survey_id        uuid not null references surveys (id),
  respondent_id    uuid not null references respondents (id),
  status           response_status not null default 'in_progress',
  answers          jsonb not null default '{}',
  quota_name       text,          -- quota cell this response counts toward
  started_at       timestamptz not null default now(),
  submitted_at     timestamptz,
  duration_seconds int,
  quality_score    numeric(4, 3) check (quality_score between 0 and 1),
  quality_flags    jsonb not null default '[]', -- ["too_fast","failed_attention_check","straight_lining"]
  orderer_rating   smallint check (orderer_rating between 1 and 5), -- used by best_answers mode
  reject_reason    text,
  reviewed_at      timestamptz,
  bonus_awarded    boolean not null default false,
  unique (survey_id, respondent_id)
);
create index responses_survey_status on responses (survey_id, status);

-- ---------------------------------------------------------------------------
-- Ledger (escrow, wallets, payouts)
-- ---------------------------------------------------------------------------
create table ledger_accounts (
  id            uuid primary key default gen_random_uuid(),
  kind          ledger_account_kind not null,
  respondent_id uuid references respondents (id),
  survey_id     uuid references surveys (id),
  orderer_id    uuid references orderers (id),
  created_at    timestamptz not null default now(),
  check (
    (kind = 'respondent_wallet' and respondent_id is not null and survey_id is null and orderer_id is null) or
    (kind = 'survey_escrow'     and survey_id is not null and respondent_id is null and orderer_id is null) or
    (kind = 'orderer_credit'    and orderer_id is not null and respondent_id is null and survey_id is null) or
    (kind in ('external', 'payout_clearing', 'platform_revenue') and respondent_id is null and survey_id is null and orderer_id is null)
  )
);
create unique index ledger_one_wallet  on ledger_accounts (respondent_id) where kind = 'respondent_wallet';
create unique index ledger_one_escrow  on ledger_accounts (survey_id)     where kind = 'survey_escrow';
create unique index ledger_one_credit  on ledger_accounts (orderer_id)    where kind = 'orderer_credit';
create unique index ledger_one_system  on ledger_accounts (kind) where kind in ('external', 'payout_clearing', 'platform_revenue');

create table ledger_transactions (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null, -- 'deposit','accept_reward','platform_fee','bonus','refund','payout_request','payout_paid','payout_failed'
  survey_id   uuid references surveys (id),
  response_id uuid references responses (id),
  memo        text,
  created_at  timestamptz not null default now()
);

create table ledger_entries (
  id         bigint generated always as identity primary key,
  txn_id     uuid not null references ledger_transactions (id),
  account_id uuid not null references ledger_accounts (id),
  amount     numeric(14, 2) not null check (amount <> 0),
  created_at timestamptz not null default now()
);
create index ledger_entries_account on ledger_entries (account_id);
create index ledger_entries_txn on ledger_entries (txn_id);

create or replace function ledger_check_balanced() returns trigger
language plpgsql as $$
declare s numeric;
begin
  select coalesce(sum(amount), 0) into s from ledger_entries where txn_id = new.txn_id;
  if s <> 0 then
    raise exception 'ledger transaction % is unbalanced (sum %)', new.txn_id, s;
  end if;
  return null;
end $$;
create constraint trigger ledger_entries_balanced
  after insert or update on ledger_entries
  deferrable initially deferred
  for each row execute function ledger_check_balanced();

-- Ledger is append-only.
create or replace function ledger_no_change() returns trigger language plpgsql as $$
begin raise exception 'ledger rows are append-only; post a reversing transaction instead'; end $$;
create trigger ledger_entries_append_only before update or delete on ledger_entries
  for each row execute function ledger_no_change();

create view account_balances with (security_invoker = true) as
  select a.id as account_id, a.kind, a.respondent_id, a.survey_id, a.orderer_id,
         coalesce(sum(e.amount), 0)::numeric(14, 2) as balance
  from ledger_accounts a left join ledger_entries e on e.account_id = a.id
  group by a.id;

create table escrow_deposits (
  id           uuid primary key default gen_random_uuid(),
  survey_id    uuid not null references surveys (id),
  orderer_id   uuid not null references orderers (id),
  amount_som   numeric(14, 2) not null check (amount_som > 0),
  method       text not null default 'bank_transfer', -- 'bank_transfer','invoice','mbank_business','cash'
  external_ref text,
  status       deposit_status not null default 'pending',
  confirmed_at timestamptz,
  created_at   timestamptz not null default now()
);

create table payout_requests (
  id               uuid primary key default gen_random_uuid(),
  respondent_id    uuid not null references respondents (id),
  amount_som       numeric(14, 2) not null check (amount_som > 0),
  destination_phone text not null, -- copied from respondents.phone_e164 at request time
  provider         payout_provider not null default 'mbank',
  status           payout_status not null default 'requested',
  external_ref     text,
  failure_reason   text,
  created_at       timestamptz not null default now(),
  processed_at     timestamptz
);
create index payout_requests_status on payout_requests (status, created_at);

-- Paid extras on top of responses (analysis, audit, weighting...). Stub: priced manually for now.
create table addon_orders (
  id              uuid primary key default gen_random_uuid(),
  survey_id       uuid not null references surveys (id),
  orderer_id      uuid not null references orderers (id),
  kind            addon_kind not null,
  notes           text,
  price_som       numeric(14, 2),
  status          addon_status not null default 'requested',
  deliverable_url text,
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger respondents_touch before update on respondents for each row execute function touch_updated_at();
create trigger profiles_touch before update on respondent_profiles for each row execute function touch_updated_at();
create trigger surveys_touch before update on surveys for each row execute function touch_updated_at();

create or replace function has_consent(p_respondent uuid, p_purpose consent_purpose) returns boolean
language sql stable as $$
  select coalesce((select granted from consents
                   where respondent_id = p_respondent and purpose = p_purpose
                   order by created_at desc, id desc limit 1), false);
$$;

create or replace function age_band(p_birth_year smallint) returns text
language sql stable as $$
  select case
    when p_birth_year is null then null
    when extract(year from now())::int - p_birth_year < 18 then 'under 18'
    when extract(year from now())::int - p_birth_year < 25 then '18-24'
    when extract(year from now())::int - p_birth_year < 35 then '25-34'
    when extract(year from now())::int - p_birth_year < 45 then '35-44'
    when extract(year from now())::int - p_birth_year < 55 then '45-54'
    else '55+' end;
$$;

-- Does a profile pass a filter object? Operator/bank keys are only honoured with that opt-in.
create or replace function profile_matches(p respondent_profiles, f jsonb, p_sensitive_ok boolean) returns boolean
language plpgsql stable as $$
declare age int;
begin
  if f is null or f = '{}'::jsonb then return true; end if;
  age := case when p.birth_year is null then null else extract(year from now())::int - p.birth_year end;
  if f ? 'age_min' and (age is null or age < (f->>'age_min')::int) then return false; end if;
  if f ? 'age_max' and (age is null or age > (f->>'age_max')::int) then return false; end if;
  if f ? 'genders' and (p.gender is null or not (p.gender::text in (select jsonb_array_elements_text(f->'genders')))) then return false; end if;
  if f ? 'regions' and (p.region is null or not (p.region::text in (select jsonb_array_elements_text(f->'regions')))) then return false; end if;
  if f ? 'languages' and not (p.languages && array(select jsonb_array_elements_text(f->'languages'))) then return false; end if;
  if f ? 'occupations' and (p.occupation is null or not (p.occupation in (select jsonb_array_elements_text(f->'occupations')))) then return false; end if;
  if f ? 'operators' then
    if not p_sensitive_ok or p.mobile_operator is null
       or not (p.mobile_operator::text in (select jsonb_array_elements_text(f->'operators'))) then return false; end if;
  end if;
  if f ? 'banks' then
    if not p_sensitive_ok or not (p.banks && array(select jsonb_array_elements_text(f->'banks'))) then return false; end if;
  end if;
  return true;
end $$;

-- Counted toward the target: submitted + accepted (in-progress ones don't block others).
create or replace function survey_filled(p_survey uuid, p_quota text default null) returns int
language sql stable as $$
  select count(*)::int from responses
  where survey_id = p_survey and status in ('submitted', 'accepted')
    and (p_quota is null or quota_name = p_quota);
$$;

-- Which quota cell would this respondent fill? NULL = not eligible. '' = survey has no quotas.
create or replace function eligible_quota(p_respondent uuid, p_survey uuid) returns text
language plpgsql stable as $$
declare
  s surveys; p respondent_profiles; r respondents; sens boolean; q jsonb;
begin
  select * into s from surveys where id = p_survey;
  select * into r from respondents where id = p_respondent;
  select * into p from respondent_profiles where respondent_id = p_respondent;
  if s.id is null or r.id is null or p.respondent_id is null then return null; end if;
  if s.status <> 'live' or r.status <> 'active' or r.phone_verified_at is null then return null; end if;
  if s.ends_at is not null and s.ends_at < now() then return null; end if;
  if not has_consent(p_respondent, 'platform_terms') or not has_consent(p_respondent, 'profile_targeting') then return null; end if;
  if exists (select 1 from responses where survey_id = p_survey and respondent_id = p_respondent) then return null; end if;
  if survey_filled(p_survey) >= s.target_completes then return null; end if;
  sens := has_consent(p_respondent, 'operator_bank_targeting');
  if not profile_matches(p, s.targeting, sens) then return null; end if;
  if jsonb_array_length(s.quotas) = 0 then return ''; end if;
  for q in select * from jsonb_array_elements(s.quotas) loop
    if profile_matches(p, q->'filter', sens)
       and survey_filled(p_survey, q->>'name') < (q->>'target')::int then
      return q->>'name';
    end if;
  end loop;
  return null;
end $$;

-- Public cards: what anyone can see on the website (no orderer identity, no filters detail).
create or replace function list_open_surveys()
returns table (id uuid, title text, description text, language text, est_minutes smallint,
               reward_som numeric, spots_left int, audience text, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.id, s.title, s.description, s.language, s.est_minutes,
         round(s.reward_per_complete_som * case when s.payout_mode = 'fixed_per_valid' then 1
               else coalesce((s.payout_config->>'base_share')::numeric, 0.6) end, 0),
         greatest(s.target_completes - survey_filled(s.id), 0),
         concat_ws(' · ',
           case when s.targeting ? 'age_min' or s.targeting ? 'age_max'
                then concat('age ', coalesce(s.targeting->>'age_min', '18'), '–', coalesce(s.targeting->>'age_max', '+')) end,
           case when s.targeting ? 'regions' then (select string_agg(initcap(replace(x, '_', '-')), ', ') from jsonb_array_elements_text(s.targeting->'regions') x) end,
           case when s.targeting ? 'genders' then (select string_agg(x, ', ') from jsonb_array_elements_text(s.targeting->'genders') x) end),
         s.ends_at
  from surveys s
  where s.status = 'live' and (s.ends_at is null or s.ends_at > now())
  order by s.created_at desc;
$$;

-- Surveys a given respondent can take now (called by edge functions with the service role).
create or replace function matched_surveys(p_respondent uuid)
returns table (id uuid, title text, est_minutes smallint, reward_som numeric, spots_left int, quota_name text)
language sql stable security definer set search_path = public as $$
  select c.id, c.title, c.est_minutes, c.reward_som, c.spots_left, q.quota
  from list_open_surveys() c
  cross join lateral (select eligible_quota(p_respondent, c.id) as quota) q
  where q.quota is not null;
$$;

-- ---------------------------------------------------------------------------
-- Ledger helpers
-- ---------------------------------------------------------------------------
create or replace function ledger_account(p_kind ledger_account_kind, p_owner uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare aid uuid;
begin
  select id into aid from ledger_accounts where kind = p_kind and
    case p_kind
      when 'respondent_wallet' then respondent_id = p_owner
      when 'survey_escrow' then survey_id = p_owner
      when 'orderer_credit' then orderer_id = p_owner
      else true end;
  if aid is null then
    insert into ledger_accounts (kind, respondent_id, survey_id, orderer_id) values (
      p_kind,
      case when p_kind = 'respondent_wallet' then p_owner end,
      case when p_kind = 'survey_escrow' then p_owner end,
      case when p_kind = 'orderer_credit' then p_owner end)
    returning id into aid;
  end if;
  return aid;
end $$;

create or replace function account_balance(p_account uuid) returns numeric
language sql stable as $$ select coalesce(sum(amount), 0) from ledger_entries where account_id = p_account $$;

-- Move p_amount from one account to another as one balanced transaction.
create or replace function ledger_move(p_kind text, p_from uuid, p_to uuid, p_amount numeric,
                                       p_survey uuid default null, p_response uuid default null, p_memo text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if p_amount <= 0 then raise exception 'amount must be positive'; end if;
  insert into ledger_transactions (kind, survey_id, response_id, memo) values (p_kind, p_survey, p_response, p_memo) returning id into t;
  insert into ledger_entries (txn_id, account_id, amount) values (t, p_from, -p_amount), (t, p_to, p_amount);
  return t;
end $$;

-- Amount an orderer must have in escrow before a survey can go live.
create or replace function survey_required_escrow(p_survey uuid) returns numeric
language sql stable as $$
  select round(target_completes * price_per_complete_som
               + target_completes * reward_per_complete_som * replacement_buffer_pct / 100, 2)
  from surveys where id = p_survey;
$$;

-- ---------------------------------------------------------------------------
-- Workflow functions
-- ---------------------------------------------------------------------------

-- Admin confirms that the orderer's bank transfer arrived (service role only).
create or replace function confirm_deposit(p_deposit uuid, p_external_ref text default null) returns void
language plpgsql security definer set search_path = public as $$
declare d escrow_deposits;
begin
  select * into d from escrow_deposits where id = p_deposit for update;
  if d.status <> 'pending' then raise exception 'deposit is %', d.status; end if;
  perform ledger_move('deposit', ledger_account('external'), ledger_account('survey_escrow', d.survey_id),
                      d.amount_som, d.survey_id, null, coalesce(p_external_ref, d.external_ref));
  update escrow_deposits set status = 'confirmed', confirmed_at = now(), external_ref = coalesce(p_external_ref, external_ref)
  where id = p_deposit;
end $$;

-- Orderer (owner) submits a draft for moderation. The moderate-survey edge function then reviews it.
create or replace function submit_for_moderation(p_survey uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update surveys s set status = 'pending_moderation'
  where s.id = p_survey and s.status in ('draft', 'changes_requested')
    and (auth.role() = 'service_role' or s.orderer_id in (select o.id from orderers o where o.auth_user_id = auth.uid()));
  if not found then raise exception 'survey not found, not yours, or not in draft'; end if;
end $$;

-- Records a moderation result and moves the survey on. Service role only (AI or human reviewer).
create or replace function record_moderation(p_survey uuid, p_reviewer moderation_reviewer, p_model text,
                                             p_verdict moderation_verdict, p_flags jsonb, p_notes text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into moderation_reviews (survey_id, reviewer, model, verdict, flags, notes)
  values (p_survey, p_reviewer, p_model, p_verdict, coalesce(p_flags, '[]'), p_notes);
  update surveys set status = case p_verdict
      when 'approved' then 'approved'::survey_status
      when 'rejected' then 'changes_requested'::survey_status
      else 'pending_moderation'::survey_status end   -- flagged by AI: waits for a human
  where id = p_survey;
end $$;

-- Goes live only when approved and fully funded.
create or replace function launch_survey(p_survey uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s surveys; bal numeric; need numeric;
begin
  select * into s from surveys where id = p_survey for update;
  if s.id is null then raise exception 'survey not found'; end if;
  if not (auth.role() = 'service_role' or s.orderer_id in (select o.id from orderers o where o.auth_user_id = auth.uid())) then
    raise exception 'not your survey';
  end if;
  if s.status not in ('approved', 'paused') then raise exception 'survey must be approved first (status %)', s.status; end if;
  bal := account_balance(ledger_account('survey_escrow', p_survey));
  need := survey_required_escrow(p_survey);
  if bal < need then raise exception 'escrow has % som, needs % som', bal, need; end if;
  update surveys set status = 'live', starts_at = coalesce(starts_at, now()) where id = p_survey;
end $$;

-- Respondent starts a survey (service role, on behalf of a Telegram-verified respondent).
create or replace function start_response(p_respondent uuid, p_survey uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare q text; rid uuid;
begin
  perform 1 from surveys where id = p_survey for update; -- serialize quota checks per survey
  q := eligible_quota(p_respondent, p_survey);
  if q is null then raise exception 'not eligible for this survey'; end if;
  insert into responses (survey_id, respondent_id, quota_name) values (p_survey, p_respondent, nullif(q, ''))
  returning id into rid;
  return rid;
end $$;

-- Pays the base reward + platform fee out of escrow for one accepted response.
create or replace function pay_accepted(p_response uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r responses; s surveys; base numeric; fee numeric; esc uuid;
begin
  select * into r from responses where id = p_response;
  select * into s from surveys where id = r.survey_id;
  base := round(s.reward_per_complete_som * case when s.payout_mode = 'fixed_per_valid' then 1
          else coalesce((s.payout_config->>'base_share')::numeric, case when s.payout_mode = 'best_answers' then 0.7 else 0.5 end) end, 2);
  fee := s.price_per_complete_som - s.reward_per_complete_som;
  esc := ledger_account('survey_escrow', s.id);
  perform ledger_move('accept_reward', esc, ledger_account('respondent_wallet', r.respondent_id), base, s.id, r.id);
  perform ledger_move('platform_fee', esc, ledger_account('platform_revenue'), fee, s.id, r.id);
end $$;

-- Respondent submits answers. Runs basic quality checks; auto-accepts clean responses if the survey allows.
create or replace function submit_response(p_response uuid, p_answers jsonb) returns response_status
language plpgsql security definer set search_path = public as $$
declare
  r responses; s surveys; q jsonb; flags jsonb := '[]'; dur int; score numeric := 1;
  ans text; vals text[]; missing int := 0;
begin
  select * into r from responses where id = p_response for update;
  if r.id is null or r.status <> 'in_progress' then raise exception 'response not open'; end if;
  select * into s from surveys where id = r.survey_id;
  if s.status <> 'live' then raise exception 'survey is not live'; end if;
  dur := extract(epoch from now() - r.started_at)::int;

  for q in select * from jsonb_array_elements(s.questions) loop
    ans := p_answers->>(q->>'id');
    if coalesce((q->>'required')::boolean, true) and (ans is null or ans = '' or ans = '[]') then missing := missing + 1; end if;
    if q ? 'attention_check' and ans is distinct from (q->'attention_check'->>'expected') then
      flags := flags || '"failed_attention_check"'; score := score - 0.5;
    end if;
  end loop;
  if missing > 0 then raise exception '% required questions unanswered', missing; end if;

  if dur < s.est_minutes * 60 * 0.3 then flags := flags || '"too_fast"'; score := score - 0.4; end if;

  -- straight-lining: 4+ scale questions all with the same answer
  select array_agg(p_answers->>(x->>'id')) into vals
  from jsonb_array_elements(s.questions) x where x->>'type' = 'scale';
  if coalesce(array_length(vals, 1), 0) >= 4 and (select count(distinct v) from unnest(vals) v) = 1 then
    flags := flags || '"straight_lining"'; score := score - 0.3;
  end if;

  score := greatest(score, 0);
  update responses set answers = p_answers, submitted_at = now(), duration_seconds = dur,
         quality_flags = flags, quality_score = score, status = 'submitted'
  where id = p_response;

  if s.auto_accept and jsonb_array_length(flags) = 0 then
    update responses set status = 'accepted', reviewed_at = now() where id = p_response;
    perform pay_accepted(p_response);
    return 'accepted';
  end if;
  return 'submitted';
end $$;

-- Orderer or admin reviews a submitted response.
create or replace function review_response(p_response uuid, p_accept boolean, p_reason text default null, p_rating smallint default null)
returns void language plpgsql security definer set search_path = public as $$
declare r responses;
begin
  select * into r from responses where id = p_response for update;
  if r.status <> 'submitted' then raise exception 'response is %', r.status; end if;
  if not (auth.role() = 'service_role' or r.survey_id in
          (select s.id from surveys s join orderers o on o.id = s.orderer_id where o.auth_user_id = auth.uid())) then
    raise exception 'not your survey';
  end if;
  if p_accept then
    update responses set status = 'accepted', reviewed_at = now(), orderer_rating = p_rating where id = p_response;
    perform pay_accepted(p_response);
  else
    update responses set status = 'rejected', reviewed_at = now(), reject_reason = p_reason where id = p_response;
    -- rejected responses free their spot; the replacement is paid from the buffer
  end if;
end $$;

-- Orderer can rate accepted answers (used by best_answers mode before settlement).
create or replace function rate_response(p_response uuid, p_rating smallint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update responses r set orderer_rating = p_rating
  where r.id = p_response and r.status = 'accepted' and (auth.role() = 'service_role' or r.survey_id in
        (select s.id from surveys s join orderers o on o.id = s.orderer_id where o.auth_user_id = auth.uid()));
  if not found then raise exception 'response not found or not accepted'; end if;
end $$;

-- Close a survey: pay bonuses (best answers / random draw), then return what's left to the orderer's credit.
-- p_seed makes the random draw reproducible and auditable (publish the seed after the draw).
create or replace function settle_survey(p_survey uuid, p_seed text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s surveys; esc uuid; n_acc int; pool numeric; winners int; per numeric; leftover numeric; rec record; paid int := 0;
begin
  select * into s from surveys where id = p_survey for update;
  if s.status not in ('live', 'paused', 'closed') then raise exception 'survey is %', s.status; end if;
  update responses set status = 'expired' where survey_id = p_survey and status = 'in_progress';
  if exists (select 1 from responses where survey_id = p_survey and status = 'submitted') then
    raise exception 'review all submitted responses first';
  end if;
  esc := ledger_account('survey_escrow', p_survey);
  select count(*) into n_acc from responses where survey_id = p_survey and status = 'accepted';

  if s.payout_mode <> 'fixed_per_valid' and n_acc > 0 then
    pool := round(n_acc * s.reward_per_complete_som *
            (1 - coalesce((s.payout_config->>'base_share')::numeric, case when s.payout_mode = 'best_answers' then 0.7 else 0.5 end)), 2);
    if s.payout_mode = 'best_answers' then
      winners := greatest(1, round(n_acc * coalesce((s.payout_config->>'top_fraction')::numeric, 0.1)));
    else
      winners := greatest(1, round(n_acc / coalesce((s.payout_config->>'winner_every')::numeric, 20)));
    end if;
    per := floor(pool / winners * 100) / 100;
    for rec in
      select r.id, r.respondent_id from responses r
      where r.survey_id = p_survey and r.status = 'accepted'
      order by
        case when s.payout_mode = 'best_answers' then -coalesce(r.orderer_rating, 0) end,
        case when s.payout_mode = 'best_answers' then -coalesce(r.quality_score, 0) end,
        case when s.payout_mode = 'random_draw' then md5(coalesce(p_seed, s.id::text) || r.id::text) end,
        r.submitted_at
      limit winners
    loop
      perform ledger_move('bonus', esc, ledger_account('respondent_wallet', rec.respondent_id), per, p_survey, rec.id);
      update responses set bonus_awarded = true where id = rec.id;
      paid := paid + 1;
    end loop;
  end if;

  leftover := account_balance(esc);
  if leftover > 0 then
    perform ledger_move('refund', esc, ledger_account('orderer_credit', s.orderer_id), leftover, p_survey, null, 'unused escrow');
  end if;
  update surveys set status = 'settled' where id = p_survey;
  return jsonb_build_object('accepted', n_acc, 'bonus_winners', paid, 'bonus_each', per, 'refunded', leftover, 'seed', p_seed);
end $$;

-- Respondent asks to withdraw to the wallet linked to their phone.
create or replace function request_payout(p_respondent uuid, p_amount numeric, p_provider payout_provider default 'mbank')
returns uuid language plpgsql security definer set search_path = public as $$
declare w uuid; bal numeric; pid uuid; ph text; min_payout constant numeric := 50;
begin
  select phone_e164 into ph from respondents where id = p_respondent and status = 'active' for update;
  if ph is null then raise exception 'respondent not active'; end if;
  if p_amount < min_payout then raise exception 'minimum payout is % som', min_payout; end if;
  w := ledger_account('respondent_wallet', p_respondent);
  bal := account_balance(w);
  if bal < p_amount then raise exception 'balance % som is less than %', bal, p_amount; end if;
  insert into payout_requests (respondent_id, amount_som, destination_phone, provider)
  values (p_respondent, p_amount, ph, p_provider) returning id into pid;
  perform ledger_move('payout_request', w, ledger_account('payout_clearing'), p_amount, null, null, pid::text);
  return pid;
end $$;

-- Admin marks a payout as paid (money left Jooop's bank) or failed (money goes back to the wallet).
create or replace function mark_payout(p_payout uuid, p_paid boolean, p_ref text default null, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare p payout_requests;
begin
  select * into p from payout_requests where id = p_payout for update;
  if p.status not in ('requested', 'processing') then raise exception 'payout is %', p.status; end if;
  if p_paid then
    perform ledger_move('payout_paid', ledger_account('payout_clearing'), ledger_account('external'), p.amount_som, null, null, p_payout::text);
    update payout_requests set status = 'paid', external_ref = p_ref, processed_at = now() where id = p_payout;
  else
    perform ledger_move('payout_failed', ledger_account('payout_clearing'), ledger_account('respondent_wallet', p.respondent_id), p.amount_som, null, null, p_payout::text);
    update payout_requests set status = 'failed', failure_reason = p_reason, processed_at = now() where id = p_payout;
  end if;
end $$;

-- Respondent asks to delete their data (/delete in the bot). Removes everything that identifies them;
-- answers stay with the survey, unlinkable. Consent rows are kept as proof, plus a withdrawal record.
create or replace function delete_respondent(p_respondent uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into consents (respondent_id, purpose, granted, text_version, evidence)
  select p_respondent, p, false, 'deletion', '{"reason":"account deleted"}'::jsonb
  from unnest(enum_range(null::consent_purpose)) p;
  update responses set status = 'expired' where respondent_id = p_respondent and status = 'in_progress';
  update payout_requests set status = 'cancelled' where respondent_id = p_respondent and status = 'requested';
  delete from respondent_profiles where respondent_id = p_respondent;
  delete from fraud_signals where respondent_id = p_respondent;
  update respondents set phone_e164 = null, telegram_user_id = null, telegram_username = null,
         status = 'deleted', phone_verified_at = null where id = p_respondent;
end $$;

-- What the orderer gets: pseudonymous key, answers, quality, and demographics only with consent.
create or replace function orderer_results(p_survey uuid)
returns table (response_key text, status response_status, submitted_at timestamptz, quota_name text,
               age_band text, gender gender_t, region kg_region, quality_score numeric, quality_flags jsonb, answers jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (auth.role() = 'service_role' or p_survey in
          (select s.id from surveys s join orderers o on o.id = s.orderer_id where o.auth_user_id = auth.uid())) then
    raise exception 'not your survey';
  end if;
  return query
    select 'R-' || upper(substr(encode(sha256(convert_to(r.survey_id::text || r.respondent_id::text, 'UTF8')), 'hex'), 1, 8)),
           r.status, r.submitted_at, r.quota_name,
           case when c.ok then age_band(p.birth_year) end,
           case when c.ok then p.gender end,
           case when c.ok then p.region end,
           r.quality_score, r.quality_flags, r.answers
    from responses r
    join respondent_profiles p on p.respondent_id = r.respondent_id
    cross join lateral (select has_consent(r.respondent_id, 'share_demographics_with_orderer') as ok) c
    where r.survey_id = p_survey and r.status in ('submitted', 'accepted')
    order by r.submitted_at;
end $$;

-- Wallet summary for the bot.
create or replace function respondent_wallet_summary(p_respondent uuid)
returns table (balance numeric, pending_review numeric, paid_out numeric)
language sql stable security definer set search_path = public as $$
  select account_balance(ledger_account('respondent_wallet', p_respondent)),
         coalesce((select sum(s.reward_per_complete_som) from responses r join surveys s on s.id = r.survey_id
                   where r.respondent_id = p_respondent and r.status = 'submitted'), 0),
         coalesce((select sum(amount_som) from payout_requests where respondent_id = p_respondent and status = 'paid'), 0);
$$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table respondents          enable row level security;
alter table respondent_profiles  enable row level security;
alter table consents             enable row level security;
alter table fraud_signals        enable row level security;
alter table orderers             enable row level security;
alter table surveys              enable row level security;
alter table moderation_reviews   enable row level security;
alter table responses            enable row level security;
alter table ledger_accounts      enable row level security;
alter table ledger_transactions  enable row level security;
alter table ledger_entries       enable row level security;
alter table escrow_deposits      enable row level security;
alter table payout_requests      enable row level security;
alter table addon_orders         enable row level security;
-- Respondent tables, responses, ledger and payouts have NO policies: only the service role
-- (edge functions) can touch them. Orderers read results via orderer_results().

create or replace function my_orderer_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from orderers where auth_user_id = auth.uid();
$$;

create policy orderer_self_read   on orderers for select to authenticated using (auth_user_id = auth.uid());
create policy orderer_self_insert on orderers for insert to authenticated with check (auth_user_id = auth.uid() and verified = false);
create policy orderer_self_update on orderers for update to authenticated using (auth_user_id = auth.uid()) with check (auth_user_id = auth.uid());

create policy survey_owner_read   on surveys for select to authenticated using (orderer_id in (select my_orderer_ids()));
create policy survey_owner_insert on surveys for insert to authenticated with check (orderer_id in (select my_orderer_ids()) and status = 'draft');
create policy survey_owner_update on surveys for update to authenticated
  using (orderer_id in (select my_orderer_ids()) and status in ('draft', 'changes_requested'))
  with check (orderer_id in (select my_orderer_ids()) and status in ('draft', 'changes_requested'));

create policy moderation_owner_read on moderation_reviews for select to authenticated
  using (survey_id in (select id from surveys where orderer_id in (select my_orderer_ids())));

create policy deposit_owner_read   on escrow_deposits for select to authenticated using (orderer_id in (select my_orderer_ids()));
create policy deposit_owner_insert on escrow_deposits for insert to authenticated
  with check (orderer_id in (select my_orderer_ids()) and status = 'pending'
              and survey_id in (select id from surveys where orderer_id in (select my_orderer_ids())));

create policy addon_owner_read   on addon_orders for select to authenticated using (orderer_id in (select my_orderer_ids()));
create policy addon_owner_insert on addon_orders for insert to authenticated
  with check (orderer_id in (select my_orderer_ids()) and status = 'requested' and price_som is null
              and survey_id in (select id from surveys where orderer_id in (select my_orderer_ids())));

-- ---------------------------------------------------------------------------
-- Function privileges: deny by default, then open only what each role needs.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function list_open_surveys() to anon, authenticated;
grant execute on function my_orderer_ids() to authenticated;
grant execute on function submit_for_moderation(uuid) to authenticated;
grant execute on function launch_survey(uuid) to authenticated;
grant execute on function review_response(uuid, boolean, text, smallint) to authenticated;
grant execute on function rate_response(uuid, smallint) to authenticated;
grant execute on function orderer_results(uuid) to authenticated;
grant execute on function survey_required_escrow(uuid) to authenticated;
-- helpers used inside RLS policies / table defaults must stay callable
grant execute on function survey_uses_sensitive_targeting(surveys) to authenticated;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
revoke all on account_balances from anon, authenticated;
