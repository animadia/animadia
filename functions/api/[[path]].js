function configuredHttpsOrigin(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

export async function onRequest(context) {
  const incoming = context.request;
  const apiOrigin = configuredHttpsOrigin(context.env.ANIMASIPAR_API_ORIGIN);
  const trustedSiteOrigin = configuredHttpsOrigin(context.env.ANIMASIPAR_TRUSTED_SITE_ORIGIN);

  // Fail closed: never silently route a staging deployment to production.
  if (!apiOrigin || !trustedSiteOrigin || apiOrigin === new URL(incoming.url).origin) {
    return new Response(JSON.stringify({
      ok: false,
      error: "API staging belum dikonfigurasi dengan origin HTTPS yang valid."
    }), {
      status: 503,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  }

  // Staging must use its own API and database. Do not use this proxy as a
  // substitute for API-side authorization or environment isolation.
  const sourceUrl = new URL(incoming.url);
  const targetUrl = new URL(sourceUrl.pathname + sourceUrl.search, apiOrigin);
  const headers = new Headers(incoming.headers);
  headers.set("Origin", trustedSiteOrigin);
  headers.delete("Host");

  const init = {
    method: incoming.method,
    headers,
    redirect: "manual"
  };
  if (incoming.method !== "GET" && incoming.method !== "HEAD") {
    init.body = incoming.body;
  }

  // Cloudflare Workers fetch supports WebSocket upgrade forwarding.
  return fetch(new Request(targetUrl, init));
}
