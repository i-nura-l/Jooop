/* Jooop admin console. Talks only to the admin-api edge function with the ADMIN_SECRET you type in.
   The secret stays in this browser tab (sessionStorage) and is never written into the page. */
(function () {
  const CFG = Object.assign({ supabaseUrl: "" }, window.JOOOP_CONFIG || {});
  const URL_ = CFG.supabaseUrl.replace(/\/$/, "") + "/functions/v1/admin-api";
  const view = document.getElementById("view");
  let secret = sessionStorage.getItem("jooop.admin") || "";
  let data = null, tab = "moderation";

  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
  const when = (d) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const tx = (v) => (v && typeof v === "object" ? v.ru || v.en || v.ky || Object.values(v)[0] : v || "");
  let tt;
  const toast = (m) => { const el = document.getElementById("toast"); el.textContent = m; el.hidden = false; clearTimeout(tt); tt = setTimeout(() => (el.hidden = true), 3500); };

  async function api(action, body) {
    const r = await fetch(URL_, { method: "POST", headers: { "content-type": "application/json", "x-admin-secret": secret }, body: JSON.stringify(Object.assign({ action }, body || {})) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || "HTTP " + r.status); e.status = r.status; throw e; }
    return j;
  }
  async function act(btn, action, body) {
    btn.disabled = true;
    try { const r = await api(action, body); toast(action === "notify" ? (r.queued ? `Queued ${fmt(r.queued)} invitations. They go out at about 25 a second.` : "Everyone matched is already invited") : "Done"); await load(); }
    catch (e) { toast(e.message); btn.disabled = false; }
  }

  function renderLogin(msg) {
    document.getElementById("lock").hidden = true;
    view.innerHTML = `<form class="auth card" id="login"><h1>Admin</h1>
      ${CFG.supabaseUrl ? "" : `<div class="callout bad">Set supabaseUrl in app/config.js first.</div>`}
      <label class="f">Admin secret<input type="password" name="s" autocomplete="current-password" required></label>
      ${msg ? `<p class="err">${esc(msg)}</p>` : ""}<button class="btn btn-primary">Open</button></form>`;
    view.querySelector("#login").addEventListener("submit", (e) => {
      e.preventDefault(); secret = new FormData(e.target).get("s"); sessionStorage.setItem("jooop.admin", secret); load();
    });
  }

  async function load() {
    try { data = await api("overview"); }
    catch (e) { if (e.status === 403) { sessionStorage.removeItem("jooop.admin"); return renderLogin("Wrong secret"); } return renderLogin(e.message); }
    document.getElementById("lock").hidden = false;
    render();
  }

  function render() {
    const s = data.stats;
    const tabs = [["moderation", "Moderation", data.moderation.length], ["deposits", "Deposits", data.deposits.length], ["payouts", "Payouts", data.payouts.length], ["surveys", "Surveys", data.surveys.length], ["orderers", "Orderers", data.orderers.length], ["waitlist", "Waitlist", (data.waitlist || []).filter((w) => w.status === "new").length], ["bot", "Telegram bot", ""]];
    view.innerHTML = `
      <div class="kpis">
        <div class="kpi"><span class="k">Respondents</span><span class="v">${fmt(s.respondents)}</span><span class="muted">${fmt(s.profiles_complete)} with full profile</span></div>
        <div class="kpi"><span class="k">Live surveys</span><span class="v">${fmt(s.surveys_live)}</span></div>
        <div class="kpi"><span class="k">Accepted answers</span><span class="v">${fmt(s.responses_accepted)}</span></div>
        <div class="kpi"><span class="k">Escrow held</span><span class="v">${fmt(s.escrow_total)}</span></div>
        <div class="kpi"><span class="k">Owed to wallets</span><span class="v">${fmt(s.wallets_total)}</span></div>
        <div class="kpi"><span class="k">Payouts to send</span><span class="v">${fmt(s.pending_payouts_som)}</span></div>
        <div class="kpi"><span class="k">Revenue</span><span class="v">${fmt(s.revenue_total)}</span></div>
      </div>
      <div class="tabs-row" role="tablist">${tabs.map(([k, l, n]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}${n === "" ? "" : `<span class="count">${n}</span>`}</button>`).join("")}
        <button class="btn btn-ghost btn-sm" id="reload" style="margin-left:auto">Refresh</button></div>
      <div id="pane" style="display:grid;gap:12px"></div>`;
    view.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { tab = b.dataset.tab; render(); }));
    view.querySelector("#reload").addEventListener("click", load);
    ({ moderation: paneModeration, deposits: paneDeposits, payouts: panePayouts, surveys: paneSurveys, orderers: paneOrderers, waitlist: paneWaitlist, bot: paneBot })[tab](view.querySelector("#pane"));
  }

  function paneModeration(el) {
    if (!data.moderation.length) { el.innerHTML = `<p class="muted">Nothing waiting.</p>`; return; }
    el.innerHTML = data.moderation.map((s) => {
      const flags = (s.moderation_reviews || []).flatMap((r) => r.flags || []);
      return `<section class="card" data-id="${s.id}"><div class="spread"><h2>${esc(s.title)}</h2><span class="muted">${esc(s.orderers && s.orderers.org_name)} · ${when(s.created_at)}</span></div>
        <p class="muted">${esc(s.description || "")}</p>
        ${flags.length ? `<div class="callout bad">${flags.map((f) => `<span>• <b>${esc(f.question_id)}</b> ${esc(f.kind)}: ${esc(f.note)}</span>`).join("")}</div>` : `<div class="callout ok">Automatic check found nothing.</div>`}
        <pre class="q">${esc(s.questions.map((q, i) => `${i + 1}. [${q.type}] ${tx(q.text)}${(q.options || []).map((o) => `\n   - ${tx(o.text)}`).join("")}`).join("\n"))}</pre>
        <p class="muted">Targeting: <span class="mono">${esc(JSON.stringify(s.targeting))}</span> · ${s.target_completes} answers</p>
        <label class="f">Note to the orderer (shown if you request changes)<input type="text" class="notes" maxlength="400"></label>
        <div class="row"><button class="btn btn-ok" data-v="approved">Approve</button><button class="btn btn-ghost" data-v="rejected">Request changes</button></div></section>`;
    }).join("");
    el.querySelectorAll("[data-v]").forEach((b) => b.addEventListener("click", () => {
      const card = b.closest("[data-id]");
      act(b, "moderate", { survey_id: card.dataset.id, verdict: b.dataset.v, notes: card.querySelector(".notes").value || null });
    }));
  }

  function paneDeposits(el) {
    if (!data.deposits.length) { el.innerHTML = `<p class="muted">No transfers waiting. When an orderer says they paid, it shows up here. Check the bank statement before confirming.</p>`; return; }
    el.innerHTML = `<div class="table-wrap"><table><thead><tr><th>When</th><th>Orderer</th><th>Survey</th><th>Amount</th><th>Reference</th><th>Bank ref</th><th></th></tr></thead><tbody>
      ${data.deposits.map((d) => `<tr data-id="${d.id}"><td class="mono">${when(d.created_at)}</td><td>${esc(d.orderers && d.orderers.org_name)}<br><span class="muted">${esc(d.orderers && d.orderers.contact_email)}</span></td>
        <td>${esc(d.surveys && d.surveys.title)}</td><td class="mono">${fmt(d.amount_som)}</td><td class="mono">${esc(d.external_ref)}</td>
        <td><input type="text" class="ref" placeholder="bank txn id" style="min-width:120px"></td>
        <td><div class="row"><button class="btn btn-ok btn-sm" data-a="confirm_deposit">Money arrived</button><button class="btn btn-ghost btn-sm" data-a="cancel_deposit">Cancel</button></div></td></tr>`).join("")}
      </tbody></table></div>`;
    el.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", () => {
      const tr = b.closest("tr"); act(b, b.dataset.a, { deposit_id: tr.dataset.id, ref: tr.querySelector(".ref").value || null });
    }));
  }

  function panePayouts(el) {
    if (!data.payouts.length) { el.innerHTML = `<p class="muted">No withdrawals waiting.</p>`; return; }
    const total = data.payouts.reduce((a, p) => a + Number(p.amount_som), 0);
    el.innerHTML = `<div class="callout info"><b>How to pay:</b><span>1. Export the list. 2. Send each amount from the business MBank account to the phone number. 3. Mark each one paid (or failed: the money goes back to the respondent's balance). Respondents get a Telegram message either way.</span></div>
      <div class="row"><span class="mono">${data.payouts.length} payouts · ${fmt(total)} som</span><button class="btn btn-ghost btn-sm" id="csv">Export CSV</button><button class="btn btn-ghost btn-sm" id="proc">Mark all as processing</button></div>
      <div class="table-wrap"><table><thead><tr><th>Requested</th><th>Phone</th><th>Wallet</th><th>Amount</th><th>Status</th><th>Ref / reason</th><th></th></tr></thead><tbody>
      ${data.payouts.map((p) => `<tr data-id="${p.id}"><td class="mono">${when(p.created_at)}</td><td class="mono">${esc(p.destination_phone)}</td><td>${esc(p.provider)}</td><td class="mono">${fmt(p.amount_som)}</td>
        <td><span class="pill ${p.status === "processing" ? "info" : "warn"}">${esc(p.status)}</span></td><td><input type="text" class="ref" placeholder="txn id or failure reason"></td>
        <td><div class="row"><button class="btn btn-ok btn-sm" data-paid="1">Paid</button><button class="btn btn-ghost btn-sm" data-paid="0">Failed</button></div></td></tr>`).join("")}
      </tbody></table></div>`;
    el.querySelector("#csv").addEventListener("click", () => {
      const rows = [["payout_id", "phone", "wallet", "amount_som", "requested_at"], ...data.payouts.map((p) => [p.id, p.destination_phone, p.provider, p.amount_som, p.created_at])];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" }));
      a.download = "jooop-payouts-" + new Date().toISOString().slice(0, 10) + ".csv"; a.click();
    });
    el.querySelector("#proc").addEventListener("click", (e) => act(e.target, "processing", { payout_ids: data.payouts.filter((p) => p.status === "requested").map((p) => p.id) }));
    el.querySelectorAll("[data-paid]").forEach((b) => b.addEventListener("click", () => {
      const tr = b.closest("tr"), v = tr.querySelector(".ref").value || null, paid = b.dataset.paid === "1";
      if (!paid && !v) { toast("Type the failure reason first"); return; }
      act(b, "mark_payout", { payout_id: tr.dataset.id, paid, ref: paid ? v : null, reason: paid ? null : v });
    }));
  }

  // Invitation queue progress: sent of total, then what is still waiting or went wrong.
  function invites(i) {
    if (!i || !i.total) return `<span class="muted">—</span>`;
    const waiting = i.pending + i.sending;
    const parts = [waiting && `${fmt(waiting)} waiting`, i.failed && `${fmt(i.failed)} failed`, i.blocked && `${fmt(i.blocked)} blocked the bot`, i.skipped && `${fmt(i.skipped)} skipped`].filter(Boolean);
    const title = i.last_sent_at ? `Last sent ${when(i.last_sent_at)}` : "";
    return `<span class="mono" title="${esc(title)}">${fmt(i.sent)}/${fmt(i.total)}</span>${parts.length ? `<br><span class="muted">${parts.join(" · ")}</span>` : ""}`;
  }
  let refresh;
  function paneSurveys(el) {
    clearTimeout(refresh);
    // While invitations are going out, refresh the numbers every 10 seconds.
    if (data.surveys.some((s) => s.invites && s.invites.pending + s.invites.sending > 0))
      refresh = setTimeout(() => { if (tab === "surveys" && !document.hidden) load(); }, 10000);
    el.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Survey</th><th>Orderer</th><th>Status</th><th>Accepted</th><th>To review</th><th>Escrow</th><th>Short</th><th>Invites</th><th></th></tr></thead><tbody>
      ${data.surveys.map((s) => { const st = s.stats || {}; return `<tr data-id="${s.id}"><td><b>${esc(s.title)}</b><br><span class="muted">${s.payout_mode} · ${fmt(s.price_per_complete_som)}/${fmt(s.reward_per_complete_som)}</span></td>
        <td>${esc(s.orderers && s.orderers.org_name)}</td><td><span class="pill">${esc(s.status)}</span></td>
        <td class="mono">${st.accepted || 0}/${s.target_completes}</td><td class="mono">${st.submitted || 0}</td><td class="mono">${fmt(st.escrow_balance)}</td><td class="mono">${fmt(st.shortfall)}</td>
        <td>${invites(s.invites)}</td>
        <td>${s.status === "live" ? `<div class="row"><button class="btn btn-ghost btn-sm" data-a="notify">Re-invite</button><button class="btn btn-ghost btn-sm" data-a="close">Close</button></div>` : s.status === "paused" ? `<button class="btn btn-ghost btn-sm" data-a="close">Close</button>` : ""}</td></tr>`; }).join("")}
      </tbody></table></div>`;
    el.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", () => act(b, b.dataset.a, { survey_id: b.closest("tr").dataset.id })));
  }

  function paneOrderers(el) {
    el.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Organisation</th><th>Type</th><th>Contact</th><th>Joined</th><th>Verified</th></tr></thead><tbody>
      ${data.orderers.map((o) => `<tr data-id="${o.id}"><td><b>${esc(o.org_name)}</b></td><td>${esc(o.kind)}</td><td>${esc(o.contact_name || "")}<br><span class="muted">${esc(o.contact_email || "")}</span></td><td class="mono">${when(o.created_at)}</td>
        <td><label class="check"><input type="checkbox" ${o.verified ? "checked" : ""}> verified</label></td></tr>`).join("")}
      </tbody></table></div>`;
    el.querySelectorAll("input[type=checkbox]").forEach((c) => c.addEventListener("change", () => act(c, "verify_orderer", { orderer_id: c.closest("tr").dataset.id, verified: c.checked })));
  }

  // Early-access sign-ups from the form on jooop.me. Filter, mark who you contacted, export for a CRM or a sheet.
  const ROLE = { respondent: "Wants to earn", orderer: "Wants to order", both: "Both", partner: "Partner / investor", other: "Other" };
  const wl = { role: "", status: "", q: "" };
  function paneWaitlist(el) {
    const all = data.waitlist || [], ps = data.public_stats || {};
    const q = wl.q.trim().toLowerCase();
    const rows = all.filter((w) => (!wl.role || w.role === wl.role) && (!wl.status || w.status === wl.status) &&
      (!q || [w.full_name, w.email, w.phone_e164, w.location, w.occupation, w.comment].some((v) => String(v || "").toLowerCase().includes(q))));
    const opt = (o, cur) => Object.entries(o).map(([k, l]) => `<option value="${k}" ${k === cur ? "selected" : ""}>${esc(l)}</option>`).join("");
    el.innerHTML = `
      <div class="kpis">
        <div class="kpi"><span class="k">Unique visitors</span><span class="v">${fmt(ps.visitors)}</span></div>
        <div class="kpi"><span class="k">Waitlist</span><span class="v">${fmt(ps.waitlist_total)}</span><span class="muted">${fmt(all.filter((w) => w.status === "new").length)} not contacted yet</span></div>
        <div class="kpi"><span class="k">Want to earn</span><span class="v">${fmt(ps.waitlist_respondents)}</span><span class="muted">+ ${fmt(ps.respondents)} verified in the bot</span></div>
        <div class="kpi"><span class="k">Want to order</span><span class="v">${fmt(ps.waitlist_orderers)}</span><span class="muted">+ ${fmt(ps.orderers)} cabinet accounts</span></div>
      </div>
      <div class="row" style="flex-wrap:wrap">
        <input type="search" id="wq" placeholder="Search name, contact, city, comment" value="${esc(wl.q)}" style="max-width:280px">
        <select id="wr"><option value="">All roles</option>${opt(ROLE, wl.role)}</select>
        <select id="ws"><option value="">All statuses</option>${opt({ new: "New", contacted: "Contacted", onboarded: "Onboarded", spam: "Spam" }, wl.status)}</select>
        <span class="mono">${rows.length} shown</span>
        <button class="btn btn-ghost btn-sm" id="wcsv" style="margin-left:auto">Export CSV</button>
      </div>
      ${rows.length ? `<div class="table-wrap"><table><thead><tr><th>Joined</th><th>Name</th><th>Contact</th><th>Wants</th><th>From · occupation</th><th>Comment</th><th>Status</th><th>Notes</th></tr></thead><tbody>
      ${rows.map((w) => `<tr data-id="${w.id}"><td class="mono">${when(w.created_at)}${w.updated_at && w.updated_at !== w.created_at ? `<br><span class="muted">upd. ${when(w.updated_at)}</span>` : ""}</td>
        <td><b>${esc(w.full_name)}</b><br><span class="muted">${esc(w.lang)}</span></td>
        <td>${w.email ? `<a href="mailto:${esc(w.email)}">${esc(w.email)}</a>` : ""}${w.email && w.phone_e164 ? "<br>" : ""}${w.phone_e164 ? `<a class="mono" href="tel:${esc(w.phone_e164)}">${esc(w.phone_e164)}</a>` : ""}</td>
        <td>${esc(ROLE[w.role] || w.role)}</td>
        <td>${esc(w.location || "—")}<br><span class="muted">${esc(w.occupation || "")}</span></td>
        <td style="max-width:280px;white-space:pre-wrap">${esc(w.comment || "")}${w.source ? `<br><span class="muted">via ${esc(w.source)}</span>` : ""}</td>
        <td><select class="wst">${opt({ new: "New", contacted: "Contacted", onboarded: "Onboarded", spam: "Spam" }, w.status)}</select></td>
        <td><input type="text" class="wnote" value="${esc(w.admin_notes || "")}" placeholder="add a note" style="min-width:140px"></td></tr>`).join("")}
      </tbody></table></div>` : `<p class="muted">${all.length ? "Nothing matches the filters." : "No sign-ups yet. The form is at the bottom of jooop.me."}</p>`}`;
    const rerender = () => paneWaitlist(el);
    el.querySelector("#wq").addEventListener("input", (e) => { wl.q = e.target.value; clearTimeout(paneWaitlist.t); paneWaitlist.t = setTimeout(() => { rerender(); const i = el.querySelector("#wq"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); });
    el.querySelector("#wr").addEventListener("change", (e) => { wl.role = e.target.value; rerender(); });
    el.querySelector("#ws").addEventListener("change", (e) => { wl.status = e.target.value; rerender(); });
    const save = async (tr, patch) => {
      try { await api("waitlist_update", Object.assign({ id: tr.dataset.id }, patch)); Object.assign(all.find((w) => w.id === tr.dataset.id), patch); toast("Saved"); }
      catch (e) { toast(e.message); }
    };
    el.querySelectorAll(".wst").forEach((s) => s.addEventListener("change", () => save(s.closest("tr"), { status: s.value })));
    el.querySelectorAll(".wnote").forEach((i) => i.addEventListener("change", () => save(i.closest("tr"), { admin_notes: i.value })));
    el.querySelector("#wcsv").addEventListener("click", () => {
      const cols = ["created_at", "full_name", "email", "phone_e164", "role", "location", "occupation", "comment", "lang", "source", "status", "admin_notes"];
      // Quote cells with commas or quotes; prefix a ' to anything a spreadsheet would run as a formula (phone numbers are fine).
      const cell = (v) => { let t = String(v == null ? "" : v); if (/^[=@\t\r]/.test(t) || (/^[+\-]/.test(t) && !/^[+\-][\d ]+$/.test(t))) t = "'" + t; return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
      const csv = [cols.join(","), ...rows.map((w) => cols.map((c) => cell(w[c])).join(","))].join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
      a.download = "jooop-waitlist-" + new Date().toISOString().slice(0, 10) + ".csv"; a.click();
    });
  }

  async function paneBot(el) {
    el.innerHTML = `<section class="card"><p class="muted">Checking the bot…</p></section>`;
    let b;
    try { b = await api("bot_status"); } catch (e) { el.innerHTML = `<section class="card"><p class="err">${esc(e.message)}</p></section>`; return; }
    const proj = CFG.supabaseUrl.replace(/^https:\/\/([^.]+).*$/, "$1");
    const secretsUrl = `https://supabase.com/dashboard/project/${proj}/functions/secrets`;
    let body;
    if (!b.token_set) body = `<div class="callout info">No bot token yet. Create a bot with <a href="https://t.me/BotFather" target="_blank" rel="noopener">@BotFather</a>, then add it as the secret <span class="mono">TELEGRAM_BOT_TOKEN</span> in <a href="${secretsUrl}" target="_blank" rel="noopener">Supabase → Edge Functions → Secrets</a>. Come back here and press Connect.</div>`;
    else if (!b.token_valid) body = `<div class="callout bad">Telegram rejected the token (${esc(b.error)}). Check <span class="mono">TELEGRAM_BOT_TOKEN</span> in <a href="${secretsUrl}" target="_blank" rel="noopener">Supabase secrets</a>.</div>`;
    else body = `<p><b>@${esc(b.username)}</b> (${esc(b.name)}) · <a href="https://t.me/${encodeURIComponent(b.username)}" target="_blank" rel="noopener">open in Telegram</a></p>
      <p>${b.connected ? `<span class="pill ok">Connected</span>` : `<span class="pill bad">Not connected</span>`} <span class="muted">${b.pending_updates} pending updates</span></p>
      ${b.last_error ? `<p class="err">Last delivery error: ${esc(b.last_error)}</p>` : ""}
      <p class="muted">Mini App: <span class="mono">${esc(b.webapp_url)}</span></p>`;
    el.innerHTML = `<section class="card"><h2>Telegram bot</h2>${body}
      ${b.token_valid ? `<div class="row"><button class="btn btn-primary btn-sm" id="connect">${b.connected ? "Re-apply settings" : "Connect bot"}</button></div>
      <p class="muted">Sets the webhook, the commands and descriptions in Kyrgyz, Russian and English, and the menu button. Safe to repeat.</p>` : ""}</section>`;
    const c = el.querySelector("#connect");
    if (c) c.addEventListener("click", async () => {
      c.disabled = true;
      try {
        const r = await api("connect_bot");
        const bad = Object.entries(r.steps).filter(([, v]) => v !== true);
        toast(bad.length ? `Failed: ${bad.map(([k, v]) => k + " (" + v + ")").join(", ")}` : "Bot connected");
      } catch (e) { toast(e.message); }
      paneBot(el);
    });
  }

  document.getElementById("lock").addEventListener("click", () => { sessionStorage.removeItem("jooop.admin"); secret = ""; renderLogin(); });
  secret ? load() : renderLogin();
})();
