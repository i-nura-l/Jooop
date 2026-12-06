-- Early-access waitlist and public counters: the public can sign up and read totals, nothing else.
\set ON_ERROR_STOP on
select set_config('request.headers', '{"x-forwarded-for":"203.0.113.7, 10.0.0.1"}', false);
set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);

do $$ declare r jsonb; n int; before_ int; begin
  select waitlist_total into before_ from public_stats;

  -- a bot: honeypot filled, or too fast -> fake success, nothing stored
  r := join_waitlist('{"full_name":"Bot","email":"bot@example.org","role":"other","consent":true,"elapsed_ms":9000,"website":"x"}');
  assert r ->> 'ok' = 'true';
  r := join_waitlist('{"full_name":"Bot","email":"bot2@example.org","role":"other","consent":true,"elapsed_ms":300}');
  assert (select waitlist_total from public_stats) = before_, 'bots are not stored';

  -- validation
  begin perform join_waitlist('{"full_name":"A","email":"a@example.org","role":"respondent","consent":true,"elapsed_ms":5000}'); assert false;
  exception when others then assert sqlerrm = 'bad_name', sqlerrm; end;
  begin perform join_waitlist('{"full_name":"Aida","role":"respondent","consent":true,"elapsed_ms":5000}'); assert false;
  exception when others then assert sqlerrm = 'need_contact', sqlerrm; end;
  begin perform join_waitlist('{"full_name":"Aida","email":"nope","role":"respondent","consent":true,"elapsed_ms":5000}'); assert false;
  exception when others then assert sqlerrm = 'bad_email', sqlerrm; end;
  begin perform join_waitlist('{"full_name":"Aida","phone":"12","role":"respondent","consent":true,"elapsed_ms":5000}'); assert false;
  exception when others then assert sqlerrm = 'bad_phone', sqlerrm; end;
  begin perform join_waitlist('{"full_name":"Aida","email":"a@example.org","role":"king","consent":true,"elapsed_ms":5000}'); assert false;
  exception when others then assert sqlerrm = 'bad_role', sqlerrm; end;
  begin perform join_waitlist('{"full_name":"Aida","email":"a@example.org","role":"respondent","elapsed_ms":5000}'); assert false;
  exception when others then assert sqlerrm = 'need_consent', sqlerrm; end;

  -- real sign-ups; local phone formats become +996
  r := join_waitlist('{"full_name":"Aida  Asanova","phone":"0555 12-34-56","role":"respondent","location":"bishkek","consent":true,"elapsed_ms":8000,"lang":"ky"}');
  assert r ->> 'ok' = 'true' and r ->> 'again' = 'false', r::text;
  r := join_waitlist('{"full_name":"Research Lab","email":"Lab@Example.org","role":"orderer","consent":true,"elapsed_ms":8000}');
  r := join_waitlist('{"full_name":"Both Ways","email":"both@example.org","phone":"555 987 654","role":"both","consent":true,"elapsed_ms":8000}');
  assert (select waitlist_total from public_stats) = before_ + 3;
  assert (select waitlist_respondents from public_stats) >= 2 and (select waitlist_orderers from public_stats) >= 2;

  -- the same person again updates their entry instead of adding one
  r := join_waitlist('{"full_name":"Research Lab KG","email":"lab@example.org","role":"orderer","comment":"call me","consent":true,"elapsed_ms":8000}');
  assert r ->> 'again' = 'true', r::text;
  assert (select waitlist_total from public_stats) = before_ + 3, 'no duplicate';

  -- 5 per IP per hour
  begin
    perform join_waitlist(format('{"full_name":"Spam %s","email":"s%s@example.org","role":"other","consent":true,"elapsed_ms":8000}', i, i)::jsonb) from generate_series(1, 5) i;
    assert false, 'rate limit should trip';
  exception when others then assert sqlerrm = 'too_many', sqlerrm; end;

  -- anon cannot read the list or the visitors, only the totals
  begin select count(*) into n from waitlist; assert n = 0, 'RLS hides the waitlist';
  exception when insufficient_privilege then null; end;
  begin insert into waitlist (full_name, email, role, consent_at) values ('X', 'x@example.org', 'other', now()); assert false, 'direct insert must fail';
  exception when insufficient_privilege then null; end;
  select count(*) into n from public_stats; assert n = 1;

  -- visitors: each browser once
  select visitors into before_ from public_stats;
  perform track_visit('70000000-0000-4000-8000-000000000001');
  perform track_visit('70000000-0000-4000-8000-000000000001');
  perform track_visit('70000000-0000-4000-8000-000000000002');
  assert (select visitors from public_stats) = before_ + 2, 'unique visitors';
end $$;

reset role;
select set_config('request.headers', '', false);
do $$ begin
  assert (select phone_e164 from waitlist where full_name = 'Aida Asanova') = '+996555123456';
  assert (select full_name from waitlist where email = 'lab@example.org') = 'Research Lab KG';
  assert (select phone_e164 from waitlist where email = 'both@example.org') = '+996555987654';
  assert (select count(distinct ip_hash) from waitlist where ip_hash is not null) = 1, 'ip is hashed, never stored';
  assert not exists (select 1 from waitlist where ip_hash like '%203.0.113.7%');
end $$;
\echo waitlist tests passed
