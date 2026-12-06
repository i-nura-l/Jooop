# Brand notes

Decisions that change or add to the Jooop Brand Book (`docs/jooop-brand-book.pdf`). Where the two differ, this file wins.

## Prices: сом, not KGS

The brand book writes prices as "KGS" (for example "receive 60 KGS"). Jooop uses **сом** instead (decided 2026-12-06).

| Language | Write | Example |
|---|---|---|
| Kyrgyz, Russian | сом | 60 сом |
| English | som | 60 som |

- Number first, then the word, with a space: `60 сом`, never `сом 60`, `60с` or `60 KGS`.
- Don't add "KGS", "KGS сом" or a currency symbol anywhere a person reads it: the site, the Mini App, the bot, emails, decks.
- In code, take the word from the shared strings (`som` in `site/js/core.js`, `site/app/index.html` and `supabase/functions/_shared/i18n.ts`) rather than typing it inline.
- Database columns keep the `_som` suffix (`reward_som`, `amount_som`). ISO code `KGS` is fine only inside a payment-provider integration that requires it.

## Colours on the web

- Signal Green and Warm Amber fail WCAG AA as small text on white, so text uses darker steps of the same hue (#15803D, #B45309). Fills and icons keep the brand values.
- The book has no dark-mode, error or web-state colours. They are defined in `site/css/brand.css`, which is the single source for all colours.

## Logo

- The wordmark is never shown narrower than 96 px on screen. Below that, use the Answer Bubble mark.
- No national emblems (the tunduk draft was dropped).
