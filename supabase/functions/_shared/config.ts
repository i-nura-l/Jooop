// All deployment-specific values come from environment variables (Supabase function secrets).
// Nothing here is decided yet: bot name, token and domain are set when the founder picks them.
//
//   Required: TELEGRAM_BOT_TOKEN (from @BotFather) and ADMIN_SECRET (any long password you choose).
//   Optional: WEBAPP_URL (defaults to GitHub Pages), TELEGRAM_WEBHOOK_SECRET (derived from the token if unset).
//
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided automatically inside Supabase Edge Functions.

function env(name: string, required = true): string {
  const v = Deno.env.get(name) ?? "";
  if (required && !v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

export const config = {
  get botToken() { return env("TELEGRAM_BOT_TOKEN"); },
  /** Optional. When unset, webhookSecret() in telegram.ts derives one from the bot token. */
  get webhookSecretOverride() { return env("TELEGRAM_WEBHOOK_SECRET", false); },
  /** Public URL of site/app/. Defaults to GitHub Pages; set WEBAPP_URL once the domain is chosen. */
  get webAppUrl() { return (env("WEBAPP_URL", false) || "https://i-nura-l.github.io/Jooop/app/").replace(/\/?$/, "/"); },
  /** Only for local tests against a fake Telegram server. */
  get telegramApiBase() { return env("TELEGRAM_API_BASE", false) || "https://api.telegram.org"; },
  /** Empty when unset: the admin API then refuses every call. */
  get adminSecret() { return env("ADMIN_SECRET", false); },
  get supabaseUrl() { return env("SUPABASE_URL"); },
  get serviceRoleKey() { return env("SUPABASE_SERVICE_ROLE_KEY"); },
  get anonKey() { return env("SUPABASE_ANON_KEY"); },
  /** Version of the consent texts in i18n.ts. Bump when the wording changes so consent proof stays accurate. */
  consentVersion: "2026-12-03",
  minPayoutSom: 50,
};
