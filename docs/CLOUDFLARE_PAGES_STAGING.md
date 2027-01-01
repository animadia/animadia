# Cloudflare Pages staging deployment

## Goal

Test the AnimaSipar static website on a Cloudflare Pages hostname (target: `animasipar.pages.dev`) without replacing the current production Workers or changing the production D1 database.

## Repository configuration

- Pages project root: repository root.
- Build command: leave empty (the website is already static HTML).
- Build output directory: `website`.
- Pages Functions source: `functions/` at the repository root.
- `website/_routes.json` sends only `/api/*` through Pages Functions; static page and asset requests stay on the static asset path.
- `functions/api/[[path]].js` proxies same-origin `/api/*` requests only to the API origin configured in Pages environment variables. It forwards methods, cookies, request bodies, and WebSocket upgrades, and sets the trusted site Origin server-side. The proxy fails closed with HTTP 503 if either origin is missing/invalid or if the API origin points back to the Pages hostname. Never configure it to point at the production API.
- Public HTML now uses same-origin `/api` requests. The staging homepage includes `noindex,nofollow`.

## Create the staging project

In Cloudflare Dashboard:

1. Open **Workers & Pages** and choose **Create application → Pages → Connect to Git**.
2. Select `animadia/animadia`.
3. Set the production branch to `feat/cloudflare-pages-staging` for the initial isolated test, or configure a branch preview for that branch.
4. Set the root directory to `/` (repository root).
5. Leave the build command empty.
6. Set the build output directory to `website`.
7. Configure Pages environment variables before the first deployment:
   - `ANIMASIPAR_API_ORIGIN`: the HTTPS origin of the dedicated staging API Worker, never the production API.
   - `ANIMASIPAR_TRUSTED_SITE_ORIGIN`: the exact Pages staging origin that the staging API is configured to trust. The current API source still hardcodes the production site origin, so do not deploy API-backed staging until that origin handling is made environment-aware.
8. Deploy and wait for the Pages deployment to complete.

The exact Pages project name `animasipar` is required to obtain `https://animasipar.pages.dev`, if that name is available in the Cloudflare account. If it is unavailable, use a temporary unique project name for testing and do not rename or delete the current Workers.

## Acceptance checks before promotion

- Homepage and static assets load on desktop and mobile.
- Catalogue search, film detail, organization, event, and public API reads work.
- Public account registration, login, logout, and other state-changing actions are tested only against the dedicated staging API and staging D1.
- Admin and Editor writes are tested only against the dedicated staging API and staging D1.
- Public catalogue, search, film detail, organization, event, and other safe API reads work.
- Admin collaboration WebSocket upgrade may be checked only if a valid staging-safe session is available; it is not a release gate while staging shares production auth.
- Cookies remain available on same-origin `/api` requests.
- API health and database status report the dedicated staging D1 database, never production.
- No duplicate, missing, or changed D1 records are observed.
- Browser console and network panel show no CORS, cookie, or mixed-content errors.

## Safety and promotion

- This branch is isolated; it does not change `main` or the current production Workers.
- The Pages proxy intentionally has no production API fallback. If the dedicated staging API is unavailable or its origins are not configured, API requests return HTTP 503.
- The staging API must bind to its own D1 database and its own R2 bucket. Never reuse production D1, R2, Durable Object namespace, or API secrets for staging.
- Some GET routes in the current API source can initialize/check schema or update operational metadata. Therefore even GET traffic must run against the staging D1, not production.
- Do not point the current public domain to Pages until the dedicated staging stack passes every acceptance check and the production promotion plan is reviewed.
- The staging homepage is marked `noindex,nofollow`; remove that directive only as part of a reviewed production promotion.
- If a test fails, disable/delete only the Pages staging project. The existing `animasipar` and `animasipar-api` Workers remain the rollback path.

## Known limitation

The staging API worker/configuration, staging D1, staging R2 bucket, and isolated Durable Object namespace must be provisioned before the Pages deployment can be considered testable. The current API source still has production origins embedded in media URL and poster-handling paths; those must be made environment-aware while preserving production defaults before staging uploads/media backup are enabled. The Admin collaboration flow must also be verified in the deployed Pages runtime. A successful static deployment or API health check alone is not sufficient to declare the migration complete.
