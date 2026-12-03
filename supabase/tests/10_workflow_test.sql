-- End-to-end check of the money and matching workflow. Run after the migration and seed.
\set ON_ERROR_STOP on
select set_config('request.jwt.claims', '{"role":"service_role"}', false);

-- Three respondents: a Bishkek woman, an Osh man, and a 16-year-old (not eligible for transport survey)
insert into respondents (id, phone_e164, phone_verified_at, verification_method, telegram_user_id) values
  ('20000000-0000-4000-8000-000000000001', '+996555000001', now(), 'telegram_contact', 1001),
  ('20000000-0000-4000-8000-000000000002', '+996700000002', now(), 'telegram_contact', 1002),
  ('20000000-0000-4000-8000-000000000003', '+996550000003', now(), 'telegram_contact', 1003);
insert into respondent_profiles (respondent_id, birth_year, gender, region, languages, occupation, mobile_operator, banks) values
  ('20000000-0000-4000-8000-000000000001', 1995, 'female', 'bishkek', '{ky,ru}', 'student', 'o', '{mbank}'),
  ('20000000-0000-4000-8000-000000000002', 1988, 'male', 'osh', '{ky}', 'teacher', 'megacom', '{optima}'),
  ('20000000-0000-4000-8000-000000000003', 2010, 'female', 'chui', '{ru}', 'student', 'beeline', '{}');
insert into consents (respondent_id, purpose, granted, text_version)
select r, p, true, 'v1' from unnest(array['20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003']::uuid[]) r,
  unnest(array['platform_terms','profile_targeting','share_demographics_with_orderer']::consent_purpose[]) p;

-- matching
do $$ declare n int; begin
  select count(*) into n from matched_surveys('20000000-0000-4000-8000-000000000001');
  assert n = 2, format('woman 1995 student should match transport+banking (student survey max age 30 -> she is 31), got %s', n);
  select count(*) into n from matched_surveys('20000000-0000-4000-8000-000000000003');
  assert n = 0, format('16-year-old should match nothing, got %s', n);
  assert (select eligible_quota('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001')) = 'men';
end $$;

-- response with clean answers -> auto accepted and paid 60 som
do $$ declare rid uuid; st response_status; bal numeric; begin
  rid := start_response('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001');
  update responses set started_at = now() - interval '6 minutes' where id = rid;
  st := submit_response(rid, '{"q1":"daily","q2":"3","q3":["wait","price"],"q4":"blue","q5":"More buses"}');
  assert st = 'accepted', format('expected accepted, got %s', st);
  select balance into bal from respondent_wallet_summary('20000000-0000-4000-8000-000000000002');
  assert bal = 60, format('wallet should be 60, got %s', bal);
end $$;

-- fast + failed attention check -> held for review, then rejected, no money moves
do $$ declare rid uuid; st response_status; bal numeric; begin
  rid := start_response('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001');
  st := submit_response(rid, '{"q1":"daily","q2":"5","q3":["crowded"],"q4":"red"}');
  assert st = 'submitted', format('expected submitted, got %s', st);
  perform review_response(rid, false, 'failed attention check');
  select balance into bal from respondent_wallet_summary('20000000-0000-4000-8000-000000000001');
  assert bal = 0, format('rejected respondent wallet should be 0, got %s', bal);
end $$;

-- can't answer twice
do $$ begin
  perform start_response('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001');
  raise exception 'should not get here';
exception when others then
  assert sqlerrm like 'not eligible%', sqlerrm;
end $$;

-- best_answers survey: both answer, orderer rates respondent 1 higher, settle -> bonus + refund
do $$ declare r1 uuid; r2 uuid; res jsonb; b1 numeric; b2 numeric; credit numeric; begin
  r1 := start_response('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002');
  r2 := start_response('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002');
  update responses set started_at = now() - interval '10 minutes' where id in (r1, r2);
  perform submit_response(r1, '{"q1":["mbank"],"q2":"4","q3":"No internet at the bazaar"}');
  perform submit_response(r2, '{"q1":["optima"],"q2":"2","q3":"Fees"}');
  perform rate_response(r1, 5::smallint);
  res := settle_survey('10000000-0000-4000-8000-000000000002', 'audit-seed-1');
  select balance into b1 from respondent_wallet_summary('20000000-0000-4000-8000-000000000001');
  select balance into b2 from respondent_wallet_summary('20000000-0000-4000-8000-000000000002');
  -- reward 90: base 63 each, bonus pool = 2*90*0.3 = 54 to top 1
  assert b1 = 63 + 54, format('r1 wallet %s', b1);
  assert b2 = 60 + 63, format('r2 wallet %s', b2);
  select balance into credit from account_balances where kind = 'orderer_credit' and orderer_id = '00000000-0000-4000-8000-000000000001';
  -- escrow was 150*340 + 150*90*0.15 = 53025; spent 2*63 + 54 + 2*(340-90) = 680 -> refund 52345
  assert credit = 52345, format('refund %s, settle result %s', credit, res);
end $$;

-- payout request then paid
do $$ declare pid uuid; bal numeric; begin
  pid := request_payout('20000000-0000-4000-8000-000000000001', 100);
  select balance into bal from respondent_wallet_summary('20000000-0000-4000-8000-000000000001');
  assert bal = 17, format('after payout request %s', bal);
  perform mark_payout(pid, true, 'MBANK-123');
  begin
    perform request_payout('20000000-0000-4000-8000-000000000001', 50);
    raise exception 'overdraft allowed';
  exception when others then assert sqlerrm like 'balance%', sqlerrm; end;
end $$;

-- ledger stays balanced overall
do $$ begin
  assert (select sum(amount) from ledger_entries) = 0, 'ledger not balanced';
end $$;

-- orderer view hides identity
do $$ declare k text; begin
  select response_key into k from orderer_results('10000000-0000-4000-8000-000000000001') limit 1;
  assert k like 'R-%', k;
end $$;

-- anon can list open surveys but cannot read respondents
set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
do $$ declare n int; begin
  select count(*) into n from list_open_surveys();
  assert n = 2, format('2 open surveys expected (one settled), got %s', n);
  begin
    perform count(*) from respondents;
    raise exception 'anon read respondents';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'ALL WORKFLOW TESTS PASSED' as result;

-- deletion removes identity but keeps the ledger balanced
select set_config('request.jwt.claims', '{"role":"service_role"}', false);
do $$ begin
  perform delete_respondent('20000000-0000-4000-8000-000000000003');
  assert (select phone_e164 from respondents where id = '20000000-0000-4000-8000-000000000003') is null;
  assert not exists (select 1 from respondent_profiles where respondent_id = '20000000-0000-4000-8000-000000000003');
  assert not has_consent('20000000-0000-4000-8000-000000000003', 'platform_terms');
end $$;
select 'DELETION TEST PASSED' as result;
