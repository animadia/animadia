# AnimaSipar Product Specification

**Baseline:** compiled from the supplied Sistem v1 package and project decisions available on 20 December 2026. This document separates product intent from verified implementation.

## Purpose

See [Master Revision Baseline](MASTER_REVISION_BASELINE.md) for the user's consolidated seven-group inventory of previously approved UI, account, media, metrics, documentation, Admin, and Editor requirements. That document records requirements, not proof of current implementation.

AnimaSipar is an archive and discovery platform for Indonesian animation. It preserves records of animation works and connects titles to creators, production studios, schools/campuses, communities, festivals, and production documentation.

## Product areas

### Public website

The supplied static UI includes a film catalogue and detail pages, search/navigation, creator and organization directories, festivals/events, local profiles, rating/popularity surfaces, homepage featured content, and theme selection. Preserve the existing visual identity and interactions; do not redesign from zero.

### Admin

The supplied Admin includes CRUD for films, organizations, and festivals/events; spreadsheet import/export; archive handling; poster/logo URL management; optional R2 upload; and D1 migration checks. Imported source data must remain unverified until reviewed.

### Visual Editor

The supplied editor is the earlier Visual Editor v5: text, link, image, style, X/Y position, hide/reset, undo/redo, preview, and publish via `site_edits`. A v6 block editor, revision history, and rollback are planned, not assumed present.

## Account types

1. **Penonton** — `consumer`: browse, rate, comment, react, and submit suggestions.
2. **Kreator** — `creator`: a combined Animator/Kreator account with profile, works, credits, feed, bio, links, and avatar.
3. **Studio / Rumah Produksi** — `studio`: organization identity and authorized film editing after verification.
4. **Komunitas** — `community`: community/association identity and a verification workflow.

The local profile selector is prototype behavior, not server authentication. Planned identity requirements include stable server-generated IDs, Argon2id password hashing, hashed server sessions, Secure/HttpOnly/SameSite cookies, session rotation/expiry, and up to five trusted-device saved accounts without storing passwords for switching.

## People and organizations

- `people` stores canonical person profiles and `people_name_aliases` stores name variants.
- `film_credits` stores canonical relationships only after mapping.
- `contribution_claims` stores creator claims and displays pending verification until reviewed.
- `organizations` stores studios, schools/campuses, communities, and associations.
- `film_organizations` stores explicit relationship roles such as production, co-production, school project, commissioner, distributor, funding, or support.
- Disputes and corrections need an audit trail.

## Media and video

One film may have multiple assets: poster, banner, backdrop, still, gallery, and thumbnail. Preserve rights, credits, source, license/review status, dimensions, aspect ratio, and order where known. YouTube/Vimeo embed URLs must be validated and converted server-side. Do not accept arbitrary iframe or HTML/JavaScript from users.

## Ratings and metrics

Keep native AnimaSipar ratings separate from external provider snapshots. Any combined score must disclose its methodology and scale. Cross-platform rating counts are entries, not unique people. External data must come from manual entry or permitted APIs/access, not unauthorized scraping.

The v1 notes describe Popular as server-side unique visitors per title in a rolling two-hour window and search suggestions from query terms seen by at least two visitors in 24 hours. Verify ingestion, deduplication, rate limits, and privacy behavior before calling these production-ready.

## Documentation and events

Documentation is intended to support text, images, GIFs, video, PDF, and links with source, credit, rights, and publication status. Events use explicit date/time and timezone handling.

## Feature completion standard

A feature is complete only when its UI, API read/write paths, database contract, authorization, validation, error handling, and tests are complete. A table/read endpoint by itself is not sufficient.
