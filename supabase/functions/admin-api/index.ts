// Admin console API (site/admin/). Every call needs the x-admin-secret header (ADMIN_SECRET secret).
// Stage 1 runs money by hand: the admin checks the bank account, confirms deposits, pays respondents from
// the business MBank account and marks each payout here. Every step writes to the double-entry ledger.
//
// Deploy: supabase functions deploy admin-api --no-verify-jwt
//
// POST { action: "overview" }                                       -> numbers + every queue
// POST { action: "moderate", survey_id, verdict: "approved"|"rejected", notes? }
// POST { action: "confirm_deposit", deposit_id, ref? }  /  { action: "cancel_deposit", deposit_id }
// POST { action: "mark_payout", payout_id, paid: true|false, ref?, reason? }   (tells the respondent)
// POST { action: "processing", payout_ids: [...] }                  -> marks a batch as being paid
// POST { action: "notify", survey_id }                              -> queues invitations for people not invited yet
//                                                                       (new matches + earlier failures); never twice
// POST { action: "close", survey_id }                               -> close + settle
// POST { action: "verify_orderer", orderer_id, verified }
// POST { action: "bot_status" }  /  { action: "connect_bot" }      -> webhook, commands, menu button
// POST { action: "waitlist_update", id, status?: "new"|"contacted"|"onboarded"|"spam", admin_notes? }

import { config } from "../_shared/config.ts";
import { db } from "../_shared/db.ts";
import { cors, json } from "../_shared/http.ts";
import { notifyPayout, queueInvites } from "../_shared/notify.ts";
import { botStatus, connectBot } from "../_shared/telegram_setup.ts";

async function overview() {
  const q = async (p: PromiseLike<{ data: any; error: any }>) => { const { data, error } = await p; if (error) throw error; return data; };
  const [stats, moderation, deposits, payouts, surveys, orderers, survStats, waitlist, publicStats, invites] = await Promise.all([
    q(db().rpc("admin_overview")),
    q(db().from("surveys").select("id,title,description,questions,targeting,target_completes,created_at,orderers(org_name),moderation_reviews(reviewer,verdict,flags,notes,created_at)")
      .eq("status", "pending_moderation").order("created_at")),
    q(db().from("escrow_deposits").select("id,amount_som,method,external_ref,created_at,surveys(title),orderers(org_name,contact_email)")
      .eq("status", "pending").order("created_at")),
    q(db().from("payout_requests").select("id,amount_som,destination_phone,provider,status,created_at")
      .in("status", ["requested", "processing"]).order("created_at")),
    q(db().from("surveys").select("id,title,status,target_completes,price_per_complete_som,reward_per_complete_som,payout_mode,created_at,orderers(org_name)")
      .order("created_at", { ascending: false }).limit(100)),
    q(db().from("orderers").select("id,org_name,kind,contact_name,contact_email,verified,created_at").order("created_at", { ascending: false }).limit(100)),
    q(db().rpc("orderer_survey_stats")),
    q(db().from("waitlist").select("id,created_at,updated_at,full_name,email,phone_e164,location,role,occupation,comment,lang,source,status,admin_notes")
      .order("created_at", { ascending: false }).limit(1000)),
    q(db().from("public_stats").select("*").eq("id", 1).single()),
    q(db().rpc("invite_progress")),
  ]);
  const byId = new Map((survStats as any[]).map((s) => [s.survey_id, s]));
  const invById = new Map((invites as any[]).map((i) => [i.survey_id, i]));
  return {
    stats, moderation, deposits, payouts, orderers, waitlist, public_stats: publicStats,
    surveys: (surveys as any[]).map((s) => ({ ...s, stats: byId.get(s.id) ?? null, invites: invById.get(s.id) ?? null })),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!config.adminSecret || req.headers.get("x-admin-secret") !== config.adminSecret) return json({ error: "forbidden" }, 403);
  const b = await req.json().catch(() => ({}));
  const rpc = async (fn: string, args: Record<string, unknown>) => {
    const { data, error } = await db().rpc(fn, args);
    if (error) throw new Error(error.message);
    return data;
  };
  try {
    switch (b.action) {
      case "overview": return json(await overview());
      case "bot_status": return json(await botStatus());
      case "connect_bot": return json(await connectBot());
      case "waitlist_update": {
        const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (b.status !== undefined) {
          if (!["new", "contacted", "onboarded", "spam"].includes(b.status)) return json({ error: "bad status" }, 400);
          patch.status = b.status;
        }
        if (b.admin_notes !== undefined) patch.admin_notes = String(b.admin_notes ?? "").slice(0, 2000) || null;
        const { error } = await db().from("waitlist").update(patch).eq("id", b.id);
        if (error) throw new Error(error.message);
        return json({ ok: true });
      }
      case "moderate":
        if (!["approved", "rejected"].includes(b.verdict)) return json({ error: "verdict must be approved or rejected" }, 400);
        await rpc("record_moderation", { p_survey: b.survey_id, p_reviewer: "human", p_model: null, p_verdict: b.verdict, p_flags: [], p_notes: b.notes ?? null });
        return json({ ok: true });
      case "confirm_deposit":
        await rpc("confirm_deposit", { p_deposit: b.deposit_id, p_external_ref: b.ref ?? null });
        return json({ ok: true });
      case "cancel_deposit": {
        const { error } = await db().from("escrow_deposits").update({ status: "cancelled" }).eq("id", b.deposit_id).eq("status", "pending");
        if (error) throw new Error(error.message);
        return json({ ok: true });
      }
      case "processing": {
        const { error } = await db().from("payout_requests").update({ status: "processing" }).in("id", b.payout_ids ?? []).eq("status", "requested");
        if (error) throw new Error(error.message);
        return json({ ok: true });
      }
      case "mark_payout":
        await rpc("mark_payout", { p_payout: b.payout_id, p_paid: Boolean(b.paid), p_ref: b.ref ?? null, p_reason: b.reason ?? null });
        await notifyPayout(b.payout_id).catch((e) => console.error(e));
        return json({ ok: true });
      case "notify":
        return json({ queued: await queueInvites(b.survey_id) });
      case "close":
        return json(await rpc("close_survey", { p_survey: b.survey_id }));
      case "verify_orderer": {
        const { error } = await db().from("orderers").update({ verified: Boolean(b.verified) }).eq("id", b.orderer_id);
        if (error) throw new Error(error.message);
        return json({ ok: true });
      }
      default:
        return json({ error: "unknown action" }, 400);
    }
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 400);
  }
});
