import { config } from "./config.ts";

/** Calls a Telegram Bot API method. https://core.telegram.org/bots/api */
export async function tg(method: string, body: Record<string, unknown>): Promise<any> {
  const res = await fetch(`${config.telegramApiBase}/bot${config.botToken}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!json.ok) console.error(`telegram ${method} failed`, json.description);
  return json;
}

export type InlineButton = { text: string; callback_data?: string; url?: string; web_app?: { url: string } };

export const send = (chat_id: number, text: string, reply_markup?: unknown) =>
  tg("sendMessage", { chat_id, text, parse_mode: "HTML", reply_markup, link_preview_options: { is_disabled: true } });

export const inline = (rows: InlineButton[][]) => ({ inline_keyboard: rows });

/** Splits buttons into rows of n. */
export const grid = (buttons: InlineButton[], n = 2): InlineButton[][] =>
  buttons.reduce<InlineButton[][]>((rows, b, i) => (i % n ? rows[rows.length - 1].push(b) : rows.push([b]), rows), []);

export const escapeHtml = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!));

async function hmac(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data));
}
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

/** Secret Telegram sends back in the x-telegram-bot-api-secret-token header. Derived from the bot token unless set. */
export async function webhookSecret(): Promise<string> {
  if (config.webhookSecretOverride) return config.webhookSecretOverride;
  return hex(await hmac(new TextEncoder().encode("jooop-webhook"), config.botToken)).slice(0, 48);
}

export type MiniAppUser = { id: number; first_name?: string; username?: string; language_code?: string };

/**
 * Validates Telegram Mini App initData and returns the Telegram user.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export async function verifyInitData(initData: string, maxAgeSeconds = 24 * 3600): Promise<MiniAppUser> {
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) throw new Error("initData has no hash");
  params.delete("hash");
  const checkString = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("\n");
  const secret = await hmac(new TextEncoder().encode("WebAppData"), config.botToken);
  const expected = hex(await hmac(secret, checkString));
  if (expected !== hash) throw new Error("initData signature mismatch");
  const authDate = Number(params.get("auth_date") ?? 0);
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSeconds) throw new Error("initData expired");
  const user = JSON.parse(params.get("user") ?? "null");
  if (!user?.id) throw new Error("initData has no user");
  return user;
}

/** Normalises a phone from Telegram (digits, maybe without +) to E.164. */
export function toE164(raw: string): string {
  const digits = raw.replace(/[^\d]/g, "");
  return "+" + digits;
}
