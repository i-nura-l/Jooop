/* "Respondent demo" view: Telegram bot sign-up, then the Jooop Mini App (home, surveys, wallet, profile). */
(function () {
  const { tx, t, fmt, esc } = J;
  const L = (en, ru, ky) => ({ en, ru, ky });

  const C = {
    eyebrow: L("Respondent demo", "Демо для респондента", "Респондент үчүн демо"),
    title: L("What a respondent sees in Telegram", "Что видит респондент в Telegram", "Респондент Telegram'да эмнени көрөт"),
    lede: L("Click through it like a real user: sign up in the bot, then use the Jooop Mini App. Nothing is saved.", "Пройдите путь как настоящий пользователь: регистрация в боте, затем мини-приложение Jooop. Ничего не сохраняется.", "Чыныгы колдонуучудай өтүңүз: ботто катталуу, андан кийин Jooop мини-тиркемеси. Эч нерсе сакталбайт."),
    restart: L("Start sign-up again", "Начать регистрацию заново", "Каттоону кайра баштоо"),
    skip: L("Skip to the app", "Сразу в приложение", "Түз тиркемеге"),
    nowSeeing: L("You're looking at", "Сейчас на экране", "Азыр экранда"),
    ordererSees: L("What the orderer can see", "Что видит заказчик", "Заказчик эмнени көрөт"),
    ordererNothing: L("Only the answers. No name, phone or Telegram.", "Только ответы. Без имени, телефона и Telegram.", "Жооптор гана. Аты, телефону жана Telegram жок."),
    ordererBands: L("Answers + {d}. Never name, phone or Telegram.", "Ответы + {d}. Никогда — имя, телефон или Telegram.", "Жооптор + {d}. Эч качан — аты, телефону же Telegram."),
    explain: {
      chat: L("Sign-up happens in the Telegram bot. “Share my phone number” sends the number Telegram has already verified, so there's no SMS cost. That number is the account and where the money goes.", "Регистрация проходит в Telegram-боте. «Поделиться номером» отправляет номер, который Telegram уже подтвердил, поэтому SMS не нужны. Этот номер — аккаунт и адрес для выплат.", "Каттоо Telegram ботунда өтөт. «Номер менен бөлүшүү» Telegram мурунтан тастыктаган номерди жөнөтөт, ошондуктан SMS керек эмес. Бул номер — аккаунт жана төлөм дареги."),
      home: L("The main menu of the Mini App: balance, Trust Score and the surveys that match this person's profile.", "Главное меню мини-приложения: баланс, рейтинг доверия и опросы, подходящие под анкету.", "Мини-тиркеменин башкы менюсу: баланс, ишеним рейтинги жана анкетага ылайыктуу сурамжылоолор."),
      surveys: L("Only surveys this respondent qualifies for appear here. Reward and time are shown before starting.", "Здесь только опросы, под которые подходит респондент. Оплата и время видны до начала.", "Бул жерде респондент туура келген сурамжылоолор гана. Төлөм жана убакыт башталганга чейин көрүнөт."),
      runner: L("Jooop's own survey engine. It times answers and runs attention checks, which is how quality is scored.", "Собственный движок опросов Jooop. Он замеряет время и проверяет внимательность — так оценивается качество.", "Jooop'тун өз сурамжылоо кыймылдаткычы. Ал убакытты өлчөп, көңүлдү текшерет — сапат ушундай бааланат."),
      wallet: L("Accepted answers add to the balance. Withdrawals go to the wallet linked to the phone number. In Stage 1 they're paid in batches by hand.", "Принятые ответы пополняют баланс. Вывод — на кошелёк, привязанный к номеру. На этапе 1 выплаты вручную пакетами.", "Кабыл алынган жооптор балансты толуктайт. Чыгаруу — номерге байланган капчыкка. 1-этапта төлөмдөр кол менен топтолуп жүргүзүлөт."),
      profile: L("The respondent controls their data: what can be used for matching, what the orderer may see, and deleting everything.", "Респондент управляет своими данными: что можно использовать для подбора, что видит заказчик, и удаление всего.", "Респондент өз маалыматын башкарат: тандоо үчүн эмне колдонулат, заказчик эмнени көрөт жана баарын өчүрүү."),
    },
    // bot chat
    botName: L("Jooop bot", "Jooop бот", "Jooop бот"),
    botSub: L("bot", "бот", "бот"),
    welcome: L("Salam! <b>Jooop</b> pays you for your opinion.\n\nAnswer surveys that fit you and get money on the wallet linked to your number (MBank, O!Dengi, Optima).\n\nTo start, share your phone number. Payouts will go to this number.",
      "Салам! <b>Jooop</b> платит за ваше мнение.\n\nПроходите подходящие вам опросы и получайте деньги на кошелёк, привязанный к номеру (MBank, O!Dengi, Optima).\n\nЧтобы начать, поделитесь номером телефона. На него будут приходить выплаты.",
      "Салам! <b>Jooop</b> пикириңиз үчүн акча төлөйт.\n\nСизге ылайыктуу сурамжылоолорго жооп берип, номериңизге байланган капчыкка (MBank, O!Dengi, Optima) акча алыңыз.\n\nБаштоо үчүн телефон номериңиз менен бөлүшүңүз. Төлөмдөр ушул номерге келет."),
    shareBtn: L("📱 Share my phone number", "📱 Поделиться номером", "📱 Номер менен бөлүшүү"),
    verified: L("✓ Number verified: +996 555 ••• •12", "✓ Номер подтверждён: +996 555 ••• •12", "✓ Номер тастыкталды: +996 555 ••• •12"),
    terms: L("Before we start:\n• Jooop stores your number and profile to match surveys and pay you.\n• Orderers <b>never</b> see your name, number or Telegram.\n• For now, data is stored outside Kyrgyzstan.\n• You can delete everything with /delete.",
      "Перед началом:\n• Jooop хранит номер и анкету, чтобы подбирать опросы и платить вам.\n• Заказчики <b>никогда</b> не видят ваше имя, номер или Telegram.\n• Пока данные хранятся за пределами Кыргызстана.\n• Удалить всё можно командой /delete.",
      "Баштоодон мурун:\n• Jooop сурамжылоо тандоо жана төлөө үчүн номериңизди жана анкетаңызды сактайт.\n• Заказчиктер атыңызды, номериңизди же Telegram'ыңызды <b>эч качан</b> көрүшпөйт.\n• Азырынча маалымат Кыргызстандан сырткары сакталат.\n• /delete менен баарын өчүрө аласыз."),
    agree: L("I agree", "Согласен(на)", "Макулмун"),
    askGender: L("Your gender?", "Ваш пол?", "Жынысыңыз?"),
    askYear: L("What year were you born? (In the real bot you type it.)", "Год рождения? (В настоящем боте вы его вводите.)", "Туулган жылыңыз? (Чыныгы ботто жазасыз.)"),
    askRegion: L("Where do you live?", "Где вы живёте?", "Кайда жашайсыз?"),
    askOperator: L("Your main mobile operator?", "Ваш основной оператор?", "Негизги операторуңуз?"),
    askBanks: L("Which banks or wallets do you use? Tick and press Done.", "Какими банками/кошельками пользуетесь? Отметьте и нажмите «Готово».", "Кайсы банктарды/капчыктарды колдоносуз? Белгилеп, «Даяр» басыңыз."),
    done: L("Done ✓", "Готово ✓", "Даяр ✓"),
    askOpBank: L("May we use your operator and bank to match surveys (e.g. “a survey for MBank customers”)? Orderers won't see them.", "Можно использовать ваш оператор и банк для подбора опросов (например, «опрос для клиентов MBank»)? Заказчики их не увидят.", "Операторуңузду жана банкыңызды сурамжылоо тандоо үчүн колдонсок болобу (мисалы, «MBank кардарлары үчүн»)? Заказчиктер аларды көрүшпөйт."),
    askShare: L("May orderers see your age band, gender and region next to your answers (no name or number)?", "Можно показывать заказчику вашу возрастную группу, пол и регион рядом с ответами (без имени и номера)?", "Жоопторуңуздун жанында заказчикке жаш тобуңузду, жынысыңызды жана аймагыңызды (атсыз, номерсиз) көрсөтсөк болобу?"),
    yes: L("Yes", "Да", "Ооба"), no: L("No", "Нет", "Жок"),
    profileDone: L("Done! Your profile is complete. 3 surveys match you right now.", "Готово! Анкета заполнена. Сейчас вам подходят 3 опроса.", "Даяр! Анкета толтурулду. Азыр сизге 3 сурамжылоо туура келет."),
    openApp: L("Open Jooop", "Открыть Jooop", "Jooop ачуу"),
    // app
    hello: L("Salam, {n}", "Салам, {n}", "Салам, {n}"),
    balance: L("Balance", "Баланс", "Баланс"),
    pending: L("pending review", "на проверке", "текшерүүдө"),
    withdraw: L("Withdraw", "Вывести", "Чыгаруу"),
    trust: L("Trust Score", "Рейтинг доверия", "Ишеним рейтинги"),
    tierNext: L("{t} tier · {p} more points to Gold (better-paid surveys)", "Уровень {t} · ещё {p} баллов до Gold (более дорогие опросы)", "{t} деңгээли · Gold'го чейин {p} упай (кымбатыраак сурамжылоолор)"),
    forYou: L("Surveys for you", "Опросы для вас", "Сизге сурамжылоолор"),
    seeAll: L("See all", "Все", "Баары"),
    left: L("{n} spots left", "осталось {n} мест", "{n} орун калды"),
    noMore: L("You've answered every matching survey. We'll message you in Telegram when new ones appear.", "Вы ответили на все подходящие опросы. Напишем в Telegram, когда появятся новые.", "Ылайыктуу сурамжылоолордун баарына жооп бердиңиз. Жаңылары чыкканда Telegram'га жазабыз."),
    tabs: { home: L("Home", "Главная", "Башкы"), surveys: L("Surveys", "Опросы", "Сурамжылоо"), wallet: L("Wallet", "Кошелёк", "Капчык"), profile: L("Profile", "Профиль", "Профиль") },
    fAll: L("All", "Все", "Баары"), fShort: L("Up to 5 min", "До 5 мин", "5 мүн. чейин"), fPay: L("Highest pay", "Больше оплата", "Көбүрөөк төлөм"),
    start: L("Start", "Начать", "Баштоо"),
    doneBadge: L("Answered", "Отвечено", "Жооп берилди"),
    q: L("Question {i} of {n}", "Вопрос {i} из {n}", "{n} суроонун {i}-си"),
    required: L("Please answer this question.", "Ответьте, пожалуйста.", "Сураныч, жооп бериңиз."),
    low: L("Not at all", "Совсем нет", "Такыр жок"), high: L("Very", "Очень", "Абдан"),
    typeHere: L("Type your answer", "Ваш ответ", "Жообуңуз"),
    thanks: L("Thank you!", "Спасибо!", "Рахмат!"),
    acceptedMsg: L("Your answers passed the checks and were accepted.", "Ответы прошли проверку и приняты.", "Жоопторуңуз текшерүүдөн өтүп, кабыл алынды."),
    bestMsg: L("Accepted. You may also get a bonus if your answers are among the best when the survey closes.", "Принято. Если ваши ответы окажутся среди лучших, после закрытия опроса придёт бонус.", "Кабыл алынды. Жоопторуңуз мыктылардын катарында болсо, сурамжылоо жабылганда бонус келет."),
    randomMsg: L("Accepted. You're also in the prize draw when the survey closes.", "Принято. После закрытия опроса вы участвуете в розыгрыше.", "Кабыл алынды. Сурамжылоо жабылганда утушка катышасыз."),
    toHome: L("Back to home", "На главную", "Башкы бетке"),
    payTo: L("Payout to", "Выплата на", "Төлөм кайда"),
    minPayout: L("Minimum withdrawal is 50 som.", "Минимальная сумма вывода — 50 сом.", "Эң аз чыгаруу — 50 сом."),
    withdrawAll: L("Withdraw {a} som", "Вывести {a} сом", "{a} сом чыгаруу"),
    requested: L("Withdrawal of {a} som requested. Usually paid within 1–3 working days.", "Заявка на вывод {a} сом принята. Обычно 1–3 рабочих дня.", "{a} сом чыгарууга арыз кабыл алынды. Адатта 1–3 иш күнү."),
    history: L("History", "История", "Тарых"),
    hWithdraw: L("Withdrawal to {p}", "Вывод на {p}", "{p} капчыгына чыгаруу"),
    hProcessing: L("processing", "в обработке", "иштетилүүдө"),
    hPaid: L("paid", "выплачено", "төлөндү"),
    hPending: L("pending review", "на проверке", "текшерүүдө"),
    verifiedTg: L("Verified via Telegram", "Подтверждён через Telegram", "Telegram аркылуу тастыкталган"),
    myData: L("My profile", "Моя анкета", "Менин анкетам"),
    edit: L("Edit in bot", "Изменить в боте", "Ботто өзгөртүү"),
    consents: L("My consents", "Мои согласия", "Менин макулдуктарым"),
    cOpBank: L("Use my operator and bank for matching", "Использовать оператор и банк для подбора", "Оператор жана банкымды тандоо үчүн колдонуу"),
    cShare: L("Show orderers my age band, gender, region", "Показывать заказчикам возраст, пол, регион", "Заказчиктерге жаш тобумду, жынысымды, аймагымды көрсөтүү"),
    cMarketing: L("News and offers from Jooop", "Новости и предложения Jooop", "Jooop жаңылыктары жана сунуштары"),
    language: L("Language", "Язык", "Тил"),
    deleteAll: L("Delete my data", "Удалить мои данные", "Маалыматымды өчүрүү"),
    deleteConfirm: L("Delete everything? Your balance will be lost. This can't be undone.", "Удалить всё? Баланс будет потерян. Это нельзя отменить.", "Баарын өчүрөбүзбү? Баланс жоголот. Муну кайтаруу мүмкүн эмес."),
    deleteYes: L("Yes, delete", "Да, удалить", "Ооба, өчүрүү"),
    deleted: L("Data deleted. The demo starts again.", "Данные удалены. Демо начинается заново.", "Маалымат өчүрүлдү. Демо кайра башталат."),
    fields: { gender: L("Gender", "Пол", "Жынысы"), year: L("Birth year", "Год рождения", "Туулган жылы"), region: L("Region", "Регион", "Аймак"), operator: L("Operator", "Оператор", "Оператор"), banks: L("Banks", "Банки", "Банктар"), occupation: L("Occupation", "Занятость", "Иши") },
    occ: L("Teacher", "Учитель", "Мугалим"),
    tierHelp: L("Trust grows with careful answers and drops with failed attention checks.", "Рейтинг растёт за внимательные ответы и падает за проваленные проверки.", "Рейтинг кылдат жооптор үчүн өсүп, текшерүүдөн өтпөсө түшөт."),
  };

  const OPTS = {
    gender: ["female", "male"],
    year: ["1990", "1995", "1998", "2002", "2005"],
    region: ["bishkek", "osh_city", "chui", "osh", "jalal_abad", "issyk_kul", "naryn", "talas", "batken"],
    operator: ["O!", "Beeline", "MegaCom"],
    banks: ["MBank", "O!Dengi", "Optima", "Bakai"],
  };

  const initial = () => ({
    stage: "chat", step: 0,
    p: { gender: null, year: null, region: null, operator: null, banks: [], opBank: null, share: null, marketing: false },
    tab: "home", filter: "all", run: null, done: {}, balance: 340, pending: 90, provider: "MBank", confirmDelete: false,
    history: [
      { demoTitle: L("Coffee shops in Bishkek", "Кофейни Бишкека", "Бишкектин кофеканалары"), a: 90, s: "pending" },
      { demoTitle: L("Online shopping habits", "Онлайн-покупки", "Онлайн соода адаттары"), a: 120, s: "paid" },
      { demoTitle: L("Withdrawal to MBank", "Вывод на MBank", "MBank'ка чыгаруу"), a: -200, s: "paid" },
      { demoTitle: L("Ayil Bank awareness", "Узнаваемость банков", "Банктардын таанымалдуулугу"), a: 220, s: "paid" },
    ],
  });
  let st = initial();
  const skipProfile = { gender: "female", year: "1998", region: "osh", operator: "MegaCom", banks: ["MBank"], opBank: true, share: true, marketing: false };

  // ------------- bot chat -------------
  const STEPS = [
    { key: "phone", bot: () => tx(C.welcome), opts: () => [["share", tx(C.shareBtn)]], reply: true, answer: () => "📱 +996 555 123 412" },
    { key: "terms", bot: () => tx(C.verified) + "\n\n" + tx(C.terms), opts: () => [["yes", tx(C.agree)]], answer: () => tx(C.agree) },
    { key: "gender", bot: () => tx(C.askGender), opts: () => OPTS.gender.map((g) => [g, t("gender." + g)]), answer: (v) => t("gender." + v) },
    { key: "year", bot: () => tx(C.askYear), opts: () => OPTS.year.map((y) => [y, y]), answer: (v) => v },
    { key: "region", bot: () => tx(C.askRegion), opts: () => OPTS.region.map((r) => [r, t("region." + r)]), answer: (v) => t("region." + v) },
    { key: "operator", bot: () => tx(C.askOperator), opts: () => OPTS.operator.map((o) => [o, o]), answer: (v) => v },
    { key: "banks", bot: () => tx(C.askBanks), multi: true, opts: () => OPTS.banks.map((b) => [b, b]), answer: () => st.p.banks.join(", ") },
    { key: "opBank", bot: () => tx(C.askOpBank), opts: () => [["1", tx(C.yes)], ["0", tx(C.no)]], answer: (v) => tx(v ? C.yes : C.no) },
    { key: "share", bot: () => tx(C.askShare), opts: () => [["1", tx(C.yes)], ["0", tx(C.no)]], answer: (v) => tx(v ? C.yes : C.no) },
    { key: "end", bot: () => tx(C.profileDone), opts: () => [["open", tx(C.openApp)]], app: true },
  ];

  function chatHtml() {
    const msgs = [];
    for (let i = 0; i <= st.step; i++) {
      const s = STEPS[i];
      msgs.push(`<div class="tgm bot">${s.bot().replace(/\n/g, "<br>")}</div>`);
      if (i < st.step) {
        const v = s.key === "phone" || s.key === "terms" ? true : st.p[s.key];
        msgs.push(`<div class="tgm me">${esc(s.answer(v))}</div>`);
      }
    }
    const s = STEPS[st.step];
    let kb = "";
    if (s.reply) kb = `<div class="tg-replykb">${s.opts().map(([v, l]) => `<button type="button" data-chat="${v}">${esc(l)}</button>`).join("")}</div>`;
    else {
      const btns = s.opts().map(([v, l]) => `<button type="button" data-chat="${v}" class="${s.app ? "webapp" : ""}">${s.multi && st.p.banks.includes(v) ? "✓ " : ""}${esc(l)}</button>`).join("");
      kb = `<div class="tg-inline ${s.multi || s.key === "region" ? "cols3" : ""}">${btns}${s.multi ? `<button type="button" data-chat="__done" class="wide">${tx(C.done)}</button>` : ""}</div>`;
    }
    return `<div class="tg-head"><span class="tg-ava">${J.logo(22)}</span><div><b>${tx(C.botName)}</b><small>${tx(C.botSub)}</small></div></div>
      <div class="tg-body" id="tgBody">${msgs.join("")}${s.reply ? "" : kb}</div>${s.reply ? kb : ""}`;
  }

  function onChat(v) {
    const s = STEPS[st.step];
    if (s.app) { st.stage = "app"; st.tab = "home"; return; }
    if (s.multi) {
      if (v === "__done") { if (!st.p.banks.length) return; st.step++; return; }
      st.p.banks = st.p.banks.includes(v) ? st.p.banks.filter((b) => b !== v) : [...st.p.banks, v];
      return;
    }
    if (s.key === "opBank" || s.key === "share") st.p[s.key] = v === "1";
    else if (s.key !== "phone" && s.key !== "terms") st.p[s.key] = v;
    st.step++;
  }

  // ------------- mini app -------------
  const available = () => J.SURVEYS.filter((s) => !st.done[s.id]);
  const surveyCard = (s) => `<button type="button" class="sv" data-open="${s.id}" ${st.done[s.id] ? "disabled" : ""}>
      <span class="sv-t">${esc(tx(s.title))}</span>
      <span class="sv-meta"><span class="pill ok">${s.reward} ${t("som")}</span><span class="pill">${s.minutes} ${t("min")}</span>${s.mode !== "fixed" ? `<span class="pill info">${t("mode." + s.mode)}</span>` : ""}${st.done[s.id] ? `<span class="pill">${tx(C.doneBadge)}</span>` : ""}</span>
      <span class="sv-left">${tx(C.left, { n: s.spots })}</span></button>`;

  function homeHtml() {
    const trust = 72 + Object.keys(st.done).length * 3;
    const av = available();
    return `<div class="ma-pad">
      <h3 class="ma-h">${tx(C.hello, { n: "Aizada" })}</h3>
      <div class="bal-card"><span class="k">${tx(C.balance)}</span><span class="bal">${fmt(st.balance)} ${t("som")}</span><span class="small">+${fmt(st.pending)} ${t("som")} ${tx(C.pending)}</span><button type="button" class="btn btn-sm btn-onband" data-tab="wallet">${tx(C.withdraw)}</button></div>
      <div class="trust"><div class="trust-top"><span class="k">${tx(C.trust)}</span><b class="mono">${trust}/100</b></div><div class="bar"><div style="width:${trust}%;background:var(--gold)"></div></div><span class="small muted">${tx(C.tierNext, { t: "Silver", p: Math.max(85 - trust, 0) })}</span></div>
      <div class="ma-row"><h4>${tx(C.forYou)}</h4><button type="button" class="linkbtn" data-tab="surveys">${tx(C.seeAll)}</button></div>
      ${av.length ? av.slice(0, 2).map(surveyCard).join("") : `<p class="small muted">${tx(C.noMore)}</p>`}
    </div>`;
  }

  function surveysHtml() {
    let list = [...J.SURVEYS];
    if (st.filter === "short") list = list.filter((s) => s.minutes <= 5);
    if (st.filter === "pay") list.sort((a, b) => b.reward - a.reward);
    return `<div class="ma-pad"><h3 class="ma-h">${tx(C.forYou)}</h3>
      <div class="chips">${[["all", C.fAll], ["short", C.fShort], ["pay", C.fPay]].map(([v, l]) => `<button type="button" class="chip" data-filter="${v}" aria-pressed="${st.filter === v}">${tx(l)}</button>`).join("")}</div>
      ${list.map(surveyCard).join("")}</div>`;
  }

  function runnerHtml() {
    const r = st.run, s = J.SURVEYS.find((x) => x.id === r.id);
    if (r.finished) {
      const msg = s.mode === "best" ? C.bestMsg : s.mode === "random" ? C.randomMsg : C.acceptedMsg;
      return `<div class="ma-pad center"><div class="big-ok">${tx(C.thanks)}</div><span class="pill ok big">+${s.reward} ${t("som")}</span><p class="small">${tx(msg)}</p><button type="button" class="btn btn-primary" data-exit="1">${tx(C.toHome)}</button></div>`;
    }
    const q = s.questions[r.i];
    const name = "rq_" + q.id;
    let field = "";
    if (q.type === "single" || q.type === "multi") {
      const tp = q.type === "single" ? "radio" : "checkbox";
      field = `<div class="opts">${q.options.map((o) => `<label class="opt"><input type="${tp}" name="${name}" value="${o.id}" ${[].concat(r.a[q.id] || []).includes(o.id) ? "checked" : ""}>${esc(tx(o.text))}</label>`).join("")}</div>`;
    } else if (q.type === "scale") {
      field = `<div class="scale">${[1, 2, 3, 4, 5].map((v) => `<label><input type="radio" name="${name}" value="${v}" ${String(r.a[q.id]) === String(v) ? "checked" : ""}>${v}</label>`).join("")}</div><div class="scale-ends"><span>${tx(C.low)}</span><span>${tx(C.high)}</span></div>`;
    } else if (q.type === "number") {
      field = `<input type="number" id="${name}" name="${name}" min="${q.min}" max="${q.max}" value="${esc(r.a[q.id] ?? "")}" inputmode="numeric">`;
    } else {
      field = `<textarea id="${name}" name="${name}" placeholder="${tx(C.typeHere)}">${esc(r.a[q.id] ?? "")}</textarea>`;
    }
    return `<div class="ma-pad"><span class="k">${esc(tx(s.title))}</span>
      <div class="bar" style="margin:8px 0"><div style="width:${(r.i / s.questions.length) * 100}%;background:var(--accent)"></div></div>
      <span class="k">${tx(C.q, { i: r.i + 1, n: s.questions.length })}</span>
      <div class="qcard"><h4>${esc(tx(q.text))}</h4>${field}${r.err ? `<p class="err">${tx(C.required)}</p>` : ""}</div>
      <div class="nav-row"><button type="button" class="btn btn-ghost btn-sm" data-qback="1">${t("back")}</button><button type="button" class="btn btn-primary btn-sm" data-qnext="1">${r.i === s.questions.length - 1 ? t("submit") : t("next")}</button></div></div>`;
  }

  function walletHtml() {
    const can = st.balance >= 50;
    return `<div class="ma-pad">
      <div class="bal-card"><span class="k">${tx(C.balance)}</span><span class="bal">${fmt(st.balance)} ${t("som")}</span><span class="small">+${fmt(st.pending)} ${t("som")} ${tx(C.pending)}</span></div>
      <label class="lab" for="prov">${tx(C.payTo)}</label>
      <select id="prov">${["MBank", "O!Dengi", "Optima"].map((p) => `<option ${st.provider === p ? "selected" : ""}>${p}</option>`).join("")}</select>
      <p class="small muted mono">+996 555 ••• •12</p>
      <button type="button" class="btn btn-primary" data-withdraw="1" ${can ? "" : "disabled"}>${tx(C.withdrawAll, { a: fmt(st.balance) })}</button>
      ${can ? "" : `<p class="small muted">${tx(C.minPayout)}</p>`}
      <h4 style="margin-top:8px">${tx(C.history)}</h4>
      <ul class="hist">${st.history.map((h) => `<li><span>${esc(tx(h.demoTitle || h.title))}<small>${tx(h.s === "pending" ? C.hPending : h.s === "processing" ? C.hProcessing : C.hPaid)}</small></span><b class="mono ${h.a < 0 ? "" : "plus"}">${h.a > 0 ? "+" : "−"}${fmt(Math.abs(h.a))}</b></li>`).join("")}</ul>
    </div>`;
  }

  function profileHtml() {
    const p = st.p;
    const sw = (key, label) => `<label class="switch"><span>${tx(label)}</span><input type="checkbox" data-consent="${key}" ${p[key] ? "checked" : ""}><span class="knob" aria-hidden="true"></span></label>`;
    if (st.confirmDelete) {
      return `<div class="ma-pad center"><p>${tx(C.deleteConfirm)}</p><div class="nav-row"><button type="button" class="btn btn-ghost btn-sm" data-del="no">${t("cancel")}</button><button type="button" class="btn btn-primary btn-sm" data-del="yes">${tx(C.deleteYes)}</button></div></div>`;
    }
    const rows = [[C.fields.gender, p.gender ? t("gender." + p.gender) : "—"], [C.fields.year, p.year || "—"], [C.fields.region, p.region ? t("region." + p.region) : "—"], [C.fields.occupation, tx(C.occ)], [C.fields.operator, p.operator || "—"], [C.fields.banks, p.banks.join(", ") || "—"]];
    return `<div class="ma-pad">
      <div class="prof-top"><span class="avatar">A</span><div><b>Aizada</b><span class="small mono">+996 555 ••• •12</span><span class="pill ok">✓ ${tx(C.verifiedTg)}</span></div></div>
      <div class="ma-row"><h4>${tx(C.myData)}</h4><button type="button" class="linkbtn" data-restart="1">${tx(C.edit)}</button></div>
      <dl class="kv">${rows.map(([k, v]) => `<dt>${tx(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
      <h4>${tx(C.consents)}</h4>
      ${sw("opBank", C.cOpBank)}${sw("share", C.cShare)}${sw("marketing", C.cMarketing)}
      <p class="small muted">${tx(C.tierHelp)}</p>
      <h4>${tx(C.language)}</h4>
      <div class="seg">${[["ky", "Кыргызча"], ["ru", "Русский"], ["en", "English"]].map(([l, n]) => `<button type="button" data-setlang="${l}" aria-pressed="${J.lang === l}">${n}</button>`).join("")}</div>
      <button type="button" class="btn btn-ghost danger" data-del="ask">${tx(C.deleteAll)}</button>
    </div>`;
  }

  function appHtml() {
    const body = st.run ? runnerHtml() : st.tab === "home" ? homeHtml() : st.tab === "surveys" ? surveysHtml() : st.tab === "wallet" ? walletHtml() : profileHtml();
    const tabs = ["home", "surveys", "wallet", "profile"];
    const icons = {
      home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>', surveys: '<path d="M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h4"/>',
      wallet: '<path d="M3 7h18v12H3z M16 13h2 M3 7l13-4v4"/>', profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    };
    return `<div class="ma-head">${J.logo(20)}<b>Jooop</b><span class="ma-x">✕</span></div>
      <div class="ma-body" id="maBody">${body}</div>
      ${st.run ? "" : `<nav class="ma-tabs">${tabs.map((k) => `<button type="button" data-tab="${k}" aria-current="${st.tab === k ? "page" : "false"}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[k]}</svg>${tx(C.tabs[k])}</button>`).join("")}</nav>`}`;
  }

  // ------------- view -------------
  function screenKey() { return st.stage === "chat" ? "chat" : st.run ? "runner" : st.tab; }
  function ordererView() {
    if (!st.p.share) return tx(C.ordererNothing);
    const age = st.p.year ? (() => { const a = 2026 - +st.p.year; return a < 25 ? "18–24" : a < 35 ? "25–34" : a < 45 ? "35–44" : "45+"; })() : "—";
    return tx(C.ordererBands, { d: [age, st.p.gender ? t("gender." + st.p.gender) : "", st.p.region ? t("region." + st.p.region) : ""].filter(Boolean).join(" · ") });
  }

  let rootEl;
  function render(root) {
    rootEl = root;
    root.innerHTML = `<section class="sec demo"><div class="wrap demo-grid">
      <div class="demo-side">
        <span class="eyebrow">${tx(C.eyebrow)}</span>
        <h1 class="demo-h1">${tx(C.title)}</h1>
        <p class="lede">${tx(C.lede)}</p>
        <div class="explain"><span class="k">${tx(C.nowSeeing)}</span><p id="explain" aria-live="polite">${tx(C.explain[screenKey()])}</p></div>
        <div class="explain alt"><span class="k">${tx(C.ordererSees)}</span><p id="ordSees">${ordererView()}</p></div>
        <div class="hero-cta"><button type="button" class="btn btn-ghost btn-sm" data-restart="1">${tx(C.restart)}</button>${st.stage === "chat" ? `<button type="button" class="btn btn-dark btn-sm" data-skip="1">${tx(C.skip)}</button>` : ""}</div>
        <span class="pill warn">${t("demoBadge")}</span>
      </div>
      <div class="phone-frame"><div class="phone-notch"></div><div class="phone-screen ${st.stage}" id="screen">${st.stage === "chat" ? chatHtml() : appHtml()}</div></div>
    </div></section>`;
    const body = root.querySelector("#tgBody"); if (body) body.scrollTop = body.scrollHeight;
    bind(root);
  }

  function collect() {
    const r = st.run, s = J.SURVEYS.find((x) => x.id === r.id), q = s.questions[r.i];
    const name = "rq_" + q.id, scr = rootEl.querySelector("#screen");
    if (q.type === "multi") r.a[q.id] = [...scr.querySelectorAll(`input[name="${name}"]:checked`)].map((x) => x.value);
    else if (q.type === "single" || q.type === "scale") r.a[q.id] = (scr.querySelector(`input[name="${name}"]:checked`) || {}).value;
    else r.a[q.id] = (scr.querySelector(`[name="${name}"]`) || {}).value;
    return { s, q };
  }

  function bind(root) {
    const re = () => render(root);
    root.querySelectorAll("[data-chat]").forEach((b) => (b.onclick = () => { onChat(b.dataset.chat); re(); }));
    root.querySelectorAll("[data-skip]").forEach((b) => (b.onclick = () => { st.p = { ...skipProfile }; st.step = STEPS.length - 1; st.stage = "app"; st.tab = "home"; re(); }));
    root.querySelectorAll("[data-restart]").forEach((b) => (b.onclick = () => { const keep = { done: st.done, balance: st.balance, history: st.history, pending: st.pending }; st = { ...initial(), ...keep }; re(); }));
    root.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { st.tab = b.dataset.tab; st.confirmDelete = false; re(); }));
    root.querySelectorAll("[data-filter]").forEach((b) => (b.onclick = () => { st.filter = b.dataset.filter; re(); }));
    root.querySelectorAll("[data-open]").forEach((b) => (b.onclick = () => { st.run = { id: b.dataset.open, i: 0, a: {}, err: false }; re(); }));
    root.querySelectorAll("[data-qback]").forEach((b) => (b.onclick = () => { collect(); if (st.run.i === 0) st.run = null; else { st.run.i--; st.run.err = false; } re(); }));
    root.querySelectorAll("[data-qnext]").forEach((b) => (b.onclick = () => {
      const { s, q } = collect(); const v = st.run.a[q.id];
      if (!q.optional && (v == null || v === "" || (Array.isArray(v) && !v.length))) { st.run.err = true; return re(); }
      st.run.err = false;
      if (st.run.i < s.questions.length - 1) st.run.i++;
      else {
        st.run.finished = true; st.done[s.id] = true; st.balance += s.reward;
        st.history.unshift({ title: s.title, a: s.reward, s: "paid" });
      }
      re();
    }));
    root.querySelectorAll("[data-exit]").forEach((b) => (b.onclick = () => { st.run = null; st.tab = "home"; re(); }));
    const prov = root.querySelector("#prov"); if (prov) prov.onchange = (e) => { st.provider = e.target.value; };
    root.querySelectorAll("[data-withdraw]").forEach((b) => (b.onclick = () => {
      const a = st.balance;
      const title = {}; ["en", "ru", "ky"].forEach((l) => { title[l] = C.hWithdraw[l].replace("{p}", st.provider); });
      st.history.unshift({ demoTitle: title, a: -a, s: "processing" });
      st.balance = 0; J.toast(tx(C.requested, { a: fmt(a) })); re();
    }));
    root.querySelectorAll("[data-consent]").forEach((c) => (c.onchange = () => { st.p[c.dataset.consent] = c.checked; root.querySelector("#ordSees").textContent = ordererView(); }));
    root.querySelectorAll("[data-setlang]").forEach((b) => (b.onclick = () => J.setLang(b.dataset.setlang)));
    root.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => {
      const v = b.dataset.del;
      if (v === "ask") st.confirmDelete = true;
      else if (v === "no") st.confirmDelete = false;
      else { st = initial(); J.toast(tx(C.deleted)); }
      re();
    }));
  }

  J.views.respondent = { render, title: () => t("nav.respondent") };
})();
