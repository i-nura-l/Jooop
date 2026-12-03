// CORS + JSON helpers for functions called from the website.
export const cors = {
  "access-control-allow-origin": "*", // tighten to the real domain once chosen
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info, x-admin-secret",
  "access-control-allow-methods": "POST, OPTIONS",
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
