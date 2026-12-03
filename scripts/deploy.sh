#!/usr/bin/env bash
# One-shot deploy with the Supabase CLI (https://supabase.com/docs/guides/cli). Free plan is enough.
#
#   export SUPABASE_PROJECT_REF=abcd1234 TELEGRAM_BOT_TOKEN=123:abc WEBAPP_URL=https://<user>.github.io/Jooop/app/
#   ./scripts/deploy.sh
#
# Generates TELEGRAM_WEBHOOK_SECRET and ADMIN_SECRET if you don't set them, and prints the admin secret once.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SUPABASE_PROJECT_REF:?set SUPABASE_PROJECT_REF}" "${TELEGRAM_BOT_TOKEN:?set TELEGRAM_BOT_TOKEN}"
TELEGRAM_WEBHOOK_SECRET="${TELEGRAM_WEBHOOK_SECRET:-$(openssl rand -hex 24)}"
ADMIN_SECRET="${ADMIN_SECRET:-$(openssl rand -hex 24)}"

supabase link --project-ref "$SUPABASE_PROJECT_REF"
supabase db push
supabase secrets set TELEGRAM_BOT_TOKEN="$TELEGRAM_BOT_TOKEN" TELEGRAM_WEBHOOK_SECRET="$TELEGRAM_WEBHOOK_SECRET" \
  ADMIN_SECRET="$ADMIN_SECRET" WEBAPP_URL="${WEBAPP_URL:-}"
for f in telegram-bot miniapp-api orderer-api admin-api moderate-survey; do
  supabase functions deploy "$f" --no-verify-jwt
done
SUPABASE_URL="https://${SUPABASE_PROJECT_REF}.supabase.co" TELEGRAM_BOT_TOKEN="$TELEGRAM_BOT_TOKEN" \
  TELEGRAM_WEBHOOK_SECRET="$TELEGRAM_WEBHOOK_SECRET" WEBAPP_URL="${WEBAPP_URL:-}" ./scripts/setup-telegram.sh
echo
echo "Admin secret (keep it safe, you'll type it into site/admin/): $ADMIN_SECRET"
