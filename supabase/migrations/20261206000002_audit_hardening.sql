-- Site audit, 2026-12-06: security and performance fixes found by the Supabase advisors and a code review.
--
-- 1. Orderers could mark their own organisation as "verified": the update policy only checked auth_user_id,
--    and the authenticated role had UPDATE on every column. Only org_name, kind and contact fields stay editable;
--    "verified" is set by the admin console (service role) only.
-- 2. survey_spent() and survey_escrow_shortfall() were callable by any signed-in user for ANY survey id
--    (they are SECURITY DEFINER and don't check ownership). Nothing in the browser calls them; they are used
--    inside other SECURITY DEFINER functions, which run as the owner and keep working.
-- 3. RLS policies on orderers called auth.uid() once per row; wrapping it in (select ...) evaluates it once.
-- 4. Indexes for the 12 foreign keys the performance advisor listed (joins and cascades scan less).

-- 1 ---------------------------------------------------------------------------------------------------------
revoke update on orderers from authenticated;
grant update (org_name, kind, contact_name, contact_email) on orderers to authenticated;

-- 2 ---------------------------------------------------------------------------------------------------------
revoke execute on function survey_spent(uuid), survey_escrow_shortfall(uuid) from authenticated;

-- 3 ---------------------------------------------------------------------------------------------------------
drop policy if exists orderer_self_read on orderers;
drop policy if exists orderer_self_insert on orderers;
drop policy if exists orderer_self_update on orderers;
create policy orderer_self_read on orderers for select to authenticated
  using (auth_user_id = (select auth.uid()));
create policy orderer_self_insert on orderers for insert to authenticated
  with check (auth_user_id = (select auth.uid()) and verified = false);
create policy orderer_self_update on orderers for update to authenticated
  using (auth_user_id = (select auth.uid())) with check (auth_user_id = (select auth.uid()));

-- 4 ---------------------------------------------------------------------------------------------------------
create index if not exists addon_orders_orderer_id_idx          on addon_orders (orderer_id);
create index if not exists addon_orders_survey_id_idx           on addon_orders (survey_id);
create index if not exists escrow_deposits_orderer_id_idx       on escrow_deposits (orderer_id);
create index if not exists escrow_deposits_survey_id_idx        on escrow_deposits (survey_id);
create index if not exists fraud_signals_respondent_id_idx      on fraud_signals (respondent_id);
create index if not exists ledger_transactions_response_id_idx  on ledger_transactions (response_id);
create index if not exists ledger_transactions_survey_id_idx    on ledger_transactions (survey_id);
create index if not exists moderation_reviews_survey_id_idx     on moderation_reviews (survey_id);
create index if not exists payout_requests_respondent_id_idx    on payout_requests (respondent_id);
create index if not exists respondents_referred_by_idx          on respondents (referred_by);
create index if not exists responses_respondent_id_idx          on responses (respondent_id);
create index if not exists surveys_orderer_id_idx               on surveys (orderer_id);
