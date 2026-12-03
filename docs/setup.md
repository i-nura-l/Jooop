# Setup (all free tiers)

Nothing here costs money. Still undecided and kept as plain config: the **bot name/token** and the
**domain**.

| Part | Where it runs | URL |
|---|---|---|
| Pitch + demos | GitHub Pages | `https://jooop.me/` (custom domain; the old `i-nura-l.github.io/Jooop/` address redirects here) |
| Survey list + Telegram Mini App | GitHub Pages | `https://jooop.me/app/` |
| Orderer cabinet | GitHub Pages | `https://jooop.me/cabinet/` |
| Admin console | GitHub Pages (needs the admin secret) | `https://jooop.me/admin/` |
| Database, auth, APIs, bot | Supabase Free | `https://<ref>.supabase.co` |

## 1. GitHub Pages

1. Repo **Settings → Pages → Source: GitHub Actions**.
2. Merge to `main`. The `Deploy site to GitHub Pages` workflow publishes `site/`.
3. Custom domain later: add `site/CNAME` with the domain and set DNS as GitHub describes.

## 2. Supabase project (free plan)

1. Create a project (Free). Frankfurt (`eu-central-1`) is the closest region. Data is then stored outside
   Kyrgyzstan, which is why the bot asks for cross-border consent.
2. **Authentication → URL configuration**: set Site URL to the cabinet URL
   (`https://jooop.me/cabinet/`) and add it to Redirect URLs. Confirmation and password
   reset emails link back there.
3. The built-in email sender only allows a few emails per hour. Fine for the first orderers; add a free
   SMTP provider (e.g. Resend or Brevo free tier) under **Authentication → SMTP** before a launch push.
4. Free projects pause after a week without activity and have no backups. Run `supabase db dump`
   regularly until you move to Pro.

## Live project (2026-12-03)

Already done: Supabase project `jooop` (ref `bmbcfbnqsssowtukzhkp`, Frankfurt, Free plan) has the schema, the
three demo surveys and all five functions; `site/app/config.js` points at it; Auth Site URL is the cabinet URL.
What is left is two secrets and one click:

1. Create the bot with @BotFather.
2. In [Edge Functions → Secrets](https://supabase.com/dashboard/project/bmbcfbnqsssowtukzhkp/functions/secrets)
   add `TELEGRAM_BOT_TOKEN` (from BotFather) and `ADMIN_SECRET` (any long password you pick; you type it into
   the admin console). Nothing else is needed: the webhook secret is derived from the token and the Mini App
   URL defaults to `https://jooop.me/app/` (set `WEBAPP_URL` to override).
3. Open the admin console → **Telegram bot** tab → **Connect bot**. It sets the webhook, commands and
   descriptions in three languages and the menu button. The website finds the bot username by itself.

### Custom domain jooop.me

Registered at Namecheap (GitHub Student Pack, free for the first year). DNS: four `A` records for `@` pointing to
`185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153`, plus `CNAME www → i-nura-l.github.io.`
GitHub Pages has `jooop.me` as its custom domain with HTTPS enforced (`site/CNAME` holds the same name). Supabase
Auth Site URL is `https://jooop.me/cabinet/`; redirect URLs allow `https://jooop.me/**`.

## 3. Telegram bot (fresh project, from a terminal)

1. Create the bot with @BotFather and copy the token.
2. Deploy everything (schema, secrets, five functions, webhook, commands, menu button):

   ```sh
   export SUPABASE_PROJECT_REF=<ref> TELEGRAM_BOT_TOKEN=<token> WEBAPP_URL=https://jooop.me/app/
   ./scripts/deploy.sh
   ```

   It prints the **admin secret** once. Keep it; you type it into the admin console.
   Re-run `./scripts/setup-telegram.sh` alone to change commands or the menu button.

## 4. Connect the web pages

Fill `site/app/config.js` (used by the survey page, the cabinet and the admin console):

```js
window.JOOOP_CONFIG = {
  supabaseUrl: "https://<ref>.supabase.co",
  supabaseAnonKey: "<anon / publishable key>",   // safe to publish: row level security decides access
  botUsername: "<bot username without @>",
  bankDetails: "Bank: ...\nAccount: ...\nRecipient: ...", // shown to orderers when they fund a survey
};
```

## How a survey runs end to end

1. **Orderer** signs up in the cabinet, builds the survey (questions, audience, reward, payout mode), sees
   the live audience size, price and the automatic content check, and sends it for review.
2. **Moderation**: clean surveys are approved automatically; flagged ones wait in the admin console.
3. **Funding**: the orderer transfers the escrow amount with the shown reference and clicks "I've sent the
   transfer" (or uses credit left from earlier surveys). The admin confirms it once the money arrives.
4. **Launch**: the orderer launches; every matched respondent gets a Telegram invitation.
5. **Answering**: respondents answer right in the chat (buttons, one question per message) or in the Mini
   App. Clean answers are accepted and paid at once; flagged answers wait for the orderer's review.
6. **Results**: live charts, the response table (pseudonymous keys, demographics only with consent),
   accept/reject, star ratings for "best answers", CSV export.
7. **Close**: the orderer closes the survey; bonuses are paid, the draw seed is published, unused escrow
   returns to the orderer's credit.
8. **Payouts**: respondents withdraw from the bot or Mini App. The admin exports the list, pays from the
   business MBank account and marks each payout paid or failed; respondents get a Telegram message.

## Tests

- `./scripts/test-db.sh` runs the migrations, seed and two test files on a throwaway PostgreSQL:
  matching, quotas, quality flags, escrow, bonuses, refunds, payouts, deletion, anon access, orderer
  isolation, price enforcement, pause/resume, close and credit.
- `deno check supabase/functions/*/index.ts` and `deno test --allow-env supabase/functions/_shared/`.
- Full local stack: `supabase start`, then `supabase functions serve`.
