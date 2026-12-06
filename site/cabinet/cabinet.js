/* Jooop orderer cabinet: sign-in, survey builder with targeting and live pricing, escrow funding,
   launch / pause / close, results with review, CSV export, add-ons, billing, organisation.
   Talks to Supabase directly (row level security + database functions) and to the orderer-api function. */
(function () {
  const CFG = Object.assign({ bankDetails: "" }, window.JOOOP_CONFIG || {});
  const view = document.getElementById("view");
  const LANGS = ["en", "ru", "ky"];
  let lang = "ru";
  try { lang = localStorage.getItem("jooop.lang") || "ru"; } catch (e) {}
  if (!LANGS.includes(lang)) lang = "ru";

  // ---------- helpers ----------
  const t = (k, vars) => {
    const row = CT[k]; let s = row ? row[LANGS.indexOf(lang)] || row[0] : k;
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.split("{" + a + "}").join(b);
    return s;
  };
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString(lang === "en" ? "en-US" : "ru-RU", { maximumFractionDigits: 2 });
  const som = (n) => fmt(n) + " " + t("som");
  const date = (d) => (d ? new Date(d).toLocaleDateString(lang === "en" ? "en-GB" : "ru-RU", { day: "numeric", month: "short", year: "numeric" }) : "—");
  const tx = (v) => (v && typeof v === "object" ? v[lang] || v.ru || v.ky || v.en || Object.values(v)[0] || "" : v || "");
  const $ = (sel, el) => (el || view).querySelector(sel);
  const $$ = (sel, el) => [...(el || view).querySelectorAll(sel)];
  let toastTimer;
  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.hidden = true), 3800);
  }
  const errMsg = (e) => (e && e.message ? e.message : t("error"));
  const statusPill = (s) => {
    const cls = { live: "ok", approved: "info", pending_moderation: "warn", changes_requested: "bad", paused: "warn", cancelled: "", settled: "", closed: "" }[s] || "";
    return `<span class="pill ${cls}">${esc(t("st_" + s))}</span>`;
  };
  // Buttons that need a second click to confirm (no browser dialogs).
  function confirmClick(btn, fn) {
    btn.addEventListener("click", () => {
      if (btn.dataset.armed) return fn();
      btn.dataset.armed = "1"; const old = btn.textContent; btn.textContent = t("confirmAgain");
      setTimeout(() => { delete btn.dataset.armed; btn.textContent = old; }, 4000);
    });
  }
  async function busy(btn, fn) {
    if (btn) btn.disabled = true;
    try { await fn(); } catch (e) { toast(errMsg(e)); console.error(e); } finally { if (btn) btn.disabled = false; }
  }

  // Option lists (values match the database enums).
  const OPT = {
    kind: ["ngo", "agency", "business", "university", "student", "government", "individual"],
    genders: [["female", "g_female"], ["male", "g_male"]],
    regions: [["bishkek", ["Bishkek", "Бишкек", "Бишкек"]], ["osh_city", ["Osh city", "г. Ош", "Ош ш."]], ["chui", ["Chüy", "Чуйская", "Чүй"]], ["osh", ["Osh region", "Ошская", "Ош обл."]], ["jalal_abad", ["Jalal-Abad", "Джалал-Абад", "Жалал-Абад"]], ["issyk_kul", ["Issyk-Kul", "Иссык-Куль", "Ысык-Көл"]], ["naryn", ["Naryn", "Нарын", "Нарын"]], ["talas", ["Talas", "Талас", "Талас"]], ["batken", ["Batken", "Баткен", "Баткен"]], ["abroad", ["Abroad", "За рубежом", "Чет өлкөдө"]]],
    languages: [["ky", "lang_ky"], ["ru", "lang_ru"], ["uz", ["Uzbek", "Узбекский", "Өзбекче"]], ["en", "lang_en"]],
    occupations: [["student", ["Students", "Студенты", "Студенттер"]], ["employed", ["Employed", "Работают по найму", "Жалданып иштейт"]], ["self_employed", ["Self-employed", "Свой бизнес", "Өз бизнеси"]], ["teacher", ["Teachers", "Учителя", "Мугалимдер"]], ["medical", ["Medical", "Медики", "Медиктер"]], ["it", ["IT", "IT", "IT"]], ["agriculture", ["Agriculture", "Сельское хозяйство", "Айыл чарба"]], ["unemployed", ["Not working", "Не работают", "Иштебейт"]], ["retired", ["Retired", "Пенсионеры", "Пенсионерлер"]]],
    operators: [["o", ["O!", "O!", "O!"]], ["beeline", ["Beeline", "Beeline", "Beeline"]], ["megacom", ["MegaCom", "MegaCom", "MegaCom"]]],
    banks: [["mbank", ["MBank", "MBank", "MBank"]], ["odengi", ["O!Dengi", "O!Dengi", "O!Dengi"]], ["optima", ["Optima", "Optima", "Optima"]], ["bakai", ["Bakai", "Bakai", "Bakai"]], ["demir", ["Demir", "Demir", "Demir"]], ["rsk", ["RSK", "РСК", "РСК"]]],
  };
  const optLabel = (l) => (Array.isArray(l) ? l[LANGS.indexOf(lang)] || l[0] : t(l));

  // Same list-price formula as quote_price() in the database (the database enforces it).
  function quote(minutes, f) {
    let diff = 1;
    const ageSpan = (f.age_max ?? 99) - (f.age_min ?? 16);
    if (f.genders || f.regions || f.occupations || ageSpan < 40) diff += 0.25;
    if (f.occupations || f.operators || f.banks) diff += 0.35;
    return { price: Math.round(((140 + 16 * minutes) * diff) / 10) * 10, reward: Math.round((7 * minutes * diff) / 5) * 5 };
  }

  // ---------- state ----------
  const S = { user: null, org: null, surveys: [], stats: {}, credit: 0 };

  // ---------- language ----------
  function setLang(l) {
    lang = l; try { localStorage.setItem("jooop.lang", l); } catch (e) {}
    document.documentElement.lang = l;
    $$("#langs button", document).forEach((b) => b.setAttribute("aria-pressed", b.dataset.l === l));
    $$("[data-t]", document).forEach((el) => (el.textContent = t(el.dataset.t)));
    if (started) route(true);
  }
  let started = false;
  document.getElementById("langs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setLang(b.dataset.l); });

  // ---------- data ----------
  async function loadOrg() {
    const rows = await SB.select("orderers?select=*");
    S.org = rows[0] || null;
  }
  async function loadSurveys() {
    const [surveys, stats, credit] = await Promise.all([
      SB.select("surveys?select=*&order=created_at.desc"),
      SB.rpc("orderer_survey_stats"),
      SB.rpc("orderer_credit_balance"),
    ]);
    S.surveys = surveys; S.credit = Number(credit || 0);
    S.stats = Object.fromEntries(stats.map((s) => [s.survey_id, s]));
  }

  // ---------- auth screens ----------
  function renderNotConfigured() {
    view.innerHTML = `<div class="auth card"><h1>Jooop</h1><p class="muted">${esc(t("notConfigured"))}</p>
      <a class="btn btn-primary" href="../index.html#orderer">${esc(t("openDemo"))}</a></div>`;
  }

  function renderAuth(mode) {
    mode = mode || "in";
    document.getElementById("nav").hidden = true;
    if (window.JOOOP_AUTH_EVENT === "recovery" && SB.session) return renderNewPassword();
    view.innerHTML = `<div class="auth card">
      <h1>Jooop</h1><p class="muted">${esc(t("authLede"))}</p>
      <div class="tabs" role="tablist">
        <button role="tab" data-m="in" aria-selected="${mode === "in"}">${esc(t("signIn"))}</button>
        <button role="tab" data-m="up" aria-selected="${mode === "up"}">${esc(t("signUp"))}</button>
      </div>
      <form id="authForm" class="card" style="padding:0;border:0;gap:12px">
        <label class="f">${esc(t("email"))}<input type="email" name="email" autocomplete="email" required></label>
        ${mode === "reset" ? "" : `<label class="f">${esc(t("password"))} ${mode === "up" ? `<small>${esc(t("passwordHint"))}</small>` : ""}
          <input type="password" name="password" minlength="${mode === "up" ? 8 : 6}" autocomplete="${mode === "up" ? "new-password" : "current-password"}" required></label>`}
        ${mode === "up" ? `<label class="f">${esc(t("orgName"))}<input type="text" name="org" required maxlength="120"></label>
          <label class="f">${esc(t("orgKind"))}<select name="kind">${OPT.kind.map((k) => `<option value="${k}">${esc(t("kind_" + k))}</option>`).join("")}</select></label>` : ""}
        <p class="err" id="authErr" hidden></p>
        <button class="btn btn-primary" type="submit">${esc(mode === "up" ? t("signUp") : mode === "reset" ? t("sendReset") : t("signIn"))}</button>
        ${mode === "in" ? `<button type="button" class="btn-link" id="forgot">${esc(t("forgot"))}</button>` : ""}
      </form></div>`;
    $$("[data-m]").forEach((b) => b.addEventListener("click", () => renderAuth(b.dataset.m)));
    const forgot = $("#forgot"); if (forgot) forgot.addEventListener("click", () => renderAuth("reset"));
    $("#authForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target), errEl = $("#authErr");
      errEl.hidden = true;
      busy(e.submitter, async () => {
        try {
          if (mode === "reset") { await SB.recover(f.get("email")); errEl.className = "callout ok"; errEl.textContent = t("resetSent"); errEl.hidden = false; return; }
          if (mode === "up") {
            try { localStorage.setItem("jooop.pendingOrg", JSON.stringify({ org_name: f.get("org"), kind: f.get("kind") })); } catch (x) {}
            const r = await SB.signUp(f.get("email"), f.get("password"), { org_name: f.get("org"), lang });
            if (!r.confirmed) { errEl.className = "callout info"; errEl.textContent = t("confirmEmail"); errEl.hidden = false; return; }
          } else {
            await SB.signIn(f.get("email"), f.get("password"));
          }
          await start();
        } catch (x) { errEl.className = "err"; errEl.textContent = errMsg(x); errEl.hidden = false; }
      });
    });
  }

  function renderNewPassword() {
    view.innerHTML = `<div class="auth card"><h1>${esc(t("newPassword"))}</h1>
      <form id="pw"><label class="f">${esc(t("password"))} <small>${esc(t("passwordHint"))}</small><input type="password" name="p" minlength="8" autocomplete="new-password" required></label>
      <p style="margin-top:12px"><button class="btn btn-primary">${esc(t("savePassword"))}</button></p></form></div>`;
    $("#pw").addEventListener("submit", (e) => {
      e.preventDefault();
      busy(e.submitter, async () => { await SB.setPassword(new FormData(e.target).get("p")); window.JOOOP_AUTH_EVENT = null; toast(t("saved")); await start(); });
    });
  }

  function renderOrgSetup() {
    let pending = {};
    try { pending = JSON.parse(localStorage.getItem("jooop.pendingOrg") || "{}"); } catch (e) {}
    view.innerHTML = `<div class="auth card"><h1>${esc(t("orgSetup"))}</h1>
      <form id="org" class="card" style="padding:0;border:0">
        <label class="f">${esc(t("orgName"))}<input type="text" name="org_name" required maxlength="120" value="${esc(pending.org_name || "")}"></label>
        <label class="f">${esc(t("orgKind"))}<select name="kind">${OPT.kind.map((k) => `<option value="${k}" ${pending.kind === k ? "selected" : ""}>${esc(t("kind_" + k))}</option>`).join("")}</select></label>
        <label class="f">${esc(t("contactName"))}<input type="text" name="contact_name" maxlength="120"></label>
        <button class="btn btn-primary">${esc(t("continue"))}</button>
        <button type="button" class="btn-link" id="out">${esc(t("signOut"))}</button>
      </form></div>`;
    $("#out").addEventListener("click", signOut);
    $("#org").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      busy(e.submitter, async () => {
        await SB.insert("orderers", { ...f, auth_user_id: S.user.id, contact_email: S.user.email });
        try { localStorage.removeItem("jooop.pendingOrg"); } catch (x) {}
        await start();
      });
    });
  }

  async function signOut() { await SB.signOut(); S.user = S.org = null; renderAuth("in"); }

  // ---------- home: survey list ----------
  function renderHome() {
    const live = S.surveys.filter((s) => s.status === "live").length;
    const escrow = Object.values(S.stats).reduce((a, s) => a + Number(s.escrow_balance || 0), 0);
    const acc = Object.values(S.stats).reduce((a, s) => a + Number(s.accepted || 0), 0);
    view.innerHTML = `
      <div class="spread"><h1>${esc(t("surveysTitle"))}</h1><a class="btn btn-primary" href="#/new">${esc(t("navNew"))}</a></div>
      <div class="kpis">
        <div class="kpi"><span class="k">${esc(t("liveNow"))}</span><span class="v">${live}</span></div>
        <div class="kpi"><span class="k">${esc(t("answersAccepted"))}</span><span class="v">${fmt(acc)}</span></div>
        <div class="kpi"><span class="k">${esc(t("inEscrow"))}</span><span class="v">${som(escrow)}</span></div>
        <div class="kpi"><span class="k">${esc(t("credit"))}</span><span class="v">${som(S.credit)}</span></div>
      </div>
      ${S.surveys.length ? `<div class="table-wrap"><table>
        <thead><tr><th>${esc(t("colTitle"))}</th><th>${esc(t("colStatus"))}</th><th>${esc(t("colProgress"))}</th><th>${esc(t("colEscrow"))}</th><th>${esc(t("colCreated"))}</th></tr></thead>
        <tbody>${S.surveys.map((s) => {
          const st = S.stats[s.id] || {};
          const done = Number(st.accepted || 0), pct = Math.min(100, Math.round((done / s.target_completes) * 100));
          return `<tr class="click" data-id="${s.id}"><td><b>${esc(s.title)}</b><br><span class="muted">${s.est_minutes} ${esc(t("min"))} · ${som(s.reward_per_complete_som)}</span></td>
            <td>${statusPill(s.status)}${Number(st.submitted) ? ` <span class="pill warn">${st.submitted} ${esc(t("submitted"))}</span>` : ""}</td>
            <td style="min-width:140px"><span class="mono">${done} / ${s.target_completes}</span><div class="bar"><div style="width:${pct}%"></div></div></td>
            <td class="mono">${som(st.escrow_balance)}${Number(st.shortfall) > 0 && !["settled", "cancelled", "closed"].includes(s.status) ? `<br><span class="muted">${esc(t("shortfall"))}: ${som(st.shortfall)}</span>` : ""}</td>
            <td class="mono">${date(s.created_at)}</td></tr>`;
        }).join("")}</tbody></table></div>`
      : `<div class="card empty"><p>${esc(t("noSurveys"))}</p><a class="btn btn-primary" href="#/new">${esc(t("navNew"))}</a></div>`}`;
    $$("tr.click").forEach((tr) => tr.addEventListener("click", () => (location.hash = "#/s/" + tr.dataset.id)));
  }

  // ---------- builder ----------
  let draft = null;
  const newQ = (type) => ({ id: "", type: type || "single", text: "", required: true, options: type === "single" || type === "multi" || !type ? [{ id: "a", text: "" }, { id: "b", text: "" }] : undefined, min: type === "scale" ? 1 : undefined, max: type === "scale" ? 5 : undefined });

  function fromSurvey(s) {
    const tg = s.targeting || {};
    return {
      id: s.id, title: s.title, description: s.description || "", language: s.language, est_minutes: s.est_minutes,
      questions: JSON.parse(JSON.stringify(s.questions || [])), targeting: JSON.parse(JSON.stringify(tg)),
      target_completes: s.target_completes, reward: Number(s.reward_per_complete_som), payout_mode: s.payout_mode, auto_accept: s.auto_accept,
    };
  }
  const textLangs = () => (draft.language === "ky+ru" ? ["ru", "ky"] : [draft.language]);
  const qText = (v, l) => (v && typeof v === "object" ? v[l] || "" : v || "");

  function renderBuilder(existing) {
    if (!draft || draft._for !== (existing ? existing.id : "new")) {
      draft = existing ? fromSurvey(existing) : { title: "", description: "", language: "ru", est_minutes: 5, questions: [newQ("single")], targeting: { age_min: 18, age_max: 65 }, target_completes: 100, reward: 0, payout_mode: "fixed_per_valid", auto_accept: true };
      draft._for = existing ? existing.id : "new";
    }
    const d = draft;
    const chipRow = (key) => `<div class="chips" data-chips="${key}">${OPT[key].map(([v, l]) => `<button type="button" class="chip" data-v="${v}" aria-pressed="${(d.targeting[key] || []).includes(v)}">${esc(optLabel(l))}</button>`).join("")}</div>`;
    view.innerHTML = `
      <div class="spread"><h1>${esc(existing ? t("editTitle") : t("newTitle"))}</h1>${existing ? `<a class="btn btn-ghost" href="#/s/${existing.id}">${esc(t("back"))}</a>` : ""}</div>
      <div class="grid2"><div style="display:grid;gap:18px;min-width:0">
        <section class="card"><h2>${esc(t("basics"))}</h2>
          <label class="f">${esc(t("fTitle"))}<input type="text" id="b_title" maxlength="140" value="${esc(d.title)}"></label>
          <label class="f">${esc(t("fDesc"))}<textarea id="b_desc" maxlength="600">${esc(d.description)}</textarea></label>
          <div class="fields">
            <label class="f">${esc(t("fLang"))}<select id="b_lang">${["ru", "ky", "ky+ru", "en"].map((l) => `<option value="${l}" ${d.language === l ? "selected" : ""}>${esc(t("lang_" + l))}</option>`).join("")}</select></label>
            <label class="f">${esc(t("fMinutes"))}<input type="number" id="b_min" min="1" max="60" value="${d.est_minutes}"></label>
          </div></section>
        <section class="card"><h2>${esc(t("questions"))}</h2><div id="qs" style="display:grid;gap:12px"></div>
          <div class="row">${["single", "multi", "scale", "text", "number"].map((k) => `<button type="button" class="btn btn-ghost btn-sm" data-addq="${k}">+ ${esc(t("qt_" + k))}</button>`).join("")}</div></section>
        <section class="card"><h2>${esc(t("audience"))}</h2><p class="muted">${esc(t("anyHint"))}</p>
          <div class="fields">
            <label class="f">${esc(t("ageFrom"))}<input type="number" id="a_min" min="16" max="99" value="${d.targeting.age_min ?? 16}"></label>
            <label class="f">${esc(t("ageTo"))}<input type="number" id="a_max" min="16" max="99" value="${d.targeting.age_max ?? 99}"></label>
          </div>
          ${["genders", "regions", "languages", "occupations"].map((k) => `<div style="display:grid;gap:6px"><span class="k">${esc(t(k))}</span>${chipRow(k)}</div>`).join("")}
          <div class="callout info"><span>${esc(t("sensitiveHint"))}</span></div>
          ${["operators", "banks"].map((k) => `<div style="display:grid;gap:6px"><span class="k">${esc(t(k))}</span>${chipRow(k)}</div>`).join("")}
        </section>
        <section class="card"><h2>${esc(t("payment"))}</h2>
          <div class="fields">
            <label class="f">${esc(t("completes"))}<input type="number" id="p_n" min="1" max="5000" value="${d.target_completes}"></label>
            <label class="f">${esc(t("reward"))}<input type="number" id="p_reward" min="1" step="5" value="${d.reward || ""}"></label>
          </div>
          <p class="muted" id="rewardHint"></p>
          <div style="display:grid;gap:8px"><span class="k">${esc(t("payoutMode"))}</span>
            ${["fixed_per_valid", "best_answers", "random_draw"].map((m) => `<label class="check"><input type="radio" name="pm" value="${m}" ${d.payout_mode === m ? "checked" : ""}> ${esc(t("pm_" + m))}</label>`).join("")}
            <p class="muted" id="drawNote" ${d.payout_mode === "random_draw" ? "" : "hidden"}>${esc(t("drawLegal"))}</p>
          </div>
          <label class="check"><input type="checkbox" id="p_auto" ${d.auto_accept ? "checked" : ""}> ${esc(t("autoAccept"))}</label>
          <p class="muted">${esc(t("autoAcceptHint"))}</p>
        </section>
      </div>
      <aside>
        <section class="card"><h2>${esc(t("summary"))}</h2><div class="sum" id="sum"></div><p class="muted">${esc(t("escrowNote"))}</p></section>
        <section class="card"><h2>${esc(t("matching"))}</h2><p class="mono" style="font-size:1.4rem" id="aud">…</p></section>
        <section class="card"><h2>${esc(t("contentCheck"))}</h2><div id="check" class="muted">…</div></section>
        <p class="err" id="bErr" hidden></p>
        <button class="btn btn-ghost" id="saveDraft">${esc(t("saveDraft"))}</button>
        <button class="btn btn-primary" id="saveSubmit">${esc(t("saveSubmit"))}</button>
      </aside></div>`;
    renderQuestions();
    bindBuilder(existing);
    refreshSummary(); refreshAudience(); refreshCheck();
  }

  function renderQuestions() {
    const d = draft, box = $("#qs");
    box.innerHTML = d.questions.map((q, i) => {
      const langs = textLangs();
      const texts = langs.map((l) => `<label class="f">${esc(t("qText"))}${langs.length > 1 ? ` <small>${l.toUpperCase()}</small>` : ""}<textarea data-q="${i}" data-field="text" data-l="${l}" rows="2">${esc(qText(q.text, l))}</textarea></label>`).join("");
      const opts = q.type === "single" || q.type === "multi" ? `<div style="display:grid;gap:6px"><span class="k">${esc(t("options"))}</span>
        ${(q.options || []).map((o, j) => `<div class="opt-row">${langs.map((l) => `<input type="text" data-q="${i}" data-opt="${j}" data-l="${l}" value="${esc(qText(o.text, l))}" placeholder="${langs.length > 1 ? l.toUpperCase() : ""}">`).join("")}
          <button type="button" class="icon-btn" data-delopt="${i}:${j}" aria-label="${esc(t("delete"))}">✕</button></div>`).join("")}
        <div><button type="button" class="btn btn-ghost btn-sm" data-addopt="${i}">${esc(t("addOption"))}</button></div></div>` : "";
      const range = q.type === "scale" || q.type === "number" ? `<div class="fields"><label class="f">${esc(t("scaleFrom"))}<input type="number" data-q="${i}" data-field="min" value="${q.min ?? ""}"></label><label class="f">${esc(t("scaleTo"))}<input type="number" data-q="${i}" data-field="max" value="${q.max ?? ""}"></label></div>` : "";
      const att = q.type === "single" ? `<label class="f">${esc(t("attention"))}<select data-q="${i}" data-field="attention"><option value="">${esc(t("none"))}</option>${(q.options || []).map((o, j) => `<option value="${j}" ${q.attention_check && q.attention_check.expected === o.id ? "selected" : ""}>${j + 1}. ${esc(tx(o.text) || "…")}</option>`).join("")}</select><small>${esc(t("attentionHint"))}</small></label>` : "";
      return `<div class="qcard"><div class="qhead"><span class="num">${i + 1}</span>
          <select data-q="${i}" data-field="type">${["single", "multi", "scale", "text", "number"].map((k) => `<option value="${k}" ${q.type === k ? "selected" : ""}>${esc(t("qt_" + k))}</option>`).join("")}</select>
          <label class="check"><input type="checkbox" data-q="${i}" data-field="required" ${q.required !== false ? "checked" : ""}> ${esc(t("required"))}</label>
          <span class="tools"><button type="button" class="icon-btn" data-move="${i}:-1" aria-label="up">↑</button><button type="button" class="icon-btn" data-move="${i}:1" aria-label="down">↓</button><button type="button" class="icon-btn" data-delq="${i}" aria-label="${esc(t("delete"))}">✕</button></span>
        </div>${texts}${opts}${range}${att}</div>`;
    }).join("");
  }

  function setText(obj, key, l, val) {
    const langs = textLangs();
    if (langs.length === 1) { obj[key] = val; return; }
    if (!obj[key] || typeof obj[key] !== "object") obj[key] = { ru: typeof obj[key] === "string" ? obj[key] : "" };
    obj[key][l] = val;
  }

  function bindBuilder(existing) {
    const d = draft;
    const onAny = () => { refreshSummary(); scheduleAudience(); scheduleCheck(); };
    $("#b_title").addEventListener("input", (e) => { d.title = e.target.value; scheduleCheck(); });
    $("#b_desc").addEventListener("input", (e) => { d.description = e.target.value; scheduleCheck(); });
    $("#b_lang").addEventListener("change", (e) => { d.language = e.target.value; renderQuestions(); });
    $("#b_min").addEventListener("input", (e) => { d.est_minutes = Math.max(1, Math.min(60, Number(e.target.value) || 1)); refreshSummary(); });
    $("#a_min").addEventListener("input", (e) => { d.targeting.age_min = Number(e.target.value) || 16; onAny(); });
    $("#a_max").addEventListener("input", (e) => { d.targeting.age_max = Number(e.target.value) || 99; onAny(); });
    $$("[data-chips]").forEach((row) => row.addEventListener("click", (e) => {
      const b = e.target.closest(".chip"); if (!b) return;
      const key = row.dataset.chips, cur = new Set(d.targeting[key] || []);
      cur.has(b.dataset.v) ? cur.delete(b.dataset.v) : cur.add(b.dataset.v);
      b.setAttribute("aria-pressed", cur.has(b.dataset.v));
      if (cur.size) d.targeting[key] = [...cur]; else delete d.targeting[key];
      onAny();
    }));
    $("#p_n").addEventListener("input", (e) => { d.target_completes = Math.max(1, Number(e.target.value) || 1); refreshSummary(); });
    $("#p_reward").addEventListener("input", (e) => { d.reward = Number(e.target.value) || 0; refreshSummary(); });
    $$("input[name=pm]").forEach((r) => r.addEventListener("change", () => { d.payout_mode = r.value; $("#drawNote").hidden = r.value !== "random_draw"; }));
    $("#p_auto").addEventListener("change", (e) => (d.auto_accept = e.target.checked));

    const qs = $("#qs");
    qs.addEventListener("input", (e) => {
      const el = e.target, i = Number(el.dataset.q); if (Number.isNaN(i)) return;
      const q = d.questions[i];
      if (el.dataset.opt != null) { setText(q.options[Number(el.dataset.opt)], "text", el.dataset.l, el.value); scheduleCheck(); return; }
      if (el.dataset.field === "text") { setText(q, "text", el.dataset.l, el.value); scheduleCheck(); }
      if (el.dataset.field === "min" || el.dataset.field === "max") q[el.dataset.field] = el.value === "" ? undefined : Number(el.value);
    });
    qs.addEventListener("change", (e) => {
      const el = e.target, i = Number(el.dataset.q); if (Number.isNaN(i)) return;
      const q = d.questions[i];
      if (el.dataset.field === "required") q.required = el.checked;
      if (el.dataset.field === "attention") {
        if (el.value === "") delete q.attention_check; else q.attention_check = { expected: q.options[Number(el.value)].id };
      }
      if (el.dataset.field === "type") {
        q.type = el.value;
        if ((q.type === "single" || q.type === "multi") && !(q.options && q.options.length)) q.options = [{ id: "a", text: "" }, { id: "b", text: "" }];
        if (q.type !== "single" && q.type !== "multi") delete q.options;
        if (q.type !== "single") delete q.attention_check;
        if (q.type === "scale") { q.min = q.min ?? 1; q.max = q.max ?? 5; }
        renderQuestions();
      }
    });
    qs.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.addopt != null) { const q = d.questions[Number(b.dataset.addopt)]; q.options.push({ id: nextOptId(q), text: "" }); }
      else if (b.dataset.delopt) { const [i, j] = b.dataset.delopt.split(":").map(Number); const q = d.questions[i]; if (q.options.length > 1) { if (q.attention_check && q.attention_check.expected === q.options[j].id) delete q.attention_check; q.options.splice(j, 1); } }
      else if (b.dataset.delq != null) { if (d.questions.length > 1) d.questions.splice(Number(b.dataset.delq), 1); }
      else if (b.dataset.move) { const [i, dir] = b.dataset.move.split(":").map(Number); const k = i + dir; if (k >= 0 && k < d.questions.length) [d.questions[i], d.questions[k]] = [d.questions[k], d.questions[i]]; }
      else return;
      renderQuestions(); scheduleCheck();
    });
    $$("[data-addq]").forEach((b) => b.addEventListener("click", () => { d.questions.push(newQ(b.dataset.addq)); renderQuestions(); }));
    $("#saveDraft").addEventListener("click", (e) => busy(e.target, () => saveSurvey(existing, false)));
    $("#saveSubmit").addEventListener("click", (e) => busy(e.target, () => saveSurvey(existing, true)));
  }
  const nextOptId = (q) => { const used = new Set(q.options.map((o) => o.id)); for (let c = 97; ; c++) { const id = c <= 122 ? String.fromCharCode(c) : "o" + c; if (!used.has(id)) return id; } };

  function refreshSummary() {
    const d = draft; if (!$("#sum")) return;
    const q = quote(d.est_minutes, d.targeting);
    const reward = Math.max(d.reward || 0, q.reward);
    const price = q.price + (reward - q.reward);
    const buffer = Math.round(d.target_completes * reward * 0.15 * 100) / 100;
    $("#rewardHint").textContent = t("rewardHint", { m: q.reward });
    if (!d.reward) $("#p_reward").placeholder = q.reward;
    $("#sum").innerHTML = `
      <div><span>${esc(t("pricePer"))}</span><b>${som(price)}</b></div>
      <div class="muted"><span>${esc(t("ofWhichReward"))}</span><span class="mono">${som(reward)}</span></div>
      <div><span>${esc(t("answersCost"))} × ${fmt(d.target_completes)}</span><b>${som(price * d.target_completes)}</b></div>
      <div><span>${esc(t("buffer"))}</span><b>${som(buffer)}</b></div>
      <div class="total"><span>${esc(t("escrowTotal"))}</span><b>${som(price * d.target_completes + buffer)}</b></div>`;
  }

  let audTimer, checkTimer;
  const scheduleAudience = () => { clearTimeout(audTimer); audTimer = setTimeout(refreshAudience, 500); };
  const scheduleCheck = () => { clearTimeout(checkTimer); checkTimer = setTimeout(refreshCheck, 900); };
  async function refreshAudience() {
    const el = $("#aud"); if (!el) return;
    try { const n = await SB.rpc("estimate_audience", { p_targeting: draft.targeting }); el.textContent = n > 0 ? "≈ " + fmt(n) : t("fewer10"); }
    catch (e) { el.textContent = "—"; }
  }
  async function refreshCheck() {
    const el = $("#check"); if (!el) return;
    try {
      const r = await SB.fn("orderer-api", { action: "check", survey: { title: draft.title, description: draft.description, questions: draft.questions.map((q, i) => ({ ...q, id: q.id || "q" + (i + 1) })) } });
      el.innerHTML = flagsHtml(r.flags);
    } catch (e) { el.textContent = "—"; }
  }
  function flagsHtml(flags) {
    if (!flags || !flags.length) return `<div class="callout ok">${esc(t("checkClean"))}</div>`;
    return `<div class="callout bad"><b>${esc(t("checkFlags"))}</b>${flags.map((f) => `<span>• ${esc(f.question_id === "title" ? t("fTitle") : f.question_id.toUpperCase())}: ${esc(f.note)}</span>`).join("")}</div>`;
  }

  function validate() {
    const d = draft;
    if (!d.title.trim() || !d.questions.length) return t("needTitle");
    for (let i = 0; i < d.questions.length; i++) {
      const q = d.questions[i];
      if (!textLangs().every((l) => qText(q.text, l).trim())) return t("needText", { n: i + 1 });
      if ((q.type === "single" || q.type === "multi") && (q.options || []).filter((o) => textLangs().every((l) => qText(o.text, l).trim())).length < 2) return t("needOptions", { n: i + 1 });
    }
    return null;
  }

  async function saveSurvey(existing, submit) {
    const errEl = $("#bErr"); errEl.hidden = true;
    const problem = validate();
    if (problem) { errEl.textContent = problem; errEl.hidden = false; return; }
    const d = draft;
    const questions = d.questions.map((q, i) => {
      const out = { id: "q" + (i + 1), type: q.type, text: q.text, required: q.required !== false };
      if (q.options) out.options = q.options.filter((o) => textLangs().every((l) => qText(o.text, l).trim()));
      if (q.min != null) out.min = q.min;
      if (q.max != null) out.max = q.max;
      if (q.attention_check && out.options && out.options.some((o) => o.id === q.attention_check.expected)) out.attention_check = q.attention_check;
      return out;
    });
    const tg = { ...d.targeting };
    if ((tg.age_min ?? 16) <= 16) delete tg.age_min;
    if ((tg.age_max ?? 99) >= 99) delete tg.age_max;
    const q = quote(d.est_minutes, tg);
    const reward = Math.max(d.reward || 0, q.reward);
    const row = {
      title: d.title.trim(), description: d.description.trim() || null, language: d.language, est_minutes: d.est_minutes,
      questions, targeting: tg, target_completes: d.target_completes,
      reward_per_complete_som: reward, price_per_complete_som: q.price + (reward - q.reward),
      payout_mode: d.payout_mode, auto_accept: d.auto_accept,
    };
    const saved = existing ? await SB.update("surveys", "id=eq." + existing.id, row) : await SB.insert("surveys", { ...row, orderer_id: S.org.id });
    draft = null;
    if (submit) {
      const r = await SB.fn("orderer-api", { action: "submit", survey_id: saved.id });
      toast(r.verdict === "approved" ? t("reviewApproved") : t("reviewFlagged"));
    } else toast(t("saved"));
    await loadSurveys();
    location.hash = "#/s/" + saved.id;
  }

  // ---------- survey detail ----------
  async function renderSurvey(id) {
    view.innerHTML = `<p class="muted">${esc(t("loading"))}</p>`;
    const [rows, reviews, deposits, addons, results] = await Promise.all([
      SB.select("surveys?select=*&id=eq." + id),
      SB.select("moderation_reviews?select=*&survey_id=eq." + id + "&order=created_at.desc"),
      SB.select("escrow_deposits?select=*&survey_id=eq." + id + "&order=created_at.desc"),
      SB.select("addon_orders?select=*&survey_id=eq." + id + "&order=created_at.desc"),
      SB.rpc("orderer_results", { p_survey: id }).catch(() => []),
    ]);
    const s = rows[0];
    if (!s) { location.hash = "#/"; return; }
    await loadSurveys();
    const st = S.stats[id] || {};
    const open = !["settled", "cancelled", "closed"].includes(s.status);
    const lastReview = reviews[0];
    const pendingDep = deposits.filter((x) => x.status === "pending");
    const ref = "JOOOP-" + s.id.slice(0, 8).toUpperCase();

    const actions = [];
    if (["draft", "changes_requested"].includes(s.status)) {
      actions.push(`<a class="btn btn-ghost" href="#/edit/${s.id}">${esc(t("edit"))}</a>`, `<button class="btn btn-primary" data-act="submit">${esc(t("submitReview"))}</button>`);
    }
    if (s.status === "draft") actions.push(`<button class="btn btn-ghost" data-act="delete">${esc(t("deleteDraft"))}</button>`);
    if (["pending_moderation", "changes_requested", "approved"].includes(s.status)) actions.push(`<button class="btn btn-ghost" data-act="cancel">${esc(t("cancelSurvey"))}</button>`);
    if (s.status === "approved") actions.push(`<button class="btn btn-ok" data-act="launch" ${Number(st.shortfall) > 0 ? "disabled" : ""}>${esc(t("launch"))}</button>`);
    if (s.status === "live") actions.push(`<button class="btn btn-ghost" data-act="pause">${esc(t("pause"))}</button>`, `<button class="btn btn-dark" data-act="close">${esc(t("closeSettle"))}</button>`);
    if (s.status === "paused") actions.push(`<button class="btn btn-ok" data-act="launch" ${Number(st.shortfall) > 0 ? "disabled" : ""}>${esc(t("resume"))}</button>`, `<button class="btn btn-dark" data-act="close">${esc(t("closeSettle"))}</button>`);


    view.innerHTML = `
      <div class="spread"><div style="display:grid;gap:6px"><a href="#/" class="muted">← ${esc(t("navSurveys"))}</a><h1>${esc(s.title)}</h1>
        <div class="row">${statusPill(s.status)}<span class="pill">${s.est_minutes} ${esc(t("min"))}</span><span class="pill">${esc(t("pm_" + s.payout_mode).split(":")[0])}</span><span class="pill">${som(s.price_per_complete_som)} / ${esc(t("accepted")).toLowerCase()}</span></div></div>
        <div class="row">${actions.join("")}</div></div>
      ${s.status === "changes_requested" && lastReview ? `<div class="callout bad"><b>${esc(t("modNotes"))}</b><span>${esc(lastReview.notes || "")}</span>${(lastReview.flags || []).map((f) => `<span>• ${esc(String(f.question_id).toUpperCase())}: ${esc(f.note)}</span>`).join("")}</div>` : ""}
      ${s.status === "pending_moderation" ? `<div class="callout">${esc(t("reviewFlagged"))}${lastReview && lastReview.flags && lastReview.flags.length ? flagsHtml(lastReview.flags) : ""}</div>` : ""}
      <div class="kpis">
        <div class="kpi"><span class="k">${esc(t("accepted"))}</span><span class="v">${st.accepted || 0} / ${s.target_completes}</span><div class="bar"><div style="width:${Math.min(100, Math.round(((st.accepted || 0) / s.target_completes) * 100))}%"></div></div></div>
        <div class="kpi"><span class="k">${esc(t("submitted"))}</span><span class="v">${st.submitted || 0}</span></div>
        <div class="kpi"><span class="k">${esc(t("rejected"))}</span><span class="v">${st.rejected || 0}</span></div>
        <div class="kpi"><span class="k">${esc(t("inProgress"))}</span><span class="v">${st.in_progress || 0}</span></div>
      </div>
      <div class="grid2"><div style="display:grid;gap:18px;min-width:0">
        <section class="card"><div class="spread"><h2>${esc(t("results"))}</h2>${results.length ? `<button class="btn btn-ghost btn-sm" id="csv">${esc(t("exportCsv"))}</button>` : ""}</div>
          ${results.length ? aggregatesHtml(s, results.filter((r) => r.status !== "rejected")) : `<p class="muted">${esc(t("noResponses"))}</p>`}</section>
        ${results.length ? `<section class="card"><h2>${esc(t("responses"))}</h2>${responsesHtml(s, results)}</section>` : ""}
      </div>
      <aside>
        ${open ? `<section class="card"><h2>${esc(t("funding"))}</h2><div class="sum">
          <div><span>${esc(t("required_"))}</span><b>${som(st.required_escrow)}</b></div>
          <div><span>${esc(t("balance"))}</span><b>${som(st.escrow_balance)}</b></div>
          <div><span>${esc(t("spent"))}</span><b>${som(st.spent)}</b></div>
          <div class="total"><span>${esc(t("shortfall"))}</span><b>${som(st.shortfall)}</b></div></div>
          ${pendingDep.length ? `<div class="callout">${esc(t("pendingDeposits"))}: <b class="mono">${som(pendingDep.reduce((a, x) => a + Number(x.amount_som), 0))}</b></div>` : ""}
          ${Number(st.shortfall) > 0 ? `
            ${S.credit > 0 ? `<button class="btn btn-ghost" id="useCredit">${esc(t("useCredit", { a: fmt(Math.min(S.credit, st.shortfall)) }))}</button>` : ""}
            <h3 style="font-size:.95rem;margin-top:6px">${esc(t("payTitle"))}</h3><p class="muted">${esc(t("payHow"))}</p>
            <div class="callout info" style="white-space:pre-line">${esc(CFG.bankDetails || t("bankPending"))}</div>
            <div class="sum"><div><span>${esc(t("payRef"))}</span><b>${ref}</b></div></div>
            ${pendingDep.reduce((a, x) => a + Number(x.amount_som), 0) >= Number(st.shortfall) ? "" : `<form id="dep" class="row"><input type="number" name="amount" min="1" step="0.01" value="${Number(st.shortfall)}" style="flex:1" aria-label="${esc(t("amount"))}"><button class="btn btn-primary">${esc(t("iPaid"))}</button></form>`}`
          : `<div class="callout ok">${esc(t("fullyFunded"))}</div>`}
        </section>` : ""}
        <section class="card"><h2>${esc(t("audience"))}</h2>${audienceHtml(s.targeting)}</section>
        <section class="card"><h2>${esc(t("addons"))}</h2><p class="muted">${esc(t("addonHint"))}</p>
          ${["analysis_report", "data_audit", "census_weighting", "translation", "questionnaire_design"].map((k) => {
            const has = addons.find((a) => a.kind === k);
            return `<div class="spread"><span>${esc(t("ad_" + k))}</span>${has ? `<span class="pill info">${esc(t("requested"))}</span>` : `<button class="btn btn-ghost btn-sm" data-addon="${k}">${esc(t("request"))}</button>`}</div>`;
          }).join("")}</section>
      </aside></div>`;

    // actions
    $$("[data-act]").forEach((b) => {
      const act = b.dataset.act;
      const run = () => busy(b, async () => {
        if (act === "submit") { const r = await SB.fn("orderer-api", { action: "submit", survey_id: id }); toast(r.verdict === "approved" ? t("reviewApproved") : t("reviewFlagged")); }
        if (act === "delete") { await SB.remove("surveys", "id=eq." + id); location.hash = "#/"; return; }
        if (act === "cancel") await SB.rpc("cancel_survey", { p_survey: id });
        if (act === "launch") { await SB.fn("orderer-api", { action: "launch", survey_id: id }); toast(t("launched")); }
        if (act === "pause") await SB.rpc("pause_survey", { p_survey: id });
        if (act === "close") {
          const r = await SB.rpc("close_survey", { p_survey: id });
          toast(t("settledInfo", { acc: r.accepted, w: r.bonus_winners, r: fmt(r.refunded) }));
          if (s.payout_mode === "random_draw" && r.seed) setTimeout(() => toast(t("drawSeed") + " " + r.seed), 4000);
        }
        await renderSurvey(id);
      });
      if (["delete", "cancel", "close"].includes(act)) confirmClick(b, run); else b.addEventListener("click", run);
    });
    const uc = $("#useCredit");
    if (uc) uc.addEventListener("click", () => busy(uc, async () => { await SB.rpc("fund_from_credit", { p_survey: id }); await renderSurvey(id); }));
    const dep = $("#dep");
    if (dep) dep.addEventListener("submit", (e) => {
      e.preventDefault();
      busy(e.submitter, async () => {
        await SB.insert("escrow_deposits", { survey_id: id, orderer_id: S.org.id, amount_som: Number(new FormData(dep).get("amount")), method: "bank_transfer", external_ref: ref });
        toast(t("depositNoted")); await renderSurvey(id);
      });
    });
    $$("[data-addon]").forEach((b) => b.addEventListener("click", () => busy(b, async () => {
      await SB.insert("addon_orders", { survey_id: id, orderer_id: S.org.id, kind: b.dataset.addon }); await renderSurvey(id);
    })));
    const csv = $("#csv");
    if (csv) csv.addEventListener("click", () => downloadCsv(s, results));
    bindResponses(s);
  }

  function audienceHtml(tg) {
    tg = tg || {};
    const parts = [];
    if (tg.age_min || tg.age_max) parts.push(`${tg.age_min || 16}–${tg.age_max || 99}`);
    for (const k of ["genders", "regions", "languages", "occupations", "operators", "banks"]) {
      if (tg[k]) parts.push(`<b>${esc(t(k))}:</b> ${tg[k].map((v) => esc(optLabel((OPT[k].find((o) => o[0] === v) || [v, [v]])[1]))).join(", ")}`);
    }
    return parts.length ? parts.map((p) => `<p>${p}</p>`).join("") : `<p class="muted">${esc(t("anyHint"))}</p>`;
  }

  function aggregatesHtml(s, rows) {
    return s.questions.map((q, i) => {
      const vals = rows.map((r) => (r.answers || {})[q.id]).filter((v) => v != null && v !== "" && !(Array.isArray(v) && !v.length));
      let body = "";
      if (q.type === "single" || q.type === "multi") {
        const counts = Object.fromEntries((q.options || []).map((o) => [o.id, 0]));
        vals.forEach((v) => (Array.isArray(v) ? v : [v]).forEach((x) => (counts[x] = (counts[x] || 0) + 1)));
        body = (q.options || []).map((o) => {
          const pct = vals.length ? Math.round((counts[o.id] / vals.length) * 100) : 0;
          return `<div class="hbar"><span>${esc(tx(o.text))}${q.attention_check && q.attention_check.expected === o.id ? " ✓" : ""}</span><span class="mono">${pct}%</span><div class="bar"><div style="width:${pct}%"></div></div></div>`;
        }).join("");
      } else if (q.type === "scale" || q.type === "number") {
        const nums = vals.map(Number).filter((n) => !Number.isNaN(n));
        const avg = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
        body = `<p><span class="k">${esc(t("avg"))}</span> <b class="mono" style="font-size:1.2rem">${nums.length ? avg.toFixed(2) : "—"}</b></p>`;
        if (q.type === "scale") {
          const lo = q.min ?? 1, hi = q.max ?? 5;
          for (let v = lo; v <= hi; v++) {
            const c = nums.filter((n) => n === v).length, pct = nums.length ? Math.round((c / nums.length) * 100) : 0;
            body += `<div class="hbar"><span>${v}</span><span class="mono">${pct}%</span><div class="bar"><div style="width:${pct}%"></div></div></div>`;
          }
        }
      } else {
        body = `<div class="answers-text">${vals.slice(0, 50).map((v) => `<p>${esc(v)}</p>`).join("")}</div>`;
      }
      return `<div style="display:grid;gap:8px;padding-block:6px"><b>${i + 1}. ${esc(tx(q.text))}</b><span class="muted">n = ${vals.length}</span>${body}</div>`;
    }).join("<hr style='border:0;border-top:1px solid var(--line);width:100%'>");
  }

  const flagNames = { too_fast: ["too fast", "слишком быстро", "өтө тез"], failed_attention_check: ["failed attention check", "провал проверки внимания", "көңүл текшерүүдөн өткөн жок"], straight_lining: ["same answer everywhere", "однотипные ответы", "бир түрдүү жооптор"] };
  function answerText(q, v) {
    if (v == null || v === "") return "—";
    if (q.type === "single") return tx(((q.options || []).find((o) => o.id === v) || {}).text) || v;
    if (q.type === "multi") return (Array.isArray(v) ? v : [v]).map((x) => tx(((q.options || []).find((o) => o.id === x) || {}).text) || x).join(", ");
    return String(v);
  }
  function responsesHtml(s, rows) {
    const best = s.payout_mode === "best_answers" && ["live", "paused"].includes(s.status);
    return `<div class="table-wrap"><table><thead><tr><th>${esc(t("colKey"))}</th><th>${esc(t("colStatus"))}</th><th>${esc(t("colQuality"))}</th><th>${esc(t("colWho"))}</th><th>${esc(t("colAnswers"))}</th><th></th></tr></thead><tbody>
      ${rows.slice().reverse().map((r) => `<tr data-rid="${r.response_id}">
        <td class="mono">${esc(r.response_key)}${r.bonus_awarded ? " 🏆" : ""}</td>
        <td><span class="pill ${r.status === "accepted" ? "ok" : r.status === "rejected" ? "bad" : "warn"}">${esc(t(r.status))}</span></td>
        <td class="mono">${r.quality_score != null ? Number(r.quality_score).toFixed(1) : "—"}${(r.quality_flags || []).map((f) => `<br><span class="pill warn">${esc(optLabel(flagNames[f] || [f]))}</span>`).join("")}</td>
        <td>${r.age_band ? esc([r.age_band, r.gender ? optLabel((OPT.genders.find((o) => o[0] === r.gender) || [0, [r.gender]])[1]) : "", r.region ? optLabel((OPT.regions.find((o) => o[0] === r.region) || [0, [r.region]])[1]) : ""].filter(Boolean).join(" · ")) : `<span class="muted">${esc(t("hiddenDemo"))}</span>`}</td>
        <td style="min-width:160px">${s.questions.map((q, i) => `<div><span class="muted">${i + 1}.</span> ${esc(answerText(q, (r.answers || {})[q.id]))}</div>`).join("")}</td>
        <td>${r.status === "submitted" ? `<div style="display:grid;gap:6px"><button class="btn btn-ok btn-sm" data-review="1">${esc(t("accept"))}</button><button class="btn btn-ghost btn-sm" data-review="0">${esc(t("reject"))}</button></div>`
          : r.status === "accepted" && best ? `<div class="stars" aria-label="${esc(t("colRating"))}">${[1, 2, 3, 4, 5].map((n) => `<button data-rate="${n}" class="${(r.orderer_rating || 0) >= n ? "on" : ""}" aria-label="${n}">★</button>`).join("")}</div>` : ""}</td>
      </tr>`).join("")}</tbody></table></div>`;
  }
  function bindResponses(s) {
    $$("[data-review]").forEach((b) => b.addEventListener("click", () => {
      const tr = b.closest("tr"), id = tr.dataset.rid, accept = b.dataset.review === "1";
      if (!accept && !tr.querySelector(".reason")) {
        const inp = document.createElement("input"); inp.type = "text"; inp.className = "reason"; inp.placeholder = t("rejectReason"); inp.maxLength = 200;
        b.parentElement.prepend(inp); inp.focus(); return;
      }
      const reason = accept ? null : (tr.querySelector(".reason").value || null);
      busy(b, async () => { await SB.fn("orderer-api", { action: "review", response_id: id, accept, reason }); await renderSurvey(s.id); });
    }));
    $$("[data-rate]").forEach((b) => b.addEventListener("click", () => {
      const id = b.closest("tr").dataset.rid;
      busy(b, async () => { await SB.rpc("rate_response", { p_response: id, p_rating: Number(b.dataset.rate) }); $$("button", b.parentElement).forEach((x) => x.classList.toggle("on", Number(x.dataset.rate) <= Number(b.dataset.rate))); });
    }));
  }

  function downloadCsv(s, rows) {
    const head = ["response_key", "status", "submitted_at", "quality_score", "quality_flags", "age_band", "gender", "region", "quota", ...s.questions.map((q) => q.id + " " + tx(q.text))];
    // Answers are typed by respondents: prefix a ' to anything Excel or Sheets would run as a formula (=, +, -, @),
    // except plain numbers such as "-5" or "+996 555 123 456".
    const cell = (v) => { let x = v == null ? "" : String(v); if (/^[=@\t\r]/.test(x) || (/^[+\-]/.test(x) && !/^[+\-][\d .,]+$/.test(x))) x = "'" + x; return /[",\n\r;]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    const lines = [head.map(cell).join(",")].concat(rows.map((r) => [r.response_key, r.status, r.submitted_at, r.quality_score, (r.quality_flags || []).join("|"), r.age_band, r.gender, r.region, r.quota_name,
      ...s.questions.map((q) => answerText(q, (r.answers || {})[q.id]))].map(cell).join(",")));
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "jooop-" + s.id.slice(0, 8) + ".csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- billing ----------
  async function renderBilling() {
    const deps = await SB.select("escrow_deposits?select=*,surveys(title)&order=created_at.desc");
    await loadSurveys();
    const pill = { pending: "warn", confirmed: "ok", cancelled: "", refunded: "info" };
    view.innerHTML = `<h1>${esc(t("billingTitle"))}</h1>
      <div class="kpis"><div class="kpi"><span class="k">${esc(t("credit"))}</span><span class="v">${som(S.credit)}</span><span class="muted">${esc(t("creditHint"))}</span></div>
        <div class="kpi"><span class="k">${esc(t("inEscrow"))}</span><span class="v">${som(Object.values(S.stats).reduce((a, x) => a + Number(x.escrow_balance || 0), 0))}</span></div></div>
      <section class="card"><h2>${esc(t("deposits"))}</h2>
      ${deps.length ? `<div class="table-wrap"><table><thead><tr><th>${esc(t("colDate"))}</th><th>${esc(t("colTitle"))}</th><th>${esc(t("colAmount"))}</th><th>${esc(t("colRef"))}</th><th>${esc(t("colStatus"))}</th></tr></thead><tbody>
        ${deps.map((d) => `<tr class="click" data-sid="${d.survey_id}"><td class="mono">${date(d.created_at)}</td><td class="link-cell"><a href="#/s/${esc(d.survey_id)}">${esc(d.surveys ? d.surveys.title : "")}</a></td><td class="mono">${som(d.amount_som)}</td><td class="mono">${esc(d.external_ref || "")}</td><td><span class="pill ${pill[d.status]}">${esc(t("dep_" + d.status))}</span></td></tr>`).join("")}
      </tbody></table></div>` : `<p class="muted">—</p>`}</section>`;
    $$("tr[data-sid]").forEach((tr) => tr.addEventListener("click", () => (location.hash = "#/s/" + tr.dataset.sid)));
  }

  // ---------- organisation ----------
  function renderOrg() {
    const o = S.org;
    view.innerHTML = `<h1>${esc(t("orgTitle"))}</h1>
      <form class="card" id="orgf" style="max-width:560px">
        <p>${o.verified ? `<span class="pill ok">${esc(t("verified"))}</span>` : `<span class="pill">${esc(t("notVerified"))}</span>`}</p>
        <label class="f">${esc(t("orgName"))}<input type="text" name="org_name" required maxlength="120" value="${esc(o.org_name)}"></label>
        <label class="f">${esc(t("orgKind"))}<select name="kind">${OPT.kind.map((k) => `<option value="${k}" ${o.kind === k ? "selected" : ""}>${esc(t("kind_" + k))}</option>`).join("")}</select></label>
        <label class="f">${esc(t("contactName"))}<input type="text" name="contact_name" maxlength="120" value="${esc(o.contact_name || "")}"></label>
        <label class="f">${esc(t("email"))}<input type="email" name="contact_email" value="${esc(o.contact_email || "")}"></label>
        <div class="row"><button class="btn btn-primary">${esc(t("save"))}</button><button type="button" class="btn btn-ghost" id="out">${esc(t("signOut"))}</button></div>
      </form>`;
    $("#out").addEventListener("click", signOut);
    $("#orgf").addEventListener("submit", (e) => {
      e.preventDefault();
      busy(e.submitter, async () => { S.org = await SB.update("orderers", "id=eq." + o.id, Object.fromEntries(new FormData(e.target))); toast(t("saved")); });
    });
  }

  // ---------- router ----------
  async function route(keepScroll) {
    if (!SB.configured) return renderNotConfigured();
    if (!S.user) return renderAuth("in");
    if (!S.org) return renderOrgSetup();
    document.getElementById("nav").hidden = false;
    const h = location.hash.replace(/^#\/?/, "");
    const [page, id] = h.split("/");
    const key = page === "s" || page === "edit" ? "home" : page || "home";
    $$("#nav a", document).forEach((a) => a.setAttribute("aria-current", a.dataset.r === key ? "page" : "false"));
    try {
      if (!page) { await loadSurveys(); renderHome(); }
      else if (page === "new") { if (draft && draft._for !== "new") draft = null; renderBuilder(null); }
      else if (page === "edit") { const r = await SB.select("surveys?select=*&id=eq." + id); if (r[0] && ["draft", "changes_requested"].includes(r[0].status)) renderBuilder(r[0]); else location.hash = "#/s/" + id; }
      else if (page === "s") await renderSurvey(id);
      else if (page === "billing") await renderBilling();
      else if (page === "org") renderOrg();
      else location.hash = "#/";
    } catch (e) {
      console.error(e);
      if (e.status === 401) { await SB.signOut(); S.user = null; return renderAuth("in"); }
      view.innerHTML = `<div class="callout bad">${esc(errMsg(e))}</div>`;
    }
    if (!keepScroll) window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", () => route());

  async function start() {
    started = true;
    if (!SB.configured) return route();
    if (!SB.session) return route();
    try { S.user = await SB.user(); }
    catch (e) {
      // Only a rejected session signs the person out. A network hiccup keeps it and offers a retry.
      if (e.status === 401 || e.status === 403) { await SB.signOut(); S.user = null; return route(); }
      view.innerHTML = `<div class="callout bad">${esc(t("error"))}</div><p><button type="button" class="btn btn-ghost" id="retry">${esc(t("retry"))}</button></p>`;
      $("#retry").addEventListener("click", start);
      return;
    }
    if (window.JOOOP_AUTH_EVENT === "recovery") return renderNewPassword();
    await loadOrg();
    if (!S.org) {
      // Finish sign-up: create the organisation from what was typed on the sign-up form.
      let pending = null;
      try { pending = JSON.parse(localStorage.getItem("jooop.pendingOrg") || "null"); } catch (e) {}
      const name = (pending && pending.org_name) || (S.user.user_metadata && S.user.user_metadata.org_name);
      if (name) {
        try { await SB.insert("orderers", { org_name: name, kind: (pending && pending.kind) || "business", auth_user_id: S.user.id, contact_email: S.user.email }); localStorage.removeItem("jooop.pendingOrg"); await loadOrg(); } catch (e) { console.error(e); }
      }
    }
    return route();
  }

  setLang(lang); // renders static texts, then routes
  start();
})();
