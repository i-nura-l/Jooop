-- Orderer cabinet: an authenticated orderer creates, funds, launches, pauses and closes a survey,
-- and cannot touch another orderer's data.
\set ON_ERROR_STOP on
select set_config('request.jwt.claims', '{"role":"service_role"}', false);
insert into auth.users (id, email) values
  ('30000000-0000-4000-8000-000000000001', 'a@example.org'),
  ('30000000-0000-4000-8000-000000000002', 'b@example.org');

set role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"30000000-0000-4000-8000-000000000001"}', false);
insert into orderers (id, auth_user_id, org_name, kind) values ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Test Agency', 'agency');
insert into surveys (id, orderer_id, title, est_minutes, questions, targeting, target_completes, price_per_complete_som, reward_per_complete_som)
values ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'Coffee habits', 3,
        '[{"id":"q1","type":"single","required":true,"text":"Coffee or tea?","options":[{"id":"c","text":"Coffee"},{"id":"t","text":"Tea"}]}]',
        '{"regions":["osh"]}', 2, 100, 60);
do $$ declare n int; begin
  -- orderer can't cut the price or the buffer
  update surveys set price_per_complete_som = 1, replacement_buffer_pct = 0 where id = '50000000-0000-4000-8000-000000000001';
  select count(*) into n from surveys; assert n = 1, format('orderer sees only own surveys, got %s', n);
  assert estimate_audience('{}') = 0, 'below 10 people the estimate is hidden';
  assert (select price_per_complete_som from surveys) = 275, 'price = list 240 + (60 - list reward 25)';
  assert (select replacement_buffer_pct from surveys) = 15;
  assert (select required_escrow from orderer_survey_stats()) = 568, 'required escrow = 2*275 + 2*60*15%';
end $$;

insert into escrow_deposits (id, survey_id, orderer_id, amount_som) values
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 568);
select submit_for_moderation('50000000-0000-4000-8000-000000000001');
do $$ begin
  perform launch_survey('50000000-0000-4000-8000-000000000001');
  raise exception 'launched before approval';
exception when raise_exception then
  if sqlerrm = 'launched before approval' then raise; end if;
end $$;

-- admin (service role): approve and confirm the bank transfer
reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', false);
select record_moderation('50000000-0000-4000-8000-000000000001', 'human', null, 'approved', '[]', null);
select confirm_deposit('60000000-0000-4000-8000-000000000001', 'bank-123');
do $$ begin
  assert exists (select 1 from survey_notify_list('50000000-0000-4000-8000-000000000001')) = false, 'not live yet: nobody to notify';
end $$;

set role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"30000000-0000-4000-8000-000000000001"}', false);
select launch_survey('50000000-0000-4000-8000-000000000001');

reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', false);
do $$ declare rid uuid; n int; begin
  select count(*) into n from survey_notify_list('50000000-0000-4000-8000-000000000001');
  assert n = 1, format('only the Osh respondent should be notified, got %s', n);
  rid := start_response('20000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001');
  update responses set started_at = now() - interval '2 minutes' where id = rid;
  assert submit_response(rid, '{"q1":"c"}') = 'accepted';
  assert (select count(*) from respondent_history('20000000-0000-4000-8000-000000000002')) >= 2;
  assert (admin_overview()->>'surveys_live')::int >= 1;
end $$;

-- another orderer can't see or close it
set role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"30000000-0000-4000-8000-000000000002"}', false);
do $$ declare n int; begin
  select count(*) into n from surveys; assert n = 0, 'B sees no surveys';
  select count(*) into n from orderer_survey_stats(); assert n = 0, 'B sees no stats';
  begin
    perform close_survey('50000000-0000-4000-8000-000000000001');
    raise exception 'B closed A''s survey';
  exception when raise_exception then
    if sqlerrm <> 'not your survey' then raise; end if;
  end;
  begin
    perform orderer_results('50000000-0000-4000-8000-000000000001');
    raise exception 'B read A''s results';
  exception when raise_exception then
    if sqlerrm <> 'not your survey' then raise; end if;
  end;
end $$;

-- owner: pause, resume, close; unused escrow returns as credit and funds the next survey
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"30000000-0000-4000-8000-000000000001"}', false);
do $$ declare st record; res jsonb; c numeric; begin
  perform pause_survey('50000000-0000-4000-8000-000000000001');
  perform launch_survey('50000000-0000-4000-8000-000000000001');
  select * into st from orderer_survey_stats() where survey_id = '50000000-0000-4000-8000-000000000001';
  assert st.accepted = 1 and st.escrow_balance = 293 and st.spent = 275 and st.shortfall = 0, format('stats %s', st);
  res := close_survey('50000000-0000-4000-8000-000000000001');
  assert (res->>'refunded')::numeric = 293, res::text;
  assert orderer_credit_balance() = 293;
end $$;
insert into surveys (id, orderer_id, title, est_minutes, questions, target_completes, price_per_complete_som, reward_per_complete_som)
values ('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 'Second', 2, '[]', 1, 100, 60);
do $$ begin
  assert fund_from_credit('50000000-0000-4000-8000-000000000002') = 224, 'needs 1*215 + 60*15% = 224';
  assert orderer_credit_balance() = 69;
  perform cancel_survey('50000000-0000-4000-8000-000000000002');
  assert orderer_credit_balance() = 293, 'cancel returns escrow to credit';
end $$;
reset role;
do $$ begin
  assert (select coalesce(sum(amount), 0) from ledger_entries) = 0, 'ledger balanced';
end $$;
select 'ALL CABINET TESTS PASSED' as result;

-- Readers that may create ledger accounts must be volatile (PostgREST runs stable functions read-only).
do $$ declare bad text; begin
  select string_agg(p.proname, ', ') into bad from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.provolatile <> 'v' and p.proname <> 'ledger_account'
    and (p.prosrc ilike '%ledger_account(%' or p.prosrc ilike '%survey_escrow_shortfall(%' or p.prosrc ilike '%respondent_wallet_summary(%');
  assert bad is null, 'stable functions that can write: ' || bad;
end $$;
select 'VOLATILITY CHECK PASSED' as result;
