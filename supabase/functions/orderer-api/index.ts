// Server-side steps of the orderer web cabinet (site/cabinet/) that need more than a database call.
// The caller's Supabase Auth session is forwarded, so ownership is checked by the database functions.
//
// Deploy: supabase functions deploy orderer-api --no-verify-jwt   (the function checks the token itself)
//
// POST { action: "check",  survey: {title, description, questions} } -> content flags, nothing saved
// POST { action: "submit", survey_id }   -> submits for moderation and runs the content check now
// POST { action: "launch", survey_id }   -> goes live (if approved + funded) and queues invitations
// POST { action: "review", response_id, accept, reason?, rating? } -> accept/reject, tells the respondent

import { createClient } from "jsr:@supabase/supabase-js@2";
import { config } from "../_shared/config.ts";
import { db } from "../_shared/db.ts";
import { cors, json } from "../_shared/http.ts";
import { aiReview, ruleReview } from "../_shared/moderation.ts";
import { notifyReview, queueInvites } from "../_shared/notify.ts";

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;
const background = (p: Promise<unknown>) => {
  const safe = p.catch((e) => console.error(e));
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(safe);
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth, error: authErr } = await db().auth.getUser(token);
  if (authErr || !auth?.user) return json({ error: "sign in first" }, 401);

  // Acts as the signed-in user: row level security and the functions' ownership checks apply.
  const user = createClient(config.supabaseUrl, config.anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const body = await req.json().catch(() => ({}));

  try {
    switch (body.action) {
      case "check": {
        const s = body.survey ?? {};
        const survey = { title: String(s.title ?? ""), description: s.description ?? "", questions: Array.isArray(s.questions) ? s.questions : [] };
        return json({ flags: [...ruleReview(survey), ...(await aiReview(survey))] });
      }
      case "submit": {
        const id = String(body.survey_id ?? "");
        const { error } = await user.rpc("submit_for_moderation", { p_survey: id });
        if (error) return json({ error: error.message }, 400);
        const { data: s, error: e2 } = await db().from("surveys").select("id,title,description,questions").eq("id", id).single();
        if (e2) throw e2;
        const flags = [...ruleReview(s), ...(await aiReview(s))];
        const verdict = flags.length ? "flagged" : "approved";
        const { error: e3 } = await db().rpc("record_moderation", {
          p_survey: id, p_reviewer: "ai", p_model: "rules-v1", p_verdict: verdict, p_flags: flags, p_notes: null,
        });
        if (e3) throw e3;
        return json({ verdict, flags });
      }
      case "launch": {
        const id = String(body.survey_id ?? "");
        const { error } = await user.rpc("launch_survey", { p_survey: id });
        if (error) return json({ error: error.message }, 400);
        // Queued, not sent here: the invite-worker function delivers them at Telegram's pace.
        const queued = await queueInvites(id).catch((e) => { console.error(e); return 0; });
        return json({ status: "live", invites_queued: queued });
      }
      case "review": {
        const id = String(body.response_id ?? "");
        const { error } = await user.rpc("review_response", {
          p_response: id, p_accept: Boolean(body.accept), p_reason: body.reason ?? null, p_rating: body.rating ?? null,
        });
        if (error) return json({ error: error.message }, 400);
        background(notifyReview(id));
        return json({ ok: true });
      }
      default:
        return json({ error: "unknown action" }, 400);
    }
  } catch (e) {
    console.error(e);
    return json({ error: "server_error" }, 500);
  }
});
