# Setup (all free tiers)

Nothing here costs money. Three values are still undecided and are plain config: the **bot name/token**,
the **domain**, and the **Supabase project**.

## 1. Pitch page on GitHub Pages

1. Repo **Settings → Pages → Source: GitHub Actions**.
2. Merge to `main`. The `Deploy site to GitHub Pages` workflow publishes `site/`.
3. URL: `https://i-nura-l.github.io/Jooop/` (pitch) and `.../Jooop/app/` (surveys).
4. Custom domain later: add a `site/CNAME` file with the domain and set DNS as GitHub describes.

## 2. Supabase (free plan)

1. Create a project at supabase.com (Free plan). Pick the region closest to Kyrgyzstan that's offered
   (Frankfurt is a common choice). Note: data is then stored outside Kyrgyzstan, which is why the bot asks
   for cross-border consent.
2. Install the CLI and link: `supabase login && supabase link --project-ref <ref>`.
3. Apply the schema: `supabase db push`. For demo surveys, run `supabase/seed.sql` in the SQL editor.
4. Free projects pause after a week without activity, and there are no backups. Export nightly
   (`supabase db dump`) until you move to Pro.

## 3. Telegram bot

1. Create the bot with @BotFather, choose the name, copy the token.
2. Set secrets and deploy:

   ```sh
   supabase secrets set TELEGRAM_BOT_TOKEN=<token> TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 24) \
     ADMIN_SECRET=$(openssl rand -hex 24) WEBAPP_URL=https://i-nura-l.github.io/Jooop/app/
   supabase functions deploy telegram-bot --no-verify-jwt
   supabase functions deploy miniapp-api --no-verify-jwt
   supabase functions deploy moderate-survey --no-verify-jwt
   ```
3. Point Telegram at the function:

   ```sh
   curl "https://api.telegram.org/bot<token>/setWebhook" \
     -d url=https://<ref>.supabase.co/functions/v1/telegram-bot -d secret_token=<TELEGRAM_WEBHOOK_SECRET>
   ```
4. In @BotFather, set the Mini App / menu button URL to `WEBAPP_URL`.

## 4. Connect the survey page

Fill `site/app/config.js` with the Supabase URL, the **anon** key (safe to publish) and the bot username.
Outside Telegram the page lists live surveys and links to the bot; inside Telegram it shows the
respondent's matched surveys, wallet, and runs the survey.

## Admin tasks in Stage 1 (SQL editor)

```sql
-- set the role so workflow functions accept the call
select set_config('request.jwt.claims', '{"role":"service_role"}', false);

select confirm_deposit('<deposit id>', 'bank ref 123');               -- orderer's transfer arrived
select record_moderation('<survey id>', 'human', 'Nurali', 'approved', '[]');
select launch_survey('<survey id>');
select * from payout_requests where status = 'requested';             -- pay these in MBank Business
select mark_payout('<payout id>', true, 'MBANK-REF');                 -- or false + reason if it failed
select settle_survey('<survey id>', '<public seed for random draws>');
```

## Tests

- `./scripts/test-db.sh` runs the migration, seed and a workflow test (matching, quotas, quality flags,
  escrow, bonuses, refunds, payouts, deletion, anon access) on a throwaway PostgreSQL.
- `deno check supabase/functions/*/index.ts` and `deno test --allow-env supabase/functions/_shared/`.
