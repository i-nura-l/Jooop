// Jooop Telegram bot (webhook). Respondent onboarding, surveys answered in the chat (survey.ts), balance,
// withdrawals, data deletion.
//
// Deploy:   supabase functions deploy telegram-bot --no-verify-jwt
// Webhook:  curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
//             -d url=https://<project-ref>.supabase.co/functions/v1/telegram-bot \
//             -d secret_token=$TELEGRAM_WEBHOOK_SECRET
//
// Phone verification: Telegram's "share contact" button sends the user's own number, which Telegram has
// already verified by SMS. Checking contact.user_id === from.id makes it free OTP for Stage 1.

import { config } from "../_shared/config.ts";
import { db, hasConsent, profileOf, recordConsent, respondentByTelegram, type Profile, type Respondent } from "../_shared/db.ts";
import { escapeHtml, grid, inline, send, tg, toE164, webhookSecret, type InlineButton } from "../_shared/telegram.ts";
import { OPTIONS, pickLang, t, type Lang } from "../_shared/i18n.ts";
import { onSurveyCallback, onSurveyText, startSurvey } from "./survey.ts";

type Step =
  | "terms" | "gender" | "birth_year" | "region" | "languages" | "occupation"
  | "operator" | "banks" | "consent_op_bank" | "consent_share_demo" | "done";

const label = (o: { ru: string; ky: string; en: string }, lang: Lang) => o[lang];

async function nextStep(r: Respondent, p: Profile | null): Promise<Step> {
  if (!(await hasConsent(r.id, "platform_terms"))) return "terms";
  if (!p?.gender) return "gender";
  if (!p.birth_year) return "birth_year";
  if (!p.region) return "region";
  if (!p.languages?.length) return "languages";
  if (!p.occupation) return "occupation";
  if (!p.mobile_operator) return "operator";
  if (!p.banks?.length) return "banks";
  if ((await hasConsent(r.id, "operator_bank_targeting")) === null) return "consent_op_bank";
  if ((await hasConsent(r.id, "share_demographics_with_orderer")) === null) return "consent_share_demo";
  return "done";
}

function mainMenu(lang: Lang) {
  const rows: InlineButton[][] = [
    [{ text: t(lang, "btnSurveys"), callback_data: "m:surveys" }],
    [{ text: t(lang, "btnBalance"), callback_data: "m:balance" }, { text: t(lang, "btnProfile"), callback_data: "m:profile" }],
  ];
  if (config.webAppUrl) rows.push([{ text: t(lang, "btnOpenApp"), web_app: { url: config.webAppUrl } }]);
  return inline(rows);
}

const optionButtons = (key: keyof typeof OPTIONS, prefix: string, lang: Lang, selected: readonly string[] = [], cols = 2) =>
  grid(OPTIONS[key].map((o) => ({
    text: (selected.includes(o.v) ? "✓ " : "") + label(o, lang),
    callback_data: `${prefix}:${o.v}`,
  })), cols);

/** Sends the question for the respondent's next onboarding step, or the menu when done. */
async function ask(chat: number, r: Respondent) {
  const lang = r.ui_language;
  const p = await profileOf(r.id);
  const step = await nextStep(r, p);
  switch (step) {
    case "terms":
      return send(chat, t(lang, "terms"), inline([[{ text: t(lang, "agree"), callback_data: "terms:1" }, { text: t(lang, "disagree"), callback_data: "terms:0" }]]));
    case "gender":
      return send(chat, t(lang, "askGender"), inline(optionButtons("gender", "g", lang, [], 2)));
    case "birth_year":
      return send(chat, t(lang, "askBirthYear"));
    case "region":
      return send(chat, t(lang, "askRegion"), inline(optionButtons("region", "r", lang, [], 2)));
    case "languages":
      return send(chat, t(lang, "askLanguages"), inline([...optionButtons("languages", "l", lang, p?.languages ?? [], 2), [{ text: t(lang, "done"), callback_data: "l:done" }]]));
    case "occupation":
      return send(chat, t(lang, "askOccupation"), inline(optionButtons("occupation", "o", lang, [], 2)));
    case "operator":
      return send(chat, t(lang, "askOperator"), inline(optionButtons("operator", "op", lang, [], 2)));
    case "banks":
      return send(chat, t(lang, "askBanks"), inline([...optionButtons("banks", "b", lang, p?.banks ?? [], 3), [{ text: t(lang, "done"), callback_data: "b:done" }]]));
    case "consent_op_bank":
      return send(chat, t(lang, "askOpBankConsent"), inline([[{ text: t(lang, "yes"), callback_data: "cob:1" }, { text: t(lang, "no"), callback_data: "cob:0" }]]));
    case "consent_share_demo":
      return send(chat, t(lang, "askShareDemo"), inline([[{ text: t(lang, "yes"), callback_data: "csd:1" }, { text: t(lang, "no"), callback_data: "csd:0" }]]));
    case "done":
      if (p && !p.completed_at) {
        await db().from("respondent_profiles").update({ completed_at: new Date().toISOString() }).eq("respondent_id", r.id);
        await send(chat, t(lang, "profileDone"));
      }
      return send(chat, t(lang, "menu"), mainMenu(lang));
  }
}

async function setProfile(r: Respondent, patch: Partial<Profile>) {
  const { error } = await db().from("respondent_profiles").upsert({ respondent_id: r.id, ...patch });
  if (error) throw error;
}

async function toggle(r: Respondent, field: "languages" | "banks", value: string) {
  const p = await profileOf(r.id);
  let cur = [...((p?.[field] as string[]) ?? [])];
  if (field === "banks" && value === "none") cur = cur.includes("none") ? [] : ["none"];
  else {
    cur = cur.filter((v) => v !== "none");
    cur = cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value];
  }
  await setProfile(r, { [field]: cur } as Partial<Profile>);
  return cur;
}

async function showSurveys(chat: number, r: Respondent) {
  const lang = r.ui_language;
  const { data, error } = await db().rpc("matched_surveys", { p_respondent: r.id });
  if (error) throw error;
  if (!data?.length) return send(chat, t(lang, "noSurveys"), mainMenu(lang));
  const lines = data.map((s: any) => `• <b>${escapeHtml(s.title)}</b>\n   ${t(lang, "listLine", { m: s.est_minutes, r: Math.round(s.reward_som), n: s.spots_left })}`);
  // Each survey can be answered right here in the chat; with the Mini App configured it can also open there.
  const buttons: InlineButton[][] = data.slice(0, 8).map((s: any) => {
    const row: InlineButton[] = [{ text: `▶ ${s.title.slice(0, 34)} · ${Math.round(s.reward_som)} ${t(lang, "som")}`, callback_data: `s:${s.id}` }];
    if (config.webAppUrl) row.push({ text: "📱", web_app: { url: `${config.webAppUrl}?survey=${s.id}` } });
    return row;
  });
  return send(chat, `${t(lang, "surveysHead")}\n\n${lines.join("\n")}`, inline(buttons));
}

async function showBalance(chat: number, r: Respondent) {
  const lang = r.ui_language;
  const { data, error } = await db().rpc("respondent_wallet_summary", { p_respondent: r.id });
  if (error) throw error;
  const w = data?.[0] ?? { balance: 0, pending_review: 0, paid_out: 0 };
  const bal = Number(w.balance);
  const rows: InlineButton[][] = [];
  if (bal >= config.minPayoutSom) rows.push([{ text: t(lang, "withdrawBtn", { phone: maskPhone(r.phone_e164) }), callback_data: "w:all" }]);
  const msg = t(lang, "balance", { b: bal, p: Number(w.pending_review), o: Number(w.paid_out) }) +
    (bal < config.minPayoutSom ? "\n\n" + t(lang, "minPayout", { m: config.minPayoutSom }) : "");
  return send(chat, msg, rows.length ? inline(rows) : mainMenu(lang));
}

const maskPhone = (p: string) => p.replace(/^(\+\d{6})\d+(\d{2})$/, "$1•••$2");

async function showProfile(chat: number, r: Respondent) {
  const lang = r.ui_language;
  const p = await profileOf(r.id);
  const find = (k: keyof typeof OPTIONS, v?: string | null) => (OPTIONS[k] as readonly any[]).find((o) => o.v === v)?.[lang] ?? "—";
  const text = [
    `📱 ${maskPhone(r.phone_e164)}`,
    `${find("gender", p?.gender)}, ${p?.birth_year ?? "—"}`,
    `📍 ${find("region", p?.region)}`,
    `💬 ${(p?.languages ?? []).map((v) => find("languages", v)).join(", ") || "—"}`,
    `💼 ${find("occupation", p?.occupation)}`,
    `📶 ${find("operator", p?.mobile_operator)} · 🏦 ${(p?.banks ?? []).map((v) => find("banks", v)).join(", ") || "—"}`,
    `⭐ Trust ${r.trust_score} · ${r.tier}`,
    "",
    "/edit · /delete",
  ].join("\n");
  return send(chat, text, mainMenu(lang));
}

async function onContact(msg: any) {
  const chat = msg.chat.id, from = msg.from;
  const lang = pickLang(from.language_code);
  if (msg.contact.user_id !== from.id) return send(chat, t(lang, "notOwnContact"));
  const phone = toE164(msg.contact.phone_number);

  const { data: byPhone } = await db().from("respondents").select("*").eq("phone_e164", phone).maybeSingle();
  if (byPhone && byPhone.telegram_user_id && byPhone.telegram_user_id !== from.id) return send(chat, t(lang, "phoneTaken"));

  const existing = await respondentByTelegram(from.id);
  const row = {
    phone_e164: phone, phone_verified_at: new Date().toISOString(), verification_method: "telegram_contact",
    telegram_user_id: from.id, telegram_username: from.username ?? null, ui_language: lang, status: "active",
  };
  let r: Respondent;
  if (existing) {
    const { data, error } = await db().from("respondents").update(row).eq("id", existing.id).select().single();
    if (error) throw error; r = data;
  } else if (byPhone) {
    const { data, error } = await db().from("respondents").update(row).eq("id", byPhone.id).select().single();
    if (error) throw error; r = data;
  } else {
    const { data, error } = await db().from("respondents").insert(row).select().single();
    if (error) throw error; r = data;
  }
  await send(chat, t(lang, "phoneOk") + maskPhone(phone), { remove_keyboard: true });
  return ask(chat, r);
}

async function onText(msg: any) {
  const chat = msg.chat.id, from = msg.from, text: string = (msg.text ?? "").trim();
  const r = await respondentByTelegram(from.id);
  const lang = r?.ui_language ?? pickLang(from.language_code);

  if (!r || text === "/start" || text.startsWith("/start ")) {
    if (r && r.status === "active") {
      // Deep link from the website: t.me/<bot>?start=s_<survey id>
      const m = text.match(/^\/start s_([0-9a-f-]{36})$/i);
      const p = await profileOf(r.id);
      if (m && (await nextStep(r, p)) === "done") return startSurvey(chat, r, m[1]);
      return ask(chat, r);
    }
    return send(chat, t(lang, "welcome"), {
      keyboard: [[{ text: t(lang, "shareButton"), request_contact: true }]],
      resize_keyboard: true, one_time_keyboard: true,
    });
  }
  if (r.status !== "active") return;

  switch (text) {
    case "/surveys": return showSurveys(chat, r);
    case "/balance": return showBalance(chat, r);
    case "/profile": return showProfile(chat, r);
    case "/delete": return send(chat, t(lang, "deleteConfirm"), inline([[{ text: t(lang, "deleteYes"), callback_data: "del:yes" }, { text: t(lang, "no"), callback_data: "m:menu" }]]));
    case "/edit":
      await db().from("respondent_profiles").update({
        gender: null, birth_year: null, region: null, languages: [], occupation: null, mobile_operator: null, banks: [], completed_at: null,
      }).eq("respondent_id", r.id);
      return ask(chat, r);
    case "/lang":
      return send(chat, "Тил / Язык / Language", inline([[{ text: "Кыргызча", callback_data: "lang:ky" }, { text: "Русский", callback_data: "lang:ru" }, { text: "English", callback_data: "lang:en" }]]));
  }

  // An answer to an open text/number question in a chat survey?
  if (await onSurveyText(chat, r, text)) return;

  // Otherwise free text is only expected for the birth year step.
  const p = await profileOf(r.id);
  if ((await nextStep(r, p)) === "birth_year") {
    const year = Number(text);
    const now = new Date().getFullYear();
    if (!/^\d{4}$/.test(text) || year < 1920 || year > now) return send(chat, t(lang, "badYear"));
    if (now - year < 16) return send(chat, t(lang, "tooYoung"));
    await setProfile(r, { birth_year: year });
  }
  return ask(chat, r);
}

async function onCallback(cb: any) {
  const chat = cb.message.chat.id, msgId = cb.message.message_id;
  await tg("answerCallbackQuery", { callback_query_id: cb.id });
  const r = await respondentByTelegram(cb.from.id);
  if (!r || r.status !== "active") return;
  const lang = r.ui_language;
  const [k, v, w] = String(cb.data).split(":");
  if (k === "s") return startSurvey(chat, r, v);
  if (await onSurveyCallback(cb, r, k, v, w)) return;
  const evidence = { telegram_message_id: msgId, telegram_user_id: cb.from.id, at: new Date().toISOString() };
  const clearButtons = () => tg("editMessageReplyMarkup", { chat_id: chat, message_id: msgId, reply_markup: { inline_keyboard: [] } });

  switch (k) {
    case "terms":
      await clearButtons();
      if (v !== "1") return send(chat, t(lang, "needTerms"));
      for (const purpose of ["platform_terms", "profile_targeting", "cross_border_transfer"]) {
        await recordConsent(r.id, purpose, true, evidence);
      }
      break;
    case "g": await clearButtons(); await setProfile(r, { gender: v }); break;
    case "r": await clearButtons(); await setProfile(r, { region: v }); break;
    case "o": await clearButtons(); await setProfile(r, { occupation: v }); break;
    case "op": await clearButtons(); await setProfile(r, { mobile_operator: v }); break;
    case "l":
    case "b": {
      const field = k === "l" ? "languages" : "banks";
      if (v === "done") {
        const p = await profileOf(r.id);
        if (!(p?.[field] as string[] | undefined)?.length) return; // need at least one tick
        await clearButtons();
        break;
      }
      const cur = await toggle(r, field, v);
      const key = field === "languages" ? "languages" : "banks";
      return tg("editMessageReplyMarkup", {
        chat_id: chat, message_id: msgId,
        reply_markup: inline([...optionButtons(key, k, lang, cur, k === "l" ? 2 : 3), [{ text: t(lang, "done"), callback_data: `${k}:done` }]]),
      });
    }
    case "cob": await clearButtons(); await recordConsent(r.id, "operator_bank_targeting", v === "1", evidence); break;
    case "csd": await clearButtons(); await recordConsent(r.id, "share_demographics_with_orderer", v === "1", evidence); break;
    case "lang":
      await db().from("respondents").update({ ui_language: v }).eq("id", r.id);
      return ask(chat, { ...r, ui_language: v as Lang });
    case "m":
      if (v === "surveys") return showSurveys(chat, r);
      if (v === "balance") return showBalance(chat, r);
      if (v === "profile") return showProfile(chat, r);
      return send(chat, t(lang, "menu"), mainMenu(lang));
    case "w": {
      const { data } = await db().rpc("respondent_wallet_summary", { p_respondent: r.id });
      const amount = Number(data?.[0]?.balance ?? 0);
      const { error } = await db().rpc("request_payout", { p_respondent: r.id, p_amount: amount, p_provider: "mbank" });
      await clearButtons();
      if (error) return send(chat, t(lang, "minPayout", { m: config.minPayoutSom }));
      return send(chat, t(lang, "payoutRequested", { a: amount }), mainMenu(lang));
    }
    case "del":
      await clearButtons();
      await db().rpc("delete_respondent", { p_respondent: r.id });
      return send(chat, t(lang, "deleted"), { remove_keyboard: true });
  }
  return ask(chat, r);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  if (req.headers.get("x-telegram-bot-api-secret-token") !== await webhookSecret()) {
    return new Response("forbidden", { status: 403 });
  }
  const update = await req.json();
  try {
    if (update.message?.chat?.type && update.message.chat.type !== "private") return new Response("ok");
    if (update.message?.contact) await onContact(update.message);
    else if (update.message?.text) await onText(update.message);
    else if (update.callback_query) await onCallback(update.callback_query);
  } catch (e) {
    console.error(e);
    const chat = update.message?.chat?.id ?? update.callback_query?.message?.chat?.id;
    if (chat) await send(chat, t(pickLang(update.message?.from?.language_code), "error"));
  }
  // Always 200 so Telegram doesn't retry the same update forever.
  return new Response("ok");
});
