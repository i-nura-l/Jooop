# Survey format

Jooop runs its own survey engine so it can filter respondents, check quality and pay per accepted
answer. A survey's questions are a JSON array in `surveys.questions`.

```json
[
  {"id": "q1", "type": "single", "required": true,
   "text": {"ky": "...", "ru": "Как часто вы ездите на маршрутке?", "en": "How often do you take a marshrutka?"},
   "options": [{"id": "daily", "text": {"ru": "Каждый день", "en": "Daily"}}, {"id": "rarely", "text": "Rarely"}]},
  {"id": "q2", "type": "scale", "min": 1, "max": 5, "text": "How satisfied are you?"},
  {"id": "q3", "type": "multi", "text": "...", "options": [...]},
  {"id": "q4", "type": "number", "min": 0, "max": 80, "text": "Hours of work per week"},
  {"id": "q5", "type": "text", "required": false, "text": "Anything else?"},
  {"id": "q6", "type": "single", "text": "Please choose Blue", "options": [...], "attention_check": {"expected": "blue"}}
]
```

- `text` is a string or an object with `ky` / `ru` / `en`; the app falls back to `ru`, then `en`.
- `required` defaults to `true`.
- `attention_check.expected` is never sent to the respondent's device. A wrong answer flags the response.
- Answers are stored as `{"q1": "daily", "q3": ["a", "b"], "q4": "12", ...}`.

## Targeting and quotas

`surveys.targeting` and each quota's `filter` use the same keys:

```json
{"age_min": 18, "age_max": 45, "genders": ["female"], "regions": ["bishkek", "chui"],
 "languages": ["ky"], "occupations": ["teacher"], "operators": ["megacom"], "banks": ["mbank"]}
```

`operators` and `banks` only match respondents who opted in to operator/bank targeting.
Quotas: `[{"name": "women", "filter": {"genders": ["female"]}, "target": 100}, ...]`.

## Quality checks (in `submit_response`)

- `too_fast`: finished in under 30% of the estimated time.
- `failed_attention_check`.
- `straight_lining`: 4+ scale questions with the same answer.

Flagged responses wait for review; clean ones are accepted and paid immediately when `auto_accept` is on.

## Google Forms

`surveys.google_form_url` exists for a later import feature. It isn't used by the engine, because
answers collected in Google Forms can't be tied to a verified respondent, checked or paid automatically.
