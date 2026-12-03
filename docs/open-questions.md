# Open questions

Decisions the MVP models but that still need the founder (or a lawyer).

## Product and money

1. **Payout mode default.** Built: fixed pay per valid answer (default), best-answers bonus, random draw.
   Which ones do we offer at launch? Recommendation: fixed only, plus best-answers for qualitative studies.
2. **When does the orderer "get the data"?** The idea mentioned paying first and receiving data "if
   satisfied". Built: the orderer sees results live, reviews flagged responses, and rejected answers are
   replaced, not refunded. Is there a satisfaction step before export, or is the replacement guarantee enough?
3. **Do rejected respondents get anything?** Built: no. A small partial payment for borderline rejects
   reduces complaints but costs money. The 15% buffer could fund it.
4. **Prices.** 150–600 som per response and 30–100 som rewards are estimates. Validate with the first 5–10 clients.
5. **Minimum withdrawal** is set to 50 som. Is that right given transfer fees?
6. **Orderer web app.** Stage 1 assumes Jooop staff create and run surveys for clients (managed service).
   Self-serve survey creation and checkout for orderers is not built yet.

## Identity and fraud

7. **Phone ≠ person.** One person can hold O!, Beeline and MegaCom SIMs. Phone verification is free via
   Telegram's contact share. What extra checks do we accept at sign-up (device fingerprint in the Mini App,
   selfie, passport for higher tiers)?
8. **Minimum age.** The bot allows 16+. Surveys can still target 18+. Is 16 acceptable legally?
9. **SMS OTP** for people outside Telegram costs money per SMS. Postpone until Stage 2?

## Legal (need a Kyrgyz lawyer)

10. Consent texts in the bot are placeholders. They need legal wording under the Digital Code
    (per-purpose, provable, withdrawable). The bot already stores each consent separately with evidence.
11. Is storing Kyrgyz citizens' data on Supabase servers abroad allowed with explicit consent, or is
    in-country storage required?
12. Do random prize draws count as a lottery?
13. Using operator and bank as targeting filters: is self-reported data with opt-in enough, or would
    partnerships with telecoms/banks need a separate legal basis?

## Partners and setup

14. Bot name and domain (both are config: `TELEGRAM_BOT_TOKEN`, `WEBAPP_URL`, `site/app/config.js`).
15. Payout partner: MBank Business, O!Dengi or Optima. Until there is an API agreement, payouts are batched by hand.
16. AI moderation: rules-only now. Which LLM and budget for the real check?
17. Kyrgyz translations in the bot and app are a first draft and need a native speaker's review.
