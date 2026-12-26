# AnimaSipar Product Specification

**Baseline:** 26 December 2026. This document separates product intent, source-observed implementation, and work that still requires end-to-end verification.

## Purpose

See [Master Revision Baseline](MASTER_REVISION_BASELINE.md) for the consolidated seven-group inventory of previously approved UI, account, media, metrics, documentation, Admin, and Editor requirements. That document records requirements, not proof of current implementation.

AnimaSipar is an archive and discovery platform for Indonesian animation, developed and maintained by Animadia. It preserves records of animation works and connects titles to creators, production studios, schools/campuses, communities, festivals, events, and production documentation.

## Product areas

### Public website

The existing public website is a single-page catalogue and discovery experience in `website/index.html`. It includes the homepage and featured content, film catalogue and detail surfaces, search and navigation, creator and organization directories, festivals/events, profile surfaces, ratings/popularity, recently viewed history, and theme selection. Preserve the current visual identity, routes, navigation labels, and interactions. Do not redesign from zero or remove existing sections while repairing one surface.

The public film catalogue must apply all three film-level visibility conditions: `publication_status='published'`, `verification_status='verified'`, and `archived_at IS NULL`. A linked poster additionally requires an active, non-archived media record with approved review status. Apply equivalent eligibility checks to film-specific public endpoints and related lists.

### Admin

The Admin is `website/admin.html`. Source-observed capabilities include film/organization/event data management, spreadsheet import/export with preview, bulk film status actions, moderation and verification queues, account and contribution review, membership and permission requests, password recovery controls, media review, and a read-only media audit. Availability of a control in source does not certify that its production D1 path has passed end-to-end testing.

Admin API operations require the configured `ADMIN_API_KEY`; do not put the key in source code, documentation examples, public UI, or chat. Imported source data remains unverified until reviewed. Media approval controls whether an asset is displayed and is not a declaration of ownership or a substitute for rights clearance.

### Visual Editor

The current Visual Editor is `website/editor.html`. It supports selecting elements in a preview, editing text, image URL and alt text, links, layout/style properties, X/Y positioning, inserting images by URL, hide/reset, undo/redo, preview, and an explicit Deploy action. Local file upload depends on R2 and must remain unavailable until the storage binding is deliberately configured and cost-approved. A v6 block editor, revision history, and rollback are planned, not assumed present.

## Account types and authentication

The four canonical account types are:

1. **Penonton** — `consumer`: browse, rate, comment, react, and submit suggestions.
2. **Kreator** — `creator`: a combined Animator/Kreator account with a personal profile, works, credits, feed, biography, links, and avatar.
3. **Studio / Rumah Produksi** — `studio`: organization identity, membership, and authorized film editing after the required verification and permission checks.
4. **Komunitas** — `community`: community/association identity, membership, and verification workflow.

Animator is not a fifth account type. The five-account trusted-device limit is a convenience feature for one device, not an account type and not a way to share credentials.

The current API Worker contains server-backed signup, login challenge/password verification, session bootstrap, logout, trusted-device account listing/switching, profile updates, organization membership, permission requests, and contribution/claim routes. Source-observed account security controls include browser-side Argon2id proof derivation, a dedicated server-side password pepper, hashed random session tokens, a Secure/HttpOnly cookie, CSRF validation for state-changing session requests, login lockout, session revocation, and a maximum of five trusted accounts per device. The current session cookie is host-prefixed and configured with `Secure; HttpOnly; SameSite=None; Partitioned`; session lifetime is 30 days and trusted-device slots expire after 90 days.

The account system is implemented in source and recorded as deployed in the feature implementation log. The first account creation and login were confirmed by the project owner. This is not a certification of the complete account matrix: test all four account types, session expiry/revocation, cookie behavior across supported browsers, device switching, CSRF, lockout/recovery, creator claims, organization membership, and role-based permissions end to end before declaring the system fully verified.

## People and organizations

- `people` stores canonical person profiles; `people_name_aliases` stores known name variants.
- `film_credits` stores canonical person-to-film credit relationships only after evidence-based mapping.
- Creator claims and film-credit requests require review. A public profile or claimed credit must not be treated as proof until its verification state is approved. The 26 December 2026 source audit identified that exact-name archive resolution can return an arbitrary first match when multiple people or organizations share a name; see [Account Authorization and Identity Claim Audit](ACCOUNT_AUTHORIZATION_AUDIT.md). Do not treat automatic name matching as a verified identity.
- `organizations` stores studios, production houses, schools/campuses, communities, and associations with an explicit organization taxonomy.
- `film_organizations` stores explicit relationship roles such as production, co-production, school project, commissioner, distributor, funding, or support.
- Organization membership and film-edit permissions must be checked against the authenticated account and the relevant organization/film on every write.
- Disputes and corrections require an attributable audit trail. Preserve raw credit text and uncertainty while canonical mapping is pending.

## Media and video

One film may have multiple assets: poster, banner, backdrop, still, gallery, and thumbnail. Preserve rights, credits, source, license/review status, dimensions, aspect ratio, and order where known. Public display requires approved media review as well as film visibility. YouTube/Vimeo embed URLs must be validated and converted server-side. Do not accept arbitrary iframe, HTML, or JavaScript from users. Do not download or rehost third-party video without permission.

R2 is not active according to the latest recorded deployment baseline. URL-based media references and approved external sources may continue to work, but local file upload must not be represented as active until the bucket, binding, limits, access rules, and cost implications are explicitly configured and tested.

## Ratings and metrics

Keep native AnimaSipar ratings separate from external provider snapshots. Any combined score must disclose its methodology and scale. Cross-platform rating counts are entries, not unique people. External data must come from manual entry or permitted APIs/access, not unauthorized scraping.

The v1 notes describe Popular as server-side unique visitors per title in a rolling two-hour window and search suggestions from query terms seen by at least two visitors in 24 hours. Verify ingestion, deduplication, rate limits, retention, and privacy behavior before calling these production-ready.

## Documentation and events

Documentation is intended to support text, images, GIFs, video, PDF, and links with source, credit, rights, and publication status. Public documentation must be linked only to eligible public films and must pass its own verification, publication, and rights gates. Local file uploads and multiple binary attachments remain dependent on R2 and additional UI work.

Events use explicit date/time and timezone handling. Display venue, ticket, registration, and schedule information only when supported by a reliable source and current review state.

## Feature completion standard

A feature is complete only when its UI, API read/write paths, database contract, authorization, validation, error handling, privacy/rights behavior, and tests are complete. A table, source function, Admin control, or successful deployment by itself is not sufficient.

## Evidence and change control

- Use [Implementation Status](IMPLEMENTATION_STATUS.md) for the dated repository/deployment baseline and known verification gaps.
- Use [Feature Implementation Status](FEATURE_IMPLEMENTATION_STATUS.md) for the chronological feature/deployment log.
- Use [Production Migration Runbook](PRODUCTION_MIGRATION_RUNBOOK.md) and [Production Schema Audit](PRODUCTION_SCHEMA_AUDIT.md) for production D1 history and safe inspection.
- Keep production changes separate from documentation/source review. Never rerun migrations already recorded as applied, never infer live schema from source alone, and never activate paid infrastructure without explicit approval.
