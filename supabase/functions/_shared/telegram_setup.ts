// Connects the bot from inside Supabase, so the bot token only ever lives in the function secrets.
// Called by the admin console ("Connect bot"). Same steps as scripts/setup-telegram.sh. Safe to re-run.
import { config } from "./config.ts";
import { tg, webhookSecret } from "./telegram.ts";

const COMMANDS: Record<string, [string, string][]> = {
  en: [["surveys", "Surveys for me"], ["balance", "Balance and withdrawal"], ["profile", "My profile"], ["lang", "Language"], ["edit", "Update my profile"], ["delete", "Delete my data"]],
  ru: [["surveys", "Опросы для меня"], ["balance", "Баланс и вывод"], ["profile", "Моя анкета"], ["lang", "Язык"], ["edit", "Обновить анкету"], ["delete", "Удалить мои данные"]],
  ky: [["surveys", "Мага сурамжылоолор"], ["balance", "Баланс жана чыгаруу"], ["profile", "Менин анкетам"], ["lang", "Тил"], ["edit", "Анкетаны жаңылоо"], ["delete", "Маалыматымды өчүрүү"]],
};
const SHORT: Record<string, string> = {
  en: "Paid surveys in Kyrgyzstan. Rewards go to the wallet linked to your phone.",
  ru: "Платные опросы в Кыргызстане. Деньги приходят на кошелёк, привязанный к номеру.",
  ky: "Кыргызстандагы акы төлөнүүчү сурамжылоолор. Акча номериңизге байланган капчыкка келет.",
};
const LONG: Record<string, string> = {
  en: "Jooop pays you for your opinion. Share your phone number once, answer surveys that fit you, and withdraw to MBank, O!Dengi or Optima. Survey orderers never see your name or number.",
  ru: "Jooop платит за ваше мнение. Один раз поделитесь номером, проходите подходящие опросы и выводите деньги на MBank, O!Dengi или Optima. Заказчики никогда не видят ваше имя и номер.",
  ky: "Jooop пикириңиз үчүн төлөйт. Номериңиз менен бир жолу бөлүшүп, ылайыктуу сурамжылоолорго жооп бериңиз жана акчаны MBank, O!Dengi же Optima’га чыгарыңыз. Заказчиктер атыңызды жана номериңизди көрүшпөйт.",
};

/** Bot username and webhook state, without changing anything. */
export async function botStatus() {
  if (!Deno.env.get("TELEGRAM_BOT_TOKEN")) return { token_set: false };
  const me = await tg("getMe", {});
  if (!me.ok) return { token_set: true, token_valid: false, error: me.description };
  const hook = await tg("getWebhookInfo", {});
  const expected = `${config.supabaseUrl.replace(/\/$/, "")}/functions/v1/telegram-bot`;
  return {
    token_set: true, token_valid: true, username: me.result.username, name: me.result.first_name,
    webhook_url: hook.result?.url ?? "", connected: hook.result?.url === expected,
    pending_updates: hook.result?.pending_update_count ?? 0, last_error: hook.result?.last_error_message ?? null,
    webapp_url: config.webAppUrl,
  };
}

export async function connectBot() {
  const url = `${config.supabaseUrl.replace(/\/$/, "")}/functions/v1/telegram-bot`;
  const steps: Record<string, boolean | string> = {};
  const run = async (name: string, method: string, body: Record<string, unknown>) => {
    const r = await tg(method, body);
    steps[name] = r.ok ? true : String(r.description ?? "failed");
  };
  await run("webhook", "setWebhook", { url, secret_token: await webhookSecret(), allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
  for (const [lang, cmds] of Object.entries(COMMANDS)) {
    const body: Record<string, unknown> = { commands: cmds.map(([command, description]) => ({ command, description })) };
    if (lang !== "en") body.language_code = lang;
    await run(`commands_${lang}`, "setMyCommands", body);
    await run(`short_${lang}`, "setMyShortDescription", lang === "en" ? { short_description: SHORT[lang] } : { short_description: SHORT[lang], language_code: lang });
    await run(`about_${lang}`, "setMyDescription", lang === "en" ? { description: LONG[lang] } : { description: LONG[lang], language_code: lang });
  }
  await run("menu_button", "setChatMenuButton", { menu_button: { type: "web_app", text: "Jooop", web_app: { url: config.webAppUrl } } });
  return { steps, status: await botStatus() };
}
