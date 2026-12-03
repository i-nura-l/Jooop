// Survey content moderation.
//
// Stage 1 runs keyword rules only (free). They catch the obvious cases: questions asking for personal
// identifiers, and sensitive or political topics. The AI step is a stub: plug an LLM in at aiReview()
// when there's budget for it. Moderation never rejects on its own: anything flagged waits for a human.

export type Flag = { question_id: string; kind: string; severity: "high" | "medium"; note: string };

const RULES: { kind: string; severity: "high" | "medium"; re: RegExp; note: string }[] = [
  { kind: "personal_identifier", severity: "high", note: "Asks for a name, phone, ID, address or account. Jooop never passes these to orderers.",
    re: /\b(full name|your name|surname|phone number|passport|personal (id|number)|address|email|card number|iban)\b|фио|фамили|ваше имя|номер телефона|паспорт|адрес|электронн\S* почт|номер карты|аты-жөнү|аты жөнү|телефон номер|дарег/i },
  { kind: "contact_outside_platform", severity: "high", note: "Tries to move respondents off Jooop (links, Telegram handles, WhatsApp).",
    re: /(https?:\/\/|t\.me\/|wa\.me\/|@[a-z0-9_]{4,}|whatsapp|ватсап)/i },
  { kind: "political", severity: "high", note: "Political polling is out of scope until legal review.",
    re: /\b(vote|election|president|parliament|party)\b|голосовал|голосовать|выборы|выборах|выборов|президент|парламент|жогорку кеңеш|партия|партии|шайлоо/i },
  { kind: "sensitive_category", severity: "medium", note: "Sensitive data (religion, ethnicity, health, sexuality) needs explicit consent and a reason.",
    re: /\b(religio|ethnic|nationality|hiv|diagnos|disease|sexual|pregnan)\w*|религи|вероиспов|национальност|этни|диагноз|болезн|ВИЧ|сексуал|беремен|улутуңуз/i },
  { kind: "financial_detail", severity: "medium", note: "Exact income or debts: prefer bands.",
    re: /\b(exact (income|salary)|how much debt|loan amount)\b|точн\S* (доход|зарплат)|сколько.*(долг|кредит)/i },
];

function texts(q: any): string {
  const t = (x: unknown) => (typeof x === "string" ? x : x && typeof x === "object" ? Object.values(x).join(" \n ") : "");
  return [t(q.text), ...(q.options ?? []).map((o: any) => t(o.text))].join(" \n ");
}

export function ruleReview(survey: { title: string; description?: string | null; questions: any[] }): Flag[] {
  const flags: Flag[] = [];
  const items = [{ id: "title", text: `${survey.title}\n${survey.description ?? ""}` }, ...survey.questions.map((q) => ({ id: q.id, text: texts(q) }))];
  for (const it of items) {
    for (const rule of RULES) {
      if (rule.re.test(it.text)) flags.push({ question_id: it.id, kind: rule.kind, severity: rule.severity, note: rule.note });
    }
  }
  return flags;
}

/** Placeholder for an LLM review (tone, leading questions, hidden identifiers). Returns extra flags. */
export async function aiReview(_survey: unknown): Promise<Flag[]> {
  // TODO(stage 1+): call an LLM with the survey JSON and a moderation rubric; parse flags.
  return [];
}
