// Telegram notifications sent from server code (survey invitations via the queue, payouts, answer reviews).
import { config } from "./config.ts";
import { db } from "./db.ts";
import { escapeHtml, inline, send, type InlineButton } from "./telegram.ts";
import { t, type Lang } from "./i18n.ts";

const maskPhone = (p: string) => p.replace(/^(\+\d{6})\d+(\d{2})$/, "$1•••$2");

type RewardFields = { reward_per_complete_som: number | string; payout_mode: string; payout_config: Record<string, unknown> | null };

/** What a respondent is promised per accepted answer (best_answers / random_draw pay a base share up front). */
export const surveyReward = (s: RewardFields) => Math.round(Number(s.reward_per_complete_som) *
  (s.payout_mode === "fixed_per_valid" ? 1 : Number(s.payout_config?.base_share ?? (s.payout_mode === "best_answers" ? 0.7 : 0.5))));

export type InviteRow = RewardFields & { id: number; telegram_user_id: number; lang: Lang; survey_id: string; title: string; est_minutes: number };

/** Sends one invitation. Returns the raw Telegram reply (ok / error_code / parameters.retry_after). */
export function sendInvite(r: InviteRow) {
  const row: InlineButton[] = [{ text: t(r.lang, "btnStart"), callback_data: `s:${r.survey_id}` }];
  if (config.webAppUrl) row.push({ text: t(r.lang, "btnInApp"), web_app: { url: `${config.webAppUrl}?survey=${r.survey_id}` } });
  return send(r.telegram_user_id, t(r.lang, "newSurvey", { title: escapeHtml(r.title), min: r.est_minutes, reward: surveyReward(r) }), inline([row]));
}

/**
 * Queues invitations for every matched respondent not yet invited (and re-queues earlier failures).
 * The invite-worker function sends them at ~25/s in the background. Returns how many were queued.
 */
export async function queueInvites(surveyId: string): Promise<number> {
  const { data, error } = await db().rpc("enqueue_survey_invites", {
    p_survey: surveyId, p_worker_url: `${config.supabaseUrl.replace(/\/$/, "")}/functions/v1/invite-worker`,
  });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

async function respondentChat(respondentId: string) {
  const { data } = await db().from("respondents").select("telegram_user_id,ui_language,phone_e164").eq("id", respondentId).maybeSingle();
  return data as { telegram_user_id: number | null; ui_language: Lang; phone_e164: string | null } | null;
}

export async function notifyPayout(payoutId: string) {
  const { data: p } = await db().from("payout_requests").select("respondent_id,amount_som,status,failure_reason,destination_phone").eq("id", payoutId).single();
  if (!p) return;
  const r = await respondentChat(p.respondent_id);
  if (!r?.telegram_user_id) return;
  const key = p.status === "paid" ? "payoutPaid" : "payoutFailed";
  await send(r.telegram_user_id, t(r.ui_language, key, {
    a: Number(p.amount_som), phone: maskPhone(p.destination_phone), reason: escapeHtml(p.failure_reason ?? "—"),
  }));
}

export async function notifyReview(responseId: string) {
  const { data: x } = await db().from("responses").select("respondent_id,status,reject_reason,surveys(title,reward_per_complete_som,payout_mode,payout_config)").eq("id", responseId).single();
  if (!x || (x.status !== "accepted" && x.status !== "rejected")) return;
  const r = await respondentChat(x.respondent_id);
  if (!r?.telegram_user_id) return;
  const s: any = x.surveys;
  const reward = surveyReward(s);
  await send(r.telegram_user_id, x.status === "accepted"
    ? t(r.ui_language, "responseAccepted", { title: escapeHtml(s.title), reward })
    : t(r.ui_language, "responseRejected", { title: escapeHtml(s.title), reason: escapeHtml(x.reject_reason ?? "—") }));
}
