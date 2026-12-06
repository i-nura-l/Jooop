/* Tiny Supabase client (Auth + REST + RPC + Edge Functions) with no dependencies.
   Session is kept in localStorage and refreshed before it expires. */
(function () {
  const CFG = Object.assign({ supabaseUrl: "", supabaseAnonKey: "" }, window.JOOOP_CONFIG || {});
  const BASE = CFG.supabaseUrl.replace(/\/$/, "");
  const KEY = CFG.supabaseAnonKey;
  const STORE = "jooop.session";
  let session = null;
  try { session = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) {}

  function save(s) {
    session = s && s.access_token ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), user: s.user || (session && session.user) } : null;
    try { session ? localStorage.setItem(STORE, JSON.stringify(session)) : localStorage.removeItem(STORE); } catch (e) {}
  }

  async function req(path, opts) {
    opts = opts || {};
    const headers = Object.assign({ apikey: KEY, "content-type": "application/json" }, opts.headers || {});
    if (opts.auth !== false) {
      const tok = await token();
      headers.authorization = "Bearer " + (tok || KEY);
    }
    const r = await fetch(BASE + path, { method: opts.method || "GET", headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
    const text = await r.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!r.ok) {
      const msg = (data && (data.message || data.msg || data.error_description || data.error)) || ("HTTP " + r.status);
      const err = new Error(msg); err.status = r.status; err.data = data; throw err;
    }
    return data;
  }

  let refreshing = null;
  async function token() {
    if (!session) return null;
    if (session.expires_at - 60 > Date.now() / 1000) return session.access_token;
    refreshing = refreshing || req("/auth/v1/token?grant_type=refresh_token", { method: "POST", auth: false, body: { refresh_token: session.refresh_token } })
      // Drop the session only when Auth rejects the refresh token, not when the network is briefly down.
      .then(save).catch((e) => { if (e.status === 400 || e.status === 401 || e.status === 403) save(null); }).finally(() => { refreshing = null; });
    await refreshing;
    return session && session.access_token;
  }

  // Links from confirmation / password-reset emails come back with the session in the URL hash.
  (function readHash() {
    const h = new URLSearchParams(location.hash.replace(/^#/, ""));
    if (h.get("access_token") && h.get("refresh_token")) {
      save({ access_token: h.get("access_token"), refresh_token: h.get("refresh_token"), expires_in: Number(h.get("expires_in") || 3600) });
      window.JOOOP_AUTH_EVENT = h.get("type") || "signin"; // "recovery" when the user follows a reset link
      history.replaceState(null, "", location.pathname + location.search);
    }
  })();

  const here = () => location.origin + location.pathname;

  window.SB = {
    configured: Boolean(BASE && KEY),
    get session() { return session; },
    async signUp(email, password, meta) {
      const d = await req("/auth/v1/signup?redirect_to=" + encodeURIComponent(here()), { method: "POST", auth: false, body: { email, password, data: meta || {} } });
      if (d && d.access_token) save(d);
      return { confirmed: Boolean(d && d.access_token) };
    },
    async signIn(email, password) { save(await req("/auth/v1/token?grant_type=password", { method: "POST", auth: false, body: { email, password } })); },
    async recover(email) { await req("/auth/v1/recover?redirect_to=" + encodeURIComponent(here()), { method: "POST", auth: false, body: { email } }); },
    async setPassword(password) { await req("/auth/v1/user", { method: "PUT", body: { password } }); },
    async user() { const u = await req("/auth/v1/user"); if (session) { session.user = u; save(session); } return u; },
    async signOut() { try { await req("/auth/v1/logout", { method: "POST" }); } catch (e) {} save(null); },
    /** REST: SB.from("surveys?select=*&id=eq.x") */
    select: (q) => req("/rest/v1/" + q),
    insert: (table, row) => req("/rest/v1/" + table, { method: "POST", body: row, headers: { Prefer: "return=representation" } }).then((r) => r[0]),
    update: (table, filter, patch) => req("/rest/v1/" + table + "?" + filter, { method: "PATCH", body: patch, headers: { Prefer: "return=representation" } }).then((r) => r[0]),
    remove: (table, filter) => req("/rest/v1/" + table + "?" + filter, { method: "DELETE" }),
    rpc: (fn, args) => req("/rest/v1/rpc/" + fn, { method: "POST", body: args || {} }),
    fn: (name, body) => req("/functions/v1/" + name, { method: "POST", body: body || {} }),
  };
})();
