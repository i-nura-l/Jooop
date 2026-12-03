// Taking a survey inside the chat, one question per message. Works without the Mini App.
// The unfinished answers live in responses.answers while the response is 'in_progress';
// "_i" holds the index of the current question. submit_response() overwrites them with the final set.
//
// Callback data (64-byte limit): "s:<survey uuid>" start, "a:<q>:<opt>" answer, "t:<q>:<opt>" toggle (multi),
// "a:<q>:done" finish multi, "a:<q>:skip" skip optional question.

import { db, type Respondent } from "../_shared/db.ts";
import { escapeHtml, grid, inline, send, tg, type InlineButton } from "../_shared/telegram.ts";
import { t, type Lang } from "../_shared/i18n.ts";

type Q = {
  id: string; type: "single" | "multi" | "scale" | "text" | "number";
  text: unknown; options?: { id: string; text: unknown }[]; required?: boolean; min?: number; max?: number;
};
type Draft = Record<string, unknown> & { _i?: number; _t?: number };

/** Survey texts are either a plain string or {ru, ky, en}. */
export const loc = (x: unknown, lang: Lang): string => {
  if (typeof x === "string") return x;
  if (x && typeof x === "object") {
    const o = x as Record<string, string>;
    return o[lang] ?? o.ru ?? o.ky ?? o.en ?? Object.values(o)[0] ?? "";
  }
  return "";
};

async function openResponse(r: Respondent) {
  const { data } = await db().from("responses").select("id,survey_id,answers,started_at")
    .eq("respondent_id", r.id).eq("status", "in_progress")
    .order("answers->_t", { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
  return data as { id: string; survey_id: string; answers: Draft } | null;
}

async function surveyOf(id: string) {
  const { data, error } = await db().from("surveys")
    .select("id,title,description,est_minutes,questions,reward_per_complete_som,payout_mode,payout_config,status").eq("id", id).single();
  if (error) throw error;
  return data as { id: string; title: string; description: string | null; est_minutes: number; questions: Q[];
                   reward_per_complete_som: number; payout_mode: string; payout_config: any; status: string };
}

const baseReward = (s: { reward_per_complete_som: number; payout_mode: string; payout_config: any }) =>
  Math.round(Number(s.reward_per_complete_som) *
    (s.payout_mode === "fixed_per_valid" ? 1 : Number(s.payout_config?.base_share ?? (s.payout_mode === "best_answers" ? 0.7 : 0.5))));

/** "s:<id>": start (or resume) a survey in the chat. */
export async function startSurvey(chat: number, r: Respondent, surveyId: string) {
  const lang = r.ui_language;
  const { data: existing } = await db().from("responses").select("id,status")
    .eq("survey_id", surveyId).eq("respondent_id", r.id).maybeSingle();
  if (existing && existing.status !== "in_progress") return send(chat, t(lang, "notEligible"));
  if (!existing) {
    // Only one chat survey at a time: park any other unfinished one (it can be resumed from the list).
    const { error } = await db().rpc("start_response", { p_respondent: r.id, p_survey: surveyId });
    if (error) return send(chat, t(lang, "notEligible"));
  }
  // Mark it as the survey the chat is on now ("_t"), so typed answers go to it and not to another unfinished one.
  const { data: cur } = await db().from("responses").select("id,answers")
    .eq("survey_id", surveyId).eq("respondent_id", r.id).eq("status", "in_progress").single();
  if (cur) await saveDraft(cur.id, (cur.answers ?? {}) as Draft);
  const s = await surveyOf(surveyId);
  await send(chat, t(lang, "surveyIntro", {
    title: escapeHtml(s.title), desc: escapeHtml(s.description ?? ""), min: s.est_minutes, reward: baseReward(s),
  }));
  return askQuestion(chat, r);
}

function questionMarkup(q: Q, i: number, lang: Lang, draft: Draft) {
  const rows: InlineButton[][] = [];
  if (q.type === "single") {
    rows.push(...grid((q.options ?? []).map((o, j) => ({ text: loc(o.text, lang), callback_data: `a:${i}:${j}` })), 1));
  } else if (q.type === "multi") {
    const cur = (draft[q.id] as string[] | undefined) ?? [];
    rows.push(...grid((q.options ?? []).map((o, j) => ({
      text: (cur.includes(o.id) ? "✓ " : "") + loc(o.text, lang), callback_data: `t:${i}:${j}`,
    })), 1));
    rows.push([{ text: t(lang, "done"), callback_data: `a:${i}:done` }]);
  } else if (q.type === "scale") {
    const lo = q.min ?? 1, hi = q.max ?? 5;
    const nums = Array.from({ length: hi - lo + 1 }, (_, k) => lo + k);
    rows.push(...grid(nums.map((n) => ({ text: String(n), callback_data: `a:${i}:${n}` })), nums.length > 6 ? 6 : nums.length));
  }
  if (q.required === false) rows.push([{ text: t(lang, "skip"), callback_data: `a:${i}:skip` }]);
  return rows.length ? inline(rows) : undefined;
}

async function askQuestion(chat: number, r: Respondent) {
  const lang = r.ui_language;
  const resp = await openResponse(r);
  if (!resp) return;
  const s = await surveyOf(resp.survey_id);
  const draft: Draft = resp.answers ?? {};
  const i = draft._i ?? 0;
  if (i >= s.questions.length) return finish(chat, r, resp.id, draft, s);
  const q = s.questions[i];
  const hint = q.type === "text" ? "\n\n<i>" + t(lang, "typeAnswer") + "</i>"
    : q.type === "number" ? "\n\n<i>" + t(lang, "typeNumber") + "</i>" : "";
  return send(chat, `<b>${t(lang, "qHead", { i: i + 1, n: s.questions.length })}</b>\n${escapeHtml(loc(q.text, lang))}${hint}`,
    questionMarkup(q, i, lang, draft));
}

async function saveDraft(responseId: string, draft: Draft) {
  draft._t = Date.now();
  const { error } = await db().from("responses").update({ answers: draft }).eq("id", responseId).eq("status", "in_progress");
  if (error) throw error;
}

async function finish(chat: number, r: Respondent, responseId: string, draft: Draft, s: Awaited<ReturnType<typeof surveyOf>>) {
  const lang = r.ui_language;
  const { _i, _t, ...answers } = draft;
  const { data, error } = await db().rpc("submit_response", { p_response: responseId, p_answers: answers });
  if (error) { console.error(error); return send(chat, t(lang, "error")); }
  return send(chat, data === "accepted" ? t(lang, "doneAccepted", { reward: baseReward(s) }) : t(lang, "doneReview"));
}

/** Callback buttons "a:" and "t:". Returns true when handled. */
export async function onSurveyCallback(cb: any, r: Respondent, k: string, qi: string, v: string): Promise<boolean> {
  if (k !== "a" && k !== "t") return false;
  const chat = cb.message.chat.id, msgId = cb.message.message_id, lang = r.ui_language;
  const resp = await openResponse(r);
  if (!resp) return true;
  const s = await surveyOf(resp.survey_id);
  const draft: Draft = resp.answers ?? {};
  const i = Number(qi);
  if ((draft._i ?? 0) !== i) return true; // stale button from an earlier question
  const q = s.questions[i];
  if (!q) return true;

  if (k === "t") { // toggle a multi option
    const id = q.options?.[Number(v)]?.id;
    if (!id) return true;
    const cur = new Set((draft[q.id] as string[] | undefined) ?? []);
    cur.has(id) ? cur.delete(id) : cur.add(id);
    draft[q.id] = [...cur];
    await saveDraft(resp.id, draft);
    await tg("editMessageReplyMarkup", { chat_id: chat, message_id: msgId, reply_markup: questionMarkup(q, i, lang, draft) });
    return true;
  }

  if (v === "skip") {
    if (q.required !== false) return true;
    delete draft[q.id];
  } else if (q.type === "single") {
    const id = q.options?.[Number(v)]?.id;
    if (!id) return true;
    draft[q.id] = id;
  } else if (q.type === "scale") {
    draft[q.id] = v;
  } else if (q.type === "multi" && v === "done") {
    if (!((draft[q.id] as string[] | undefined)?.length) && q.required !== false) {
      await tg("answerCallbackQuery", { callback_query_id: cb.id, text: t(lang, "pickSome") }).catch(() => {});
      return true;
    }
  } else return true;

  draft._i = i + 1;
  await saveDraft(resp.id, draft);
  // Replace the buttons with the chosen answer so the chat reads like a transcript.
  const chosen = v === "skip" ? "—" : q.type === "single" ? loc(q.options?.find((o) => o.id === draft[q.id])?.text, lang)
    : q.type === "multi" ? ((draft[q.id] as string[]) ?? []).map((id) => loc(q.options?.find((o) => o.id === id)?.text, lang)).join(", ")
    : String(draft[q.id]);
  await tg("editMessageText", {
    chat_id: chat, message_id: msgId, parse_mode: "HTML",
    text: `<b>${t(lang, "qHead", { i: i + 1, n: s.questions.length })}</b>\n${escapeHtml(loc(q.text, lang))}\n\n→ <b>${escapeHtml(chosen)}</b>`,
  });
  await askQuestion(chat, r);
  return true;
}

/** Free text while a text/number question is waiting. Returns true when the message was an answer. */
export async function onSurveyText(chat: number, r: Respondent, text: string): Promise<boolean> {
  const resp = await openResponse(r);
  if (!resp) return false;
  const s = await surveyOf(resp.survey_id);
  if (s.status !== "live") return false;
  const draft: Draft = resp.answers ?? {};
  const i = draft._i ?? 0;
  const q = s.questions[i];
  if (!q || (q.type !== "text" && q.type !== "number")) return false;
  const lang = r.ui_language;
  if (q.type === "number") {
    const n = Number(text.replace(",", "."));
    if (!Number.isFinite(n) || (q.min != null && n < q.min) || (q.max != null && n > q.max)) {
      const range = q.min != null || q.max != null ? ` (${q.min ?? "…"}–${q.max ?? "…"})` : "";
      await send(chat, t(lang, "badNumber", { range }));
      return true;
    }
    draft[q.id] = String(n);
  } else {
    draft[q.id] = text.slice(0, 2000);
  }
  draft._i = i + 1;
  await saveDraft(resp.id, draft);
  await askQuestion(chat, r);
  return true;
}
