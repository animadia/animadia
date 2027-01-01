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

## Isolated staging API resources

The repository now includes `api/wrangler.staging.jsonc` and a manually gated GitHub Actions workflow at `.github/workflows/deploy-api-staging.yml`. The staging Worker is named `animasipar-api-staging`; its D1, R2, and Durable Object namespace must remain separate from production.

Before deploying anything:

1. Create a new D1 database named `animasipar-staging` in Cloudflare. Copy its database ID into `api/wrangler.staging.jsonc`. It must not equal the production D1 ID.
2. Create a new R2 bucket named `animasipar-staging-media`.
3. Keep `ISOLATED_STAGING` set to `true`. Set `PUBLIC_SITE_ORIGIN` to the actual Pages staging hostname and `PUBLIC_API_ORIGIN` to the actual staging Worker `workers.dev` URL in the staging Wrangler config. In isolated staging mode, missing or invalid origins fail closed rather than falling back to production URLs.
4. Create separate random staging secrets for `ADMIN_API_KEY` and `ACCOUNT_PASSWORD_PEPPER`. Do not copy production secrets. `VISITOR_SALT` may also be set separately. Do not configure the production `GITHUB_TOKEN` or Knowledge Center admin token in staging. From the `api/` directory, set secrets with `npx wrangler secret put ADMIN_API_KEY --config wrangler.staging.jsonc`, then repeat for `ACCOUNT_PASSWORD_PEPPER` and (if used) `VISITOR_SALT`.
5. Add Pages environment variables:
   - `ANIMASIPAR_API_ORIGIN`: the staging API Worker HTTPS origin.
   - `ANIMASIPAR_TRUSTED_SITE_ORIGIN`: the HTTPS Pages staging origin. This is forwarded server-side by the Pages Function; browser requests remain same-origin with Pages.
6. Initialize the staging D1 schema from an approved, sanitized staging snapshot before deploying the API. The checked-in migrations `0006`–`0018` are additive follow-on migrations and assume pre-existing core tables; they do not create a complete empty database. Do not blindly apply them to a blank D1 database.
7. Use the repository's D1 backup/restore runbook for a staging-only restore rehearsal. Its current status says no production export plus staging restore has been independently verified. Database exports may contain personal data; do not put them in GitHub or chat. Prefer a sanitized dataset for staging.
8. Apply only migrations confirmed missing from the staging schema, in order, after reviewing the schema inventory. In particular, do not blindly rerun one-time migration `0011` or `0010` ALTER statements.

The workflow is manual-only (`workflow_dispatch`) and requires the explicit input `confirm_deploy=yes`. Its preflight rejects the production D1 ID, a non-staging Worker name, a non-staging R2 bucket, and placeholder origins. It deploys only the staging API Worker; it does not apply database migrations. The workflow uses the existing repository Cloudflare token secret, but it never targets the production Worker config.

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
   - `ANIMASIPAR_TRUSTED_SITE_ORIGIN`: the exact HTTPS Pages staging origin, forwarded as the server-side `Origin` header to the staging API. Browser requests are same-origin with Pages, so the browser does not rely on cross-origin CORS access to the API Worker.
8. Deploy and wait for the Pages deployment to complete.

The exact Pages project name `animasipar` is required to obtain `https://animasipar.pages.dev`, if that name is available in the Cloudflare account. If it is unavailable, use a temporary unique project name for testing and do not rename or delete the current Workers.

## Acceptance checks before promotion

- Homepage and static assets load on desktop and mobile.
- Catalogue search, film detail, organization, event, and public API reads work.
- Public account registration, login, logout, and other state-changing actions are tested only against the dedicated staging API and staging D1.
- Admin and Editor writes are tested only against the dedicated staging API and staging D1.
- Public catalogue, search, film detail, organization, event, and other safe API reads work.
- Admin collaboration WebSocket upgrade must be verified with a staging-only Admin key and staging session before production promotion.
- Cookies remain available on same-origin `/api` requests.
- API health and authenticated database checks must succeed against the staging Worker. Confirm the staging Worker binding points to the staging D1 ID in Cloudflare; do not expose database IDs on public status endpoints.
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

The staging API configuration now supports environment-specific public site/API origins for media URLs and poster path validation while retaining the exact production defaults when those variables are absent. The API Worker, staging D1, staging R2 bucket, and isolated Durable Object namespace still must be provisioned; the D1 must be initialized from an approved compatible schema before API-backed testing. The Admin collaboration flow must also be verified in the deployed Pages runtime. A successful static deployment or API health check alone is not sufficient to declare the migration complete.
