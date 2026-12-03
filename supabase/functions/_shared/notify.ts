// Telegram notifications sent from server code (orderer launches a survey, admin pays out, orderer reviews).
import { config } from "./config.ts";
import { db } from "./db.ts";
import { escapeHtml, inline, send, type InlineButton } from "./telegram.ts";
import { t, type Lang } from "./i18n.ts";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const maskPhone = (p: string) => p.replace(/^(\+\d{6})\d+(\d{2})$/, "$1•••$2");

/** Invite every matched respondent to a live survey. Telegram allows ~30 messages/second; we send ~20. */
export async function inviteToSurvey(surveyId: string): Promise<number> {
  const { data: s, error } = await db().from("surveys")
    .select("id,title,est_minutes,reward_per_complete_som,payout_mode,payout_config").eq("id", surveyId).single();
  if (error) throw error;
  const { data: people, error: e2 } = await db().rpc("survey_notify_list", { p_survey: surveyId });
  if (e2) throw e2;
  const reward = Math.round(Number(s.reward_per_complete_som) *
    (s.payout_mode === "fixed_per_valid" ? 1 : Number(s.payout_config?.base_share ?? (s.payout_mode === "best_answers" ? 0.7 : 0.5))));
  let sent = 0;
  for (const p of (people ?? []) as { telegram_user_id: number; ui_language: Lang }[]) {
    const lang = p.ui_language;
    const row: InlineButton[] = [{ text: t(lang, "btnStart"), callback_data: `s:${s.id}` }];
    if (config.webAppUrl) row.push({ text: t(lang, "btnInApp"), web_app: { url: `${config.webAppUrl}?survey=${s.id}` } });
    const res = await send(p.telegram_user_id, t(lang, "newSurvey", { title: escapeHtml(s.title), min: s.est_minutes, reward }), inline([row]));
    if (res?.ok) sent++;
    await sleep(50);
  }
  return sent;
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
  const reward = Math.round(Number(s.reward_per_complete_som) *
    (s.payout_mode === "fixed_per_valid" ? 1 : Number(s.payout_config?.base_share ?? (s.payout_mode === "best_answers" ? 0.7 : 0.5))));
  await send(r.telegram_user_id, x.status === "accepted"
    ? t(r.ui_language, "responseAccepted", { title: escapeHtml(s.title), reward })
    : t(r.ui_language, "responseRejected", { title: escapeHtml(s.title), reason: escapeHtml(x.reject_reason ?? "—") }));
}
