/* "About" view: the investor pitch. All copy in English, Russian and Kyrgyz. */
(function () {
  const { tx, t, fmt, esc } = J;
  const L = (en, ru, ky) => ({ en, ru, ky });

  const C = {
    heroEyebrow: L("Kyrgyzstan · paid survey panel", "Кыргызстан · платная панель респондентов", "Кыргызстан · акы төлөнүүчү респонденттер панели"),
    heroTitle: L("The right 300 people, <em>verified</em>, by Friday.", "Нужные 300 человек, <em>проверенные</em>, к пятнице.", "Керектүү 300 адам, <em>текшерилген</em>, жумага чейин."),
    heroLede: L(
      "Jooop pays real people in Kyrgyzstan to answer surveys, and sells researchers, NGOs and brands a verified sample they can trust. Respondents join through Telegram with their phone number, which is also where their money goes.",
      "Jooop платит реальным людям в Кыргызстане за ответы на опросы и продаёт исследователям, НКО и брендам проверенную выборку, которой можно доверять. Респонденты регистрируются через Telegram по номеру телефона — на этот же номер приходят деньги.",
      "Jooop Кыргызстандагы чыныгы адамдарга сурамжылоого жооп бергени үчүн төлөйт, ал эми изилдөөчүлөргө, ӨЭУларга жана бренддерге ишенүүгө боло турган текшерилген тандоону сатат. Респонденттер Telegram аркылуу телефон номери менен катталат — акча да ушул номерге келет."),
    tryResp: L("Try as a respondent", "Попробовать как респондент", "Респондент катары сынап көрүү"),
    tryOrd: L("Try as an orderer", "Попробовать как заказчик", "Заказчик катары сынап көрүү"),
    stat1: L("Telegram subscribers reached with a free survey post", "подписчиков Telegram получили бесплатный пост с опросом", "Telegram жазылуучусу акысыз сурамжылоо постун алды"),
    stat2: L("answers came back, from people nobody could verify", "ответов пришло — от людей, которых никто не мог проверить", "жооп келди — эч ким текшере албаган адамдардан"),
    stat3: L("people in Kyrgyzstan, 6.5M online (DataReportal 2026). They can be reached, but have no reason to answer.", "жителей Кыргызстана, 6,5 млн в интернете (DataReportal 2026). До них можно достучаться, но у них нет причины отвечать.", "Кыргызстандын тургуну, 6,5 млн интернетте (DataReportal 2026). Аларга жетүүгө болот, бирок жооп берүүгө себеби жок."),

    probEyebrow: L("01 · The problem", "01 · Проблема", "01 · Көйгөй"),
    probTitle: L("Reaching people is easy. Getting the right people to answer is not.", "Охватить людей легко. Получить ответы от нужных людей — нет.", "Адамдарга жетүү оңой. Керектүү адамдардан жооп алуу — кыйын."),
    probLede: L(
      "The founder posted a research survey to Telegram channels with about 50,000 subscribers and got about 100 answers. Nobody knew who those 100 people were, so the data was close to useless.",
      "Основатель разместил исследовательский опрос в Telegram-каналах примерно с 50 000 подписчиков и получил около 100 ответов. Никто не знал, кто эти 100 человек, поэтому данные были почти бесполезны.",
      "Негиздөөчү изилдөө сурамжылоосун 50 000ге жакын жазылуучусу бар Telegram-каналдарга жайгаштырып, 100гө жакын жооп алган. Ал 100 адамдын ким экенин эч ким билген эмес, ошондуктан маалымат дээрлик пайдасыз болгон."),
    fToday: L("Free post in Telegram today", "Бесплатный пост в Telegram сегодня", "Бүгүн Telegram'дагы акысыз пост"),
    fJooop: L("Ordered through Jooop", "Заказ через Jooop", "Jooop аркылуу заказ"),
    funnelToday: [
      [L("Channel subscribers", "Подписчики каналов", "Канал жазылуучулары"), L("could see the post", "могли увидеть пост", "постту көрө алышкан"), 50000],
      [L("Actually saw the post", "Реально увидели пост", "Постту чындап көрүшкөн"), L("10–30% of subscribers (estimate)", "10–30% подписчиков (оценка)", "жазылуучулардын 10–30% (болжол)"), 10000],
      [L("Opened the form", "Открыли форму", "Форманы ачышкан"), L("estimate", "оценка", "болжол"), 800],
      [L("Submitted answers", "Отправили ответы", "Жооп жөнөтүшкөн"), L("measured", "измерено", "өлчөнгөн"), 100, "final"],
      [L("Known to fit the target", "Точно подходят под цель", "Максатка туура келери белгилүү"), L("age, region, gender unverified", "возраст, регион, пол не проверены", "жашы, аймагы, жынысы текшерилген эмес"), 0, "final"],
    ],
    funnelJooop: [
      [L("Panel members matching filters", "Участники панели под фильтры", "Чыпкага туура келген катышуучулар"), L("verified phone + profile", "проверенный номер + анкета", "текшерилген номер + анкета"), 3200],
      [L("Invited in Telegram", "Приглашены в Telegram", "Telegram'да чакырылды"), L("only people who fit the quotas", "только подходящие под квоты", "квотага туура келгендер гана"), 1200],
      [L("Started the survey", "Начали опрос", "Сурамжылоону башташты"), L("paid on completion", "оплата после завершения", "аяктагандан кийин төлөм"), 520],
      [L("Passed quality checks", "Прошли проверку качества", "Сапат текшерүүсүнөн өттү"), L("fraud-scored", "проверка на мошенничество", "алдамчылыкка текшерилген"), 430],
      [L("Delivered to the orderer", "Переданы заказчику", "Заказчикке берилди"), L("guaranteed, rejects replaced", "гарантировано, брак заменяется", "кепилденген, жараксызы алмаштырылат"), 400, "good"],
    ],
    noteToday: L("<b>About 1% of viewers answered.</b><span>That's normal for an unpaid ask from a stranger. People won't answer for free, without a reason, and nobody can check who they are.</span>",
      "<b>Ответил примерно 1% увидевших.</b><span>Это нормально для бесплатной просьбы от незнакомца. Люди не отвечают бесплатно и без причины, а проверить, кто они, нельзя.</span>",
      "<b>Көргөндөрдүн болжол менен 1% жооп берди.</b><span>Бейтааныш адамдын акысыз өтүнүчү үчүн бул кадимки көрүнүш. Адамдар акысыз жана себепсиз жооп беришпейт, алардын ким экенин да текшерүү мүмкүн эмес.</span>"),
    noteJooop: L("<b>The orderer pays for 400 and gets 400 they can trust.</b><span>Invitation and completion numbers are illustrative targets, not measured results.</span>",
      "<b>Заказчик платит за 400 и получает 400 надёжных ответов.</b><span>Цифры приглашений и завершений — ориентиры, а не измерения.</span>",
      "<b>Заказчик 400 үчүн төлөп, ишенимдүү 400 жооп алат.</b><span>Чакыруу жана аяктоо сандары — өлчөнгөн эмес, болжолдуу максаттар.</span>"),
    unknown: L("unknown", "неизвестно", "белгисиз"),
    featureCol: L("Feature", "Возможность", "Мүмкүнчүлүк"),

    howEyebrow: L("02 · How it works", "02 · Как это работает", "02 · Кантип иштейт"),
    howTitle: L("Two sides, one marketplace, with Jooop in the middle.", "Две стороны, одна площадка, Jooop посередине.", "Эки тарап, бир аянтча, ортосунда Jooop."),
    ordTitle: L("For orderers", "Для заказчиков", "Заказчиктер үчүн"),
    respTitle: L("For respondents", "Для респондентов", "Респонденттер үчүн"),
    ordSteps: [
      L("Write the survey and choose who should answer: age, gender, region, language, profession, and bank or operator users who opted in.", "Создайте опрос и выберите, кто должен отвечать: возраст, пол, регион, язык, профессия, клиенты банков или операторов, давшие согласие.", "Сурамжылоону түзүп, ким жооп бериши керектигин тандаңыз: жашы, жынысы, аймагы, тили, кесиби, макулдук берген банк же оператор кардарлары."),
      L("AI checks the questions. Anything asking for names, phone numbers or sensitive topics goes to a person.", "ИИ проверяет вопросы. Всё, что спрашивает имена, номера телефонов или касается чувствительных тем, проверяет человек.", "ЖИ суроолорду текшерет. Аты-жөнүн, телефон номерин сураган же сезимтал темадагы суроолорду адам текшерет."),
      L("See a fixed price and delivery date. Prepay into escrow; money is released only for accepted answers.", "Видите фиксированную цену и срок. Предоплата в эскроу; деньги списываются только за принятые ответы.", "Белгиленген баа жана мөөнөттү көрөсүз. Эскроуга алдын ала төлөйсүз; акча кабыл алынган жооптор үчүн гана чыгат."),
      L("Watch quotas fill live. Responses that fail quality checks are replaced free.", "Следите за квотами в реальном времени. Ответы, не прошедшие проверку, заменяются бесплатно.", "Квоталардын толушун түз көрүңүз. Текшерүүдөн өтпөгөн жооптор акысыз алмаштырылат."),
      L("Download answers with age band, region and quality score. Never names or phone numbers. Order analysis or an audit if needed.", "Скачайте ответы с возрастной группой, регионом и оценкой качества. Без имён и номеров. При необходимости закажите анализ или аудит.", "Жоопторду жаш тобу, аймагы жана сапат баасы менен жүктөп алыңыз. Аты-жөнү жана номери жок. Керек болсо, анализ же аудит заказ кылыңыз."),
    ],
    respSteps: [
      L("Open the Jooop bot in Telegram and tap “Share my phone number”. Telegram confirms it's your own number.", "Откройте бота Jooop в Telegram и нажмите «Поделиться номером». Telegram подтверждает, что номер ваш.", "Telegram'да Jooop ботун ачып, «Номер менен бөлүшүү» басыңыз. Telegram номер сиздики экенин тастыктайт."),
      L("Fill your profile once. Choose separately whether your operator and bank may be used for matching.", "Заполните анкету один раз. Отдельно решите, можно ли использовать ваш оператор и банк для подбора.", "Анкетаны бир жолу толтуруңуз. Операторуңуз менен банкыңызды тандоо үчүн колдонууга болорун өзүнчө чечиңиз."),
      L("Get surveys you qualify for, with reward and time shown up front.", "Получайте подходящие опросы, оплата и время указаны заранее.", "Сизге ылайыктуу сурамжылоолорду алыңыз, төлөм жана убакыт алдын ала көрсөтүлөт."),
      L("Answer honestly. Good answers raise your Trust Score and unlock better-paid surveys.", "Отвечайте честно. Хорошие ответы повышают ваш рейтинг доверия и открывают более дорогие опросы.", "Чынчыл жооп бериңиз. Жакшы жооптор ишеним рейтингиңизди көтөрүп, кымбатыраак сурамжылоолорду ачат."),
      L("Withdraw to the wallet linked to your number: MBank, O!Dengi, Optima. Paid from the first survey.", "Выводите на кошелёк, привязанный к номеру: MBank, O!Dengi, Optima. Оплата с первого опроса.", "Номериңизге байланган капчыкка чыгарыңыз: MBank, O!Dengi, Optima. Биринчи сурамжылоодон баштап төлөнөт."),
    ],

    privEyebrow: L("03 · Privacy by design", "03 · Приватность по умолчанию", "03 · Купуялык негизде"),
    privTitle: L("The phone number is the key. The orderer never sees it.", "Номер телефона — ключ. Заказчик его никогда не видит.", "Телефон номери — ачкыч. Заказчик аны эч качан көрбөйт."),
    privLede: L(
      "One verified phone number per account is the unique ID and the payout address, because most cards and wallets in Kyrgyzstan are linked to a phone. Jooop does the targeting internally.",
      "Один проверенный номер на аккаунт — это уникальный ID и адрес для выплат, ведь большинство карт и кошельков в Кыргызстане привязаны к телефону. Подбор аудитории Jooop делает внутри платформы.",
      "Бир аккаунтка бир текшерилген номер — бул уникалдуу ID жана төлөм дареги, анткени Кыргызстандагы карталардын жана капчыктардын көбү телефонго байланган. Аудиторияны Jooop платформанын ичинде тандайт."),
    privGives: L("Respondent gives Jooop", "Респондент даёт Jooop", "Респондент Jooop'ко берет"),
    privDoes: L("Jooop does inside the platform", "Jooop делает внутри платформы", "Jooop платформанын ичинде аткарат"),
    privGets: L("Orderer receives", "Заказчик получает", "Заказчик алат"),
    privRows1: [[L("Phone", "Телефон", "Телефон"), "+996 555 ••• •12"], [L("Birth year", "Год рождения", "Туулган жылы"), "1998"], [L("Region", "Регион", "Аймак"), L("Osh region", "Ошская обл.", "Ош обл.")], [L("Operator", "Оператор", "Оператор"), "MegaCom"], [L("Bank", "Банк", "Банк"), "MBank"], [L("Profession", "Профессия", "Кесиби"), L("Teacher", "Учитель", "Мугалим")]],
    privRows2: [L("Match to survey filters", "Подбор по фильтрам", "Чыпкалар боюнча тандоо"), L("Check quotas", "Проверка квот", "Квоталарды текшерүү"), L("Fraud and quality score", "Оценка качества и мошенничества", "Сапат жана алдамчылык баасы"), L("AI check of survey content", "ИИ-проверка опроса", "Сурамжылоону ЖИ текшерүүсү"), L("Pay to phone wallet", "Выплата на кошелёк", "Капчыкка төлөм")],
    privNote: L("Operator and bank filters use only people who opted in.", "Фильтры по оператору и банку — только для давших согласие.", "Оператор жана банк чыпкалары макулдук бергендер үчүн гана."),
    privRows3: [[L("Answers", "Ответы", "Жооптор"), "✓"], [L("Age band", "Возрастная группа", "Жаш тобу"), "25–34"], [L("Region", "Регион", "Аймак"), L("Osh region", "Ошская обл.", "Ош обл.")], [L("Quality score", "Оценка качества", "Сапат баасы"), "0.91"], [L("Name, phone, Telegram", "Имя, телефон, Telegram", "Аты, телефону, Telegram"), "never"], [L("Exact birth year", "Точный год рождения", "Так туулган жылы"), "never"]],
    never: L("never", "никогда", "эч качан"),
    simTitle: L("What one phone number does not solve", "Чего не решает один номер", "Бир номер эмнени чечпейт"),
    simText: L("One person can hold O!, Beeline and MegaCom SIMs. The phone is the account key and payout address; device, behaviour and answer-quality checks catch one person running several accounts.",
      "Один человек может иметь SIM-карты O!, Beeline и MegaCom. Номер — ключ аккаунта и адрес выплат, а проверки устройства, поведения и качества ответов ловят одного человека с несколькими аккаунтами.",
      "Бир адамда O!, Beeline жана MegaCom SIM-карталары болушу мүмкүн. Номер — аккаунттун ачкычы жана төлөм дареги, ал эми түзмөк, жүрүм-турум жана жооп сапатын текшерүү бир нече аккаунту бар бир адамды аныктайт."),

    whyEyebrow: L("04 · Why Jooop", "04 · Почему Jooop", "04 · Эмне үчүн Jooop"),
    whyTitle: L("Survey tools are free. A verified sample is not, and nobody here sells one.", "Конструкторы опросов бесплатны. Проверенная выборка — нет, и здесь её никто не продаёт.", "Сурамжылоо куралдары акысыз. Текшерилген тандоо — акылуу, жана бул жерде аны эч ким сатпайт."),
    cmpCols: [L("Free Telegram post", "Бесплатный пост", "Акысыз пост"), L("Google / Yandex Forms", "Google / Яндекс Формы", "Google / Yandex Формалары"), L("Phone fieldwork agency", "Агентство (телефонные опросы)", "Агенттик (телефон сурамжылоо)"), L("Global paid panels", "Глобальные панели", "Глобалдык панелдер"), "Jooop"],
    cmpRows: [
      [L("Targets Kyrgyz regions and districts", "Таргетинг по регионам и районам КР", "КРдин аймактары жана райондору боюнча тандоо"), ["n", "n", "y", "p", "y"]],
      [L("Know who answered", "Известно, кто ответил", "Ким жооп бергени белгилүү"), ["n", "n", "y", "p", "y"]],
      [L("Fraud and quality checks per answer", "Проверка качества каждого ответа", "Ар бир жоопту сапатка текшерүү"), ["n", "n", "p", "y", "y"]],
      [L("400 answers in days", "400 ответов за несколько дней", "Бир нече күндө 400 жооп"), ["n", "n", "n", "n", "y"]],
      [L("Respondent is paid locally", "Респонденту платят локально", "Респондентке жергиликтүү төлөнөт"), ["n", "n", "p", "n", "y"]],
      [L("Kyrgyz and Russian", "Кыргызский и русский", "Кыргызча жана орусча"), ["y", "y", "y", "n", "y"]],
    ],
    yes: L("Yes", "Да", "Ооба"), no: L("No", "Нет", "Жок"), partly: L("Partly", "Частично", "Жарым-жартылай"),
    feats: [
      [L("Core differentiator", "Главное отличие", "Негизги айырмачылык"), L("Verified Sample Guarantee", "Гарантия проверенной выборки", "Текшерилген тандоо кепилдиги"),
        L("Order “400 answers, Bishkek, 18–45, quotas by gender and district”. See a fixed price and date before paying. Every answer is fraud-scored and weighted to census data; answers that fail checks are replaced free.",
          "Закажите «400 ответов, Бишкек, 18–45, квоты по полу и району». Цена и срок известны до оплаты. Каждый ответ проверяется и взвешивается по данным переписи; брак заменяется бесплатно.",
          "«400 жооп, Бишкек, 18–45, жынысы жана району боюнча квота» деп заказ бериңиз. Баа жана мөөнөт төлөөдөн мурун белгилүү. Ар бир жооп текшерилип, каттоонун маалыматы боюнча салмакталат; жараксыздары акысыз алмаштырылат.")],
      [L("Quality", "Качество", "Сапат"), L("Trust Score", "Рейтинг доверия", "Ишеним рейтинги"),
        L("Device signals, attention checks, speed, straight-lining and an AI check on open answers. Higher trust unlocks better-paid surveys.", "Сигналы устройства, проверки внимания, скорость, однотипные ответы и ИИ-проверка открытых ответов. Высокий рейтинг открывает более дорогие опросы.", "Түзмөк белгилери, көңүл текшерүүлөрү, ылдамдык, бир түрдүү жооптор жана ачык жоопторду ЖИ текшерүүсү. Жогорку рейтинг кымбатыраак сурамжылоолорду ачат.")],
      [L("Consent", "Согласие", "Макулдук"), L("Consent wallet", "Кошелёк согласий", "Макулдуктар капчыгы"),
        L("Respondents choose which fields can be used for matching. Operator and bank need a separate opt-in, as the Digital Code requires per-purpose consent.", "Респондент сам решает, какие данные можно использовать. Для оператора и банка — отдельное согласие, как требует Цифровой кодекс.", "Респондент кайсы маалыматтарды колдонууга болорун өзү чечет. Оператор жана банк үчүн — Санариптик кодекс талап кылгандай өзүнчө макулдук.")],
      [L("Safety", "Безопасность", "Коопсуздук"), L("AI moderation", "ИИ-модерация", "ЖИ модерациясы"),
        L("Before going live, AI flags questions asking for personal identifiers, sensitive topics or political polling. Flagged surveys go to a person.", "Перед запуском ИИ отмечает вопросы о личных данных, чувствительных темах или политике. Отмеченные опросы проверяет человек.", "Иштетүүдөн мурун ЖИ жеке маалыматты, сезимтал темаларды же саясатты сураган суроолорду белгилейт. Белгиленгендерди адам текшерет.")],
      [L("Add-ons", "Доп. услуги", "Кошумча кызматтар"), L("Analysis, audit, weighting", "Анализ, аудит, взвешивание", "Анализ, аудит, салмактоо"),
        L("Orderers can buy extras: an analysis report, a data audit, census weighting, translation into Kyrgyz, or help writing the questionnaire.", "Заказчик может докупить: аналитический отчёт, аудит данных, взвешивание по переписи, перевод на кыргызский, помощь с анкетой.", "Заказчик кошумча сатып ала алат: аналитикалык отчет, маалымат аудити, каттоо боюнча салмактоо, кыргызчага которуу, анкета түзүүгө жардам.")],
    ],

    calcEyebrow: L("05 · Escrow and payouts", "05 · Эскроу и выплаты", "05 · Эскроу жана төлөмдөр"),
    calcTitle: L("Price a survey and see where every som goes.", "Рассчитайте опрос и посмотрите, куда идёт каждый сом.", "Сурамжылоонун баасын эсептеп, ар бир сом кайда кетерин көрүңүз."),
    calcLede: L("The orderer prepays into escrow. Rewards are released only for answers that pass checks; unused money goes back. All figures are estimates.", "Заказчик вносит предоплату в эскроу. Вознаграждения выплачиваются только за ответы, прошедшие проверку; остаток возвращается. Все цифры — оценки.", "Заказчик эскроуга алдын ала төлөйт. Сыйлыктар текшерүүдөн өткөн жооптор үчүн гана берилет; калганы кайтарылат. Бардык сандар — болжол."),
    cN: L("Answers needed", "Нужно ответов", "Керектүү жооптор"),
    cL: L("Survey length", "Длина опроса", "Сурамжылоонун узундугу"),
    cT: L("Targeting", "Таргетинг", "Тандоо"),
    cT1: L("General public", "Все жители", "Бардык тургундар"),
    cT2: L("Age + region quotas", "Квоты по возрасту и региону", "Жаш жана аймак квоталары"),
    cT3: L("Niche (profession, bank users)", "Узкая (профессия, клиенты банка)", "Тар (кесиби, банк кардарлары)"),
    cM: L("How rewards are paid out", "Как выплачиваются вознаграждения", "Сыйлыктар кантип төлөнөт"),
    modeHint: {
      fixed: L("Default. Every answer that passes checks gets the same reward.", "По умолчанию. Каждый прошедший проверку ответ получает одинаковую сумму.", "Демейки. Текшерүүдөн өткөн ар бир жооп бирдей сыйлык алат."),
      best: L("Everyone valid gets 70%. The other 30% goes as a bonus to the top 10% of answers.", "Все получают 70%. Остальные 30% — бонус лучшим 10% ответов.", "Баары 70% алат. Калган 30% — мыкты 10% жоопко бонус."),
      random: L("Everyone valid gets 50%. The other 50% becomes prizes for 1 in 20, drawn at random.", "Все получают 50%. Остальные 50% — призы для каждого 20-го по жребию.", "Баары 50% алат. Калган 50% — чүчү кулак менен ар бир 20-адамга байге."),
    },
    prepay: L("Orderer prepays into escrow", "Заказчик вносит в эскроу", "Заказчик эскроуга төлөйт"),
    perLine: L("{p} som per verified answer × {n}, plus a {b} som refundable buffer. About ${u}.", "{p} сом за проверенный ответ × {n}, плюс {b} сом возвратного резерва. Около ${u}.", "Текшерилген жооп үчүн {p} сом × {n}, кошумча {b} сом кайтарылуучу резерв. Болжол менен ${u}."),
    parts: [L("Respondent rewards (escrow)", "Вознаграждения респондентов (эскроу)", "Респонденттердин сыйлыктары (эскроу)"), L("Buffer, refunded if unused", "Резерв, возвращается", "Резерв, кайтарылат"), L("Payout fees, AI checks, servers", "Комиссии, ИИ-проверки, серверы", "Комиссиялар, ЖИ текшерүү, серверлер"), L("Jooop margin", "Маржа Jooop", "Jooop маржасы")],
    receive: L("What respondents receive", "Что получают респонденты", "Респонденттер эмне алат"),
    distFixed: L("Every valid respondent gets {r} som.", "Каждый получает {r} сом.", "Ар бири {r} сом алат."),
    distBest: L("{a} respondents get {r} som; the best {b} get {s} som.", "{a} респондентов получают {r} сом; лучшие {b} — {s} сом.", "{a} респондент {r} сом алат; мыкты {b} — {s} сом."),
    distRandom: L("Everyone gets {r} som; {b} random winners get {s} som.", "Все получают {r} сом; {b} победителей — {s} сом.", "Баары {r} сом алат; {b} жеңүүчү — {s} сом."),
    lotteryWarn: L("Prize draws may count as a lottery under Kyrgyz law. A lawyer must confirm before launch.", "Розыгрыш может считаться лотереей по закону КР. Нужна проверка юриста.", "Утуш КРдин мыйзамы боюнча лотерея деп эсептелиши мүмкүн. Юрист текшериши керек."),

    bizEyebrow: L("06 · Business model", "06 · Бизнес-модель", "06 · Бизнес модель"),
    bizTitle: L("Paid per verified answer, with services and data products on top.", "Оплата за проверенный ответ плюс услуги и данные.", "Текшерилген жооп үчүн төлөм, кошумча кызматтар жана маалымат продуктулары."),
    streams: [
      [L("Per verified answer", "За проверенный ответ", "Текшерилген жооп үчүн"), L("from day 1", "с первого дня", "биринчи күндөн"), L("150–600 som per answer, by length and targeting.", "150–600 сом за ответ, в зависимости от длины и таргетинга.", "Узундугуна жана тандоого жараша жооп үчүн 150–600 сом.")],
      [L("Managed research projects", "Исследования под ключ", "Ачкычка чейинки изилдөө"), L("from day 1", "с первого дня", "биринчи күндөн"), L("Design, fieldwork and report for NGOs and companies, about 100,000–500,000 som.", "Дизайн, сбор и отчёт для НКО и компаний, около 100 000–500 000 сом.", "ӨЭУ жана компаниялар үчүн дизайн, чогултуу жана отчет, болжол менен 100 000–500 000 сом.")],
      [L("Add-ons: analysis, audit, weighting", "Доп. услуги: анализ, аудит", "Кошумча: анализ, аудит"), L("stage 1", "этап 1", "1-этап"), L("Priced per order on top of answers.", "Цена за заказ сверх ответов.", "Жооптордон тышкары заказ үчүн баа.")],
      [L("Self-serve subscription", "Подписка (самообслуживание)", "Жазылуу (өзүн-өзү тейлөө)"), L("stage 1–2", "этап 1–2", "1–2-этап"), L("Dashboard, AI builder, team seats: 3,000–15,000 som a month.", "Кабинет, ИИ-конструктор, команда: 3 000–15 000 сом в месяц.", "Кабинет, ЖИ куруучу, команда: айына 3 000–15 000 сом.")],
      [L("Kyrgyz language data for AI", "Кыргызские языковые данные для ИИ", "ЖИ үчүн кыргыз тил маалыматы"), L("stage 2–3", "этап 2–3", "2–3-этап"), L("Consented voice and text data for Kyrgyz speech and chat products.", "Голос и текст с согласия для кыргызских голосовых и чат-продуктов.", "Кыргыз үн жана чат продуктулары үчүн макулдук менен үн жана текст.")],
    ],
    unitTitle: L("Unit economics, one 10-minute answer (estimate)", "Юнит-экономика одного 10-минутного ответа (оценка)", "Бир 10 мүнөттүк жооптун юнит-экономикасы (болжол)"),
    wf: [L("Client price", "Цена для клиента", "Кардар үчүн баа"), L("Respondent reward", "Вознаграждение", "Сыйлык"), L("Rejected and replaced", "Брак и замена", "Жараксыз жана алмаштыруу"), L("Payout fees", "Комиссия выплат", "Төлөм комиссиясы"), L("Servers, AI, support", "Серверы, ИИ, поддержка", "Серверлер, ЖИ, колдоо"), L("Gross margin (~70%)", "Валовая маржа (~70%)", "Дүң маржа (~70%)")],
    unitNote: L("A 400-answer order at 300 som is 120,000 som (about $1,370). Roughly 8–12 such orders a month cover a founder and a developer.", "Заказ на 400 ответов по 300 сом — 120 000 сом (около $1 370). Примерно 8–12 таких заказов в месяц покрывают основателя и разработчика.", "300 сомдон 400 жооптук заказ — 120 000 сом (болжол $1 370). Айына 8–12 ушундай заказ негиздөөчү менен иштеп чыгуучуну камсыз кылат."),
    segHead: [L("Priority", "Приоритет", "Артыкчылык"), L("Customer", "Клиент", "Кардар"), L("Typical need", "Типичная задача", "Кадимки муктаждык"), L("Sales cycle", "Цикл продаж", "Сатуу цикли")],
    segs: [
      ["1", L("NGOs, UN agencies, donor projects", "НКО, агентства ООН, донорские проекты", "ӨЭУ, БУУ агенттиктери, донордук долбоорлор"), L("Baseline/endline surveys, 300–2,000 answers", "Базовые и итоговые опросы, 300–2 000 ответов", "Баштапкы жана жыйынтык сурамжылоолор, 300–2 000 жооп"), L("2–8 weeks", "2–8 недель", "2–8 жума")],
      ["1", L("Marketing and research agencies", "Маркетинговые и исследовательские агентства", "Маркетинг жана изилдөө агенттиктери"), L("Fast online samples for their clients", "Быстрые онлайн-выборки для клиентов", "Кардарлары үчүн тез онлайн тандоолор"), L("1–4 weeks", "1–4 недели", "1–4 жума")],
      ["2", L("Banks, telecoms, retail", "Банки, телеком, ритейл", "Банктар, телеком, чекене соода"), L("Customer feedback, ad tests", "Обратная связь, тесты рекламы", "Кардарлардын пикири, жарнама тесттери"), L("1–3 months", "1–3 месяца", "1–3 ай")],
      ["2", L("Universities and students", "Университеты и студенты", "Университеттер жана студенттер"), L("100–300 answers on a small budget", "100–300 ответов с малым бюджетом", "Аз бюджет менен 100–300 жооп"), L("days", "дни", "күндөр")],
      ["3", L("SMEs, event organisers, government", "МСБ, организаторы, госорганы", "ЧОБ, уюштуруучулар, мамлекеттик органдар"), L("Quick polls, citizen satisfaction", "Быстрые опросы, удовлетворённость граждан", "Тез сурамжылоолор, жарандардын канааттануусу"), L("minutes to months", "от минут до месяцев", "мүнөттөн айга чейин")],
    ],

    roadEyebrow: L("07 · Roadmap", "07 · Дорожная карта", "07 · Жол картасы"),
    roadTitle: L("Each stage has to earn the next one.", "Каждый этап должен заслужить следующий.", "Ар бир этап кийинкисин актоосу керек."),
    roadLede: L("Jooop moves to the next stage only when the gate is met. Tap a stage.", "Jooop переходит к следующему этапу только после выполнения условий. Нажмите на этап.", "Jooop шарттар аткарылганда гана кийинки этапка өтөт. Этапты басыңыз."),
    weAreHere: L("WE ARE HERE", "МЫ ЗДЕСЬ", "БИЗ БУЛ ЖЕРДЕБИЗ"),
    goal: L("Goal", "Цель", "Максат"),
    gate: L("Gate to move on", "Условие перехода", "Өтүү шарты"),
    stages: [
      { nm: L("Pre-app", "До приложения", "Тиркемеге чейин"), when: L("now · 4–8 weeks", "сейчас · 4–8 недель", "азыр · 4–8 жума"), cost: L("20–50k som incentives", "20–50 тыс. сом на вознаграждения", "сыйлыктарга 20–50 миң сом"),
        goal: L("Prove clients pay and respondents return, by running the business by hand.", "Доказать, что клиенты платят, а респонденты возвращаются, работая вручную.", "Кол менен иштеп, кардарлар төлөй турганын жана респонденттер кайтып келерин далилдөө."),
        items: [L("Pitch 20–30 NGOs, agencies and professors", "Презентация 20–30 НКО, агентствам и преподавателям", "20–30 ӨЭУга, агенттикке жана окутуучуга презентация"), L("Telegram channel and bot for sign-ups", "Telegram-канал и бот для регистрации", "Каттоо үчүн Telegram-канал жана бот"), L("Pay 30–100 som per answer by hand via MBank", "Выплата 30–100 сом вручную через MBank", "MBank аркылуу кол менен 30–100 сом төлөө"), L("Register a company, privacy notice and consent", "Регистрация компании, политика и согласия", "Компания каттоо, купуялык саясаты жана макулдуктар")],
        gate: [L("3+ paying clients, 1 repeat order", "3+ платящих клиента, 1 повторный заказ", "3+ төлөгөн кардар, 1 кайталанган заказ"), L("1,000+ sign-ups", "1 000+ регистраций", "1 000+ каттоо"), L("30%+ do a second survey", "30%+ проходят второй опрос", "30%+ экинчи сурамжылоодон өтөт"), L("Fraud under 10%", "Мошенничество < 10%", "Алдамчылык < 10%")] },
      { nm: L("Stage 1 · Free MVP", "Этап 1 · Бесплатный MVP", "1-этап · Акысыз MVP"), when: L("2–4 months", "2–4 месяца", "2–4 ай"), cost: L("$0–30 / month", "$0–30 / мес.", "$0–30 / ай"),
        goal: L("Replace the manual work so one person can run 10+ projects a month.", "Автоматизировать ручную работу, чтобы один человек вёл 10+ проектов в месяц.", "Бир адам айына 10+ долбоор жүргүзө алгыдай кол эмгегин автоматташтыруу."),
        items: [L("Supabase free tier: database, functions", "Supabase (бесплатно): база, функции", "Supabase (акысыз): база, функциялар"), L("Telegram bot + Mini App", "Telegram-бот + мини-приложение", "Telegram бот + мини-тиркеме"), L("Own survey engine with quotas", "Свой движок опросов с квотами", "Квоталары бар өз сурамжылоо кыймылдаткычы"), L("Escrow ledger, Trust Score, AI moderation", "Эскроу, рейтинг доверия, ИИ-модерация", "Эскроу, ишеним рейтинги, ЖИ модерациясы")],
        gate: [L("10,000+ respondents", "10 000+ респондентов", "10 000+ респондент"), L("10+ paying clients a month", "10+ клиентов в месяц", "Айына 10+ кардар"), L("~300,000+ som a month", "~300 000+ сом в месяц", "Айына ~300 000+ сом"), L("A client needing data stored in Kyrgyzstan", "Клиент, требующий хранения данных в КР", "Маалыматты КРда сактоону талап кылган кардар")] },
      { nm: L("Stage 2 · Own stack", "Этап 2 · Своя инфраструктура", "2-этап · Өз инфраструктурасы"), when: L("6–12 months", "6–12 месяцев", "6–12 ай"), cost: L("$150–600 / month", "$150–600 / мес.", "$150–600 / ай"),
        goal: L("Own the servers, keep Kyrgyz data in Kyrgyzstan, automate payouts.", "Свои серверы, данные граждан КР в КР, автоматические выплаты.", "Өз серверлери, КР жарандарынын маалыматы КРда, автоматтык төлөмдөр."),
        items: [L("Servers in a Bishkek data centre", "Серверы в дата-центре Бишкека", "Бишкектеги маалымат борборундагы серверлер"), L("Payout API with MBank, O!Dengi or Optima", "API выплат с MBank, O!Dengi или Optima", "MBank, O!Dengi же Optima менен төлөм API"), L("Fraud model trained on Stage 1 data", "Модель антифрода на данных этапа 1", "1-этаптын маалыматында үйрөтүлгөн антифрод модели"), L("Self-serve checkout, AI builder, weighting", "Самообслуживание, ИИ-конструктор, взвешивание", "Өзүн-өзү тейлөө, ЖИ куруучу, салмактоо")],
        gate: [L("50,000+ active respondents", "50 000+ активных респондентов", "50 000+ активдүү респондент"), L("Positive unit economics", "Положительная юнит-экономика", "Оң юнит-экономика"), L("2+ enterprise contracts", "2+ корпоративных контракта", "2+ корпоративдик келишим")] },
      { nm: L("Stage 3 · Central Asia", "Этап 3 · Центральная Азия", "3-этап · Борбордук Азия"), when: L("2–5 years", "2–5 лет", "2–5 жыл"), cost: L("scaled", "масштаб", "масштаб"),
        goal: L("Central Asia's verified people-data network.", "Сеть проверенных данных о людях Центральной Азии.", "Борбордук Азиянын текшерилген адамдар маалымат тармагы."),
        items: [L("1.5–3M respondents in Kyrgyzstan, Kazakhstan, Uzbekistan and Tajikistan", "1,5–3 млн респондентов в Кыргызстане, Казахстане, Узбекистане и Таджикистане", "Кыргызстан, Казакстан, Өзбекстан жана Тажикстанда 1,5–3 млн респондент"), L("Data stored in each country", "Данные хранятся в каждой стране", "Маалымат ар бир өлкөдө сакталат"), L("Native apps, SMS and voice for villages", "Приложения, SMS и голос для сёл", "Айылдар үчүн тиркемелер, SMS жана үн"), L("API, white-label, Kyrgyz language data", "API, white-label, кыргызские языковые данные", "API, white-label, кыргыз тил маалыматы")],
        gate: [L("ISO 27001 and ESOMAR membership", "ISO 27001 и членство в ESOMAR", "ISO 27001 жана ESOMAR мүчөлүгү")] },
    ],

    riskEyebrow: L("08 · What could go wrong", "08 · Что может пойти не так", "08 · Эмне туура эмес болушу мүмкүн"),
    riskTitle: L("Risks we already know about, and the plan for each.", "Риски, которые мы уже видим, и план по каждому.", "Биз билген тобокелдиктер жана ар бири боюнча план."),
    risks: [
      [L("Two-sided cold start", "Холодный старт двух сторон", "Эки тараптын муздак башталышы"), L("Respondents leave without paid surveys; clients won't pay without a panel. Plan: sign paying clients first and recruit respondents per order.", "Респонденты уходят без платных опросов, клиенты не платят без панели. План: сначала платящие клиенты, затем набор респондентов под заказ.", "Акылуу сурамжылоо жок болсо респонденттер кетет, панель жок болсо кардарлар төлөбөйт. План: адегенде төлөгөн кардарлар, анан заказ боюнча респонденттерди топтоо.")],
      [L("Fraud and multi-SIM farms", "Мошенничество и SIM-фермы", "Алдамчылык жана SIM-фермалар"), L("One verified phone per account, device and attention checks, timing and AI review, with bad answers replaced free.", "Один номер на аккаунт, проверки устройства и внимания, время ответа и ИИ-проверка; брак заменяется бесплатно.", "Бир аккаунтка бир номер, түзмөк жана көңүл текшерүүлөрү, убакыт жана ЖИ текшерүүсү; жараксыз жооп акысыз алмаштырылат.")],
      [L("Small home market", "Маленький рынок", "Чакан ички рынок"), L("Kyrgyzstan alone supports a small profitable company. Scale needs Kazakhstan, Uzbekistan and Kyrgyz language data.", "Только КР — это небольшая прибыльная компания. Для роста нужны Казахстан, Узбекистан и языковые данные.", "КР гана — бул чакан кирешелүү компания. Өсүү үчүн Казакстан, Өзбекстан жана тил маалыматы керек.")],
      [L("Biased samples", "Смещённые выборки", "Бурмаланган тандоолор"), L("Paid respondents skew young and urban. Quotas, census weighting and recruiting outside Bishkek are part of the product.", "Платные респонденты чаще молодые и городские. Квоты, взвешивание и набор за пределами Бишкека — часть продукта.", "Акы алган респонденттер көбүнчө жаш жана шаардык. Квоталар, салмактоо жана Бишкектен тышкары топтоо — продуктунун бөлүгү.")],
      [L("Personal data law", "Закон о персональных данных", "Жеке маалымат мыйзамы"), L("The Digital Code requires documented per-purpose consent. Whether data must stay in Kyrgyzstan needs a legal opinion.", "Цифровой кодекс требует документированного согласия по каждой цели. Нужно ли хранить данные в КР — вопрос к юристу.", "Санариптик кодекс ар бир максат үчүн документтелген макулдукту талап кылат. Маалыматты КРда сактоо керекпи — юристке суроо.")],
      [L("Prize draws and payouts", "Розыгрыши и выплаты", "Утуштар жана төлөмдөр"), L("Draws may count as a lottery. Automatic payouts need a bank agreement; until then they're batched by hand.", "Розыгрыш может считаться лотереей. Автовыплаты требуют договора с банком; пока — вручную пакетами.", "Утуш лотерея деп эсептелиши мүмкүн. Автоматтык төлөмдөргө банк менен келишим керек; ага чейин — кол менен топтоп.")],
    ],
    askEyebrow: L("09 · Where we are", "09 · Где мы сейчас", "09 · Азыр кайдабыз"),
    askTitle: L("Validating by hand, building on free tools.", "Проверяем вручную, строим на бесплатных инструментах.", "Кол менен текшерип, акысыз куралдарда курабыз."),
    askLede: L("The Stage 1 MVP runs on free tiers: Telegram bot, survey web page, and a database with escrow, quotas and quality checks. Next step: 3–5 paid pilot orders.", "MVP этапа 1 работает на бесплатных тарифах: Telegram-бот, веб-страница опросов и база с эскроу, квотами и проверками. Следующий шаг — 3–5 платных пилотов.", "1-этаптын MVP акысыз тарифтерде иштейт: Telegram бот, сурамжылоо веб-баракчасы жана эскроу, квоталар, текшерүүлөр бар база. Кийинки кадам — 3–5 акылуу пилот."),
    joinCta: L("Get early access", "Получить ранний доступ", "Эрте кирүү"),
    lookingFor: L("What we're looking for", "Что мы ищем", "Эмне издейбиз"),
    asks: [L("Pilot clients with a survey to field in the next 2 months", "Пилотные клиенты с опросом на ближайшие 2 месяца", "Жакынкы 2 айда сурамжылоосу бар пилоттук кардарлар"), L("Pre-seed funding for incentives, legal setup and payouts", "Pre-seed инвестиции на вознаграждения, юридику и выплаты", "Сыйлыктарга, юридикалык иштерге жана төлөмдөргө pre-seed инвестиция"), L("Introductions to MBank, O!Dengi or Optima", "Знакомство с MBank, O!Dengi или Optima", "MBank, O!Dengi же Optima менен тааныштыруу")],
  };

  // ---------------- state ----------------
  const st = { funnel: "today", n: 400, len: 10, diff: 1, mode: "fixed", stage: 0 };

  function render(root) {
    root.innerHTML = `
<section class="hero">
  <svg class="motif-bg" viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="7"><circle cx="40" cy="100" r="26"/><circle cx="160" cy="100" r="26"/></g><circle cx="100" cy="100" r="42" fill="currentColor"/><path d="M80 101 L95 116 L122 87" fill="none" stroke="var(--band)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>
  <div class="wrap hero-grid">
    <div>
      <span class="eyebrow">${tx(C.heroEyebrow)}</span>
      <h1>${tx(C.heroTitle)}</h1>
      <p class="lede">${tx(C.heroLede)}</p>
      <div class="hero-cta"><a class="btn btn-primary" href="#respondent">${tx(C.tryResp)}</a><a class="btn btn-onband" href="#orderer">${tx(C.tryOrd)}</a><button type="button" class="btn btn-onband" data-goto="join">${tx(C.joinCta)} ↓</button></div>
    </div>
    <div class="hero-stat">
      <div class="row"><div class="big">${fmt(50000)}</div><div class="lbl">${tx(C.stat1)}</div></div>
      <div class="row hot"><div class="big">~100</div><div class="lbl">${tx(C.stat2)}</div></div>
      <div class="row"><div class="big">${J.compact(7300000)}</div><div class="lbl">${tx(C.stat3)}</div></div>
    </div>
  </div>
</section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">${tx(C.probEyebrow)}</span><h2>${tx(C.probTitle)}</h2><p class="lede">${tx(C.probLede)}</p></div>
  <div class="seg" role="group" aria-label="${esc(tx(C.probEyebrow))}"><button type="button" data-funnel="today" aria-pressed="${st.funnel === "today"}">${tx(C.fToday)}</button><button type="button" data-funnel="jooop" aria-pressed="${st.funnel === "jooop"}">${tx(C.fJooop)}</button></div>
  <div class="funnel" id="funnel"></div>
  <div class="callout" id="funnelNote" style="margin-top:20px"></div>
</div></section>

<section class="sec alt"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">${tx(C.howEyebrow)}</span><h2>${tx(C.howTitle)}</h2></div>
  <div class="two">
    ${[[C.ordTitle, C.ordSteps, "#orderer", C.tryOrd], [C.respTitle, C.respSteps, "#respondent", C.tryResp]].map(([h, steps, href, cta]) => `
      <div class="side-card"><h3>${tx(h)}</h3><ol class="steps">${steps.map((s) => `<li>${tx(s)}</li>`).join("")}</ol><a class="btn btn-dark" href="${href}">${tx(cta)} →</a></div>`).join("")}
  </div>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">${tx(C.privEyebrow)}</span><h2>${tx(C.privTitle)}</h2><p class="lede">${tx(C.privLede)}</p></div>
  <div class="priv">
    <div class="pcol"><span class="k">${tx(C.privGives)}</span>${C.privRows1.map(([a, b]) => `<div class="field"><span>${tx(a)}</span><span class="v">${tx(b)}</span></div>`).join("")}</div>
    <div class="arrow" aria-hidden="true">→</div>
    <div class="pcol mid"><span class="k">${tx(C.privDoes)}</span>${C.privRows2.map((a) => `<div class="field"><span>${tx(a)}</span><span class="v">✓</span></div>`).join("")}<p class="small">${tx(C.privNote)}</p></div>
    <div class="arrow" aria-hidden="true">→</div>
    <div class="pcol"><span class="k">${tx(C.privGets)} · R-7F3A</span>${C.privRows3.map(([a, b]) => `<div class="field"><span>${tx(a)}</span><span class="v ${b === "never" ? "lock" : ""}">${b === "never" ? tx(C.never) : tx(b)}</span></div>`).join("")}</div>
  </div>
  <div class="callout" style="margin-top:18px"><b>${tx(C.simTitle)}</b><span>${tx(C.simText)}</span></div>
</div></section>

<section class="sec alt"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">${tx(C.whyEyebrow)}</span><h2>${tx(C.whyTitle)}</h2></div>
  <div class="tbl-wrap" tabindex="0" role="region" aria-label="${esc(tx(C.whyEyebrow))}"><table class="tbl cmp"><thead><tr><th><span class="sr-only">${tx(C.featureCol)}</span></th>${C.cmpCols.map((c, i) => `<th class="${i === 4 ? "us" : ""}">${tx(c)}</th>`).join("")}</tr></thead>
  <tbody>${C.cmpRows.map(([r, v]) => `<tr><th scope="row">${tx(r)}</th>${v.map((x, i) => `<td class="${i === 4 ? "us " : ""}${x}">${tx(x === "y" ? C.yes : x === "n" ? C.no : C.partly)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
  <div class="feat-grid">${C.feats.map(([tag, h, p], i) => `<div class="feat ${i === 0 ? "lead" : ""}"><span class="tag">${tx(tag)}</span><h3>${tx(h)}</h3><p>${tx(p)}</p></div>`).join("")}</div>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">${tx(C.calcEyebrow)}</span><h2>${tx(C.calcTitle)}</h2><p class="lede">${tx(C.calcLede)}</p></div>
  <div class="calc">
    <div class="panel">
      <div class="ctrl"><label class="lab" for="cN">${tx(C.cN)} <output id="oN"></output></label><input id="cN" type="range" min="50" max="2000" step="50" value="${st.n}"></div>
      <div class="ctrl"><label class="lab" for="cL">${tx(C.cL)} <output id="oL"></output></label><input id="cL" type="range" min="3" max="25" step="1" value="${st.len}"></div>
      <div class="ctrl"><span class="lab">${tx(C.cT)}</span><div class="seg" id="cT">${[[1, C.cT1], [1.25, C.cT2], [1.6, C.cT3]].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${st.diff === v}">${tx(l)}</button>`).join("")}</div></div>
      <div class="ctrl"><span class="lab">${tx(C.cM)}</span><div class="seg" id="cM">${["fixed", "best", "random"].map((m) => `<button type="button" data-v="${m}" aria-pressed="${st.mode === m}">${t("mode." + m)}</button>`).join("")}</div><p class="small muted" id="modeHint"></p></div>
    </div>
    <div class="panel">
      <div aria-live="polite" aria-atomic="true"><span class="k">${tx(C.prepay)}</span><div class="total" id="tTotal"></div><p class="small muted" id="tPer"></p></div>
      <div class="stack" id="tStack" aria-hidden="true"></div>
      <div class="legend" id="tLegend"></div>
      <div><span class="k">${tx(C.receive)}</span><div class="dist-bars" id="tDist" aria-hidden="true"></div><p class="small muted" id="tDistTxt"></p><p class="small warn-text" id="tWarn" hidden>${tx(C.lotteryWarn)}</p></div>
    </div>
  </div>
</div></section>

<section class="sec alt"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">${tx(C.bizEyebrow)}</span><h2>${tx(C.bizTitle)}</h2></div>
  <div class="calc">
    <div class="streams">${C.streams.map(([h, when, p]) => `<div class="stream"><b>${tx(h)}</b><span class="pill">${tx(when)}</span><p>${tx(p)}</p></div>`).join("")}</div>
    <div class="panel"><span class="k">${tx(C.unitTitle)}</span><div class="wf" id="wf"></div><p class="small muted">${tx(C.unitNote)}</p></div>
  </div>
  <div class="tbl-wrap" style="margin-top:24px" tabindex="0" role="region" aria-label="${esc(tx(C.bizEyebrow))}"><table class="tbl"><thead><tr>${C.segHead.map((h) => `<th>${tx(h)}</th>`).join("")}</tr></thead>
  <tbody>${C.segs.map(([p, a, b, c]) => `<tr><td><span class="pill ${p === "1" ? "bad" : p === "2" ? "info" : ""}">${p}</span></td><td>${tx(a)}</td><td>${tx(b)}</td><td>${tx(c)}</td></tr>`).join("")}</tbody></table></div>
</div></section>

<section class="sec road"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">${tx(C.roadEyebrow)}</span><h2>${tx(C.roadTitle)}</h2><p class="lede">${tx(C.roadLede)}</p></div>
  <div class="tl" role="tablist" id="tl" aria-label="${esc(tx(C.roadEyebrow))}"></div>
  <div class="stage-detail" id="stageDetail"></div>
</div></section>

<section class="sec"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">${tx(C.riskEyebrow)}</span><h2>${tx(C.riskTitle)}</h2></div>
  <div class="risk-grid">${C.risks.map(([h, p]) => `<details class="risk"><summary>${tx(h)}</summary><p>${tx(p)}</p></details>`).join("")}</div>
</div></section>

<section class="sec alt"><div class="wrap two">
  <div class="sec-head" style="margin:0"><span class="eyebrow">${tx(C.askEyebrow)}</span><h2>${tx(C.askTitle)}</h2><p class="lede">${tx(C.askLede)}</p></div>
  <div class="ask-card"><span class="k" style="color:var(--band-accent)">${tx(C.lookingFor)}</span><ul>${C.asks.map((a) => `<li>${tx(a)}</li>`).join("")}</ul>
    <div class="hero-cta"><button type="button" class="btn btn-primary" data-goto="join">${tx(C.joinCta)}</button><a class="btn btn-onband" href="#respondent">${tx(C.tryResp)}</a></div></div>
</div></section>
${J.join.html()}`;

    // funnel
    root.querySelectorAll("[data-funnel]").forEach((b) => (b.onclick = () => { st.funnel = b.dataset.funnel; root.querySelectorAll("[data-funnel]").forEach((x) => x.setAttribute("aria-pressed", x === b)); drawFunnel(root); }));
    drawFunnel(root);
    // calculator
    const seg = (id, key, parse) => root.querySelector(id).addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      root.querySelectorAll(id + " button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      st[key] = parse(b.dataset.v); calc(root);
    });
    seg("#cT", "diff", parseFloat); seg("#cM", "mode", (v) => v);
    root.querySelector("#cN").oninput = (e) => { st.n = +e.target.value; calc(root); };
    root.querySelector("#cL").oninput = (e) => { st.len = +e.target.value; calc(root); };
    calc(root);
    drawWaterfall(root);
    drawRoad(root);
    J.join.mount(root);
    root.querySelectorAll("[data-goto]").forEach((b) => (b.onclick = () => root.querySelector("#" + b.dataset.goto).scrollIntoView({ behavior: J.reduceMotion() ? "auto" : "smooth" })));
  }

  function drawFunnel(root) {
    const rows = st.funnel === "today" ? C.funnelToday : C.funnelJooop;
    const max = rows[0][2];
    const box = root.querySelector("#funnel"); box.innerHTML = "";
    rows.forEach(([label, sub, v, cls]) => {
      const pct = v === 0 ? 0 : Math.max((v / max) * 100, 0.8);
      const small = pct < 22;
      const row = document.createElement("div"); row.className = "f-row";
      row.innerHTML = `<div class="f-label">${tx(label)}<small>${tx(sub)}</small></div><div class="f-track"><div class="f-bar ${cls || ""}" style="width:0"></div><span class="f-val ${small ? "out" : ""}" style="--w:${pct}%">${v === 0 ? tx(C.unknown) : fmt(v)}</span></div>`;
      box.appendChild(row);
      requestAnimationFrame(() => requestAnimationFrame(() => { row.querySelector(".f-bar").style.width = pct + "%"; }));
    });
    root.querySelector("#funnelNote").innerHTML = tx(st.funnel === "today" ? C.noteToday : C.noteJooop);
  }

  function calc(root) {
    const $ = (s) => root.querySelector(s);
    $("#oN").textContent = fmt(st.n);
    $("#oL").textContent = st.len + " " + t("min");
    const price = Math.round(((140 + 16 * st.len) * st.diff) / 10) * 10;
    const reward = Math.round((7 * st.len * st.diff) / 5) * 5;
    const pool = reward * st.n, buffer = Math.round(pool * 0.15), ops = st.n * 10;
    const gross = price * st.n, margin = gross - pool - ops, total = gross + buffer;
    $("#tTotal").textContent = fmt(total) + " " + t("som");
    $("#tPer").textContent = tx(C.perLine, { p: fmt(price), n: fmt(st.n), b: fmt(buffer), u: fmt(total / 87.5) });
    const colors = ["--sky", "--gold", "--muted", "--accent"];
    const vals = [pool, buffer, ops, margin];
    $("#tStack").innerHTML = vals.map((v, i) => `<div style="flex-grow:${Math.max(v, 0)};background:var(${colors[i]})"></div>`).join("");
    $("#tLegend").innerHTML = vals.map((v, i) => `<div class="li"><span class="sw" style="background:var(${colors[i]})"></span><span>${tx(C.parts[i])}</span><span class="v">${fmt(v)}</span></div>`).join("");
    const n = 40; let bars, txt;
    if (st.mode === "fixed") { bars = Array(n).fill([reward, false]); txt = tx(C.distFixed, { r: fmt(reward) }); }
    else if (st.mode === "best") {
      const base = reward * 0.7, top = Math.max(1, Math.round(st.n * 0.1)), bonus = (pool * 0.3) / top;
      bars = Array.from({ length: n }, (_, i) => (i < 4 ? [base + bonus, true] : [base, false]));
      txt = tx(C.distBest, { a: fmt(st.n - top), r: fmt(base), b: fmt(top), s: fmt(base + bonus) });
    } else {
      const base = reward * 0.5, w = Math.max(1, Math.round(st.n / 20)), prize = (pool * 0.5) / w;
      bars = Array.from({ length: n }, (_, i) => (i === 7 || i === 27 ? [base + prize, true] : [base, false]));
      txt = tx(C.distRandom, { r: fmt(base), b: fmt(w), s: fmt(base + prize) });
    }
    const mx = Math.max(...bars.map((b) => b[0]));
    $("#tDist").innerHTML = bars.map(([v, top]) => `<div class="${top ? "top" : ""}" style="height:${(v / mx) * 100}%"></div>`).join("");
    $("#tDistTxt").textContent = txt;
    $("#modeHint").textContent = tx(C.modeHint[st.mode]);
    $("#tWarn").hidden = st.mode !== "random";
  }

  function drawWaterfall(root) {
    const vals = [[300, "--ink", true], [-70, "--sky"], [-10, "--gold"], [-2, "--muted"], [-8, "--muted"], [210, "--accent", true]];
    let run = 300;
    root.querySelector("#wf").innerHTML = vals.map(([v, c, abs], i) => {
      let from, to;
      if (abs) { from = 0; to = Math.abs(v); } else { to = run; from = run + v; run = from; }
      return `<div class="wf-row"><span>${tx(C.wf[i])}</span><div class="wf-track"><div class="wf-bar" style="left:${(from / 300) * 100}%;width:${((to - from) / 300) * 100}%;background:var(${c})"></div></div><span class="v">${v < 0 ? "−" : ""}${Math.abs(v)}</span></div>`;
    }).join("");
  }

  function drawRoad(root, focus) {
    const tl = root.querySelector("#tl");
    tl.innerHTML = C.stages.map((s, i) => `<button type="button" role="tab" id="tab-st${i}" aria-controls="stageDetail" aria-selected="${i === st.stage}" tabindex="${i === st.stage ? 0 : -1}" data-i="${i}"><span class="dot">${i}</span><span class="nm">${tx(s.nm)}</span><span class="when">${tx(s.when)}</span>${i === 0 ? `<span class="now">${tx(C.weAreHere)}</span>` : ""}</button>`).join("");
    const pick = (i) => { st.stage = (i + C.stages.length) % C.stages.length; drawRoad(root, true); };
    tl.querySelectorAll("button").forEach((b) => (b.onclick = () => pick(+b.dataset.i)));
    tl.onkeydown = (e) => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (k) { e.preventDefault(); pick(st.stage + k); }
      else if (e.key === "Home") { e.preventDefault(); pick(0); }
      else if (e.key === "End") { e.preventDefault(); pick(C.stages.length - 1); }
    };
    // Re-rendering replaces the buttons; put focus back on the chosen one so keyboard users don't lose their place.
    if (focus) tl.querySelector(`[data-i="${st.stage}"]`).focus();
    const s = C.stages[st.stage];
    const det = root.querySelector("#stageDetail");
    det.setAttribute("role", "tabpanel"); det.setAttribute("aria-labelledby", "tab-st" + st.stage);
    det.innerHTML = `<div class="sd-box"><span class="k">${tx(C.goal)}</span><h3>${tx(s.goal)}</h3><ul>${s.items.map((x) => `<li>${tx(x)}</li>`).join("")}</ul><span class="cost">${tx(s.cost)}</span></div>
      <div class="sd-box gate"><span class="k">${tx(C.gate)}</span><ul>${s.gate.map((x) => `<li>${tx(x)}</li>`).join("")}</ul></div>`;
  }

  J.views.about = { render, title: () => t("nav.about") };
})();
