import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { config } from "./config.ts";

let client: SupabaseClient | null = null;

/** Service-role client. Only ever used server-side, inside edge functions. */
export function db(): SupabaseClient {
  client ??= createClient(config.supabaseUrl, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export type Respondent = {
  id: string;
  phone_e164: string;
  telegram_user_id: number | null;
  ui_language: "ky" | "ru" | "en";
  status: string;
  trust_score: number;
  tier: string;
};

export type Profile = {
  respondent_id: string;
  birth_year: number | null;
  gender: string | null;
  region: string | null;
  languages: string[];
  occupation: string | null;
  mobile_operator: string | null;
  banks: string[];
  completed_at: string | null;
};

export async function respondentByTelegram(tgId: number): Promise<Respondent | null> {
  const { data, error } = await db().from("respondents").select("*").eq("telegram_user_id", tgId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function profileOf(respondentId: string): Promise<Profile | null> {
  const { data, error } = await db().from("respondent_profiles").select("*").eq("respondent_id", respondentId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function hasConsent(respondentId: string, purpose: string): Promise<boolean | null> {
  const { data, error } = await db().from("consents").select("granted")
    .eq("respondent_id", respondentId).eq("purpose", purpose)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data ? data.granted : null; // null = never asked
}

export async function recordConsent(respondentId: string, purpose: string, granted: boolean, evidence: Record<string, unknown>) {
  const { error } = await db().from("consents").insert({
    respondent_id: respondentId, purpose, granted, text_version: config.consentVersion, channel: "telegram", evidence,
  });
  if (error) throw error;
}
