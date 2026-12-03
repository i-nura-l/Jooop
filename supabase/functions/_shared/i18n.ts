// Bot texts in Kyrgyz, Russian and English.
// NOTE: Kyrgyz wording is a first draft and needs review by a native speaker before launch.
// Consent texts are placeholders until a lawyer approves them; bump config.consentVersion when they change.

export type Lang = "ky" | "ru" | "en";

const T = {
  welcome: {
    ru: "Салам! <b>Jooop</b> платит за ваше мнение.\n\nПроходите опросы, которые подходят именно вам, и получайте деньги на кошелёк, привязанный к вашему номеру (MBank, O!Dengi, Optima).\n\nЧтобы начать, поделитесь своим номером телефона. На этот номер будут приходить выплаты.",
    ky: "Салам! <b>Jooop</b> пикириңиз үчүн акча төлөйт.\n\nСизге ылайыктуу сурамжылоолорго жооп берип, номериңизге байланган капчыкка (MBank, O!Dengi, Optima) акча алыңыз.\n\nБаштоо үчүн телефон номериңиз менен бөлүшүңүз. Төлөмдөр ушул номерге келет.",
    en: "Salam! <b>Jooop</b> pays you for your opinion.\n\nAnswer surveys that fit you and get paid to the wallet linked to your phone number (MBank, O!Dengi, Optima).\n\nTo start, share your phone number. Payouts will go to this number.",
  },
  shareButton: { ru: "📱 Поделиться номером", ky: "📱 Номер менен бөлүшүү", en: "📱 Share my phone number" },
  notOwnContact: {
    ru: "Пожалуйста, отправьте <b>свой</b> номер кнопкой ниже, а не чужой контакт.",
    ky: "Сураныч, төмөнкү баскыч менен <b>өзүңүздүн</b> номериңизди жөнөтүңүз.",
    en: "Please send <b>your own</b> number with the button below, not someone else's contact.",
  },
  phoneTaken: {
    ru: "Этот номер уже привязан к другому аккаунту Telegram. Напишите в поддержку, если это ошибка.",
    ky: "Бул номер башка Telegram аккаунтуна байланган. Ката болсо, колдоо кызматына жазыңыз.",
    en: "This number is already linked to another Telegram account. Contact support if this is a mistake.",
  },
  phoneOk: { ru: "✓ Номер подтверждён: ", ky: "✓ Номер тастыкталды: ", en: "✓ Number verified: " },
  terms: {
    ru: "Перед началом нужно ваше согласие:\n\n• Jooop хранит ваш номер и анкету, чтобы подбирать опросы и платить вам.\n• Заказчики опросов <b>никогда</b> не видят ваше имя, номер или Telegram.\n• Пока что данные хранятся на серверах за пределами Кыргызстана.\n• Вы можете удалить свои данные в любой момент командой /delete.\n\nПолный текст: (ссылка будет добавлена)",
    ky: "Баштоодон мурун макулдугуңуз керек:\n\n• Jooop сурамжылоо тандоо жана төлөө үчүн номериңизди жана анкетаңызды сактайт.\n• Заказчиктер атыңызды, номериңизди же Telegram'ыңызды <b>эч качан</b> көрүшпөйт.\n• Азырынча маалыматтар Кыргызстандан сырткары серверлерде сакталат.\n• /delete буйругу менен маалыматтарыңызды каалаган убакта өчүрө аласыз.\n\nТолук текст: (шилтеме кошулат)",
    en: "Before we start, we need your consent:\n\n• Jooop stores your number and profile to match surveys and pay you.\n• Survey orderers <b>never</b> see your name, number or Telegram.\n• For now, data is stored on servers outside Kyrgyzstan.\n• You can delete your data at any time with /delete.\n\nFull text: (link to be added)",
  },
  agree: { ru: "Согласен(на)", ky: "Макулмун", en: "I agree" },
  disagree: { ru: "Не согласен(на)", ky: "Макул эмесмин", en: "I don't agree" },
  needTerms: {
    ru: "Без согласия мы не можем подбирать вам опросы. Нажмите /start, если передумаете.",
    ky: "Макулдугуңузсуз сурамжылоо тандай албайбыз. Оюңузду өзгөртсөңүз /start басыңыз.",
    en: "Without consent we can't match you to surveys. Press /start if you change your mind.",
  },
  askGender: { ru: "Ваш пол?", ky: "Жынысыңыз?", en: "Your gender?" },
  askBirthYear: { ru: "В каком году вы родились? Напишите 4 цифры, например 1998.", ky: "Кайсы жылы төрөлгөнсүз? 4 сан жазыңыз, мисалы 1998.", en: "What year were you born? Type 4 digits, e.g. 1998." },
  badYear: { ru: "Не похоже на год рождения. Пример: 1998.", ky: "Туулган жылга окшобойт. Мисалы: 1998.", en: "That doesn't look like a birth year. Example: 1998." },
  tooYoung: { ru: "Jooop доступен с 16 лет. Спасибо за интерес!", ky: "Jooop 16 жаштан баштап жеткиликтүү. Кызыкканыңызга рахмат!", en: "Jooop is available from age 16. Thanks for your interest!" },
  askRegion: { ru: "Где вы живёте?", ky: "Кайда жашайсыз?", en: "Where do you live?" },
  askLanguages: { ru: "На каких языках вы можете отвечать? Отметьте и нажмите «Готово».", ky: "Кайсы тилдерде жооп бере аласыз? Белгилеп, «Даяр» басыңыз.", en: "Which languages can you answer in? Tick and press Done." },
  askOccupation: { ru: "Чем вы занимаетесь?", ky: "Эмне менен алектенесиз?", en: "What do you do?" },
  askOperator: { ru: "Ваш основной мобильный оператор?", ky: "Негизги мобилдик операторуңуз?", en: "Your main mobile operator?" },
  askBanks: { ru: "Какими банками/кошельками пользуетесь? Отметьте и нажмите «Готово».", ky: "Кайсы банктарды/капчыктарды колдоносуз? Белгилеп, «Даяр» басыңыз.", en: "Which banks or wallets do you use? Tick and press Done." },
  askOpBankConsent: {
    ru: "Можно ли использовать ваш оператор и банк для подбора опросов (например, «опрос для клиентов MBank»)? Заказчики их не увидят. Можно отказаться, это не влияет на остальные опросы.",
    ky: "Операторуңузду жана банкыңызды сурамжылоо тандоо үчүн колдонсок болобу (мисалы, «MBank кардарлары үчүн сурамжылоо»)? Заказчиктер аларды көрүшпөйт. Баш тартсаңыз болот.",
    en: "May we use your operator and bank to match surveys (e.g. \"a survey for MBank customers\")? Orderers won't see them. You can say no; other surveys are not affected.",
  },
  askShareDemo: {
    ru: "Можно ли показывать заказчику рядом с ответами ваш возрастной диапазон, пол и регион (без имени и номера)? Некоторые опросы платят только с этим согласием.",
    ky: "Жоопторуңуздун жанында заказчикке жаш курагыңызды, жынысыңызды жана аймагыңызды (атсыз, номерсиз) көрсөтсөк болобу? Айрым сурамжылоолор ушул макулдук менен гана төлөйт.",
    en: "May we show the orderer your age band, gender and region next to your answers (no name or number)? Some surveys require this.",
  },
  yes: { ru: "Да", ky: "Ооба", en: "Yes" },
  no: { ru: "Нет", ky: "Жок", en: "No" },
  done: { ru: "Готово ✓", ky: "Даяр ✓", en: "Done ✓" },
  profileDone: {
    ru: "Готово! Анкета заполнена. Мы пришлём уведомление, когда появится подходящий опрос.",
    ky: "Даяр! Анкета толтурулду. Ылайыктуу сурамжылоо чыкканда билдиребиз.",
    en: "Done! Your profile is complete. We'll notify you when a matching survey appears.",
  },
  menu: { ru: "Меню:", ky: "Меню:", en: "Menu:" },
  btnSurveys: { ru: "📝 Опросы для меня", ky: "📝 Мага сурамжылоолор", en: "📝 Surveys for me" },
  btnBalance: { ru: "💰 Баланс", ky: "💰 Баланс", en: "💰 Balance" },
  btnProfile: { ru: "👤 Анкета", ky: "👤 Анкета", en: "👤 Profile" },
  btnOpenApp: { ru: "Открыть Jooop", ky: "Jooop ачуу", en: "Open Jooop" },
  noSurveys: { ru: "Сейчас подходящих опросов нет. Мы напишем, когда появятся.", ky: "Азыр ылайыктуу сурамжылоо жок. Чыкканда жазабыз.", en: "No matching surveys right now. We'll message you when there are." },
  surveysHead: { ru: "Опросы для вас:", ky: "Сизге сурамжылоолор:", en: "Surveys for you:" },
  appNotReady: { ru: "(Мини-приложение скоро будет доступно.)", ky: "(Мини-тиркеме жакында иштейт.)", en: "(The Mini App will be available soon.)" },
  balance: { ru: "Баланс: <b>{b} сом</b>\nНа проверке: {p} сом\nВыплачено всего: {o} сом", ky: "Баланс: <b>{b} сом</b>\nТекшерүүдө: {p} сом\nБардыгы төлөндү: {o} сом", en: "Balance: <b>{b} som</b>\nPending review: {p} som\nPaid out so far: {o} som" },
  withdrawBtn: { ru: "Вывести на {phone}", ky: "{phone} номерине чыгаруу", en: "Withdraw to {phone}" },
  minPayout: { ru: "Минимальная сумма вывода: {m} сом.", ky: "Эң аз чыгаруу суммасы: {m} сом.", en: "Minimum withdrawal: {m} som." },
  payoutRequested: { ru: "Заявка на {a} сом принята. Выплаты отправляются пакетами, обычно в течение 1–3 рабочих дней.", ky: "{a} сомго арыз кабыл алынды. Төлөмдөр адатта 1–3 иш күнүндө жөнөтүлөт.", en: "Withdrawal of {a} som requested. Payouts are sent in batches, usually within 1–3 working days." },
  deleteConfirm: { ru: "Удалить все ваши данные? Баланс будет потерян. Это нельзя отменить.", ky: "Бардык маалыматтарыңызды өчүрөбүзбү? Баланс жоголот. Муну артка кайтаруу мүмкүн эмес.", en: "Delete all your data? Your balance will be lost. This can't be undone." },
  deleteYes: { ru: "Да, удалить", ky: "Ооба, өчүрүү", en: "Yes, delete" },
  deleted: { ru: "Ваши данные удалены. Спасибо, что были с Jooop.", ky: "Маалыматтарыңыз өчүрүлдү. Jooop менен болгонуңузга рахмат.", en: "Your data has been deleted. Thank you for being part of Jooop." },
  newSurvey: {
    ru: "🆕 Новый опрос для вас: <b>{title}</b>\n{min} мин · {reward} сом",
    ky: "🆕 Сизге жаңы сурамжылоо: <b>{title}</b>\n{min} мүн · {reward} сом",
    en: "🆕 New survey for you: <b>{title}</b>\n{min} min · {reward} som",
  },
  listLine: { ru: "{m} мин · {r} сом · осталось мест: {n}", ky: "{m} мүн · {r} сом · калган орун: {n}", en: "{m} min · {r} som · {n} spots left" },
  som: { ru: "сом", ky: "сом", en: "som" },
  btnStart: { ru: "▶ Начать", ky: "▶ Баштоо", en: "▶ Start" },
  btnInApp: { ru: "Открыть в приложении", ky: "Тиркемеде ачуу", en: "Open in the app" },
  surveyIntro: {
    ru: "<b>{title}</b>\n{desc}\n\n⏱ {min} мин · 💰 {reward} сом\nОтвечайте честно и не спеша: слишком быстрые ответы отправляются на проверку.",
    ky: "<b>{title}</b>\n{desc}\n\n⏱ {min} мүн · 💰 {reward} сом\nЧынчыл жана шашпай жооп бериңиз: өтө тез жооптор текшерүүгө жөнөтүлөт.",
    en: "<b>{title}</b>\n{desc}\n\n⏱ {min} min · 💰 {reward} som\nAnswer honestly and take your time: very fast answers are sent for review.",
  },
  qHead: { ru: "Вопрос {i} из {n}", ky: "{n} суроонун {i}-си", en: "Question {i} of {n}" },
  typeAnswer: { ru: "Напишите ответ сообщением.", ky: "Жообуңузду билдирүү менен жазыңыз.", en: "Type your answer as a message." },
  typeNumber: { ru: "Напишите число.", ky: "Сан жазыңыз.", en: "Type a number." },
  badNumber: { ru: "Нужно число{range}.", ky: "Сан керек{range}.", en: "Please send a number{range}." },
  pickSome: { ru: "Отметьте хотя бы один вариант.", ky: "Жок дегенде бир вариантты белгилеңиз.", en: "Tick at least one option." },
  skip: { ru: "Пропустить", ky: "Өткөрүү", en: "Skip" },
  notEligible: { ru: "Этот опрос вам уже недоступен (места закончились или вы уже отвечали).", ky: "Бул сурамжылоо сизге жеткиликсиз (орун калган жок же жооп бергенсиз).", en: "This survey is no longer available to you (it's full or you've already answered)." },
  doneAccepted: { ru: "✅ Спасибо! Ответ принят, {reward} сом зачислены на баланс.", ky: "✅ Рахмат! Жооп кабыл алынды, балансыңызга {reward} сом түштү.", en: "✅ Thank you! Your answer was accepted and {reward} som added to your balance." },
  doneReview: { ru: "Спасибо! Ответ отправлен на проверку. Деньги придут после одобрения.", ky: "Рахмат! Жооп текшерүүгө жөнөтүлдү. Акча бекитилгенден кийин келет.", en: "Thanks! Your answer is under review. You'll be paid once it's approved." },
  payoutPaid: { ru: "💸 Выплата {a} сом отправлена на {phone}.", ky: "💸 {a} сом {phone} номерине жөнөтүлдү.", en: "💸 Payout of {a} som sent to {phone}." },
  payoutFailed: { ru: "Выплата {a} сом не прошла, деньги вернулись на баланс. Причина: {reason}", ky: "{a} сом төлөнгөн жок, акча балансыңызга кайтты. Себеби: {reason}", en: "Payout of {a} som failed and the money is back on your balance. Reason: {reason}" },
  responseAccepted: { ru: "✅ Ваш ответ на «{title}» одобрен, {reward} сом зачислены.", ky: "✅ «{title}» боюнча жообуңуз бекитилди, {reward} сом түштү.", en: "✅ Your answer to \"{title}\" was approved, {reward} som added." },
  responseRejected: { ru: "Ваш ответ на «{title}» не принят. Причина: {reason}", ky: "«{title}» боюнча жообуңуз кабыл алынган жок. Себеби: {reason}", en: "Your answer to \"{title}\" was not accepted. Reason: {reason}" },
  error: { ru: "Что-то пошло не так. Попробуйте ещё раз.", ky: "Бир нерсе туура эмес болду. Кайра аракет кылыңыз.", en: "Something went wrong. Please try again." },
} as const;

export type Key = keyof typeof T;

export function t(lang: Lang, key: Key, vars: Record<string, string | number> = {}): string {
  let s: string = T[key][lang] ?? T[key].ru;
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export const pickLang = (code?: string): Lang => (code === "ky" ? "ky" : code === "en" ? "en" : "ru");

// Option lists used by the profile questions. Values match the database enums.
export const OPTIONS = {
  gender: [
    { v: "female", ru: "Женский", ky: "Аял", en: "Female" },
    { v: "male", ru: "Мужской", ky: "Эркек", en: "Male" },
    { v: "prefer_not", ru: "Не указывать", ky: "Көрсөтпөйм", en: "Prefer not to say" },
  ],
  region: [
    { v: "bishkek", ru: "Бишкек", ky: "Бишкек", en: "Bishkek" },
    { v: "osh_city", ru: "г. Ош", ky: "Ош ш.", en: "Osh city" },
    { v: "chui", ru: "Чуйская обл.", ky: "Чүй обл.", en: "Chüy" },
    { v: "osh", ru: "Ошская обл.", ky: "Ош обл.", en: "Osh region" },
    { v: "jalal_abad", ru: "Джалал-Абад", ky: "Жалал-Абад", en: "Jalal-Abad" },
    { v: "issyk_kul", ru: "Иссык-Куль", ky: "Ысык-Көл", en: "Issyk-Kul" },
    { v: "naryn", ru: "Нарын", ky: "Нарын", en: "Naryn" },
    { v: "talas", ru: "Талас", ky: "Талас", en: "Talas" },
    { v: "batken", ru: "Баткен", ky: "Баткен", en: "Batken" },
    { v: "abroad", ru: "За рубежом", ky: "Чет өлкөдө", en: "Abroad" },
  ],
  languages: [
    { v: "ky", ru: "Кыргызский", ky: "Кыргызча", en: "Kyrgyz" },
    { v: "ru", ru: "Русский", ky: "Орусча", en: "Russian" },
    { v: "uz", ru: "Узбекский", ky: "Өзбекче", en: "Uzbek" },
    { v: "en", ru: "Английский", ky: "Англисче", en: "English" },
  ],
  occupation: [
    { v: "student", ru: "Учусь", ky: "Окуйм", en: "Student" },
    { v: "employed", ru: "Работаю по найму", ky: "Жалданып иштейм", en: "Employed" },
    { v: "self_employed", ru: "Свой бизнес / ИП", ky: "Өз бизнесим / ЖИ", en: "Self-employed" },
    { v: "teacher", ru: "Учитель / преподаватель", ky: "Мугалим", en: "Teacher" },
    { v: "medical", ru: "Медицина", ky: "Медицина", en: "Medical" },
    { v: "it", ru: "IT", ky: "IT", en: "IT" },
    { v: "agriculture", ru: "Сельское хозяйство", ky: "Айыл чарба", en: "Agriculture" },
    { v: "unemployed", ru: "Не работаю", ky: "Иштебейм", en: "Not working" },
    { v: "retired", ru: "Пенсионер", ky: "Пенсионер", en: "Retired" },
  ],
  operator: [
    { v: "o", ru: "O!", ky: "O!", en: "O!" },
    { v: "beeline", ru: "Beeline", ky: "Beeline", en: "Beeline" },
    { v: "megacom", ru: "MegaCom", ky: "MegaCom", en: "MegaCom" },
    { v: "other", ru: "Другой", ky: "Башка", en: "Other" },
  ],
  banks: [
    { v: "mbank", ru: "MBank", ky: "MBank", en: "MBank" },
    { v: "odengi", ru: "O!Dengi", ky: "O!Dengi", en: "O!Dengi" },
    { v: "optima", ru: "Optima", ky: "Optima", en: "Optima" },
    { v: "bakai", ru: "Bakai", ky: "Bakai", en: "Bakai" },
    { v: "demir", ru: "Demir", ky: "Demir", en: "Demir" },
    { v: "rsk", ru: "РСК", ky: "РСК", en: "RSK" },
    { v: "none", ru: "Нет", ky: "Жок", en: "None" },
  ],
} as const;
