/* Shared helpers: language, translation, formatting, toasts. Loaded first. */
(function () {
  const J = (window.J = { views: {}, lang: "ru" });
  try { const saved = localStorage.getItem("jooop.lang"); if (saved) J.lang = saved; } catch (e) {}
  if (!["ky", "ru", "en"].includes(J.lang)) J.lang = "ru";

  // Strings used by the shell and by more than one view. View-specific text lives in each view file.
  // Kyrgyz is a first draft: needs a native speaker's review before launch.
  J.STR = {
    "nav.about": { en: "About", ru: "О проекте", ky: "Долбоор жөнүндө" },
    "nav.respondent": { en: "Respondent demo", ru: "Демо: респондент", ky: "Демо: респондент" },
    "nav.orderer": { en: "Orderer demo", ru: "Демо: заказчик", ky: "Демо: заказчик" },
    "nav.aboutShort": { en: "About", ru: "О проекте", ky: "Жөнүндө" },
    "nav.respondentShort": { en: "Respondent", ru: "Респондент", ky: "Респондент" },
    "nav.ordererShort": { en: "Orderer", ru: "Заказчик", ky: "Заказчик" },
    "nav.cabinetShort": { en: "Sign in", ru: "Вход", ky: "Кирүү" },
    "meta.description": { en: "Jooop pays real, phone-verified people in Kyrgyzstan to answer surveys and gives researchers, NGOs and brands a verified sample by Friday.", ru: "Jooop платит реальным людям в Кыргызстане, проверенным по номеру телефона, за ответы на опросы и даёт исследователям, НКО и брендам проверенную выборку к пятнице.", ky: "Jooop Кыргызстандагы телефон номери менен текшерилген чыныгы адамдарга сурамжылоого жооп бергени үчүн төлөйт жана изилдөөчүлөргө, ӨЭУларга, бренддерге текшерилген тандоону жумага чейин берет." },
    "nav.surveys": { en: "Surveys", ru: "Опросы", ky: "Сурамжылоолор" },
    "nav.cabinet": { en: "Orderer sign-in", ru: "Вход для заказчиков", ky: "Заказчиктер үчүн кирүү" },
    "footer.note": { en: "Figures marked as estimates are planning assumptions, not measured results. Demo data is fictional.", ru: "Цифры с пометкой «оценка» — плановые допущения, а не измерения. Данные в демо вымышлены.", ky: "«Болжол» деп белгиленген сандар — пландык божомолдор, өлчөнгөн натыйжалар эмес. Демодогу маалыматтар ойдон чыгарылган." },
    som: { en: "som", ru: "сом", ky: "сом" },
    min: { en: "min", ru: "мин", ky: "мүн" },
    back: { en: "Back", ru: "Назад", ky: "Артка" },
    next: { en: "Next", ru: "Далее", ky: "Кийинки" },
    submit: { en: "Submit", ru: "Отправить", ky: "Жөнөтүү" },
    cancel: { en: "Cancel", ru: "Отмена", ky: "Жокко чыгаруу" },
    demoBadge: { en: "Demo · fictional data", ru: "Демо · вымышленные данные", ky: "Демо · ойдон чыгарылган маалымат" },
    estimate: { en: "estimate", ru: "оценка", ky: "болжол" },
    // payout modes
    "mode.fixed": { en: "Paid per valid answer", ru: "Оплата за каждый ответ", ky: "Ар бир жооп үчүн төлөм" },
    "mode.best": { en: "Bonus for best answers", ru: "Бонус за лучшие ответы", ky: "Мыкты жоопторго бонус" },
    "mode.random": { en: "Prize draw", ru: "Розыгрыш призов", ky: "Байге утушу" },
    // regions
    "region.bishkek": { en: "Bishkek", ru: "Бишкек", ky: "Бишкек" },
    "region.osh_city": { en: "Osh city", ru: "г. Ош", ky: "Ош шаары" },
    "region.chui": { en: "Chüy", ru: "Чуйская обл.", ky: "Чүй обл." },
    "region.osh": { en: "Osh region", ru: "Ошская обл.", ky: "Ош обл." },
    "region.jalal_abad": { en: "Jalal-Abad", ru: "Джалал-Абад", ky: "Жалал-Абад" },
    "region.issyk_kul": { en: "Issyk-Kul", ru: "Иссык-Куль", ky: "Ысык-Көл" },
    "region.naryn": { en: "Naryn", ru: "Нарын", ky: "Нарын" },
    "region.talas": { en: "Talas", ru: "Талас", ky: "Талас" },
    "region.batken": { en: "Batken", ru: "Баткен", ky: "Баткен" },
    "gender.female": { en: "Female", ru: "Женский", ky: "Аял" },
    "gender.male": { en: "Male", ru: "Мужской", ky: "Эркек" },
  };

  J.t = function (key, vars) {
    const e = J.STR[key];
    if (!e) { console.warn("missing string", key); return key; }
    let s = e[J.lang] ?? e.ru ?? e.en;
    if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  };
  /** Picks the current language from a {en, ru, ky} object (or returns a plain string). */
  J.tx = function (v, vars) {
    let s = v && typeof v === "object" ? (v[J.lang] ?? v.ru ?? v.en) : (v ?? "");
    if (vars) for (const k in vars) s = String(s).split("{" + k + "}").join(vars[k]);
    return s;
  };
  J.esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /** 7 300 000 → "7.3M" / "7,3 млн" / "7,3 млн" for the current language. */
  J.compact = (n) => {
    const v = (n / 1e6).toFixed(1).replace(/\.0$/, "");
    return J.lang === "en" ? v + "M" : v.replace(".", ",") + " млн";
  };
  J.fmt = (n) => Math.round(n).toLocaleString("en-US").replace(/,/g, " ");
  J.reduceMotion = () => Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  J.css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  let toastTimer;
  J.toast = function (msg) {
    let el = document.querySelector(".toast");
    if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  };

  /** Translates static elements marked with data-i18n inside root. */
  J.applyStatic = function (root) {
    (root || document).querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = J.t(el.dataset.i18n); });
  };

  /** Answer Bubble mark (Telegram avatar / compact badge). The brand book asks for this below 96px instead of the wordmark. */
  J.logo = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 512 512" aria-hidden="true"><circle cx="256" cy="256" r="256" fill="#0B5D3B"/><rect x="118" y="132" width="276" height="192" rx="86" fill="#fff"/><path d="M152 290 Q150 334 132 364 Q182 352 214 318 Z" fill="#fff"/><circle cx="194" cy="228" r="20" fill="#0B5D3B"/><circle cx="256" cy="228" r="22" fill="#16A34A"/><circle cx="318" cy="228" r="20" fill="#0B5D3B"/></svg>`;

  // Demo surveys shared by the respondent and orderer demos.
  J.SURVEYS = [
    { id: "transport", reward: 60, minutes: 8, spots: 143, mode: "fixed",
      title: { en: "Public transport in Bishkek and Osh", ru: "Общественный транспорт в Бишкеке и Оше", ky: "Бишкек жана Оштогу коомдук транспорт" },
      desc: { en: "How you get around the city and what would make buses and marshrutkas better.", ru: "Как вы передвигаетесь по городу и что улучшило бы автобусы и маршрутки.", ky: "Шаарда кантип жүрөсүз жана автобус, маршруткаларды эмне жакшыртат." },
      questions: [
        { id: "q1", type: "single", text: { en: "How often do you take a bus or marshrutka?", ru: "Как часто вы ездите на автобусе или маршрутке?", ky: "Автобуска же маршруткага канчалык көп отурасыз?" },
          options: [{ id: "daily", text: { en: "Daily", ru: "Каждый день", ky: "Күн сайын" } }, { id: "weekly", text: { en: "A few times a week", ru: "Несколько раз в неделю", ky: "Жумасына бир нече жолу" } }, { id: "rarely", text: { en: "Rarely", ru: "Редко", ky: "Сейрек" } }, { id: "never", text: { en: "Never", ru: "Никогда", ky: "Эч качан" } }] },
        { id: "q2", type: "scale", text: { en: "How satisfied are you with public transport?", ru: "Насколько вы довольны общественным транспортом?", ky: "Коомдук транспортко канчалык ыраазысыз?" } },
        { id: "q3", type: "multi", text: { en: "What bothers you most? (up to 3)", ru: "Что больше всего не устраивает? (до 3)", ky: "Эмне көбүрөөк тынчсыздандырат? (3кө чейин)" },
          options: [{ id: "crowded", text: { en: "Crowded", ru: "Переполнено", ky: "Адам көп" } }, { id: "wait", text: { en: "Long waits", ru: "Долго ждать", ky: "Узак күтүү" } }, { id: "price", text: { en: "Price", ru: "Цена", ky: "Баасы" } }, { id: "safety", text: { en: "Safety", ru: "Безопасность", ky: "Коопсуздук" } }, { id: "routes", text: { en: "Routes", ru: "Маршруты", ky: "Каттамдар" } }] },
        { id: "q4", type: "text", optional: true, text: { en: "One thing you would change first?", ru: "Что бы вы изменили в первую очередь?", ky: "Биринчи кезекте эмнени өзгөртмөк элеңиз?" } },
      ] },
    { id: "banking", reward: 63, minutes: 12, spots: 150, mode: "best",
      title: { en: "Mobile banking habits", ru: "Привычки мобильного банкинга", ky: "Мобилдик банкинг адаттары" },
      desc: { en: "Which apps you use to pay and send money, and what you trust.", ru: "Какими приложениями вы платите и переводите деньги и чему доверяете.", ky: "Кайсы тиркемелер менен төлөйсүз жана эмнеге ишенесиз." },
      questions: [
        { id: "q1", type: "multi", text: { en: "Which apps do you use to pay?", ru: "Какими приложениями вы платите?", ky: "Кайсы тиркемелер менен төлөйсүз?" },
          options: [{ id: "mbank", text: "MBank" }, { id: "odengi", text: "O!Dengi" }, { id: "optima", text: "Optima24" }, { id: "bakai", text: "Bakai24" }] },
        { id: "q2", type: "scale", text: { en: "How much do you trust mobile banking?", ru: "Насколько вы доверяете мобильному банкингу?", ky: "Мобилдик банкингге канчалык ишенесиз?" } },
        { id: "q3", type: "text", text: { en: "What once stopped you from using a banking app?", ru: "Что однажды помешало вам воспользоваться банковским приложением?", ky: "Бир жолу банк тиркемесин колдонууга эмне тоскоол болгон?" } },
      ] },
    { id: "students", reward: 20, minutes: 5, spots: 96, mode: "random",
      title: { en: "Student life and part-time work", ru: "Студенческая жизнь и подработка", ky: "Студенттик жашоо жана кошумча иш" },
      desc: { en: "A short thesis survey about jobs, income and study time.", ru: "Короткий опрос для диплома о работе, доходе и учёбе.", ky: "Иш, киреше жана окуу тууралуу диплом үчүн кыска сурамжылоо." },
      questions: [
        { id: "q1", type: "single", text: { en: "Do you work while studying?", ru: "Вы работаете во время учёбы?", ky: "Окуп жатып иштейсизби?" },
          options: [{ id: "full", text: { en: "Yes, full-time", ru: "Да, полный день", ky: "Ооба, толук күн" } }, { id: "part", text: { en: "Yes, part-time", ru: "Да, частично", ky: "Ооба, жарым күн" } }, { id: "no", text: { en: "No", ru: "Нет", ky: "Жок" } }] },
        { id: "q2", type: "number", min: 0, max: 80, text: { en: "Hours of paid work per week", ru: "Часов оплачиваемой работы в неделю", ky: "Жумасына акы төлөнүүчү иш сааты" } },
      ] },
  ];
})();
