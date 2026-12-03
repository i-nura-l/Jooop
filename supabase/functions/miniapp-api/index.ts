// API for the Telegram Mini App (site/app/). Every call carries Telegram initData, which is verified with
// the bot token, so the respondent is identified without passwords.
//
// Deploy: supabase functions deploy miniapp-api --no-verify-jwt
//
// POST { action: "me" }                                   -> profile status, wallet, matched surveys
// POST { action: "open",   survey_id }                    -> survey questions + response_id (starts the timer)
// POST { action: "submit", response_id, answers }         -> "accepted" | "submitted"
// POST { action: "wallet" }                               -> balance, payout phone (masked), history
// POST { action: "withdraw", provider? }                  -> withdraws the whole balance to the phone's wallet
// POST { action: "bot" }  (no initData)                   -> { username } so the website can link to the bot

import { db, profileOf, respondentByTelegram } from "../_shared/db.ts";
import { tg, verifyInitData } from "../_shared/telegram.ts";
import { config } from "../_shared/config.ts";

const maskPhone = (p: string) => p.replace(/^(\+\d{6})\d+(\d{2})$/, "$1•••$2");
let botUsername: string | null = null;
const PROVIDERS = ["mbank", "odengi", "optima", "bakai", "other"];

const cors = {
  "access-control-allow-origin": "*", // tighten to the real domain once chosen
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }

  if (body.action === "bot") {
    if (!Deno.env.get("TELEGRAM_BOT_TOKEN")) return json({ username: null });
    botUsername ??= (await tg("getMe", {})).result?.username ?? null;
    return json({ username: botUsername });
  }

  let tgUser;
  try { tgUser = await verifyInitData(String(body.initData ?? "")); }
  catch (e) { return json({ error: `unauthorized: ${(e as Error).message}` }, 401); }

  const r = await respondentByTelegram(tgUser.id);
  if (!r || r.status !== "active") return json({ error: "not_registered", hint: "Open the bot and share your phone number first." }, 403);

  try {
    switch (body.action) {
      case "me": {
        const p = await profileOf(r.id);
        const [{ data: surveys, error: e1 }, { data: wallet, error: e2 }] = await Promise.all([
          db().rpc("matched_surveys", { p_respondent: r.id }),
          db().rpc("respondent_wallet_summary", { p_respondent: r.id }),
        ]);
        if (e1 || e2) throw e1 ?? e2;
        return json({
          language: r.ui_language, trust_score: r.trust_score, tier: r.tier,
          profile_complete: Boolean(p?.completed_at), wallet: wallet?.[0] ?? null, surveys,
        });
      }
      case "open": {
        const surveyId = String(body.survey_id ?? "");
        // Resume an unfinished response, or start a new one (start_response checks eligibility and quotas).
        const { data: existing } = await db().from("responses").select("id,status")
          .eq("survey_id", surveyId).eq("respondent_id", r.id).maybeSingle();
        let responseId = existing?.id;
        if (existing && existing.status !== "in_progress") return json({ error: "already_answered" }, 409);
        if (!responseId) {
          const { data, error } = await db().rpc("start_response", { p_respondent: r.id, p_survey: surveyId });
          if (error) return json({ error: "not_eligible", detail: error.message }, 403);
          responseId = data;
        }
        const { data: s, error } = await db().from("surveys")
          .select("id,title,description,language,est_minutes,questions,reward_per_complete_som,payout_mode")
          .eq("id", surveyId).single();
        if (error) throw error;
        // Never send attention_check answers to the client.
        const questions = (s.questions as any[]).map(({ attention_check: _hidden, ...q }) => q);
        return json({ response_id: responseId, survey: { ...s, questions } });
      }
      case "submit": {
        const { data: own } = await db().from("responses").select("id")
          .eq("id", String(body.response_id ?? "")).eq("respondent_id", r.id).maybeSingle();
        if (!own) return json({ error: "not_found" }, 404);
        const { data, error } = await db().rpc("submit_response", { p_response: own.id, p_answers: body.answers ?? {} });
        if (error) return json({ error: "rejected", detail: error.message }, 400);
        return json({ status: data });
      }
      case "wallet": {
        const [{ data: wallet, error: e1 }, { data: history, error: e2 }] = await Promise.all([
          db().rpc("respondent_wallet_summary", { p_respondent: r.id }),
          db().rpc("respondent_history", { p_respondent: r.id }),
        ]);
        if (e1 || e2) throw e1 ?? e2;
        return json({ wallet: wallet?.[0] ?? null, history, phone: maskPhone(r.phone_e164), min_payout: config.minPayoutSom });
      }
      case "withdraw": {
        const provider = PROVIDERS.includes(body.provider) ? body.provider : "mbank";
        const { data: w } = await db().rpc("respondent_wallet_summary", { p_respondent: r.id });
        const amount = Number(w?.[0]?.balance ?? 0);
        const { data, error } = await db().rpc("request_payout", { p_respondent: r.id, p_amount: amount, p_provider: provider });
        if (error) return json({ error: "payout_refused", detail: error.message }, 400);
        return json({ payout_id: data, amount });
      }
      default:
        return json({ error: "unknown action" }, 400);
    }
  } catch (e) {
    console.error(e);
    return json({ error: "server_error" }, 500);
  }
});
