const API_ORIGIN = "https://animasipar-api.augies270.workers.dev";
const TRUSTED_SITE_ORIGIN = "https://animasipar.augies270.workers.dev";

export async function onRequest(context) {
  const incoming = context.request;

  // Staging shares the existing production API and D1 database for public reads.
  // Reject every state-changing HTTP method until a separate staging database exists.
  if (!["GET", "HEAD", "OPTIONS"].includes(incoming.method)) {
    return new Response(JSON.stringify({
      ok: false,
      error: "Mode staging AnimaSipar hanya-baca. Perubahan data dinonaktifkan."
    }), {
      status: 405,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Allow": "GET, HEAD, OPTIONS",
        "X-Content-Type-Options": "nosniff"
      }
    });
  }

  const sourceUrl = new URL(incoming.url);
  const targetUrl = new URL(sourceUrl.pathname + sourceUrl.search, API_ORIGIN);

  // The existing API currently trusts the established website origin for CORS.
  // Keep that origin server-side while the browser talks only to this Pages origin.
  const headers = new Headers(incoming.headers);
  headers.set("Origin", TRUSTED_SITE_ORIGIN);
  headers.delete("Host");

  const init = {
    method: incoming.method,
    headers,
    redirect: "manual"
  };
  if (incoming.method !== "GET" && incoming.method !== "HEAD") {
    init.body = incoming.body;
  }

  // Forward WebSocket upgrades too; the API owns the Durable Object session.
  const upstreamRequest = new Request(targetUrl, init);
  return fetch(upstreamRequest);
}
