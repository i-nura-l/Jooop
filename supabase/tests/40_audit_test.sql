-- 2026-12-06 audit: orderers can't self-verify, and can't read another survey's spending.
set role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"30000000-0000-4000-8000-000000000001"}', false);
do $$ begin
  -- editable fields still work
  update orderers set contact_name = 'Aida' where id = '40000000-0000-4000-8000-000000000001';
  assert found, 'orderer can edit own contact name';
  begin
    update orderers set verified = true where id = '40000000-0000-4000-8000-000000000001';
    assert false, 'orderer must not be able to set verified';
  exception when insufficient_privilege then null; end;
  begin
    perform survey_spent(gen_random_uuid());
    assert false, 'survey_spent must not be callable by signed-in users';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', false);
do $$ begin
  assert (select not verified from orderers where id = '40000000-0000-4000-8000-000000000001'), 'still unverified';
end $$;
select 'AUDIT TESTS PASSED' as result;
