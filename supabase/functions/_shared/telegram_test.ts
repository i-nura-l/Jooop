// deno test --allow-env supabase/functions/_shared/telegram_test.ts
import { verifyInitData } from "./telegram.ts";

async function sign(fields: Record<string, string>, token: string) {
  const enc = new TextEncoder();
  const h = async (k: Uint8Array | ArrayBuffer, d: string) =>
    crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", k, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), enc.encode(d));
  const secret = await h(enc.encode("WebAppData"), token);
  const check = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join("\n");
  const hash = [...new Uint8Array(await h(secret, check))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return new URLSearchParams({ ...fields, hash }).toString();
}

Deno.test("verifyInitData accepts valid data and rejects tampering", async () => {
  Deno.env.set("TELEGRAM_BOT_TOKEN", "123456:TEST");
  const fields = { auth_date: String(Math.floor(Date.now() / 1000)), query_id: "AAE", user: JSON.stringify({ id: 42, first_name: "Aibek" }) };
  const good = await sign(fields, "123456:TEST");
  const user = await verifyInitData(good);
  if (user.id !== 42) throw new Error("wrong user");
  const tampered = good.replace("Aibek", "Bolot");
  let failed = false;
  try { await verifyInitData(tampered); } catch { failed = true; }
  if (!failed) throw new Error("tampered data accepted");
  const old = await sign({ ...fields, auth_date: "1000" }, "123456:TEST");
  failed = false;
  try { await verifyInitData(old); } catch { failed = true; }
  if (!failed) throw new Error("expired data accepted");
});
