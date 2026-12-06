/* "Orderer demo" view: the client cabinet. Overview, new survey (targeting, price, AI check), results, billing, add-ons, organisation. */
(function () {
  const { tx, t, fmt, esc } = J;
  const L = (en, ru, ky) => ({ en, ru, ky });

  const C = {
    org: L("Demo NGO", "Демо НКО", "Демо ӨЭУ"),
    nav: {
      overview: L("Overview", "Обзор", "Жалпы көрүнүш"), new: L("New survey", "Новый опрос", "Жаңы сурамжылоо"), results: L("Results", "Результаты", "Жыйынтыктар"),
      billing: L("Billing & escrow", "Оплата и эскроу", "Төлөм жана эскроу"), addons: L("Add-on services", "Доп. услуги", "Кошумча кызматтар"), org: L("Organisation", "Организация", "Уюм"),
    },
    hint: L("This is the orderer's cabinet on the website. Everything here is clickable demo data.", "Это кабинет заказчика на сайте. Всё здесь — кликабельные демо-данные.", "Бул сайттагы заказчиктин кабинети. Бул жердеги баары — басылуучу демо маалымат."),
    // overview
    welcome: L("Good afternoon", "Добрый день", "Кутман күн"),
    kLive: L("Live surveys", "Активные опросы", "Активдүү сурамжылоолор"), kAnswers: L("Accepted answers this month", "Принятых ответов за месяц", "Айдагы кабыл алынган жооптор"),
    kEscrow: L("In escrow", "В эскроу", "Эскроудо"), kQuality: L("Average quality", "Среднее качество", "Орточо сапат"),
    mySurveys: L("My surveys", "Мои опросы", "Менин сурамжылоолорум"),
    colSurvey: L("Survey", "Опрос", "Сурамжылоо"), colStatus: L("Status", "Статус", "Абалы"), colProgress: L("Answers", "Ответы", "Жооптор"), colQuality: L("Quality", "Качество", "Сапат"), colCost: L("Cost", "Стоимость", "Наркы"),
    status: { live: L("Live", "Идёт", "Жүрүүдө"), awaiting_payment: L("Awaiting payment", "Ждёт оплаты", "Төлөм күтүүдө"), settled: L("Completed", "Завершён", "Аяктады"), moderation: L("In review", "На проверке", "Текшерүүдө") },
    open: L("Open", "Открыть", "Ачуу"),
    createCta: L("New survey", "Новый опрос", "Жаңы сурамжылоо"),
    // new survey
    s1: L("Basics", "Основное", "Негизги"), s2: L("Questions", "Вопросы", "Суроолор"), s3: L("Who should answer", "Кто должен ответить", "Ким жооп бериши керек"), s4: L("Size and payout", "Объём и выплаты", "Көлөмү жана төлөмдөр"),
    fTitle: L("Survey title", "Название опроса", "Сурамжылоонун аталышы"),
    fLang: L("Survey language", "Язык опроса", "Сурамжылоонун тили"),
    langBoth: L("Kyrgyz + Russian", "Кыргызский + русский", "Кыргызча + орусча"),
    addQ: L("Add question", "Добавить вопрос", "Суроо кошуу"),
    newQ: L("New question", "Новый вопрос", "Жаңы суроо"),
    qTypes: { single: L("One choice", "Один вариант", "Бир вариант"), multi: L("Several choices", "Несколько вариантов", "Бир нече вариант"), scale: L("Scale 1–5", "Шкала 1–5", "1–5 шкала"), text: L("Open answer", "Открытый ответ", "Ачык жооп") },
    remove: L("Remove", "Удалить", "Өчүрүү"),
    age: L("Age", "Возраст", "Жашы"), gender: L("Gender", "Пол", "Жынысы"), any: L("Any", "Любой", "Баары"),
    regions: L("Regions", "Регионы", "Аймактар"), languages: L("Answer language", "Язык ответа", "Жооп тили"),
    profession: L("Profession", "Профессия", "Кесиби"),
    profs: { student: L("Students", "Студенты", "Студенттер"), teacher: L("Teachers", "Учителя", "Мугалимдер"), medical: L("Medical", "Медики", "Медиктер"), it: L("IT", "IT", "IT"), business: L("Own business", "Свой бизнес", "Өз бизнеси") },
    opBank: L("Operator and bank users", "Абоненты и клиенты банков", "Абоненттер жана банк кардарлары"),
    opBankNote: L("Only respondents who opted in to this kind of matching. You never see who they are.", "Только респонденты, давшие согласие на такой подбор. Вы не видите, кто они.", "Мындай тандоого макулдук берген респонденттер гана. Алардын ким экенин көрбөйсүз."),
    quota: L("Equal quotas by gender (50/50)", "Равные квоты по полу (50/50)", "Жынысы боюнча бирдей квоталар (50/50)"),
    completes: L("Answers needed", "Нужно ответов", "Керектүү жооптор"),
    length: L("Estimated length", "Примерная длина", "Болжолдуу узундугу"),
    payout: L("Reward mode for respondents", "Как платить респондентам", "Респонденттерге кантип төлөө"),
    summary: L("Summary", "Итого", "Жыйынтык"),
    matching: L("Panel members who match", "Подходящих участников панели", "Туура келген панель катышуучулары"),
    delivery: L("Delivery", "Срок", "Мөөнөт"),
    days: L("about {d} days", "около {d} дн.", "болжол {d} күн"),
    notEnough: L("Not enough matching people. Widen the filters or lower the number.", "Недостаточно подходящих людей. Расширьте фильтры или уменьшите объём.", "Туура келген адамдар жетишсиз. Чыпкаларды кеңейтиңиз же санын азайтыңыз."),
    perAnswer: L("Price per verified answer", "Цена за проверенный ответ", "Текшерилген жооп үчүн баа"),
    rewardLine: L("of which respondent reward", "из них вознаграждение", "анын ичинен сыйлык"),
    buffer: L("Replacement buffer (refundable)", "Резерв на замену (возвратный)", "Алмаштыруу резерви (кайтарылат)"),
    total: L("Total to escrow", "Итого в эскроу", "Эскроуга бардыгы"),
    aiCheck: L("Run AI check", "Запустить ИИ-проверку", "ЖИ текшерүүсүн иштетүү"),
    aiOk: L("AI check passed. No personal identifiers, political or sensitive questions found.", "ИИ-проверка пройдена. Личных данных, политических или чувствительных вопросов нет.", "ЖИ текшерүүсүнөн өттү. Жеке маалымат, саясий же сезимтал суроолор табылган жок."),
    aiFlag: L("AI check found {n} issue(s). Fix them, or submit and a person will review.", "ИИ нашёл замечаний: {n}. Исправьте или отправьте — проверит человек.", "ЖИ {n} эскертүү тапты. Оңдоңуз же жөнөтүңүз — адам текшерет."),
    flagKinds: {
      personal: L("asks for personal identifiers (name, phone, ID, address). Jooop never passes these on.", "запрашивает личные данные (имя, телефон, документ, адрес). Jooop их не передаёт.", "жеке маалыматты сурайт (аты, телефон, документ, дарек). Jooop аларды бербейт."),
      political: L("political polling is out of scope until legal review.", "политические опросы — только после проверки юриста.", "саясий сурамжылоо — юрист текшергенден кийин гана."),
      sensitive: L("sensitive topic (religion, ethnicity, health). Needs a reason and explicit consent.", "чувствительная тема (религия, национальность, здоровье). Нужны обоснование и явное согласие.", "сезимтал тема (дин, улут, ден соолук). Негиздеме жана ачык макулдук керек."),
    },
    submitPay: L("Submit and get invoice", "Отправить и получить счёт", "Жөнөтүп, эсеп алуу"),
    submitted: L("Survey submitted. Pay the invoice in Billing to launch it.", "Опрос отправлен. Оплатите счёт в разделе «Оплата», чтобы запустить.", "Сурамжылоо жөнөтүлдү. Иштетүү үчүн «Төлөм» бөлүмүндө эсепти төлөңүз."),
    needTitle: L("Add a title and at least one question.", "Добавьте название и хотя бы один вопрос.", "Аталыш жана жок дегенде бир суроо кошуңуз."),
    // results
    pick: L("Survey", "Опрос", "Сурамжылоо"),
    quotas: L("Quotas", "Квоты", "Квоталар"),
    qWomen: L("Women", "Женщины", "Аялдар"), qMen: L("Men", "Мужчины", "Эркектер"), qOutside: L("Outside Bishkek", "Вне Бишкека", "Бишкектен тышкары"),
    answersTo: L("Answers", "Ответы", "Жооптор"),
    avg: L("Average {v} of 5", "В среднем {v} из 5", "Орточо 5тен {v}"),
    aiSummary: L("AI summary of open answers (demo)", "ИИ-сводка открытых ответов (демо)", "Ачык жооптордун ЖИ кыскача баяны (демо)"),
    themes: L("More buses on evening routes (34%) · Cleaner, newer vehicles (21%) · Fixed timetables at stops (18%) · Card payment everywhere (12%)", "Больше автобусов вечером (34%) · Чистый, новый транспорт (21%) · Расписание на остановках (18%) · Оплата картой везде (12%)", "Кечки каттамдарда көбүрөөк автобус (34%) · Таза, жаңы унаалар (21%) · Аялдамаларда график (18%) · Бардык жерде карта менен төлөө (12%)"),
    responses: L("Responses", "Ответы респондентов", "Респонденттердин жооптору"),
    privacyNote: L("Names, phone numbers and Telegram accounts are never shown. Each respondent has a code.", "Имена, номера и Telegram-аккаунты никогда не показываются. У каждого респондента — код.", "Аттары, номерлери жана Telegram аккаунттары эч качан көрсөтүлбөйт. Ар бир респонденттин коду бар."),
    cKey: L("Code", "Код", "Код"), cAge: L("Age", "Возраст", "Жашы"), cRegion: L("Region", "Регион", "Аймак"), cTime: L("Time", "Время", "Убакыт"), cQ: L("Quality", "Качество", "Сапат"), cState: L("Status", "Статус", "Абалы"),
    accepted: L("accepted", "принят", "кабыл алынды"), rejected: L("rejected, replaced", "отклонён, заменён", "четке кагылды, алмаштырылды"), review: L("needs review", "нужна проверка", "текшерүү керек"),
    accept: L("Accept", "Принять", "Кабыл алуу"), reject: L("Reject", "Отклонить", "Четке кагуу"),
    flags: { too_fast: L("too fast", "слишком быстро", "өтө тез"), attention: L("failed attention check", "не прошёл проверку внимания", "көңүл текшерүүсүнөн өткөн жок"), straight: L("same answer everywhere", "одинаковые ответы", "бирдей жооптор") },
    export: L("Export CSV", "Экспорт CSV", "CSV экспорт"),
    exported: L("CSV with {n} accepted answers prepared.", "CSV с {n} принятыми ответами готов.", "{n} кабыл алынган жооп менен CSV даяр."),
    noAnswers: L("No answers yet. They appear here as soon as respondents finish.", "Ответов пока нет. Они появятся, как только респонденты закончат.", "Азырынча жооп жок. Респонденттер бүткөндө ушул жерде пайда болот."),
    // billing
    escrowTitle: L("Escrow by survey", "Эскроу по опросам", "Сурамжылоолор боюнча эскроу"),
    bDeposited: L("Deposited", "Внесено", "Салынды"), bPaid: L("Paid out", "Выплачено", "Төлөндү"), bLeft: L("Remaining", "Остаток", "Калдык"),
    credit: L("Refunded to your balance", "Возвращено на баланс", "Балансыңызга кайтарылды"),
    invoices: L("Invoices", "Счета", "Эсептер"),
    invFor: L("Invoice for “{s}”", "Счёт за «{s}»", "«{s}» үчүн эсеп"),
    payDemo: L("Mark as paid (demo)", "Отметить оплату (демо)", "Төлөндү деп белгилөө (демо)"),
    paidLaunch: L("Payment confirmed. The survey is live and respondents are being invited.", "Оплата подтверждена. Опрос запущен, респонденты получают приглашения.", "Төлөм тастыкталды. Сурамжылоо иштеп, респонденттер чакырылууда."),
    paid: L("Paid", "Оплачен", "Төлөндү"),
    bankDetails: L("Pay by bank transfer to Jooop's account (details will be on the real invoice). In Stage 1 a person confirms the payment.", "Оплата банковским переводом на счёт Jooop (реквизиты в настоящем счёте). На этапе 1 оплату подтверждает человек.", "Jooop'тун эсебине банк которуу менен төлөө (реквизиттер чыныгы эсепте). 1-этапта төлөмдү адам тастыктайт."),
    howEscrow: L("How escrow works: your prepayment is held per survey. Each accepted answer releases the reward to the respondent and Jooop's fee. Rejected answers cost nothing and are replaced. When the survey closes, what's left comes back to your balance.", "Как работает эскроу: предоплата хранится отдельно по каждому опросу. За каждый принятый ответ списываются вознаграждение и комиссия Jooop. Отклонённые ответы бесплатны и заменяются. После закрытия опроса остаток возвращается на баланс.", "Эскроу кантип иштейт: алдын ала төлөм ар бир сурамжылоо боюнча өзүнчө сакталат. Ар бир кабыл алынган жооп үчүн сыйлык жана Jooop комиссиясы чыгат. Четке кагылган жооптор акысыз жана алмаштырылат. Сурамжылоо жабылганда калганы балансыңызга кайтат."),
    // addons
    addonsLede: L("Extra services on top of answers. Prices are estimates; Jooop sends a quote.", "Дополнительные услуги к ответам. Цены — оценка, Jooop пришлёт точное предложение.", "Жоопторго кошумча кызматтар. Баалар болжолдуу, Jooop так сунуш жөнөтөт."),
    addons: [
      ["analysis", L("Analysis report", "Аналитический отчёт", "Аналитикалык отчет"), L("Charts, cross-tabs and key findings in a report you can share with donors.", "Графики, таблицы и выводы в отчёте для доноров и руководства.", "Донорлор жана жетекчилик үчүн графиктер, таблицалар жана жыйынтыктар."), "15 000–40 000"],
      ["audit", L("Data audit", "Аудит данных", "Маалымат аудити"), L("An independent check of sample quality and fraud filtering, with a signed summary.", "Независимая проверка качества выборки и фильтрации, с подписанным заключением.", "Тандоонун сапатын жана чыпкалоону көз карандысыз текшерүү, кол коюлган корутунду менен."), "10 000"],
      ["weighting", L("Census weighting", "Взвешивание по переписи", "Каттоо боюнча салмактоо"), L("Weights by age, gender and region from National Statistical Committee data.", "Веса по возрасту, полу и региону по данным Нацстатком.", "Улуттук статистика комитетинин маалыматы боюнча жашы, жынысы жана аймагы боюнча салмактар."), "8 000"],
      ["translation", L("Translation KY ⇄ RU", "Перевод КЫР ⇄ РУС", "Которуу КЫР ⇄ ОРУС"), L("Professional translation of the questionnaire so both language groups can answer.", "Профессиональный перевод анкеты, чтобы ответить могли обе языковые группы.", "Эки тил тобу тең жооп бере алгыдай анкетаны кесипкөй которуу."), "3 000"],
      ["design", L("Questionnaire design", "Разработка анкеты", "Анкета түзүү"), L("A researcher turns your goal into a tested questionnaire.", "Исследователь превращает вашу цель в проверенную анкету.", "Изилдөөчү максатыңызды текшерилген анкетага айландырат."), "12 000"],
    ],
    request: L("Request", "Заказать", "Заказ кылуу"), requested: L("Requested · quote coming", "Заказано · ждите предложение", "Заказ берилди · сунуш күтүңүз"),
    // org
    orgType: L("Type", "Тип", "Түрү"), ngo: L("NGO", "НКО", "ӨЭУ"), verifiedOrg: L("Verified by Jooop", "Проверено Jooop", "Jooop тарабынан текшерилген"),
    contact: L("Contact", "Контакт", "Байланыш"), team: L("Team", "Команда", "Команда"),
    roleOwner: L("owner", "владелец", "ээси"), roleAnalyst: L("analyst", "аналитик", "аналитик"),
    youGet: L("What you get from Jooop", "Что вы получаете от Jooop", "Jooop'тон эмне аласыз"),
    getList: [L("Answers with a respondent code, age band, gender and region (when the respondent consented)", "Ответы с кодом респондента, возрастной группой, полом и регионом (при согласии респондента)", "Респонденттин коду, жаш тобу, жынысы жана аймагы менен жооптор (респондент макул болсо)"), L("Quality score and flags for every answer", "Оценка качества и отметки для каждого ответа", "Ар бир жооп үчүн сапат баасы жана белгилер"), L("Free replacement of answers that fail checks", "Бесплатная замена ответов, не прошедших проверку", "Текшерүүдөн өтпөгөн жоопторду акысыз алмаштыруу")],
    neverGet: L("Never: names, phone numbers, Telegram accounts, exact birth dates.", "Никогда: имена, номера телефонов, Telegram-аккаунты, точные даты рождения.", "Эч качан: аттар, телефон номерлери, Telegram аккаунттары, так туулган күндөр."),
  };

  const REGION_SHARE = { bishkek: 0.35, osh_city: 0.1, chui: 0.15, osh: 0.12, jalal_abad: 0.1, issyk_kul: 0.06, naryn: 0.04, talas: 0.04, batken: 0.04 };
  const PANEL = 12000; // demo panel size

  const initialNew = () => ({
    title: L("Youth employment in Chüy and Osh", "Занятость молодёжи в Чуйской и Ошской областях", "Чүй жана Ош облустарындагы жаштардын иш менен камсыз болушу"),
    lang: "both",
    questions: [
      { type: "single", text: L("Do you currently have paid work?", "Есть ли у вас сейчас оплачиваемая работа?", "Азыр акы төлөнүүчү ишиңиз барбы?") },
      { type: "scale", text: L("How hard was it to find your current or last job?", "Насколько трудно было найти текущую или последнюю работу?", "Азыркы же акыркы ишиңизди табуу канчалык кыйын болду?") },
      { type: "multi", text: L("Where do you look for jobs?", "Где вы ищете работу?", "Жумушту кайдан издейсиз?") },
      { type: "text", text: L("Please write your full name and phone number", "Укажите ваше ФИО и номер телефона", "Аты-жөнүңүздү жана телефон номериңизди жазыңыз") },
    ],
    ageMin: 18, ageMax: 30, genders: [], regions: ["chui", "osh"], languages: ["ky", "ru"], profs: [], operators: [], banks: [],
    quota: true, n: 300, minutes: 10, mode: "fixed", ai: null,
  });

  const st = {
    page: "overview",
    surveys: [
      { id: "transport", title: J.SURVEYS[0].title, status: "live", target: 200, got: 157, quality: 0.89, price: 260, reward: 60 },
      { id: "banking", title: J.SURVEYS[1].title, status: "live", target: 150, got: 38, quality: 0.86, price: 340, reward: 90 },
      { id: "baseline", title: L("Household income baseline 2026", "Базовое исследование доходов семей 2026", "Үй-бүлөлөрдүн кирешеси боюнча базалык изилдөө 2026"), status: "settled", target: 400, got: 400, quality: 0.91, price: 300, reward: 70 },
    ],
    nw: initialNew(),
    resultsId: "transport",
    responses: null,
    addons: {},
    credit: 18450,
  };

  // deterministic fake responses
  function makeResponses() {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const ages = ["18–24", "25–34", "35–44", "45–54"], regs = ["bishkek", "osh_city", "chui", "osh"], gs = ["female", "male"];
    const rows = [];
    for (let i = 0; i < 14; i++) {
      const flagged = i === 2 || i === 6 || i === 11;
      const q = flagged ? 0.35 + rnd() * 0.2 : 0.8 + rnd() * 0.19;
      rows.push({
        key: "R-" + Math.floor(rnd() * 0xffffffff).toString(16).toUpperCase().padStart(8, "0").slice(0, 6),
        age: ages[Math.floor(rnd() * 4)], g: gs[i % 2], region: regs[Math.floor(rnd() * 4)],
        mins: flagged && i !== 11 ? 1 + Math.floor(rnd() * 2) : 5 + Math.floor(rnd() * 7), quality: q,
        flag: i === 2 ? "too_fast" : i === 6 ? "attention" : i === 11 ? "straight" : null,
        state: flagged ? "review" : "accepted",
      });
    }
    return rows;
  }

  // ---------- estimates ----------
  function estimate(nw) {
    let f = Math.min(1, Math.max(0.02, (nw.ageMax - nw.ageMin + 1) / 48)) * 1.3;
    if (nw.genders.length === 1) f *= 0.5;
    if (nw.regions.length) f *= nw.regions.reduce((a, r) => a + REGION_SHARE[r], 0);
    if (nw.languages.length === 1) f *= nw.languages[0] === "ky" ? 0.8 : 0.6;
    if (nw.profs.length) f *= nw.profs.length * 0.07;
    if (nw.operators.length) f *= 0.7 * nw.operators.length * 0.33;
    if (nw.banks.length) f *= 0.6 * Math.min(1, nw.banks.length * 0.45);
    const matching = Math.round(PANEL * Math.min(f, 1));
    let diff = 1;
    if (nw.genders.length || nw.regions.length || nw.ageMax - nw.ageMin < 40 || nw.quota) diff += 0.25;
    if (nw.profs.length || nw.operators.length || nw.banks.length) diff += 0.35;
    const price = Math.round(((140 + 16 * nw.minutes) * diff) / 10) * 10;
    const reward = Math.round((7 * nw.minutes * diff) / 5) * 5;
    const buffer = Math.round(reward * nw.n * 0.15);
    const feasible = matching >= nw.n * 2.5;
    const days = Math.max(2, Math.ceil(nw.n / Math.max(1, matching * 0.08)));
    return { matching, price, reward, buffer, total: price * nw.n + buffer, feasible, days };
  }

  const RULES = [
    ["personal", /\b(full name|your name|phone|passport|address|id number)\b|фио|фамили|имя|телефон|паспорт|адрес|аты-жөн|дарек/i],
    ["political", /\b(vote|election|president|party)\b|выбор|президент|партия|шайлоо/i],
    ["sensitive", /\b(religio|ethnic|nationality|diagnos)\w*|религи|национальн|диагноз|улут|дин /i],
  ];
  function aiCheck(nw) {
    const flags = [];
    nw.questions.forEach((q, i) => {
      const text = typeof q.text === "object" ? Object.values(q.text).join(" ") : q.text;
      RULES.forEach(([kind, re]) => { if (re.test(text)) flags.push({ i, kind }); });
    });
    return flags;
  }

  // ---------- pages ----------
  const statusPill = (s) => `<span class="pill ${s === "live" ? "ok" : s === "awaiting_payment" ? "warn" : s === "moderation" ? "info" : ""}">${tx(C.status[s])}</span>`;

  function overview() {
    const live = st.surveys.filter((s) => s.status === "live");
    const escrow = st.surveys.filter((s) => s.status === "live").reduce((a, s) => a + (s.target - s.got) * s.price + Math.round(s.target * s.reward * 0.15), 0);
    const accepted = st.surveys.reduce((a, s) => a + (s.status === "settled" ? 0 : s.got), 0) + 317;
    return `<div class="page-head"><div><span class="k">${tx(C.welcome)}</span><h2>${tx(C.org)}</h2></div><button type="button" class="btn btn-primary" data-go="new">+ ${tx(C.createCta)}</button></div>
      <div class="kpis">
        <div class="kpi"><span class="k">${tx(C.kLive)}</span><b>${live.length}</b></div>
        <div class="kpi"><span class="k">${tx(C.kAnswers)}</span><b>${fmt(accepted)}</b></div>
        <div class="kpi"><span class="k">${tx(C.kEscrow)}</span><b>${fmt(escrow)} <small>${t("som")}</small></b></div>
        <div class="kpi"><span class="k">${tx(C.kQuality)}</span><b>0.89</b></div>
      </div>
      <h3 class="sub">${tx(C.mySurveys)}</h3>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>${tx(C.colSurvey)}</th><th>${tx(C.colStatus)}</th><th>${tx(C.colProgress)}</th><th>${tx(C.colQuality)}</th><th>${tx(C.colCost)}</th><th><span class="sr-only">${t("next")}</span></th></tr></thead><tbody>
      ${st.surveys.map((s) => `<tr><td><b>${esc(tx(s.title))}</b></td><td>${statusPill(s.status)}</td>
        <td><div class="prog"><div class="bar"><div style="width:${(s.got / s.target) * 100}%"></div></div><span class="mono small">${s.got}/${s.target}</span></div></td>
        <td class="mono">${s.got ? s.quality.toFixed(2) : "—"}</td><td class="mono">${fmt(s.target * s.price)} ${t("som")}</td>
        <td>${s.status === "awaiting_payment" ? `<button type="button" class="btn btn-sm btn-ghost" data-go="billing">${tx(C.nav.billing)}</button>` : `<button type="button" class="btn btn-sm btn-ghost" data-results="${s.id}">${tx(C.open)}</button>`}</td></tr>`).join("")}
      </tbody></table></div>`;
  }

  function summaryHtml(nw) {
    const e = estimate(nw), flags = nw.ai || [];
    return `
        <h3>${tx(C.summary)}</h3>
        <div class="sum-row"><span>${tx(C.matching)}</span><b class="mono">${fmt(e.matching)}</b></div>
        <div class="sum-row"><span>${tx(C.delivery)}</span><b>${e.feasible ? tx(C.days, { d: e.days }) : "—"}</b></div>
        ${e.feasible ? "" : `<p class="flag">${tx(C.notEnough)}</p>`}
        <hr>
        <div class="sum-row"><span>${tx(C.perAnswer)}</span><b class="mono">${fmt(e.price)} ${t("som")}</b></div>
        <div class="sum-row sub"><span>${tx(C.rewardLine)}</span><span class="mono">${fmt(e.reward)} ${t("som")}</span></div>
        <div class="sum-row"><span>× ${fmt(nw.n)}</span><b class="mono">${fmt(e.price * nw.n)} ${t("som")}</b></div>
        <div class="sum-row"><span>${tx(C.buffer)}</span><b class="mono">${fmt(e.buffer)} ${t("som")}</b></div>
        <div class="sum-row total"><span>${tx(C.total)}</span><b class="mono">${fmt(e.total)} ${t("som")}</b></div>
        <span class="pill">${t("estimate")}</span>
        <button type="button" class="btn btn-ghost" data-ai="1">${tx(C.aiCheck)}</button>
        ${nw.ai ? `<p class="${flags.length ? "flag" : "okmsg"}">${flags.length ? tx(C.aiFlag, { n: flags.length }) : tx(C.aiOk)}</p>` : ""}
        <button type="button" class="btn btn-primary" data-submit="1" ${e.feasible ? "" : "disabled"}>${tx(C.submitPay)}</button>
`;
  }

  function newSurvey() {
    const nw = st.nw, e = estimate(nw);
    const chip = (group, v, label) => `<button type="button" class="chip" data-chip="${group}" data-v="${v}" aria-pressed="${nw[group].includes(v)}">${esc(label)}</button>`;
    const flags = nw.ai || [];
    return `<div class="page-head"><h2>${tx(C.nav.new)}</h2></div>
    <div class="new-grid">
      <div class="new-main">
        <div class="card"><h3><span class="num">1</span>${tx(C.s1)}</h3>
          <label class="lab" for="nwTitle">${tx(C.fTitle)}</label><input type="text" id="nwTitle" value="${esc(tx(nw.title))}">
          <span class="lab">${tx(C.fLang)}</span><div class="seg">${[["both", tx(C.langBoth)], ["ky", "Кыргызча"], ["ru", "Русский"]].map(([v, l]) => `<button type="button" data-nwlang="${v}" aria-pressed="${nw.lang === v}">${l}</button>`).join("")}</div>
        </div>
        <div class="card"><h3><span class="num">2</span>${tx(C.s2)}</h3>
          <ol class="qlist">${nw.questions.map((q, i) => {
            const f = flags.filter((x) => x.i === i);
            return `<li class="${f.length ? "flagged" : ""}"><div class="qrow"><input type="text" data-qtext="${i}" value="${esc(tx(q.text))}" aria-label="Question ${i + 1}">
              <select data-qtype="${i}" aria-label="Type">${Object.keys(C.qTypes).map((k) => `<option value="${k}" ${q.type === k ? "selected" : ""}>${tx(C.qTypes[k])}</option>`).join("")}</select>
              <button type="button" class="iconbtn" data-qdel="${i}" aria-label="${tx(C.remove)}">✕</button></div>
              ${f.map((x) => `<p class="flag">⚑ ${tx(C.flagKinds[x.kind])}</p>`).join("")}</li>`;
          }).join("")}</ol>
          <button type="button" class="btn btn-ghost btn-sm" data-qadd="1">+ ${tx(C.addQ)}</button>
        </div>
        <div class="card"><h3><span class="num">3</span>${tx(C.s3)}</h3>
          <div class="two-col">
            <div><label class="lab">${tx(C.age)} <output>${nw.ageMin}–${nw.ageMax}</output></label>
              <div class="range2"><input type="range" min="16" max="70" value="${nw.ageMin}" data-age="min" aria-label="min age"><input type="range" min="16" max="70" value="${nw.ageMax}" data-age="max" aria-label="max age"></div></div>
            <div><span class="lab">${tx(C.gender)}</span><div class="chips">${chip("genders", "female", t("gender.female"))}${chip("genders", "male", t("gender.male"))}</div><p class="small muted">${nw.genders.length ? "" : tx(C.any)}</p></div>
          </div>
          <span class="lab">${tx(C.regions)}</span><div class="chips">${Object.keys(REGION_SHARE).map((r) => chip("regions", r, t("region." + r))).join("")}</div>
          <span class="lab">${tx(C.languages)}</span><div class="chips">${chip("languages", "ky", "Кыргызча")}${chip("languages", "ru", "Русский")}</div>
          <span class="lab">${tx(C.profession)}</span><div class="chips">${Object.keys(C.profs).map((p) => chip("profs", p, tx(C.profs[p]))).join("")}</div>
          <span class="lab">${tx(C.opBank)}</span><div class="chips">${["O!", "Beeline", "MegaCom"].map((o) => chip("operators", o, o)).join("")}<span class="sep"></span>${["MBank", "O!Dengi", "Optima", "Bakai"].map((b) => chip("banks", b, b)).join("")}</div>
          <p class="small muted">${tx(C.opBankNote)}</p>
          <label class="switch"><span>${tx(C.quota)}</span><input type="checkbox" id="nwQuota" ${nw.quota ? "checked" : ""}><span class="knob" aria-hidden="true"></span></label>
        </div>
        <div class="card"><h3><span class="num">4</span>${tx(C.s4)}</h3>
          <label class="lab" for="nwN">${tx(C.completes)} <output>${fmt(nw.n)}</output></label><input type="range" id="nwN" min="50" max="1500" step="50" value="${nw.n}">
          <label class="lab" for="nwMin">${tx(C.length)} <output>${nw.minutes} ${t("min")}</output></label><input type="range" id="nwMin" min="3" max="25" value="${nw.minutes}">
          <span class="lab">${tx(C.payout)}</span><div class="seg">${["fixed", "best", "random"].map((m) => `<button type="button" data-nwmode="${m}" aria-pressed="${nw.mode === m}">${t("mode." + m)}</button>`).join("")}</div>
        </div>
      </div>
      <aside class="summary card" id="nwSummary">${summaryHtml(nw)}</aside>
    </div>`;
  }

  function results() {
    const s = st.surveys.find((x) => x.id === st.resultsId) || st.surveys[0];
    const sel = `<label class="lab" for="resPick">${tx(C.pick)}</label><select id="resPick">${st.surveys.filter((x) => x.status !== "awaiting_payment").map((x) => `<option value="${x.id}" ${x.id === s.id ? "selected" : ""}>${esc(tx(x.title))}</option>`).join("")}</select>`;
    if (!s.got) return `<div class="page-head"><h2>${tx(C.nav.results)}</h2></div><div class="card">${sel}<p class="muted">${tx(C.noAnswers)}</p></div>`;
    st.responses ??= makeResponses();
    const rows = st.responses;
    const sv = J.SURVEYS.find((x) => x.id === s.id) || J.SURVEYS[0];
    const q1 = sv.questions[0];
    const dist = [0.38, 0.31, 0.22, 0.09];
    const scale = [0.08, 0.21, 0.36, 0.25, 0.1];
    const half = Math.round(s.target / 2);
    return `<div class="page-head"><h2>${tx(C.nav.results)}</h2><button type="button" class="btn btn-ghost" data-export="1">${tx(C.export)}</button></div>
      <div class="card">${sel}</div>
      <div class="res-grid">
        <div class="card"><h3>${tx(C.quotas)}</h3>
          ${[[C.qWomen, Math.round(s.got * 0.52), half], [C.qMen, Math.round(s.got * 0.48), half], [C.qOutside, Math.round(s.got * 0.41), Math.round(s.target * 0.4)]].map(([l, v, tgt]) => `<div class="qrow2"><span>${tx(l)}</span><div class="bar"><div style="width:${Math.min(100, (v / tgt) * 100)}%"></div></div><span class="mono small">${v}/${tgt}</span></div>`).join("")}
        </div>
        <div class="card"><h3>${esc(tx(q1.text))}</h3>
          ${(q1.options || []).slice(0, 4).map((o, i) => `<div class="qrow2"><span>${esc(tx(o.text))}</span><div class="bar"><div style="width:${dist[i] * 100}%;background:var(--accent)"></div></div><span class="mono small">${Math.round(dist[i] * 100)}%</span></div>`).join("")}
        </div>
        <div class="card"><h3>${esc(tx(sv.questions[1].text))}</h3>
          <div class="hist5">${scale.map((v, i) => `<div><div class="col" style="height:${v * 220}px"></div><span class="mono small">${i + 1}</span></div>`).join("")}</div>
          <p class="small muted">${tx(C.avg, { v: "3.1" })}</p>
        </div>
        <div class="card"><h3>${tx(C.aiSummary)}</h3><p>${tx(C.themes)}</p></div>
      </div>
      <h3 class="sub">${tx(C.responses)}</h3>
      <p class="small muted">${tx(C.privacyNote)}</p>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>${tx(C.cKey)}</th><th>${tx(C.cAge)}</th><th>${tx(C.gender)}</th><th>${tx(C.cRegion)}</th><th>${tx(C.cTime)}</th><th>${tx(C.cQ)}</th><th>${tx(C.cState)}</th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr><td class="mono">${r.key}</td><td>${r.age}</td><td>${t("gender." + r.g)}</td><td>${t("region." + r.region)}</td><td class="mono">${r.mins} ${t("min")}</td>
        <td><span class="pill ${r.quality > 0.7 ? "ok" : "bad"}">${r.quality.toFixed(2)}</span>${r.flag ? `<div class="small flagtxt">⚑ ${tx(C.flags[r.flag])}</div>` : ""}</td>
        <td>${r.state === "review" ? `<div class="act"><button type="button" class="btn btn-sm btn-ghost" data-rv="${i}" data-ok="1">${tx(C.accept)}</button><button type="button" class="btn btn-sm btn-ghost" data-rv="${i}" data-ok="0">${tx(C.reject)}</button></div>` : `<span class="pill ${r.state === "accepted" ? "ok" : ""}">${tx(r.state === "accepted" ? C.accepted : C.rejected)}</span>`}</td></tr>`).join("")}
      </tbody></table></div>`;
  }

  function billing() {
    const unpaid = st.surveys.filter((s) => s.status === "awaiting_payment");
    return `<div class="page-head"><h2>${tx(C.nav.billing)}</h2></div>
      ${unpaid.map((s) => `<div class="card invoice"><div><span class="k">${tx(C.invoices)}</span><h3>${tx(C.invFor, { s: esc(tx(s.title)) })}</h3><p class="small muted">${tx(C.bankDetails)}</p></div><b class="mono big">${fmt(s.total)} ${t("som")}</b><button type="button" class="btn btn-primary" data-pay="${s.id}">${tx(C.payDemo)}</button></div>`).join("")}
      <div class="card"><h3>${tx(C.escrowTitle)}</h3>
        <div class="tbl-wrap flat"><table class="tbl"><thead><tr><th>${tx(C.colSurvey)}</th><th>${tx(C.bDeposited)}</th><th>${tx(C.bPaid)}</th><th>${tx(C.bLeft)}</th></tr></thead><tbody>
        ${st.surveys.filter((s) => s.status !== "awaiting_payment").map((s) => {
          const dep = s.target * s.price + Math.round(s.target * s.reward * 0.15);
          const paid = s.got * s.price;
          return `<tr><td>${esc(tx(s.title))}</td><td class="mono">${fmt(dep)}</td><td class="mono">${fmt(paid)}</td><td class="mono">${s.status === "settled" ? "0" : fmt(dep - paid)}</td></tr>`;
        }).join("")}
        </tbody></table></div>
        <div class="sum-row total"><span>${tx(C.credit)}</span><b class="mono">${fmt(st.credit)} ${t("som")}</b></div>
      </div>
      <div class="callout">${tx(C.howEscrow)}</div>`;
  }

  function addons() {
    return `<div class="page-head"><div><h2>${tx(C.nav.addons)}</h2><p class="muted">${tx(C.addonsLede)}</p></div></div>
      <div class="addon-grid">${C.addons.map(([id, h, p, price]) => `<div class="card addon"><h3>${tx(h)}</h3><p class="muted">${tx(p)}</p><b class="mono">${price} ${t("som")}</b>
        ${st.addons[id] ? `<span class="pill ok">${tx(C.requested)}</span>` : `<button type="button" class="btn btn-ghost btn-sm" data-addon="${id}">${tx(C.request)}</button>`}</div>`).join("")}</div>`;
  }

  function org() {
    return `<div class="page-head"><h2>${tx(C.nav.org)}</h2></div>
      <div class="res-grid">
        <div class="card"><div class="prof-top"><span class="avatar">D</span><div><b>${tx(C.org)}</b><span class="pill ok">✓ ${tx(C.verifiedOrg)}</span></div></div>
          <dl class="kv"><dt>${tx(C.orgType)}</dt><dd>${tx(C.ngo)}</dd><dt>${tx(C.contact)}</dt><dd>research@demo-ngo.kg</dd></dl>
          <h4>${tx(C.team)}</h4><ul class="hist"><li><span>Gulnara A.<small>${tx(C.roleOwner)}</small></span></li><li><span>Timur S.<small>${tx(C.roleAnalyst)}</small></span></li></ul></div>
        <div class="card"><h3>${tx(C.youGet)}</h3><ul class="checks">${C.getList.map((x) => `<li>${tx(x)}</li>`).join("")}</ul><p class="flag">${tx(C.neverGet)}</p></div>
      </div>`;
  }

  // ---------- view ----------
  function render(root) {
    const pages = { overview, new: newSurvey, results, billing, addons, org };
    root.innerHTML = `<section class="sec demo"><div class="wrap">
      <h1 class="sr-only">${t("nav.orderer")}</h1>
      <div class="dash">
        <aside class="dash-nav">
          <div class="dash-org">${J.logo(26)}<div><b>Jooop</b><small>${tx(C.org)}</small></div></div>
          <nav>${Object.keys(pages).map((p) => `<button type="button" data-go="${p}" aria-current="${st.page === p ? "page" : "false"}">${tx(C.nav[p])}</button>`).join("")}</nav>
          <p class="small muted dash-hint">${tx(C.hint)}</p>
          <span class="pill warn">${t("demoBadge")}</span>
        </aside>
        <div class="dash-main" id="dashMain">${pages[st.page]()}</div>
      </div></div></section>`;
    bind(root);
  }


  function bindSummary(root) {
    const nw = st.nw;
    const re = () => { const y = window.scrollY; render(root); window.scrollTo(0, y); };
    root.querySelectorAll("[data-ai]").forEach((b) => (b.onclick = () => { nw.ai = aiCheck(nw); re(); }));
    root.querySelectorAll("[data-submit]").forEach((b) => (b.onclick = () => {
      const ttl = tx(nw.title).trim();
      if (!ttl || !nw.questions.length) return J.toast(tx(C.needTitle));
      const e = estimate(nw);
      st.surveys.unshift({ id: "new" + Date.now(), title: ttl, status: "awaiting_payment", target: nw.n, got: 0, quality: 0, price: e.price, reward: e.reward, total: e.total });
      st.nw = initialNew(); st.page = "billing"; J.toast(tx(C.submitted)); render(root);
    }));
  }

  function bind(root) {
    const re = () => { const y = window.scrollY; render(root); window.scrollTo(0, y); };
    const nw = st.nw;
    root.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => { st.page = b.dataset.go; render(root); root.querySelector(".dash-main").scrollIntoView({ block: "nearest" }); }));
    root.querySelectorAll("[data-results]").forEach((b) => (b.onclick = () => { st.resultsId = b.dataset.results; st.page = "results"; render(root); }));
    const pick = root.querySelector("#resPick"); if (pick) pick.onchange = (e) => { st.resultsId = e.target.value; re(); };
    // new survey
    const title = root.querySelector("#nwTitle"); if (title) title.oninput = (e) => { nw.title = e.target.value; };
    root.querySelectorAll("[data-nwlang]").forEach((b) => (b.onclick = () => { nw.lang = b.dataset.nwlang; re(); }));
    root.querySelectorAll("[data-qtext]").forEach((i) => (i.oninput = (e) => { nw.questions[+i.dataset.qtext].text = e.target.value; }));
    root.querySelectorAll("[data-qtype]").forEach((s) => (s.onchange = (e) => { nw.questions[+s.dataset.qtype].type = e.target.value; }));
    root.querySelectorAll("[data-qdel]").forEach((b) => (b.onclick = () => { nw.questions.splice(+b.dataset.qdel, 1); nw.ai = null; re(); }));
    root.querySelectorAll("[data-qadd]").forEach((b) => (b.onclick = () => { nw.questions.push({ type: "single", text: tx(C.newQ) }); re(); }));
    root.querySelectorAll("[data-chip]").forEach((b) => (b.onclick = () => {
      const g = b.dataset.chip, v = b.dataset.v;
      nw[g] = nw[g].includes(v) ? nw[g].filter((x) => x !== v) : [...nw[g], v]; re();
    }));
    const refreshSummary = () => { const box = root.querySelector("#nwSummary"); box.innerHTML = summaryHtml(nw); bindSummary(root); };
    root.querySelectorAll("[data-age]").forEach((r) => (r.oninput = (e) => {
      const v = +e.target.value;
      if (r.dataset.age === "min") nw.ageMin = Math.min(v, nw.ageMax - 1); else nw.ageMax = Math.max(v, nw.ageMin + 1);
      r.closest("div").querySelector("output").textContent = nw.ageMin + "–" + nw.ageMax;
      refreshSummary();
    }));
    const q = root.querySelector("#nwQuota"); if (q) q.onchange = (e) => { nw.quota = e.target.checked; re(); };
    const n = root.querySelector("#nwN"); if (n) n.oninput = (e) => { nw.n = +e.target.value; n.previousElementSibling.querySelector("output").textContent = fmt(nw.n); refreshSummary(); };
    const m = root.querySelector("#nwMin"); if (m) m.oninput = (e) => { nw.minutes = +e.target.value; m.previousElementSibling.querySelector("output").textContent = nw.minutes + " " + t("min"); refreshSummary(); };
    root.querySelectorAll("[data-nwmode]").forEach((b) => (b.onclick = () => { nw.mode = b.dataset.nwmode; re(); }));
    bindSummary(root);
    // results
    root.querySelectorAll("[data-rv]").forEach((b) => (b.onclick = () => { st.responses[+b.dataset.rv].state = b.dataset.ok === "1" ? "accepted" : "rejected"; re(); }));
    root.querySelectorAll("[data-export]").forEach((b) => (b.onclick = () => {
      const rows = (st.responses || []).filter((r) => r.state === "accepted");
      const csv = ["code,age_band,gender,region,minutes,quality", ...rows.map((r) => [r.key, r.age, r.g, r.region, r.mins, r.quality.toFixed(2)].join(","))].join("\n");
      try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "jooop-results-demo.csv"; a.click(); } catch (e) {}
      J.toast(tx(C.exported, { n: rows.length }));
    }));
    // billing
    root.querySelectorAll("[data-pay]").forEach((b) => (b.onclick = () => { const s = st.surveys.find((x) => x.id === b.dataset.pay); s.status = "live"; J.toast(tx(C.paidLaunch)); re(); }));
    root.querySelectorAll("[data-addon]").forEach((b) => (b.onclick = () => { st.addons[b.dataset.addon] = true; re(); }));
  }

  J.views.orderer = { render, title: () => t("nav.orderer") };
})();
