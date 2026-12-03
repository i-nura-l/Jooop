-- Pin search_path on the remaining helper functions (Supabase security advisor 0011).
alter function account_balance(uuid) set search_path = public;
alter function age_band(smallint) set search_path = public;
alter function eligible_quota(uuid,uuid) set search_path = public;
alter function has_consent(uuid,consent_purpose) set search_path = public;
alter function ledger_check_balanced() set search_path = public;
alter function ledger_no_change() set search_path = public;
alter function profile_matches(respondent_profiles,jsonb,boolean) set search_path = public;
alter function quote_price(integer,jsonb) set search_path = public;
alter function survey_filled(uuid,text) set search_path = public;
alter function survey_required_escrow(uuid) set search_path = public;
alter function survey_uses_sensitive_targeting(surveys) set search_path = public;
alter function touch_updated_at() set search_path = public;
