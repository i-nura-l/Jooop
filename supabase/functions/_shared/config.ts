// All deployment-specific values come from environment variables (Supabase function secrets).
// Nothing here is decided yet: bot name, token and domain are set when the founder picks them.
//
//   supabase secrets set TELEGRAM_BOT_TOKEN=123:abc TELEGRAM_WEBHOOK_SECRET=<random> \
//     WEBAPP_URL=https://<your-domain-or-github-pages>/app/ ADMIN_SECRET=<random>
//
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided automatically inside Supabase Edge Functions.

function env(name: string, required = true): string {
  const v = Deno.env.get(name) ?? "";
  if (required && !v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

export const config = {
  get botToken() { return env("TELEGRAM_BOT_TOKEN"); },
  get webhookSecret() { return env("TELEGRAM_WEBHOOK_SECRET"); },
  /** Public URL of site/app/ (GitHub Pages now, own domain later). Optional: without it the bot hides Mini App buttons. */
  get webAppUrl() { return env("WEBAPP_URL", false).replace(/\/?$/, "/"); },
  /** Only for local tests against a fake Telegram server. */
  get telegramApiBase() { return env("TELEGRAM_API_BASE", false) || "https://api.telegram.org"; },
  get adminSecret() { return env("ADMIN_SECRET"); },
  get supabaseUrl() { return env("SUPABASE_URL"); },
  get serviceRoleKey() { return env("SUPABASE_SERVICE_ROLE_KEY"); },
  get anonKey() { return env("SUPABASE_ANON_KEY"); },
  /** Version of the consent texts in i18n.ts. Bump when the wording changes so consent proof stays accurate. */
  consentVersion: "2026-12-03",
  minPayoutSom: 50,
};
