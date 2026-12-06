// Sends queued survey invitations (private.invite_queue) at Telegram's pace.
//
// Started by pg_cron every minute and right after a survey is queued (private.kick_invite_worker, via pg_net),
// always with the x-worker-secret header that only the database knows. It answers at once and keeps working in
// the background for up to RUN_MS, so one run stays well inside Supabase Free's 150 s limit.
//
// Pace: Telegram allows a bot about 30 messages a second in total (https://core.telegram.org/bots/faq). One worker
// at a time holds a database lease and sends at most PER_SECOND a second. On 429 it pauses for retry_after.
//   403 (blocked the bot, deactivated)  -> 'blocked', not retried
//   400 (chat not found, bad request)   -> 'failed', not retried
//   429, 5xx, network error             -> retried later, up to 6 attempts
//
// Deploy: supabase functions deploy invite-worker --no-verify-jwt   (checks its own secret)

import { db } from "../_shared/db.ts";
import { cors, json } from "../_shared/http.ts";
import { sendInvite, type InviteRow } from "../_shared/notify.ts";

const PER_SECOND = 25;
const RUN_MS = 50_000;
const LEASE_S = 75;

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}

type Result = { id: number; status: "sent" | "retry" | "failed" | "blocked"; error?: string; retry_after?: number };

async function deliver(r: InviteRow): Promise<Result> {
  try {
    const res = await sendInvite(r);
    if (res?.ok) return { id: r.id, status: "sent" };
    const code = Number(res?.error_code ?? 0), error = String(res?.description ?? `HTTP ${code}`);
    if (code === 429) return { id: r.id, status: "retry", error, retry_after: Number(res?.parameters?.retry_after ?? 5) };
    if (code === 403) return { id: r.id, status: "blocked", error };
    if (code === 400) return { id: r.id, status: "failed", error };
    return { id: r.id, status: "retry", error };
  } catch (e) {
    return { id: r.id, status: "retry", error: (e as Error).message };
  }
}

/** One run: hold the lease, send batches of PER_SECOND once a second until the queue is empty or time is up. */
export async function run(budgetMs = RUN_MS): Promise<{ sent: number; failed: number; retry: number; blocked: number }> {
  const owner = crypto.randomUUID();
  const totals = { sent: 0, failed: 0, retry: 0, blocked: 0 };
  if (!(await rpc<boolean>("invite_lease", { p_owner: owner, p_seconds: LEASE_S }))) return totals;
  const started = Date.now();
  try {
    while (Date.now() - started < budgetMs) {
      const tick = Date.now();
      const rows = await rpc<InviteRow[]>("claim_invites", { p_limit: PER_SECOND });
      if (!rows?.length) break;
      const results = await Promise.all(rows.map(deliver));
      await rpc("finish_invites", { p_results: results });
      for (const r of results) totals[r.status]++;
      const wait = Math.max(0, ...results.filter((r) => r.status === "retry" && r.retry_after).map((r) => r.retry_after! * 1000));
      // Rows that got 429 are already rescheduled; if the pause outlasts this run, the next run picks them up.
      if (wait > budgetMs - (Date.now() - started)) break;
      await sleep(Math.max(wait, 1000 - (Date.now() - tick)));
      await rpc("invite_lease", { p_owner: owner, p_seconds: LEASE_S });
    }
  } finally {
    await rpc("invite_lease_release", { p_owner: owner }).catch((e) => console.error(e));
  }
  if (totals.sent + totals.failed + totals.retry + totals.blocked) console.log("invite-worker", totals);
  return totals;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const secret = req.headers.get("x-worker-secret") ?? "";
  if (!(await rpc<boolean>("invite_worker_auth", { p_secret: secret }).catch(() => false))) return json({ error: "forbidden" }, 403);
  const job = run().catch((e) => console.error("invite-worker", e));
  if (typeof EdgeRuntime !== "undefined") {
    EdgeRuntime.waitUntil(job);
    return json({ started: true });
  }
  return json(await job); // local runs: wait and report
});
