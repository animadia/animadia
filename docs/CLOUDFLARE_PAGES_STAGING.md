# Cloudflare Pages staging deployment

## Goal

Test the AnimaSipar static website on a Cloudflare Pages hostname (target: `animasipar.pages.dev`) without replacing the current production Workers or changing the production D1 database.

## Repository configuration

- Pages project root: repository root.
- Build command: leave empty (the website is already static HTML).
- Build output directory: `website`.
- Pages Functions source: `functions/` at the repository root.
- `website/_routes.json` sends only `/api/*` through Pages Functions; static page and asset requests stay on the static asset path.
- `functions/api/[[path]].js` proxies safe API reads to the existing `animasipar-api` Worker. It forwards GET/HEAD requests and WebSocket upgrades, and sets the established website Origin server-side so the existing API CORS behavior remains compatible. Staging is explicitly read-only: POST/PATCH/PUT/DELETE are rejected with HTTP 405 because this branch still uses the production API and D1 database.
- Public HTML now uses same-origin `/api` requests. The staging homepage includes `noindex,nofollow`.

## Create the staging project

In Cloudflare Dashboard:

1. Open **Workers & Pages** and choose **Create application → Pages → Connect to Git**.
2. Select `animadia/animadia`.
3. Set the production branch to `feat/cloudflare-pages-staging` for the initial isolated test, or configure a branch preview for that branch.
4. Set the root directory to `/` (repository root).
5. Leave the build command empty.
6. Set the build output directory to `website`.
7. Deploy and wait for the Pages deployment to complete.

The exact Pages project name `animasipar` is required to obtain `https://animasipar.pages.dev`, if that name is available in the Cloudflare account. If it is unavailable, use a temporary unique project name for testing and do not rename or delete the current Workers.

## Acceptance checks before promotion

- Homepage and static assets load on desktop and mobile.
- Catalogue search, film detail, organization, event, and public API reads work.
- Public account registration, login, logout, and other state-changing actions are intentionally disabled on staging.
- Admin and Editor pages may be inspected, but all API writes are intentionally blocked; do not attempt production data edits from staging.
- Public catalogue, search, film detail, organization, event, and other safe API reads work.
- Admin collaboration WebSocket upgrade may be checked only if a valid staging-safe session is available; it is not a release gate while staging shares production auth.
- Cookies remain available on same-origin `/api` requests.
- API health and database status still report the existing production database as connected.
- No duplicate, missing, or changed D1 records are observed.
- Browser console and network panel show no CORS, cookie, or mixed-content errors.

## Safety and promotion

- This branch is isolated; it does not change `main` or the current production Workers.
- Staging API reads still reach the existing production API/D1, but the Pages proxy blocks state-changing HTTP methods. Some read endpoints may still update operational metadata or initialize existing schema inside the API.
- Before production promotion, provision and test a separate staging D1/API if full account and Admin/Editor write testing is required. Do not point the current public domain to Pages until every acceptance check passes.
- Do not change D1 bindings, database IDs, API secrets, or production migration history for this hosting test.
- The staging homepage is marked `noindex,nofollow`; remove that directive only as part of a reviewed production promotion.
- If a test fails, disable/delete only the Pages staging project. The existing `animasipar` and `animasipar-api` Workers remain the rollback path.

## Known limitation

The Pages proxy forwards WebSocket upgrade requests, but the Admin collaboration flow must be verified in the deployed Pages runtime. A successful static deployment or API health check alone is not sufficient to declare the migration complete.
