-- Jooop: functions behind the orderer web cabinet (site/cabinet/) and the admin console (site/admin/).
-- Orderers call these with their Supabase Auth session; every function checks ownership itself.

-- Is this survey owned by the signed-in orderer (or is the caller the service role)?
create or replace function is_my_survey(p_survey uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.role() = 'service_role' or exists (
    select 1 from surveys s join orderers o on o.id = s.orderer_id
    where s.id = p_survey and o.auth_user_id = auth.uid());
$$;

-- Money already paid out of a survey's escrow (rewards, fees, bonuses).
create or replace function survey_spent(p_survey uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(e.amount), 0) from ledger_entries e join ledger_transactions t on t.id = e.txn_id
  where t.survey_id = p_survey and t.kind in ('accept_reward', 'platform_fee', 'bonus') and e.amount > 0;
$$;

-- What the escrow still lacks to cover the whole survey, counting what was already spent.
create or replace function survey_escrow_shortfall(p_survey uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select greatest(0, survey_required_escrow(p_survey) - survey_spent(p_survey)
                     - account_balance(ledger_account('survey_escrow', p_survey)));
$$;

-- Replaces the first version: a paused survey resumes as long as escrow covers what's left.
create or replace function launch_survey(p_survey uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s surveys; short numeric;
begin
  select * into s from surveys where id = p_survey for update;
  if s.id is null then raise exception 'survey not found'; end if;
  if not is_my_survey(p_survey) then raise exception 'not your survey'; end if;
  if s.status not in ('approved', 'paused') then raise exception 'survey must be approved first (status %)', s.status; end if;
  short := survey_escrow_shortfall(p_survey);
  if short > 0 then raise exception 'escrow is short by % som', short; end if;
  update surveys set status = 'live', starts_at = coalesce(starts_at, now()) where id = p_survey;
end $$;

-- Per-survey progress and money for the cabinet dashboard.
create or replace function orderer_survey_stats()
returns table (survey_id uuid, in_progress int, submitted int, accepted int, rejected int,
               escrow_balance numeric, required_escrow numeric, pending_deposits numeric, spent numeric, shortfall numeric)
language sql stable security definer set search_path = public as $$
  select s.id,
         (select count(*)::int from responses r where r.survey_id = s.id and r.status = 'in_progress'),
         (select count(*)::int from responses r where r.survey_id = s.id and r.status = 'submitted'),
         (select count(*)::int from responses r where r.survey_id = s.id and r.status = 'accepted'),
         (select count(*)::int from responses r where r.survey_id = s.id and r.status = 'rejected'),
         account_balance(ledger_account('survey_escrow', s.id)),
         survey_required_escrow(s.id),
         coalesce((select sum(d.amount_som) from escrow_deposits d where d.survey_id = s.id and d.status = 'pending'), 0),
         survey_spent(s.id),
         survey_escrow_shortfall(s.id)
  from surveys s
  where s.orderer_id in (select o.id from orderers o where o.auth_user_id = auth.uid())
     or auth.role() = 'service_role';
$$;

-- How many verified respondents match a targeting filter. Rounded down to tens and hidden below 10,
-- so an orderer can't narrow filters until they single out one person.
create or replace function estimate_audience(p_targeting jsonb) returns int
language plpgsql stable security definer set search_path = public as $$
declare n int;
begin
  if auth.role() <> 'service_role' and not exists (select 1 from orderers where auth_user_id = auth.uid()) then
    raise exception 'orderers only';
  end if;
  select count(*) into n
  from respondents r join respondent_profiles p on p.respondent_id = r.id
  where r.status = 'active' and r.phone_verified_at is not null and p.completed_at is not null
    and has_consent(r.id, 'platform_terms') and has_consent(r.id, 'profile_targeting')
    and profile_matches(p, coalesce(p_targeting, '{}'), has_consent(r.id, 'operator_bank_targeting'));
  return case when n < 10 then 0 else (n / 10) * 10 end;
end $$;

-- Money returned to the orderer from settled surveys, available to fund the next one.
create or replace function orderer_credit_balance() returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(account_balance(ledger_account('orderer_credit', o.id))), 0)
  from orderers o where o.auth_user_id = auth.uid();
$$;

-- Fund a survey's escrow from the orderer's credit (up to what the survey still needs).
create or replace function fund_from_credit(p_survey uuid) returns numeric
language plpgsql security definer set search_path = public as $$
declare s surveys; credit uuid; have numeric; amt numeric;
begin
  if not is_my_survey(p_survey) then raise exception 'not your survey'; end if;
  select * into s from surveys where id = p_survey for update;
  if s.status not in ('draft', 'pending_moderation', 'changes_requested', 'approved', 'paused') then
    raise exception 'survey is %', s.status;
  end if;
  credit := ledger_account('orderer_credit', s.orderer_id);
  have := account_balance(credit);
  amt := least(have, survey_escrow_shortfall(p_survey));
  if amt <= 0 then return 0; end if;
  perform ledger_move('credit_to_escrow', credit, ledger_account('survey_escrow', p_survey), amt, p_survey, null, 'from orderer credit');
  return amt;
end $$;

-- Pause a live survey (new respondents stop seeing it). launch_survey() resumes it.
create or replace function pause_survey(p_survey uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_my_survey(p_survey) then raise exception 'not your survey'; end if;
  update surveys set status = 'paused' where id = p_survey and status = 'live';
  if not found then raise exception 'only a live survey can be paused'; end if;
end $$;

-- Close and settle: pays bonuses, refunds unused escrow to the orderer's credit.
-- The draw seed is generated here and returned, so the orderer can publish it for audit.
create or replace function close_survey(p_survey uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare seed text;
begin
  if not is_my_survey(p_survey) then raise exception 'not your survey'; end if;
  update surveys set status = 'closed', ends_at = coalesce(ends_at, now()) where id = p_survey and status in ('live', 'paused');
  if not found then raise exception 'only a live or paused survey can be closed'; end if;
  seed := md5(p_survey::text || clock_timestamp()::text || random()::text);
  return settle_survey(p_survey, seed);
end $$;

-- Cancel a survey that never went live. Any escrow goes back to the orderer's credit.
create or replace function cancel_survey(p_survey uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s surveys; bal numeric;
begin
  if not is_my_survey(p_survey) then raise exception 'not your survey'; end if;
  select * into s from surveys where id = p_survey for update;
  if s.status not in ('draft', 'pending_moderation', 'changes_requested', 'approved') then
    raise exception 'survey is %', s.status;
  end if;
  bal := account_balance(ledger_account('survey_escrow', p_survey));
  if bal > 0 then
    perform ledger_move('refund', ledger_account('survey_escrow', p_survey), ledger_account('orderer_credit', s.orderer_id), bal, p_survey, null, 'cancelled');
  end if;
  update escrow_deposits set status = 'cancelled' where survey_id = p_survey and status = 'pending';
  update surveys set status = 'cancelled' where id = p_survey;
end $$;

-- Respondents to notify when a survey goes live (service role: the bot sends the messages).
-- Invitations to matched surveys are the service itself, so they don't need the marketing opt-in.
create or replace function survey_notify_list(p_survey uuid)
returns table (respondent_id uuid, telegram_user_id bigint, ui_language text)
language sql stable security definer set search_path = public as $$
  select r.id, r.telegram_user_id, r.ui_language
  from respondents r
  where r.telegram_user_id is not null and r.status = 'active'
    and eligible_quota(r.id, p_survey) is not null;
$$;

-- Respondent's own history for the Mini App (service role).
create or replace function respondent_history(p_respondent uuid)
returns table (kind text, title text, amount numeric, status text, at timestamptz)
language sql stable security definer set search_path = public as $$
  select 'response', s.title,
         coalesce((select sum(e.amount) from ledger_entries e join ledger_transactions t on t.id = e.txn_id
                   where t.response_id = r.id and e.account_id = ledger_account('respondent_wallet', p_respondent)), 0),
         r.status::text, coalesce(r.submitted_at, r.started_at)
  from responses r join surveys s on s.id = r.survey_id
  where r.respondent_id = p_respondent and r.status <> 'in_progress'
  union all
  select 'payout', p.provider::text, -p.amount_som, p.status::text, p.created_at
  from payout_requests p where p.respondent_id = p_respondent
  order by 5 desc
  limit 50;
$$;

-- Admin console overview numbers (service role).
create or replace function admin_overview() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'respondents', (select count(*) from respondents where status = 'active'),
    'profiles_complete', (select count(*) from respondent_profiles where completed_at is not null),
    'orderers', (select count(*) from orderers),
    'surveys_live', (select count(*) from surveys where status = 'live'),
    'pending_moderation', (select count(*) from surveys where status = 'pending_moderation'),
    'pending_deposits', (select count(*) from escrow_deposits where status = 'pending'),
    'pending_payouts', (select count(*) from payout_requests where status in ('requested', 'processing')),
    'pending_payouts_som', (select coalesce(sum(amount_som), 0) from payout_requests where status in ('requested', 'processing')),
    'escrow_total', (select coalesce(sum(b.balance), 0) from account_balances b where b.kind = 'survey_escrow'),
    'wallets_total', (select coalesce(sum(b.balance), 0) from account_balances b where b.kind = 'respondent_wallet'),
    'revenue_total', (select coalesce(sum(b.balance), 0) from account_balances b where b.kind = 'platform_revenue'),
    'responses_accepted', (select count(*) from responses where status = 'accepted'));
$$;

revoke execute on function survey_spent(uuid), survey_escrow_shortfall(uuid), launch_survey(uuid), is_my_survey(uuid), orderer_survey_stats(), estimate_audience(jsonb), orderer_credit_balance(),
  fund_from_credit(uuid), pause_survey(uuid), close_survey(uuid), cancel_survey(uuid), survey_notify_list(uuid),
  respondent_history(uuid), admin_overview() from public, anon;
grant execute on function survey_spent(uuid), survey_escrow_shortfall(uuid), launch_survey(uuid), is_my_survey(uuid), orderer_survey_stats(), estimate_audience(jsonb), orderer_credit_balance(),
  fund_from_credit(uuid), pause_survey(uuid), close_survey(uuid), cancel_survey(uuid) to authenticated;
revoke execute on function survey_notify_list(uuid), respondent_history(uuid), admin_overview() from authenticated;
grant execute on all functions in schema public to service_role;

-- Orderers may delete their own drafts.
create policy survey_owner_delete on surveys for delete to authenticated
  using (orderer_id in (select my_orderer_ids()) and status = 'draft');

-- Replaces the first version: adds the response id (random, not identifying) so the orderer can accept,
-- reject and rate answers, plus rating and bonus flags.
drop function orderer_results(uuid);
create function orderer_results(p_survey uuid)
returns table (response_id uuid, response_key text, status response_status, submitted_at timestamptz, quota_name text,
               age_band text, gender gender_t, region kg_region, quality_score numeric, quality_flags jsonb,
               answers jsonb, orderer_rating smallint, bonus_awarded boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_my_survey(p_survey) then raise exception 'not your survey'; end if;
  return query
    select r.id, 'R-' || upper(substr(encode(sha256(convert_to(r.survey_id::text || r.respondent_id::text, 'UTF8')), 'hex'), 1, 8)),
           r.status, r.submitted_at, r.quota_name,
           case when c.ok then age_band(p.birth_year) end,
           case when c.ok then p.gender end,
           case when c.ok then p.region end,
           r.quality_score, r.quality_flags, r.answers, r.orderer_rating, r.bonus_awarded
    from responses r
    left join respondent_profiles p on p.respondent_id = r.respondent_id
    cross join lateral (select has_consent(r.respondent_id, 'share_demographics_with_orderer') as ok) c
    where r.survey_id = p_survey and r.status in ('submitted', 'accepted', 'rejected')
    order by r.submitted_at;
end $$;
revoke execute on function orderer_results(uuid) from public, anon;
grant execute on function orderer_results(uuid) to authenticated, service_role;

-- List price per complete, from length and how narrow the targeting is (same formula as the cabinet shows).
-- Orderers can pay respondents more than the list reward, never less.
create or replace function quote_price(p_minutes int, p_targeting jsonb, out price numeric, out reward numeric)
language plpgsql immutable as $$
declare f jsonb := coalesce(p_targeting, '{}'); diff numeric := 1;
begin
  if f ? 'genders' or f ? 'regions' or f ? 'occupations'
     or (coalesce((f->>'age_max')::int, 99) - coalesce((f->>'age_min')::int, 16)) < 40 then diff := diff + 0.25; end if;
  if f ? 'occupations' or f ? 'operators' or f ? 'banks' then diff := diff + 0.35; end if;
  price := round((140 + 16 * p_minutes) * diff / 10) * 10;
  reward := round(7 * p_minutes * diff / 5) * 5;
end $$;

create or replace function surveys_enforce_terms() returns trigger
language plpgsql security definer set search_path = public as $$
declare q record; m numeric;
begin
  if auth.role() = 'service_role' or current_user in ('postgres', 'supabase_admin') and auth.role() is null then
    return new;
  end if;
  select * into q from quote_price(new.est_minutes, new.targeting);
  new.reward_per_complete_som := greatest(new.reward_per_complete_som, q.reward);
  -- price = list price, plus the full extra when the orderer pays respondents more than the list reward
  new.price_per_complete_som := q.price + (new.reward_per_complete_som - q.reward);
  new.replacement_buffer_pct := 15;
  new.payout_config := case new.payout_mode
    when 'best_answers' then jsonb_build_object(
      'base_share', least(1, greatest(0.5, coalesce((new.payout_config->>'base_share')::numeric, 0.7))),
      'top_fraction', least(0.5, greatest(0.01, coalesce((new.payout_config->>'top_fraction')::numeric, 0.1))))
    when 'random_draw' then jsonb_build_object(
      'base_share', least(1, greatest(0.3, coalesce((new.payout_config->>'base_share')::numeric, 0.5))),
      'winner_every', least(100, greatest(2, coalesce((new.payout_config->>'winner_every')::numeric, 20))))
    else '{}'::jsonb end;
  if new.target_completes > 5000 then raise exception 'target_completes above 5000: contact us'; end if;
  return new;
end $$;
create trigger surveys_enforce_terms before insert or update on surveys
  for each row execute function surveys_enforce_terms();
grant execute on function quote_price(int, jsonb) to anon, authenticated, service_role;

-- These read balances through ledger_account(), which creates a missing account on first use, so they
-- must not be STABLE (PostgREST runs stable functions in a read-only transaction).
alter function orderer_credit_balance() volatile;
alter function survey_escrow_shortfall(uuid) volatile;
alter function respondent_wallet_summary(uuid) volatile;
alter function respondent_history(uuid) volatile;
alter function orderer_survey_stats() volatile;
