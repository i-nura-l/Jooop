// Reviews surveys waiting in 'pending_moderation'. Clean surveys are approved; anything flagged stays
// pending for a human (record a human decision with record_moderation() in SQL or a future admin page).
//
// Deploy: supabase functions deploy moderate-survey --no-verify-jwt
// Call:   curl -X POST https://<ref>.supabase.co/functions/v1/moderate-survey -H "x-admin-secret: $ADMIN_SECRET" \
//              -d '{"survey_id":"..."}'      (omit survey_id to review every pending survey)
// Free scheduling option: a Supabase cron job (pg_cron + pg_net) calling this every few minutes.

import { config } from "../_shared/config.ts";
import { db } from "../_shared/db.ts";
import { aiReview, ruleReview } from "../_shared/moderation.ts";

Deno.serve(async (req) => {
  if (!config.adminSecret || req.headers.get("x-admin-secret") !== config.adminSecret) return new Response("forbidden", { status: 403 });
  const body = await req.json().catch(() => ({}));
  let q = db().from("surveys").select("id,title,description,questions").eq("status", "pending_moderation");
  if (body.survey_id) q = q.eq("id", body.survey_id);
  const { data: surveys, error } = await q;
  if (error) return new Response(error.message, { status: 500 });

  const results = [];
  for (const s of surveys ?? []) {
    // Skip surveys that already have an AI review waiting for a human.
    const { count } = await db().from("moderation_reviews").select("id", { count: "exact", head: true })
      .eq("survey_id", s.id).eq("reviewer", "ai").eq("verdict", "flagged");
    if (count) continue;
    const flags = [...ruleReview(s), ...(await aiReview(s))];
    const verdict = flags.length ? "flagged" : "approved";
    const { error: e } = await db().rpc("record_moderation", {
      p_survey: s.id, p_reviewer: "ai", p_model: "rules-v1", p_verdict: verdict, p_flags: flags, p_notes: null,
    });
    results.push({ survey_id: s.id, verdict, flags: flags.length, error: e?.message });
  }
  return new Response(JSON.stringify({ reviewed: results }), { headers: { "content-type": "application/json" } });
});
