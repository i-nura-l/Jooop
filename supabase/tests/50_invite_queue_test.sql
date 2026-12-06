-- Survey invitation queue: dedupe, one-sender lease, claim/finish, retries, stuck rows, skips, admin progress.
\set ON_ERROR_STOP on
select set_config('request.jwt.claims', '{"role":"service_role"}', false);

insert into respondents (id, phone_e164, phone_verified_at, verification_method, telegram_user_id) values
  ('21000000-0000-4000-8000-000000000001', '+996555100001', now(), 'telegram_contact', 5001),
  ('21000000-0000-4000-8000-000000000002', '+996555100002', now(), 'telegram_contact', 5002),
  ('21000000-0000-4000-8000-000000000003', '+996555100003', now(), 'telegram_contact', 5003);
insert into respondent_profiles (respondent_id, birth_year, gender, region, languages, occupation, mobile_operator, banks) values
  ('21000000-0000-4000-8000-000000000001', 1990, 'female', 'naryn', '{ky}', 'farmer', 'o', '{}'),
  ('21000000-0000-4000-8000-000000000002', 1991, 'male', 'naryn', '{ky}', 'farmer', 'o', '{}'),
  ('21000000-0000-4000-8000-000000000003', 1992, 'female', 'naryn', '{ky}', 'farmer', 'o', '{}');
insert into consents (respondent_id, purpose, granted, text_version)
select r, p, true, 'v1' from unnest(array['21000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000002','21000000-0000-4000-8000-000000000003']::uuid[]) r,
  unnest(array['platform_terms','profile_targeting']::consent_purpose[]) p;
insert into surveys (id, orderer_id, title, est_minutes, questions, targeting, target_completes, price_per_complete_som, reward_per_complete_som, status)
values ('51000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Naryn pastures', 4,
        '[{"id":"q1","type":"text","required":true,"text":"How many sheep?"}]', '{"regions":["naryn"]}', 50, 300, 80, 'live');

do $$
declare n int; t text; a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); ids bigint[]; r record;
begin
  -- enqueue: three matched people, never twice
  n := enqueue_survey_invites('51000000-0000-4000-8000-000000000001', 'https://example.test/functions/v1/invite-worker');
  assert n = 3, format('queued %s, expected 3', n);
  n := enqueue_survey_invites('51000000-0000-4000-8000-000000000001');
  assert n = 0, format('re-enqueue queued %s, expected 0', n);
  assert (select worker_url from private.invite_worker) = 'https://example.test/functions/v1/invite-worker', 'url saved';

  -- worker secret
  select secret into t from private.invite_worker;
  assert length(t) = 64, 'secret generated';
  assert invite_worker_auth(t) and not invite_worker_auth('') and not invite_worker_auth('nope') and not invite_worker_auth(null), 'auth';

  -- one sender at a time
  assert invite_lease(a, 60), 'A takes the lease';
  assert not invite_lease(b, 60), 'B must wait';
  assert invite_lease(a, 60), 'A renews';
  assert not private.kick_invite_worker(), 'no kick while a worker holds the lease';
  perform invite_lease_release(a);
  assert invite_lease(b, 60), 'B takes it after release';
  perform invite_lease_release(b);

  -- claim in batches
  select array_agg(c.id order by c.id) into ids from claim_invites(2) c;
  assert cardinality(ids) = 2, 'claimed 2';
  select * into r from claim_invites(5);
  assert r.title = 'Naryn pastures' and r.est_minutes = 4 and r.attempts = 1 and r.lang = 'ru', 'claim returns message fields';
  assert (select count(*) from claim_invites(5)) = 0, 'nothing left to claim';

  -- results: sent, retry now, blocked
  n := finish_invites(jsonb_build_array(
    jsonb_build_object('id', ids[1], 'status', 'sent'),
    jsonb_build_object('id', ids[2], 'status', 'retry', 'error', '429', 'retry_after', 0),
    jsonb_build_object('id', r.id, 'status', 'blocked', 'error', 'Forbidden: bot was blocked by the user')));
  assert n = 3, 'three results recorded';
  n := finish_invites(jsonb_build_array(jsonb_build_object('id', ids[1], 'status', 'failed')));
  assert n = 0, 'a late result for a finished row changes nothing';
  select * into r from invite_progress() where survey_id = '51000000-0000-4000-8000-000000000001';
  assert r.total = 3 and r.sent = 1 and r.pending = 1 and r.blocked = 1, format('progress %s', r);

  -- the retry comes back with attempt 2; a crashed worker's row is reclaimed after 3 minutes
  select * into r from claim_invites(5);
  assert r.id = ids[2] and r.attempts = 2, 'retry reclaimed';
  assert (select count(*) from claim_invites(5)) = 0, 'in flight, not claimable yet';
  update private.invite_queue set claimed_at = now() - interval '4 minutes' where id = ids[2];
  select * into r from claim_invites(5);
  assert r.id = ids[2] and r.attempts = 3, 'stuck row reclaimed';

  -- six attempts then failed; re-invite puts failures back in line
  update private.invite_queue set attempts = 6 where id = ids[2];
  perform finish_invites(jsonb_build_array(jsonb_build_object('id', ids[2], 'status', 'retry', 'error', 'timeout')));
  assert (select status from private.invite_queue where id = ids[2]) = 'failed', 'gives up after 6';
  n := enqueue_survey_invites('51000000-0000-4000-8000-000000000001');
  assert n = 1, format('re-invite requeued %s failures, expected 1', n);

  -- someone who already answered is skipped, not messaged
  insert into responses (survey_id, respondent_id) select '51000000-0000-4000-8000-000000000001', respondent_id from private.invite_queue where id = ids[2];
  assert (select count(*) from claim_invites(5)) = 0, 'answered respondent not claimed';
  assert (select status from private.invite_queue where id = ids[2]) = 'skipped', 'marked skipped';

  -- closing the survey skips what is still waiting
  update private.invite_queue set status = 'pending', next_attempt_at = now() where id = ids[1];
  update surveys set status = 'closed' where id = '51000000-0000-4000-8000-000000000001';
  perform claim_invites(5);
  assert (select status from private.invite_queue where id = ids[1]) = 'skipped', 'closed survey: skipped';
end $$;

-- nobody but the service role can touch the queue
set role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"30000000-0000-4000-8000-000000000001"}', false);
do $$ begin
  begin perform claim_invites(1); assert false, 'claim_invites must be service-role only';
  exception when insufficient_privilege then null; end;
  begin perform invite_progress(); assert false, 'invite_progress must be service-role only';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
do $$ begin
  begin perform enqueue_survey_invites(gen_random_uuid()); assert false, 'enqueue must be service-role only';
  exception when insufficient_privilege then null; end;
  begin perform count(*) from private.invite_queue; assert false, 'queue table must be hidden';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', false);
select 'INVITE QUEUE TESTS PASSED' as result;
