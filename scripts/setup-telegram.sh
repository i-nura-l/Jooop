#!/usr/bin/env bash
# Points the Telegram bot at the deployed telegram-bot function and sets its commands, menu button
# and descriptions in Kyrgyz, Russian and English. Safe to re-run.
#
#   TELEGRAM_BOT_TOKEN=123:abc TELEGRAM_WEBHOOK_SECRET=... SUPABASE_URL=https://<ref>.supabase.co \
#   WEBAPP_URL=https://<user>.github.io/Jooop/app/ ./scripts/setup-telegram.sh
set -euo pipefail
: "${TELEGRAM_BOT_TOKEN:?set TELEGRAM_BOT_TOKEN}" "${TELEGRAM_WEBHOOK_SECRET:?set TELEGRAM_WEBHOOK_SECRET}" "${SUPABASE_URL:?set SUPABASE_URL}"
API="https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}"
call() { local m="$1"; shift; curl -fsS -X POST "$API/$m" -H 'content-type: application/json' -d "$1"; echo; }

call setWebhook "{\"url\":\"${SUPABASE_URL%/}/functions/v1/telegram-bot\",\"secret_token\":\"${TELEGRAM_WEBHOOK_SECRET}\",\"allowed_updates\":[\"message\",\"callback_query\"],\"drop_pending_updates\":true}"

call setMyCommands '{"commands":[{"command":"surveys","description":"Surveys for me"},{"command":"balance","description":"Balance and withdrawal"},{"command":"profile","description":"My profile"},{"command":"lang","description":"Language"},{"command":"edit","description":"Update my profile"},{"command":"delete","description":"Delete my data"}]}'
call setMyCommands '{"language_code":"ru","commands":[{"command":"surveys","description":"Опросы для меня"},{"command":"balance","description":"Баланс и вывод"},{"command":"profile","description":"Моя анкета"},{"command":"lang","description":"Язык"},{"command":"edit","description":"Обновить анкету"},{"command":"delete","description":"Удалить мои данные"}]}'
call setMyCommands '{"language_code":"ky","commands":[{"command":"surveys","description":"Мага сурамжылоолор"},{"command":"balance","description":"Баланс жана чыгаруу"},{"command":"profile","description":"Менин анкетам"},{"command":"lang","description":"Тил"},{"command":"edit","description":"Анкетаны жаңылоо"},{"command":"delete","description":"Маалыматымды өчүрүү"}]}'

call setMyShortDescription '{"short_description":"Paid surveys in Kyrgyzstan. Rewards go to the wallet linked to your phone."}'
call setMyShortDescription '{"language_code":"ru","short_description":"Платные опросы в Кыргызстане. Деньги приходят на кошелёк, привязанный к номеру."}'
call setMyShortDescription '{"language_code":"ky","short_description":"Кыргызстандагы акы төлөнүүчү сурамжылоолор. Акча номериңизге байланган капчыкка келет."}'
call setMyDescription '{"description":"Jooop pays you for your opinion. Share your phone number once, answer surveys that fit you, and withdraw to MBank, O!Dengi or Optima. Survey orderers never see your name or number."}'
call setMyDescription '{"language_code":"ru","description":"Jooop платит за ваше мнение. Один раз поделитесь номером, проходите подходящие опросы и выводите деньги на MBank, O!Dengi или Optima. Заказчики никогда не видят ваше имя и номер."}'
call setMyDescription '{"language_code":"ky","description":"Jooop пикириңиз үчүн төлөйт. Номериңиз менен бир жолу бөлүшүп, ылайыктуу сурамжылоолорго жооп бериңиз жана акчаны MBank, O!Dengi же Optima’га чыгарыңыз. Заказчиктер атыңызды жана номериңизди көрүшпөйт."}'

if [ -n "${WEBAPP_URL:-}" ]; then
  call setChatMenuButton "{\"menu_button\":{\"type\":\"web_app\",\"text\":\"Jooop\",\"web_app\":{\"url\":\"${WEBAPP_URL}\"}}}"
fi
call getWebhookInfo '{}'
