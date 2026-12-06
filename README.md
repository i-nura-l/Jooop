# Jooop

Paid, verified survey respondents in Kyrgyzstan. Respondents join through Telegram with their phone
number (their unique ID and payout address) and get paid for answering surveys they qualify for.
Orderers (NGOs, agencies, researchers, brands) prepay into escrow and get quality-checked answers,
never respondent identities.

This repo is **Stage 1: free-tier MVP**. Everything runs on free plans: GitHub Pages, Supabase Free,
Telegram Bot API.

## What's here

| Path | What it is |
|---|---|
| `site/index.html` | Demo site with a main menu: **About** (investor pitch), **Respondent demo** (bot sign-up, Mini App home, surveys, survey taking, wallet, profile and consents) and **Orderer demo** (dashboard, new survey with targeting, live price and AI check, results, billing and escrow, add-ons, organisation). KG / RU / EN switch. Code in `site/js/`, styles in `site/css/` |
| `site/app/` | Survey browsing page and Telegram Mini App (surveys, answering, wallet, withdrawal, history). Demo mode without config |
| `site/cabinet/` | **Orderer cabinet**: sign-up/sign-in, survey builder with targeting, live audience size, price and content check, escrow funding, launch/pause/close, results with charts, review, ratings, CSV, add-ons, billing |
| `site/admin/` | **Admin console**: moderation queue, confirm bank transfers, payout batches, surveys with invitation progress, orderer verification |
| `supabase/migrations/` | Database schema: respondents keyed by verified phone, profiles, consent log, surveys with targeting and quotas, responses with quality checks, AI moderation records, double-entry escrow ledger, payouts, paid add-ons |
| `supabase/seed.sql` | Three demo surveys (fixed pay, best-answers bonus, prize draw), funded and live |
| `supabase/functions/telegram-bot/` | Bot: phone verification via Telegram contact, consent, profile onboarding (KY/RU/EN), surveys answered right in the chat, balance, withdrawals, data deletion, notifications |
| `supabase/functions/orderer-api/` | Cabinet steps that need the server: content check, submit, launch + queue invitations to matched respondents, review + notify |
| `supabase/functions/invite-worker/` | Sends queued survey invitations at ~25/s (under Telegram's ~30/s bot limit), retries 429/5xx, stops on blocked chats. Started every minute by pg_cron and right after a launch |
| `supabase/functions/admin-api/` | Admin console API (secret-protected) |
| `supabase/functions/miniapp-api/` | API for the Mini App, authenticated with Telegram `initData` |
| `supabase/functions/moderate-survey/` | Survey content check (keyword rules now, LLM hook stubbed) |
| `scripts/test-db.sh` | Runs schema + seed + workflow and cabinet tests on a local PostgreSQL |
| `scripts/deploy.sh`, `scripts/setup-telegram.sh` | One-shot deploy to Supabase Free and Telegram bot setup |
| `docs/` | [Setup guide](docs/setup.md), [survey JSON format](docs/survey-format.md), [open questions](docs/open-questions.md) |

## Quick look

- Demo site: serve `site/` (e.g. `python3 -m http.server -d site`) and open it, or use the GitHub Pages URL once enabled.
- Survey page demo: open `site/app/index.html`. With empty `site/app/config.js` it shows sample surveys you can click through.
- Database tests: `./scripts/test-db.sh` (needs PostgreSQL 14+ binaries installed; no Docker).

## How money flows

1. Orderer creates a survey, it passes moderation, orderer pays `price × completes + 15% reward buffer` into the survey's escrow account.
2. Each accepted response moves the respondent's reward to their wallet and Jooop's fee to revenue.
3. Payout modes: **fixed per valid answer** (default); **best answers** (70% base to all, 30% pool to the top 10% by orderer rating/quality); **random draw** (50% base, 50% pool as prizes to 1 in 20, seeded and auditable; needs a legal check first).
4. On settlement, unused escrow is credited back to the orderer.
5. Respondents withdraw to the wallet linked to their phone; in Stage 1 an admin pays them in batches and marks each payout paid.

The ledger is append-only and every transaction must sum to zero (enforced in the database).

See [docs/setup.md](docs/setup.md) to deploy.
