/* Live counters + early-access form, shown at the bottom of the "About" view.
   Numbers come from the public_stats row in Supabase (aggregates only, never names or contacts).
   They update without a page refresh: the page keeps one WebSocket open to Supabase Realtime and the
   database pushes every change of that row. The same socket's Presence feature counts who has the page
   open right now. If the socket can't connect, the page falls back to re-reading the numbers every minute. */
(function () {
  const { tx, t, esc, fmt } = J;
  const L = (en, ru, ky) => ({ en, ru, ky });
  const CFG = window.JOOOP_CONFIG || {};
  const BASE = (CFG.supabaseUrl || "").replace(/\/$/, "");
  const KEY = CFG.supabaseAnonKey || "";
  const ENABLED = Boolean(BASE && KEY);

  const C = {
    liveEyebrow: L("10 · Live", "10 · В реальном времени", "10 · Түз эфирде"),
    liveTitle: L("Who is here already", "Кто уже с нами", "Ким буга чейин биз менен"),
    liveLede: L("These numbers update by themselves while the page is open. They are totals only: no names, no contacts.",
      "Цифры обновляются сами, пока страница открыта. Это только итоги: без имён и контактов.",
      "Баракча ачык турганда сандар өзү жаңыланат. Бул жалпы сандар гана: аты-жөнү жана байланыштары жок."),
    online: L("on this page right now", "сейчас на этой странице", "азыр ушул баракчада"),
    visitors: L("unique visitors so far", "уникальных посетителей", "уникалдуу келүүчү"),
    earn: L("want to earn by answering", "хотят зарабатывать на ответах", "жооп берип иштегиси келет"),
    order: L("want to order surveys", "хотят заказывать опросы", "сурамжылоо заказ кылгысы келет"),
    splitEarn: L("{a} verified in the bot · {b} on the waitlist", "{a} подтверждены в боте · {b} в листе ожидания", "{a} ботто тастыкталган · {b} күтүү тизмесинде"),
    splitOrder: L("{a} with a cabinet · {b} on the waitlist", "{a} с кабинетом · {b} в листе ожидания", "{a} кабинети бар · {b} күтүү тизмесинде"),
    stLive: L("Live", "В эфире", "Түз эфир"),
    stPoll: L("Updates every minute", "Обновляется раз в минуту", "Мүнөт сайын жаңыланат"),
    stOff: L("Numbers appear once the database is connected", "Цифры появятся после подключения базы", "Сандар база туташкандан кийин көрүнөт"),

    joinEyebrow: L("11 · Early access", "11 · Ранний доступ", "11 · Эрте кирүү"),
    joinTitle: L("Want to try Jooop live? Leave your contacts, we'll reach you first.", "Хотите попробовать Jooop вживую? Оставьте контакты — свяжемся с вами первыми.", "Jooop'ту түз сынап көргүңүз келеби? Байланышыңызды калтырыңыз — биринчи сизге кайрылабыз."),
    joinLede: L("We're opening Jooop to a small first group of respondents and research clients. Tell us who you are and what you need.",
      "Мы открываем Jooop для небольшой первой группы респондентов и заказчиков исследований. Расскажите, кто вы и что вам нужно.",
      "Jooop'ту респонденттердин жана изилдөө заказчыларынын чакан алгачкы тобуна ачып жатабыз. Ким экениңизди жана эмне керек экенин айтыңыз."),
    next1: L("We reply within 2 working days, by the contact you choose.", "Ответим в течение 2 рабочих дней по удобному вам контакту.", "2 иш күнүнүн ичинде сиз тандаган байланыш аркылуу жооп беребиз."),
    next2: L("Respondents get an invite to the Telegram bot and the first paid surveys.", "Респонденты получат приглашение в Telegram-бот и первые оплачиваемые опросы.", "Респонденттер Telegram ботко чакыруу жана алгачкы акы төлөнүүчү сурамжылоолорду алышат."),
    next3: L("Research clients get a pilot survey at a launch price.", "Заказчики получат пилотный опрос по стартовой цене.", "Заказчиктер пилоттук сурамжылоону баштапкы баада алышат."),
    privacy: L("We use your contacts only to reach you about Jooop. We never sell them or show them to survey orderers. Ask us to delete them at any time.",
      "Контакты используем только чтобы связаться с вами по поводу Jooop. Не продаём и не показываем заказчикам опросов. Удалим по первой просьбе.",
      "Байланыштарыңызды Jooop боюнча сиз менен байланышуу үчүн гана колдонобуз. Сатпайбыз жана сурамжылоо заказчыларына көрсөтпөйбүз. Каалаган убакта өчүрүп беребиз."),

    fName: L("Full name", "Имя и фамилия", "Аты-жөнү"),
    fEmail: L("Email", "Email", "Email"),
    fPhone: L("Phone", "Телефон", "Телефон"),
    fContactHint: L("Email or phone, at least one.", "Email или телефон — хотя бы одно.", "Email же телефон — жок дегенде бирөө."),
    fRole: L("I want to", "Я хочу", "Мен каалайм"),
    roles: {
      respondent: L("Earn by answering surveys", "Зарабатывать на опросах", "Сурамжылоодон акча табуу"),
      orderer: L("Order surveys / research", "Заказывать опросы и исследования", "Сурамжылоо, изилдөө заказ кылуу"),
      both: L("Both", "И то, и другое", "Экөөнү тең"),
      partner: L("Partner or invest", "Стать партнёром или инвестором", "Өнөктөш же инвестор болуу"),
      other: L("Something else", "Другое", "Башка"),
    },
    fFrom: L("Where are you from?", "Откуда вы?", "Кайсы жерденсиз?"),
    choose: L("Choose", "Выберите", "Тандаңыз"),
    abroad: L("Outside Kyrgyzstan", "За пределами Кыргызстана", "Кыргызстандан тышкары"),
    fOcc: L("Occupation", "Род занятий", "Кесиби"),
    fOccPh: L("e.g. student, teacher, marketing manager, NGO researcher", "например: студент, учитель, маркетолог, исследователь НКО", "мисалы: студент, мугалим, маркетолог, ӨЭУ изилдөөчүсү"),
    fComment: L("Comments, wishes, recommendations", "Комментарии, пожелания, рекомендации", "Комментарийлер, каалоолор, сунуштар"),
    fCommentPh: L("What would make Jooop useful for you?", "Что сделает Jooop полезным для вас?", "Jooop сизге эмнеси менен пайдалуу болот?"),
    fConsent: L("I agree that Jooop may store these details and contact me about early access.", "Я согласен(на), что Jooop сохранит эти данные и свяжется со мной о раннем доступе.", "Jooop бул маалыматтарды сактап, эрте кирүү боюнча мага кайрылышына макулмун."),
    optional: L("optional", "необязательно", "милдеттүү эмес"),
    send: L("Request early access", "Получить ранний доступ", "Эрте кирүүнү суроо"),
    sending: L("Sending…", "Отправляем…", "Жөнөтүлүүдө…"),
    doneTitle: L("Thank you, you're on the list.", "Спасибо, вы в списке.", "Рахмат, сиз тизмедесиз."),
    doneAgain: L("Thanks, we updated your earlier request.", "Спасибо, мы обновили вашу прошлую заявку.", "Рахмат, мурунку өтүнмөңүздү жаңырттык."),
    doneText: L("We'll be in touch within 2 working days.", "Мы свяжемся с вами в течение 2 рабочих дней.", "2 иш күнүнүн ичинде байланышабыз."),
    doneBot: L("Can't wait? Open the Jooop bot in Telegram", "Не терпится? Откройте бот Jooop в Telegram", "Күтө албайсызбы? Telegram'дагы Jooop ботун ачыңыз"),
    another: L("Send another request", "Отправить ещё одну заявку", "Дагы бир өтүнмө жөнөтүү"),
    err: {
      bad_name: L("Please write your name (at least 2 letters).", "Укажите имя (минимум 2 буквы).", "Атыңызды жазыңыз (кеминде 2 тамга)."),
      bad_email: L("This email doesn't look right.", "Email указан с ошибкой.", "Email туура эмес жазылган."),
      bad_phone: L("This phone number doesn't look right. Example: +996 555 123 456.", "Номер указан с ошибкой. Пример: +996 555 123 456.", "Номер туура эмес. Мисалы: +996 555 123 456."),
      need_contact: L("Leave an email or a phone number so we can reach you.", "Оставьте email или телефон, чтобы мы могли связаться.", "Байланышуу үчүн email же телефон калтырыңыз."),
      bad_role: L("Choose what you want to do.", "Выберите, что вы хотите.", "Эмне каалаарыңызды тандаңыз."),
      need_consent: L("Please tick the consent box.", "Отметьте согласие.", "Макулдукту белгилеңиз."),
      too_long: L("One of the fields is too long.", "Одно из полей слишком длинное.", "Талаалардын бири өтө узун."),
      too_many: L("Too many requests from this network. Please try again in an hour.", "Слишком много заявок из этой сети. Попробуйте через час.", "Бул тармактан өтүнмө өтө көп. Бир сааттан кийин кайталаңыз."),
      network: L("Couldn't send. Check your connection and try again.", "Не удалось отправить. Проверьте интернет и попробуйте ещё раз.", "Жөнөтүлгөн жок. Интернетти текшерип, кайра аракет кылыңыз."),
      off: L("The form isn't connected yet.", "Форма ещё не подключена.", "Форма азырынча туташкан эмес."),
    },
  };
  const REGIONS = ["bishkek", "osh_city", "chui", "osh", "jalal_abad", "issyk_kul", "naryn", "talas", "batken"];

  // ---------------- Supabase REST ----------------
  const H = { apikey: KEY, Authorization: "Bearer " + KEY, "content-type": "application/json" };
  async function rest(path, opts) {
    const r = await fetch(BASE + "/rest/v1/" + path, Object.assign({ headers: H }, opts || {}));
    const j = await r.json().catch(() => null);
    if (!r.ok) { const e = new Error((j && j.message) || "HTTP " + r.status); e.code = j && j.message; throw e; }
    return j;
  }

  // ---------------- visitor id (no cookies; a random id in this browser only) ----------------
  function visitorId() {
    try {
      let v = localStorage.getItem("jooop.vid");
      if (!v) {
        v = crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
        localStorage.setItem("jooop.vid", v);
      }
      return v;
    } catch (e) { return null; }
  }

  // ---------------- live state (one per page, survives re-renders) ----------------
  const live = { stats: null, online: null, mode: ENABLED ? "poll" : "off", listeners: new Set(), started: false };
  const emit = () => live.listeners.forEach((f) => f());

  async function fetchStats() {
    try { const rows = await rest("public_stats?select=*&id=eq.1"); if (rows && rows[0]) { live.stats = rows[0]; emit(); } } catch (e) { /* keep last numbers */ }
  }

  // Minimal Supabase Realtime client (Phoenix protocol): one channel with Postgres changes + Presence.
  let ws = null, hb = null, ref = 0, joinRef = null, retry = 0, hideTimer = null, pollTimer = null, refused = 0;
  // After this many refused joins in a row (for example "too_many_connections" once the plan's concurrent
  // limit is reached) the page stops retrying and stays on 60 s polling, so a crowd doesn't hammer the server.
  const MAX_REFUSALS = 4;
  const presence = new Map();
  const TOPIC = "realtime:jooop-live";
  const send = (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };

  function connect() {
    if (!ENABLED || ws || document.hidden || !("WebSocket" in window) || refused >= MAX_REFUSALS) return;
    const vid = visitorId() || Math.random().toString(36).slice(2);
    ws = new WebSocket(BASE.replace(/^http/, "ws") + "/realtime/v1/websocket?apikey=" + encodeURIComponent(KEY) + "&vsn=1.0.0");
    ws.onopen = () => {
      joinRef = String(++ref);
      send({ topic: TOPIC, event: "phx_join", ref: joinRef, join_ref: joinRef, payload: {
        config: { broadcast: { self: false }, presence: { key: vid }, postgres_changes: [{ event: "UPDATE", schema: "public", table: "public_stats" }] },
        access_token: KEY } });
      clearInterval(hb);
      hb = setInterval(() => send({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(++ref) }), 25000);
    };
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.topic !== TOPIC) return;
      if (m.event === "phx_reply" && m.ref === joinRef) {
        if (m.payload && m.payload.status === "ok") {
          retry = 0; refused = 0; live.mode = "live"; clearInterval(pollTimer); pollTimer = null;
          send({ topic: TOPIC, event: "presence", ref: String(++ref), join_ref: joinRef, payload: { type: "presence", event: "track", payload: { at: Date.now() } } });
          fetchStats(); emit();
        } else { refused++; ws.close(); }
      } else if (m.event === "postgres_changes") {
        const rec = m.payload && m.payload.data && m.payload.data.record;
        if (rec && rec.id === 1) { live.stats = rec; emit(); }
      } else if (m.event === "presence_state") {
        presence.clear(); Object.keys(m.payload || {}).forEach((k) => presence.set(k, true));
        live.online = presence.size; emit();
      } else if (m.event === "presence_diff") {
        const p = m.payload || {};
        Object.keys(p.joins || {}).forEach((k) => presence.set(k, true));
        Object.keys(p.leaves || {}).forEach((k) => presence.delete(k));
        live.online = presence.size; emit();
      } else if (m.event === "phx_error" || m.event === "phx_close") { ws && ws.close(); }
    };
    ws.onclose = () => {
      clearInterval(hb); ws = null; presence.clear(); live.online = null;
      if (live.mode !== "off") { live.mode = "poll"; startPolling(); emit(); }
      if (!document.hidden && refused < MAX_REFUSALS) { const wait = Math.min(30000, 1000 * 2 ** retry++) * (0.75 + Math.random() / 2); setTimeout(connect, wait); }
    };
  }
  function startPolling() { if (!pollTimer) pollTimer = setInterval(() => { if (!document.hidden) fetchStats(); }, 60000); }

  let wantSocket = false; // becomes true once the live section has been near the screen
  function start() {
    if (live.started) return; live.started = true;
    if (!ENABLED) return;
    fetchStats(); startPolling();
    // Count this browser once. Honours "Do Not Track".
    const vid = visitorId();
    let counted = false; try { counted = localStorage.getItem("jooop.vcounted") === "1"; } catch (e) {}
    if (vid && !counted && navigator.doNotTrack !== "1") {
      rest("rpc/track_visit", { method: "POST", body: JSON.stringify({ p_visitor: vid }) })
        .then(() => { try { localStorage.setItem("jooop.vcounted", "1"); } catch (e) {} }).catch(() => {});
    }
    // Close the socket when the tab has been in the background for a while: "online now" means looking at it.
    document.addEventListener("visibilitychange", () => {
      clearTimeout(hideTimer);
      if (document.hidden) hideTimer = setTimeout(() => { if (ws) { const w = ws; ws = null; w.onclose = null; w.close(); clearInterval(hb); live.online = null; live.mode = "poll"; } }, 30000);
      else { fetchStats(); if (wantSocket) connect(); }
    });
  }
  // Each open socket is one of the plan's concurrent Realtime connections (200 on the Free plan) and receives every
  // presence and counter message. Most visitors never scroll to the live numbers, so only those who do open one.
  let io = null;
  function watchSection(root) {
    if (!ENABLED || wantSocket) return;
    const sec = root.querySelector("#live"); if (!sec) return;
    if (!("IntersectionObserver" in window)) { wantSocket = true; connect(); return; }
    if (io) io.disconnect();
    io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { wantSocket = true; io.disconnect(); io = null; connect(); }
    }, { rootMargin: "800px 0px" });
    io.observe(sec);
  }

  // ---------------- rendering ----------------
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function tween(el, to) {
    if (to == null) { el.textContent = "—"; el.dataset.v = ""; return; }
    const from = el.dataset.v === "" || el.dataset.v == null ? to : +el.dataset.v;
    el.dataset.v = to;
    if (reduce || from === to) { el.textContent = fmt(to); if (from !== to) bump(el); return; }
    const t0 = performance.now(), d = 700;
    const step = (now) => { const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step); bump(el);
  }
  function bump(el) { const tile = el.closest(".live-tile"); if (!tile) return; tile.classList.remove("bump"); void tile.offsetWidth; tile.classList.add("bump"); }

  function paint(root) {
    const box = root.querySelector("#liveBox"); if (!box) return;
    const s = live.stats || {};
    const n = (k) => (live.stats ? Number(s[k] || 0) : null);
    tween(box.querySelector("[data-k=online]"), live.online);
    tween(box.querySelector("[data-k=visitors]"), n("visitors"));
    tween(box.querySelector("[data-k=earn]"), live.stats ? n("respondents") + n("waitlist_respondents") : null);
    tween(box.querySelector("[data-k=order]"), live.stats ? n("orderers") + n("waitlist_orderers") : null);
    box.querySelector("[data-s=earn]").textContent = live.stats ? tx(C.splitEarn, { a: fmt(n("respondents")), b: fmt(n("waitlist_respondents")) }) : "";
    box.querySelector("[data-s=order]").textContent = live.stats ? tx(C.splitOrder, { a: fmt(n("orderers")), b: fmt(n("waitlist_orderers")) }) : "";
    box.querySelector("[data-tile=online]").hidden = live.mode !== "live";
    const st = root.querySelector("#liveState");
    st.dataset.mode = live.mode;
    st.querySelector("span").textContent = tx(live.mode === "live" ? C.stLive : live.mode === "poll" ? C.stPoll : C.stOff);
  }

  // form draft survives a language switch (the view re-renders)
  const draft = { full_name: "", email: "", phone: "", role: "", location: "", occupation: "", comment: "", consent: false };
  let shownAt = 0, done = null, botUrl = CFG.botUsername ? "https://t.me/" + CFG.botUsername : null;
  // The bot's @username is only needed on the thank-you card, so it is fetched then (one Edge Function call per
  // respondent signup instead of one per page view).
  async function lookupBot() {
    if (botUrl !== null || !ENABLED) return;
    try {
      const r = await fetch(BASE + "/functions/v1/miniapp-api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "bot" }) });
      const j = await r.json(); botUrl = j && j.username ? "https://t.me/" + j.username : "";
    } catch (e) { botUrl = ""; }
  }

  function html() {
    const req = `<span class="req" aria-hidden="true">*</span>`;
    const opt = `<small>${tx(C.optional)}</small>`;
    return `
<section class="sec live" id="live"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">${tx(C.liveEyebrow)}</span><h2>${tx(C.liveTitle)}</h2>
    <p class="lede">${tx(C.liveLede)}</p>
    <p class="live-state" id="liveState" data-mode="${live.mode}" role="status"><i aria-hidden="true"></i><span></span></p></div>
  <div class="live-grid" id="liveBox">
    <div class="live-tile hot" data-tile="online" hidden><b class="live-n" data-k="online">—</b><span>${tx(C.online)}</span></div>
    <div class="live-tile"><b class="live-n" data-k="visitors">—</b><span>${tx(C.visitors)}</span></div>
    <div class="live-tile"><b class="live-n" data-k="earn">—</b><span>${tx(C.earn)}</span><small data-s="earn"></small></div>
    <div class="live-tile"><b class="live-n" data-k="order">—</b><span>${tx(C.order)}</span><small data-s="order"></small></div>
  </div>
</div></section>

<section class="sec alt" id="join"><div class="wrap join">
  <div class="sec-head" style="margin:0"><span class="eyebrow">${tx(C.joinEyebrow)}</span><h2>${tx(C.joinTitle)}</h2><p class="lede">${tx(C.joinLede)}</p>
    <ol class="join-next">${[C.next1, C.next2, C.next3].map((x) => `<li>${tx(x)}</li>`).join("")}</ol>
    <p class="small muted">${tx(C.privacy)}</p></div>
  <div class="panel join-card" id="joinCard">${done ? doneHtml() : `
  <form id="joinForm" novalidate>
    <label class="jf"><span class="jl">${tx(C.fName)} ${req}</span><input name="full_name" autocomplete="name" maxlength="120" required value="${esc(draft.full_name)}"></label>
    <div class="jf-row">
      <label class="jf"><span class="jl">${tx(C.fEmail)}</span><input name="email" type="email" inputmode="email" autocomplete="email" maxlength="254" value="${esc(draft.email)}"></label>
      <label class="jf"><span class="jl">${tx(C.fPhone)}</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" placeholder="+996 555 123 456" value="${esc(draft.phone)}"></label>
    </div>
    <p class="small muted" style="margin-top:-6px">${tx(C.fContactHint)}</p>
    <fieldset class="jf"><legend>${tx(C.fRole)} ${req}</legend><div class="role-chips">
      ${Object.keys(C.roles).map((k) => `<label class="role-chip"><input type="radio" name="role" value="${k}" ${draft.role === k ? "checked" : ""}><span>${tx(C.roles[k])}</span></label>`).join("")}
    </div></fieldset>
    <div class="jf-row">
      <label class="jf"><span class="jl">${tx(C.fFrom)} ${opt}</span><select name="location"><option value="">${tx(C.choose)}</option>
        ${REGIONS.map((r) => `<option value="${r}" ${draft.location === r ? "selected" : ""}>${t("region." + r)}</option>`).join("")}
        <option value="abroad" ${draft.location === "abroad" ? "selected" : ""}>${tx(C.abroad)}</option></select></label>
      <label class="jf"><span class="jl">${tx(C.fOcc)} ${opt}</span><input name="occupation" maxlength="120" placeholder="${esc(tx(C.fOccPh))}" value="${esc(draft.occupation)}"></label>
    </div>
    <label class="jf"><span class="jl">${tx(C.fComment)} ${opt}</span><textarea name="comment" maxlength="2000" rows="3" placeholder="${esc(tx(C.fCommentPh))}">${esc(draft.comment)}</textarea></label>
    <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
    <label class="consent"><input type="checkbox" name="consent" ${draft.consent ? "checked" : ""}><span>${tx(C.fConsent)}</span></label>
    <p class="err" id="joinErr" role="alert" hidden></p>
    <button class="btn btn-primary" id="joinBtn" type="submit">${tx(C.send)}</button>
  </form>`}</div>
</div></section>`;
  }

  function doneHtml() {
    return `<div class="join-done" role="status"><span class="check" aria-hidden="true">✓</span><h3>${tx(done.again ? C.doneAgain : C.doneTitle)}</h3><p>${tx(C.doneText)}</p>
      ${botUrl && ["respondent", "both"].includes(done.role) ? `<a class="btn btn-primary" href="${esc(botUrl)}" target="_blank" rel="noopener">${tx(C.doneBot)}</a>` : ""}
      <button type="button" class="link-btn" id="joinAgain">${tx(C.another)}</button></div>`;
  }

  function source() {
    try {
      const u = new URL(location.href), parts = [];
      ["utm_source", "utm_medium", "utm_campaign", "ref"].forEach((k) => { if (u.searchParams.get(k)) parts.push(k + "=" + u.searchParams.get(k)); });
      if (document.referrer) { const r = new URL(document.referrer); if (r.host !== location.host) parts.push("from " + r.host); }
      return parts.join(" ").slice(0, 300);
    } catch (e) { return ""; }
  }

  function mount(root) {
    start();
    const repaint = () => paint(root);
    live.listeners.clear(); live.listeners.add(repaint); repaint();
    watchSection(root);
    const card = root.querySelector("#joinCard");
    const again = card.querySelector("#joinAgain");
    if (again) again.onclick = () => { done = null; card.innerHTML = ""; J.views.about.render(root); root.querySelector("#join").scrollIntoView(); };
    const form = card.querySelector("#joinForm"); if (!form) return;
    if (!shownAt) shownAt = Date.now();
    form.addEventListener("input", (e) => { const el = e.target; if (el.name in draft) draft[el.name] = el.type === "checkbox" ? el.checked : el.value; });
    form.addEventListener("change", (e) => { const el = e.target; if (el.name in draft) draft[el.name] = el.type === "checkbox" ? el.checked : el.value; });
    const errEl = form.querySelector("#joinErr"), btn = form.querySelector("#joinBtn");
    const FIELD = { bad_name: "full_name", bad_email: "email", bad_phone: "phone", need_contact: "email", bad_role: "role", need_consent: "consent" };
    const fail = (code) => {
      errEl.textContent = tx(C.err[code] || C.err.network); errEl.hidden = false; btn.disabled = false; btn.textContent = tx(C.send);
      form.querySelectorAll("[aria-invalid]").forEach((x) => x.removeAttribute("aria-invalid"));
      const f = FIELD[code] && form.querySelector(`[name="${FIELD[code]}"]`);
      if (f) { f.setAttribute("aria-invalid", "true"); f.setAttribute("aria-describedby", "joinErr"); f.focus(); }
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault(); errEl.hidden = true;
      // the same checks as the database, so people see mistakes before sending
      if (draft.full_name.trim().length < 2) return fail("bad_name");
      if (!draft.email.trim() && !draft.phone.trim()) return fail("need_contact");
      if (draft.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(draft.email.trim())) return fail("bad_email");
      if (draft.phone.trim() && draft.phone.replace(/\D/g, "").length < 8) return fail("bad_phone");
      if (!draft.role) return fail("bad_role");
      if (!draft.consent) return fail("need_consent");
      if (!ENABLED) return fail("off");
      btn.disabled = true; btn.textContent = tx(C.sending);
      try {
        const r = await rest("rpc/join_waitlist", { method: "POST", body: JSON.stringify({ p: {
          full_name: draft.full_name, email: draft.email, phone: draft.phone, role: draft.role, location: draft.location,
          occupation: draft.occupation, comment: draft.comment, consent: true, lang: J.lang, source: source(),
          website: form.querySelector("[name=website]").value, elapsed_ms: Date.now() - shownAt } }) });
        done = { again: r && r.again, role: draft.role };
        if (["respondent", "both"].includes(draft.role)) await lookupBot();
        Object.assign(draft, { full_name: "", email: "", phone: "", role: "", location: "", occupation: "", comment: "", consent: false });
        shownAt = 0;
        card.innerHTML = doneHtml();
        mount(root);
        card.querySelector(".join-done").scrollIntoView({ block: "nearest" });
      } catch (err) { fail(err.code && C.err[err.code] ? err.code : "network"); }
    });
  }

  J.join = { html, mount };
})();
