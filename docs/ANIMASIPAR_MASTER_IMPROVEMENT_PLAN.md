# AnimaSipar Master Improvement Plan

**Status:** Draft baseline for controlled implementation  
**Prepared:** 25 December 2026  
**Product:** AnimaSipar  
**Developer / maintainer identity:** Animadia  
**Repository:** https://github.com/animadia/animadia  
**Scope:** Public website, Admin, Visual Editor, API Worker, Cloudflare D1, archive data, documentation, QA, and deployment.

> This plan is an implementation control document, not a claim that every feature is complete. It preserves the existing product and the owner's seven-group requirements baseline. No production database writes, schema changes, bulk imports, secret changes, paid-service activation, or deployment are authorized by this document alone.

---

## 1. Goals and non-negotiable rules

### 1.1 Target outcome

AnimaSipar becomes a dependable Indonesian animation archive and discovery platform that connects film records with people, creators, studios, schools, communities, festivals, events, and production documentation. It must remain the official AnimaSipar product developed and maintained by Animadia.

### 1.2 Identity rules

- Public product name: **AnimaSipar**.
- Developer / maintainer: **Animadia**.
- Do not use Animadia as the product name in public UI copy.
- Preserve verified public origins and existing Worker/D1 identifiers unless a separate, tested identity migration is approved.
- The current repository is `animadia/animadia`; repository namespace is not a reason to rename the product.

### 1.3 Preservation rules

1. Extend the current public website, Admin, and Visual Editor. Do not replace the interface wholesale.
2. Preserve all existing routes, controls, approved visual revisions, account types, fields, data, browser state keys, API paths, and compatibility identifiers unless a migration is explicitly planned.
3. The four account types remain exactly:
   - `consumer` — Penonton
   - `creator` — Kreator (Animator is included here, not a fifth account type)
   - `studio` — Studio / Rumah Produksi
   - `community` — Komunitas
4. The five-account trusted-device limit is a device convenience limit, not an account type.
5. Preserve the original source workbook, source IDs, source wording, source attribution, and uncertainty.
6. Never publish records merely because they exist in a workbook, table, Admin list, or API response.
7. Never run a production migration based only on matching table names.
8. No production write or deployment until its exact change, backup, test, and recovery path are known.

---

## 2. Current evidence baseline

The repository documentation and supplied staging workbook provide the following baseline. Dates are included because some counts describe a dated snapshot, not a live guarantee.

| Evidence | Recorded state | Interpretation |
|---|---:|---|
| Master archive workbook, `Tabel Final` | 587 records | Preserved source inventory |
| Static catalogue embedded in `website/index.html` | 548 films | Published HTML baseline |
| Exact normalized title overlap | 547 | Matching titles, not necessarily matching identities |
| Workbook-only titles | 40 | Require record-by-record reconciliation |
| Website-only title | 1, `Nussa (Film)` | Preserve pending source review |
| D1 public-eligible film count | 200, read-only observation dated 21 Dec 2026 | Only films passing the public API's eligibility rule at that observation |
| Staging delta workbook, FILM sheet | 11 rows | 9 `needs_review`, 2 `verified`; all 11 `draft` |
| Staging delta workbook, ORGANISASI | 13 rows | All `needs_review` |
| Staging delta workbook, DOKUMENTASI | 5 rows | All `draft` and `needs_review` |
| Staging delta workbook, FESTIVAL_ACARA / VIDEO_FILM / RATING_EKSTERNAL | 0 data rows each | No staged records in these sheets |

**Do not add 587 + 548 + 200.** These numbers represent different datasets and eligibility rules. The 200 figure is not the total number of D1 film rows.

### 2.1 Staging workbook handling

The file `AnimaSipar-Staging-Delta-2026-12-24.xlsx` is a staging delta, not a production import package.

- Keep IDs beginning `film_staging_`, `org_staging_`, and `doc_staging_` temporary until assigned canonical IDs through a reviewed mapping.
- Blank values mean “do not change”; `__CLEAR__` means “clear the existing value”. Import tooling must preserve this distinction.
- Do not treat `needs_review` as verified.
- Do not publish a `draft` record.
- Do not assume logo links are transparent or rights-cleared.
- Keep research notes internal unless converted into properly sourced public documentation.
- Resolve the Firman Widyasmara / Wijasmara spelling only from an authoritative credit.
- Do not merge `Mallomo` with `Legenda Nene Mallomo`; the staging notes identify them as different productions.
- The Galeo Anak Segara deduplication note is a candidate reconciliation, not permission to delete rows. Confirm canonical film identity and all foreign-key references before any merge.
- Do not assign the five candidate 2022 titles to Tim A/B/D without source evidence.

### 2.2 Public visibility gate

A film is publicly eligible only when all of the following are true:

- `publication_status = 'published'`
- `verification_status = 'verified'`
- `archived_at IS NULL`

Public media also requires its own approved rights/review state. Apply the same film visibility gate to detail, credits, videos, documentation, comments, reactions, ratings, studio-derived film lists, and other film-specific endpoints.

---

## 3. Website page and flow audit inventory

Audit each page in desktop and mobile view. Record the route, entry point, visible states, API calls, data source, permission gate, empty/error/loading states, keyboard behavior, and regression result.

### 3.1 Public website: `website/index.html`

| Page / surface | Audit and repair checklist |
|---|---|
| Global shell and brand header | AnimaSipar product identity, logo/favicon, search, account control, theme control, header spacing, sticky behavior, accessible labels |
| Main navigation | Preserve current navigation labels and order; mobile navigation stays horizontally scrollable and visible |
| Homepage hero / featured banner | Correct title, destination, image rights, alt text, active date window, mobile crop, fallback |
| Populer | Confirm server-side rolling-window logic, uniqueness, caching, and that it is not confused with “Terakhir Dilihat” |
| Terbaru | Confirm deterministic date sorting and fallback when release date is unknown |
| Terakhir Dilihat | Keep personal/device history separate from public analytics; test empty and cleared history |
| Segera di Bioskop / screening schedule | Show only verified, current events; display timezone, venue, date, and ticket link only when sourced |
| Creator spotlight / people behind the works | Only link canonical profiles; avoid duplicate aliases and unverified attribution |
| Film catalogue | Search, filters, sorting, pagination or lazy loading, result count, loading, empty and error states |
| Film cards / poster grid | Stable poster-to-film media key, image fallback, title/year, verified marker, keyboard/touch interaction |
| Film detail modal/page | Synopsis, year/period, production category, credits, studios, media, video, ratings, documentation, discussion, sources, rights and verification states |
| Creator directory | Canonical people, alias search, profile links, works list, no accidental duplicate people |
| Studio / production house directory | Organization type/group, logo, domicile, official links, verification state, linked films |
| School / campus directory | Institution identity and relationship to film must be explicit; do not infer producer role from school name |
| Community directory | Community vs association vs school vs studio taxonomy; profile and membership state |
| Organization profile | Logo, description, base/location, official links, verification badge, members/posts if authorized, linked works |
| Creator profile | Name, unique handle, bio, avatar/cover, verification state, credits, works, links, posts; do not equate an account claim with historical credit |
| Festival / event hub | Tabs/sections: Terbaru, Populer, Coming Soon, Arsip, Perlu Verifikasi; status and dates must be correct |
| Festival / event detail | Organizer, venue, schedule, timezone, submission/ticket links, awards, sources, poster rights |
| Search suggestions | Keyboard navigation, safe query handling, profile and film result separation, no private query leakage |
| Ratings and review surface | Native AnimaSipar ratings separated from external provider snapshots; explain scale and count |
| Comments and reactions | Moderation state, one active reaction per actor/comment, report/block rules, rate limiting |
| Contribution forms | Corrections, creator claims, festival/event proposals, documentation, schedule submissions; pending submissions never overwrite canonical records |
| Theme and preferences | Light/dark persistence, contrast, reduced-motion handling |
| Responsive behavior | Phone, tablet, desktop; no clipped navigation, overlapping modals, horizontal overflow except intended rails |
| Accessibility | Semantic headings, focus states, keyboard operation, alt text, dialog focus management, contrast |

### 3.2 Admin: `website/admin.html`

- Authentication and session expiry; no admin secret in browser code or URL.
- Dashboard counts: total, published, draft, verified, needs review, archived, media pending approval.
- Film list and detail editor: stable IDs, source text, canonical links, verification and publication status.
- Organization editor: group/type validation, canonical identity, logos, official URLs, source and verification.
- Festival/event editor: date/time/timezone, organizer, venue, poster, status, source.
- Video manager: multiple videos per film, role, provider, source, rights, creator credit, order, active/primary flags.
- Documentation manager: text and media metadata, source, author credit, rights, publication and verification states.
- Media approval queue: pending/approved/hidden/archived; no approval implied by merely saving a URL.
- Import preview: row count, create/update/skip/clear actions, duplicate warnings, invalid fields, before/after diff, and explicit confirmation.
- Export: preserve IDs, provenance, statuses, relationships, and timestamps.
- Contribution / claim moderation: approve, reject, request clarification, record moderator and reason.
- Organization verification and membership permissions.
- Film edit permissions and audit history.
- Ratings: manual external snapshots only unless a permitted API integration is separately approved.
- Admin errors: safe messages for operators, no secrets or raw stack traces exposed.

### 3.3 Visual Editor: `website/editor.html`

Preserve v5 functions: Select Element / Navigate Site modes, element selection, text/link/image edits, crop and image position, alt/title, style/dimension/spacing controls, X/Y positioning, hide/show/reset, undo/redo, preview, and publish through the Admin API.

Audit and retain v5 limitations explicitly: free DOM restructuring, arbitrary complex-section insertion, and a full rich block editor are not v5 capabilities. A future block editor must be additive and include revision history and rollback; do not mislabel the existing editor.

### 3.4 API and operational surfaces

Audit every route called by the public site, Admin, and Editor, including system status, films, organizations, events, media, videos, documentation, ratings, comments/reactions, accounts, sessions, profile, claims, contributions, memberships, permissions, editor state, and metrics.

For every route, record method, request schema, response schema, auth requirement, role/ownership check, CORS behavior, cache behavior, rate limit, D1 table dependencies, and tests. A route is not complete because it returns HTTP 200.

---

## 4. Existing features that must be preserved

This is a preservation list, not a claim that every feature is fully operational. The implementation tracker remains authoritative for verified status.

### 4.1 Public discovery and presentation

- Homepage sections: featured/banner, Populer, Terbaru, Terakhir Dilihat, Segera di Bioskop, creators/people behind works.
- Film catalogue search, category/year filters, and sorting.
- Film detail with production data, creator credits, trailer/video, ratings, documentation, and discussion.
- Studio, production house, school/campus, and community directories.
- Organization and creator profiles.
- Festival/event sections and archive states.
- Light and dark themes.
- Persistent horizontally scrollable mobile navigation.
- Existing visual decisions: page width, directory tooltips, poster logo placement, centered directory grids, and current navigation direction.
- Existing poster-to-detail media key synchronization and per-film editor identity scoping.

### 4.2 Accounts and community

- Exactly four account types: Penonton, Kreator, Studio/Rumah Produksi, Komunitas.
- Creator combines animator and creator identity.
- Up to five saved accounts per trusted device, without storing passwords for account switching.
- Server-side authentication and secure sessions where already implemented.
- Creator identity claims and verification workflow.
- Studio/community verification and membership roles.
- Film edit permission workflow.
- Public profile search by username/name where supported.
- Comments, moderation, and like/dislike reactions where deployed.
- Contribution and correction inbox; unapproved submissions stay pending.

### 4.3 Admin, editor, media, and data

- Film, organization, and event CRUD.
- Spreadsheet import/export with review.
- Archive handling and status display.
- Poster/logo URL management and media approval.
- Multi-video film records and documentation metadata.
- Visual Editor v5 behavior and undo/redo.
- D1 as source of truth; edge/browser cache is only a cache.
- Existing public eligibility and media rights gates.
- MIT license for software only; third-party film and media rights remain with their owners.

---

## 5. New improvements to implement

Prioritize completion and reliability before adding expansive features.

### Priority P0 — Integrity and safety

1. Complete a read-only production D1 schema inventory: every table, column, type, default, PK, FK, unique constraint, index, trigger, row count, migration marker, and orphan check.
2. Build a canonical mapping ledger for all 587 source records, the 548 static catalogue records, and all D1 film rows.
3. Add repeatable import preview and reconciliation reports. Never silently overwrite.
4. Make publication and verification gates consistent across all film-related endpoints.
5. Add regression tests for all public routes, Admin writes, permission checks, and data invariants.
6. Add an auditable correction/merge workflow for duplicates and disputed credits.

### Priority P1 — Complete core platform flows

1. Finish and test all four account types, login/logout, session rotation/expiry, trusted-device switching, password reset, and CSRF protection.
2. Finish creator claims, organization verification, membership, and per-film authorization end-to-end.
3. Complete documentation/video management from Admin through API to public detail pages.
4. Standardize media metadata and rights review across poster, banner, backdrop, still, gallery, thumbnail, logo, avatar, and cover.
5. Complete moderation and contribution inbox workflows.
6. Verify ratings, popularity, and search suggestions for privacy, deduplication, abuse resistance, and cache correctness.

### Priority P2 — Editorial and discovery quality

1. Stronger filters: film type, year/period, region, studio/school, festival, verified state, and sort options where data supports them.
2. Better empty/error/loading states and clear source/verification labels.
3. Canonical profile links from film credits and organization relationships.
4. Better festival calendar and event archive with timezone-aware date handling.
5. Documentation content blocks for text, image, GIF, video, PDF, and external links, subject to rights review.
6. Admin change history and a reviewed revision/rollback system for site edits.

### Priority P3 — Long-term archive ecosystem

- Indonesian animation map and regional discovery.
- Historical timeline and era-based browsing.
- Festival and award history.
- Creator/studio portfolios and verified contribution graph.
- Searchable knowledge center and cross-linked archive graph.
- Public data/API documentation and downloadable metadata exports, subject to rights and privacy rules.

Do not start P3 while P0 data integrity or security blockers remain.

---

## 6. Target canonical data model

The model below is the target conceptual structure. It must be mapped to the actual production D1 schema before any migration. It is not permission to create parallel tables.

### 6.1 Film

Canonical film fields:

- `film_id` (stable primary key)
- `canonical_title`, `original_title`, `alternate_titles` (aliases stored as linked records where practical)
- `release_year`, `year_or_period_note`, date precision/uncertainty
- `synopsis`, `language`, `region`
- `production_category`, `format` (short, feature, series, student/TA, experimental, etc. only when evidence supports it)
- `verification_status`, `publication_status`, `archived_at`
- `source_id`, source attribution, created/updated timestamps
- stable links to credits, organizations, media, videos, events, ratings, documentation, and contribution history

Keep source title and raw source credit text unchanged. Canonical title and canonical person/organization IDs are separate fields.

### 6.2 People / creators

- Stable `person_id`
- Display name and verified canonical name
- Name aliases / spelling variants with source and review status
- Public profile link / username only when claimed and verified
- Bio, avatar, cover, external links, domicile when voluntarily supplied
- Verification and publication state
- No automatic merging based only on similar names

### 6.3 Film credits

A many-to-many relationship between films and people, with:

- film ID, person ID
- credit role (director, animator, writer, producer, voice, editor, composer, etc.)
- raw credit text
- evidence/source, confidence/review status
- display order and notes

Collective/team credit must not be converted into an individual per-film credit without evidence.

### 6.4 Organizations

- Stable `organization_id`
- Name and aliases
- `organization_group`: studio, education, community, association, institution, or other controlled values
- `organization_type`, foundation year, address/base, city/region
- official website and verified social links
- logo asset and alt text
- verification/publication state and provenance

Do not infer that a school is a film producer or that an organization is a studio solely from its name.

### 6.5 Film-organization relationships

Use explicit roles: production, co-production, school project, commissioner, distributor, funding, support, education partner, or other documented role. Keep raw legacy organization text until a canonical relationship is reviewed.

### 6.6 Community and memberships

- Community is an organization group, not a fifth account type.
- Membership rows link an account to an organization with role, request/invitation state, approval, dates, and audit trail.
- Separate public community identity from private account credentials and membership data.

### 6.7 Festivals and events

- Stable event ID, name, event type
- Start/end date and time with explicit timezone
- Venue/address, city/region, organizer relationship
- status (upcoming, live, ended, archived, cancelled) derived or reviewed
- official URL, ticket/submission URL, poster/media, source, rights and verification
- linked films, screenings, awards, and documentation where supported

### 6.8 Documentation

- Stable documentation ID and optional linked film/event/person/organization
- title, summary, body/content type
- source URL/title, author/creator credit
- rights status, license, permission note
- verification/publication state, reviewer and timestamps
- ordered media attachments with type, alt text, caption, creator credit, source and rights metadata

### 6.9 Media and video

Media asset records must separate the asset from its placement. Store provider/source, URL or object key, MIME/type, dimensions, aspect ratio, alt text, caption, creator credit, license, permission, approval and archive status. A film can have multiple media slots.

Video records must include provider, URL/video ID, role (teaser, trailer, full film, clip, BTS, interview, making-of), language, duration if known, rights, source, creator credit, order, primary/active state. Validate and normalize embeds server-side; never accept arbitrary iframe/HTML/JS.

### 6.10 Ratings, comments, and metrics

- Native AnimaSipar ratings are distinct from external provider snapshots.
- External ratings retain provider, source ID/URL, original scale, normalized scale, vote count, collection method, permission, and timestamp.
- Comments/reactions retain moderation state, actor identity or privacy-safe visitor key, parent relationship, and audit trail.
- Popularity metrics use a documented time window and deduplication method.
- “Terakhir Dilihat” remains personal/device history and must not feed public popularity without an explicit privacy-safe event rule.

---

## 7. Database audit matrix

### 7.1 Table groups to inventory

| Group | Known tables / candidates | Required audit |
|---|---|---|
| Core archive | `films`, `sources`, `organizations`, `people`, `film_credits`, `film_organizations`, `media_assets`, `comments` | DDL, PK/FK, nullability, uniqueness, status enums, row counts, orphan references |
| v6 media/editor | `film_media_assignments`, `film_video_embeds`, `site_editor_blocks`, `site_editor_revisions` | Film/asset/user links, editor history, uniqueness, active-slot behavior |
| v6 ratings/metrics/search | `external_film_ratings`, `external_film_rating_snapshots`, `film_view_events`, `film_popularity_windows`, `search_query_events`, `search_suggestion_stats` | Provider provenance, snapshots, event privacy, window calculations, indexes and retention |
| v6 claims/organizations | `contribution_claims`, `people_name_aliases`, `organization_verification_requests`, `organization_memberships`, `film_edit_permissions` | Ownership, reviewer identity, role scopes, duplicate claims, permission expiry/revocation |
| v6 posts/docs/auth | `profile_posts`, `profile_post_media`, `documentation_entries`, `documentation_media`, `user_password_credentials`, `user_sessions`, `trusted_device_accounts` | Account FK compatibility, media rights, session lifecycle, token hashing, cascades |
| v7 runtime | `v7_external_ratings`, `v7_film_media`, `v7_rating_summary`, `v7_search_events`, `v7_site_ratings`, `v7_view_events` | Compare with v6 equivalents; identify source of truth and prevent split-brain reads/writes |
| v8 accounts/profiles | `v8_accounts`, `v8_account_credentials`, `v8_profiles`, `v8_profile_links`, `v8_profile_posts`, `v8_sessions`, `v8_device_accounts`, `v8_identity_claim_requests`, `v8_login_attempts`, `v8_comments`, `v8_contributions`, `v8_profile_media`, `v8_media_archive_jobs` | Account type constraints, auth/session security, duplicate comments/contributions, ownership, indexes |
| v9 access control | `v8_permission_requests`, `v8_organization_profile_links`, `v8_organization_profile_posts`, `v8_organization_memberships`, `v8_content_edit_permissions`, `v8_comment_reactions` | Role checks, organization ownership, film-specific permission, actor uniqueness |
| v10 documentation/video metadata | `documentation_entries`, `documentation_media`, `film_video_embeds` | Actual columns vs migration assumptions, rights and public visibility filters |
| Migration/system | migration markers, schema version, any legacy or candidate-overlap tables | Exact migration history, table overlap, DDL compatibility, backup/restore |

This is a list of known schema families from repository migrations and documentation, not a certified inventory of live production tables. The same logical table name may have more than one historical definition. Do not count table declarations as unique live tables.

### 7.2 Required read-only audit output

Produce a versioned schema snapshot with:

1. All table names and `sqlite_master.sql`.
2. `PRAGMA table_info` for every table.
3. `PRAGMA foreign_key_list` and `PRAGMA index_list` / `index_info`.
4. Trigger and view inventory.
5. Row counts for core and candidate overlap tables.
6. Foreign-key check and orphan reports.
7. Duplicate candidate report for film/person/organization identities.
8. Migration ledger and actual migration execution evidence.
9. Endpoint-to-table dependency map.
10. Sensitive-data review: credentials, session hashes, device identifiers, personal data, retention and exposure.

The current readiness checks (v6/v7/v8/v10) are not a substitute for this complete audit. The live D1 compatibility query must be run read-only by an authorized operator; the repository audit notes do not contain the complete production DDL and row counts.

### 7.3 Migration safety gates

- Backup D1 and verify that the backup can be restored to a non-production copy.
- Compare actual DDL and row counts to migration assumptions.
- Test migration on a copy of the production snapshot.
- Use additive, forward-only migrations wherever possible.
- Include pre-check, migration, post-check, and recovery instructions.
- Never use `DROP TABLE`, bulk deletion, blind `CREATE TABLE IF NOT EXISTS` assumptions, or table renames as shortcuts.
- Do not rerun migration 0011 without checking whether its columns already exist and confirming its execution history.
- Do not run full v6 migration blindly against production.

---

## 8. Archive reconciliation: 587, 548, and D1

### 8.1 Required reconciliation ledger

Create one row per source/workbook record with:

- source workbook ID/row number and raw title
- normalized matching title (separate from raw title)
- source year, raw creator/studio text, and provenance
- candidate website record ID
- candidate D1 film ID
- match class: exact, likely, ambiguous, no match
- evidence and reviewer
- canonical film ID after approval
- action: keep existing, link, create new, merge candidate, reject candidate, or needs research
- verification/publication status

Create a reverse ledger for all 548 static catalogue entries and all D1 film rows so site-only and D1-only records are accounted for too.

### 8.2 Matching order

1. Exact stable ID if shared and trustworthy.
2. Exact normalized title plus year and source.
3. Title aliases plus creator/studio and provenance.
4. Manual review for ambiguous cases.
5. Never merge solely because normalized titles are equal.

### 8.3 Reconciliation rules

- Preserve all 587 workbook records and the 548 embedded catalogue records.
- Preserve `Nussa (Film)` until its source status is resolved.
- Review all 40 workbook-only titles individually; do not bulk import them.
- Compare every candidate with D1 before creating a new film.
- Public release requires verified credits/source and the public visibility gate.
- Keep rejected/ambiguous matches with a reason; do not silently discard them.
- Do not merge Galeo variants until identity, credits, organization links, media, and dependent rows have been checked.
- Reconcile title spelling and creator aliases without overwriting the raw source text.

### 8.4 Completion criterion

All source rows and all catalogue/D1 rows must be accounted for in the ledger. The final report must state counts by match class and action, list unresolved cases, and prove that no source record was lost. “All titles match” is not the goal; traceability and correct identity are.

---

## 9. Technical worklist by repository file

| File / directory | Work item |
|---|---|
| `README.md` | Keep AnimaSipar as product name; clarify Animadia as developer; publish only verified URLs and accurate feature status |
| `AGENTS.md` | Preserve as binding safety and implementation rules; update only by explicit decision |
| `CONTRIBUTING.md` | Document branch, test, PR, data review, and deployment process |
| `website/index.html` | Audit all public UI flows, responsive states, accessibility, API integration, caching, empty/error states, and preservation of embedded 548-record baseline |
| `website/admin.html` | Audit auth, CRUD, import preview, export, moderation, permissions, media approval, video/documentation management, and safe errors |
| `website/editor.html` | Preserve v5 controls; test selection scoping, preview, undo/redo, publish, and failure recovery; plan block editor separately |
| `website/date-picker.js` | Test Indonesian locale, ISO persistence, timezone boundaries, keyboard operation, and all form callers |
| `api/animasipar-api-worker-system-v1.js` | Route inventory, schema contract, server authorization, validation, CORS, cache, rate limits, privacy, consistent public eligibility, safe errors |
| `api/wrangler.jsonc` | Verify Worker name, bindings, preview config, CORS/origins and environment separation; never commit secrets |
| `wrangler.jsonc` | Verify website Worker configuration and static asset root; avoid changing production resource names casually |
| `database/migrations/0006_legacy_v6.sql` | Treat as historical migration; audit actual production compatibility; do not apply blindly |
| `database/migrations/0007_worker_v1_runtime_tables.sql` | Compare v7 tables to live DDL and v6 tables; prevent duplicate logical stores |
| `database/migrations/0008_accounts_profiles_contributions_media.sql` | Verify account/profile/media schema, constraints, indexes, and actual execution |
| `database/migrations/0009_account_access_control.sql` | Verify membership, permission and reaction constraints and authorization semantics |
| `database/migrations/0010_documentation_video_metadata.sql` | Verify exact columns and public rights gates |
| `database/migrations/0011_repair_search_query_event_columns.sql` | Check actual columns and migration history before any rerun |
| `database/checks/*.sql` | Expand read-only inventory and post-migration checks; keep checks non-mutating |
| `data/source/*` | Preserve immutable source copies and hashes; no in-place edits to master workbook |
| `data/archive-reconciliation.*` | Regenerate only from reviewed mapping decisions; retain reproducible report |
| `scripts/audit_source.py` | Add invariants for IDs, source rows, staging markers, statuses, aliases, rights, and identity consistency |
| `scripts/check_inline_scripts.mjs` | Keep inline JS syntax validation and expand relevant checks |
| `.github/workflows/validate.yml` | Add tests and artifacts for reconciliation/schema contracts; do not deploy from validation workflow |
| `.github/workflows/deploy-*.yml` | Verify manual/approved deployment gates, target Worker, smoke tests, and environment separation |
| `docs/IMPLEMENTATION_STATUS.md` | Keep dated status and distinguish source, deployed, production-tested, and live-verified states |
| `docs/FEATURE_IMPLEMENTATION_STATUS.md` | Maintain feature-by-feature status with evidence and test date |
| `docs/DATA_MODEL.md` | Keep canonical model and actual schema mapping synchronized |
| `docs/PRODUCTION_SCHEMA_AUDIT.md` | Update only from fresh, read-only production evidence |
| `docs/ARCHIVE_RECONCILIATION.md` | Keep counts, method, exceptions, and unresolved cases current |
| `docs/LICENSING_POLICY.md` | Preserve software/content-rights distinction and media permission requirements |

Do not change `source/App.tsx` as the sole implementation of a public feature. The repository instructions identify the static HTML files as the deployed website/Admin/Editor inputs; React is a reference source.

---

## 10. Test and release acceptance criteria

### 10.1 Static and automated checks

- `node --check api/animasipar-api-worker-system-v1.js`
- `node --check website/date-picker.js`
- `node scripts/check_inline_scripts.mjs`
- `python scripts/audit_source.py`
- All GitHub Actions validation jobs pass.
- SQL syntax and migration tests pass against a disposable copy with the expected base schema.
- No secret, token, password, cookie, or private key appears in changed files or diffs.
- No unexplained deletion or reduction in archive rows, fields, routes, or UI controls.

### 10.2 Data and database tests

- Source workbook row count and stable source identifiers preserved.
- 587/548/D1 ledgers reconcile without silent loss.
- All public film endpoints enforce the same visibility gate.
- Foreign-key checks return no unexplained violations.
- Unique constraints and indexes match intended identity and query behavior.
- Duplicate and alias candidates have review outcomes.
- Migration pre-check and post-check counts match expected results.
- Backup restoration to a non-production copy is demonstrated.

### 10.3 Functional tests

- Homepage sections load and each navigation item works.
- Search, suggestions, filters, sort, and detail navigation work.
- Film cards and detail page use the same approved poster/media asset.
- Directory, creator, organization, festival, and event pages render correct linked data.
- Empty, loading, offline, API error, and stale-cache states are understandable.
- Light/dark themes and mobile navigation persist and remain usable.
- Four account types can register/login/logout and are authorized correctly.
- Five-account trusted-device limit is enforced without storing passwords.
- Creator claim, organization verification, membership, film edit permission, comments, reactions, and moderation workflows are tested with different roles.
- Admin import preview correctly handles blank vs `__CLEAR__`, duplicates, invalid rows, and partial acceptance.
- Video and documentation rights gates prevent unapproved public exposure.
- Editor preview, undo/redo, publish, and failed-publish recovery work.
- No user-controlled HTML, iframe, script, or unsafe URL is executed.

### 10.4 Browser and device tests

At minimum: current Chromium desktop, narrow mobile viewport, tablet viewport, keyboard-only navigation, and one screen-reader smoke test. Capture before/after screenshots for visual changes and check console/network errors.

### 10.5 Deployment gates

1. Pull request reviewed and approved.
2. CI checks green.
3. Staging/preview smoke tests pass.
4. D1 backup and restore copy verified for database changes.
5. Migration runbook and recovery plan approved.
6. Deploy only the affected Worker using the documented workflow.
7. Verify homepage HTTP response, API health, D1 connection, public catalogue, Admin, Editor, and key write/read flows.
8. Confirm the expected Worker version and bindings.
9. Monitor errors and retain the previous working deployment.
10. Report separately: source merged, Worker deployed, D1 migrated, live API verified, and browser E2E verified.

---

## 11. Roadmap and exit criteria

| Phase | Focus | Exit criteria |
|---|---|---|
| 0. Baseline freeze | Preserve current branch, source workbook, production snapshot and feature inventory | Hashes, branch SHA, dated baseline, no unreviewed production writes |
| 1. Read-only audit | Page/route inventory, D1 schema, data and permissions | Complete evidence-backed audit reports; unresolved risks listed |
| 2. Data integrity | 587/548/D1 mapping, aliases, duplicates, rights and canonical records | Every row accounted for; no blind import; reviewed action ledger |
| 3. Core reliability | API contracts, auth, ACL, public gates, cache, error handling | Automated and E2E tests pass for core flows |
| 4. Admin/editor completion | Import preview, moderation, media, video, docs, revisions | Complete role-based workflows and audit trail |
| 5. UX refinement | Catalogue filters, profiles, festivals, responsive/accessibility | Visual regression and usability checks pass |
| 6. Archive enrichment | Verified media, event/award records, regional metadata | Rights-cleared and sourced content only |
| 7. Ecosystem expansion | Map, timeline, portfolio graph, knowledge center | P0/P1 stable, measurable performance and moderation capacity |
| 8. Production readiness | Backup/restore, monitoring, runbooks, staged deploy | All release gates pass and owner approves release |

---

## 12. Known blockers and explicit non-assumptions

1. The last detailed production D1 schema audit in repository documentation is dated 21 December 2026. It reports readiness checks but explicitly says the full DDL/index/FK/row-count audit is still outstanding.
2. The repository contains overlapping schema generations (core, v6, v7, v8, v9, v10). A table name or migration declaration does not prove that the live table has the expected structure.
3. The 200 D1 public-eligible count is a dated observation, not a current total.
4. The current source status documents several features as deployed but still awaiting end-to-end tests. Those must be tested before being called complete.
5. R2 was documented as disabled at the last inspection. Do not enable it or introduce a paid service without an explicit cost/operations decision.
6. Cron was documented as not configured at the last inspection. Verify current settings before relying on scheduled tasks.
7. The public website and API must be checked in a real browser and against live service endpoints; source review alone is not a live-site certification.
8. The staging delta workbook must not be bulk-imported.
9. MIT covers the repository software only. Film, poster, trailer, footage, logo, and user media rights require their own evidence and permissions.

---

## 13. Change-control and reporting format

Every implementation item must have:

- Requirement ID and priority.
- Files and database tables/routes affected.
- Before-state evidence.
- Proposed change and reason.
- Data/security/compatibility risk.
- Tests and expected results.
- Backup/recovery plan if data or schema is involved.
- PR/commit reference.
- Status: planned, in progress, implemented, CI passed, merged, deployed, live verified, or blocked.

A task is complete only when its UI, API, data contract, authorization, validation, error handling, tests, and documentation are complete. Report each completion level separately.

**Final principle:** AnimaSipar must become more complete without becoming less trustworthy. Preserve first, reconcile second, improve third, and deploy only after proof.


---

## 14. Integrasi riset dan dokumentasi BRIN

### 14.1 Tujuan dan posisi

AnimaSipar dapat menghubungkan arsip film animasi dengan publikasi ilmiah, dataset, dokumentasi audiovisual, laporan riset, dan sumber pengetahuan yang dikelola BRIN. Integrasi ini memperkaya konteks sejarah, kebudayaan, teknologi, pendidikan, dan industri animasi Indonesia.

- AnimaSipar tetap menjadi katalog dan arsip animasi yang dikembangkan oleh Animadia.
- BRIN tetap menjadi penerbit/pengelola sumber riset dan repositori yang berada dalam kewenangannya.
- AnimaSipar menyimpan metadata referensi, relasi, ringkasan editorial yang ditulis sendiri, serta tautan ke sumber asli.
- File riset, dataset, video, gambar, dan dokumen BRIN tidak disalin ke server AnimaSipar kecuali ada izin, lisensi, atau mekanisme distribusi resmi yang membolehkan.
- Jangan menggunakan logo BRIN atau menyebut kemitraan resmi sebelum ada persetujuan tertulis.

### 14.2 Jenis sumber yang relevan

1. **Publikasi ilmiah**: artikel jurnal, prosiding, buku, laporan, working paper, dan DOI.
2. **Dataset penelitian**: metadata dataset, deskripsi, pencipta, metode, tanggal, versi, DOI/identifier, lisensi, dan tingkat akses.
3. **Dokumentasi audiovisual**: dokumenter riset, rekaman, foto, video, animasi edukasi, dan dokumentasi proses.
4. **Riset sejarah dan budaya**: manuskrip, arsip visual, tradisi lisan, artefak, sejarah media, dan kebudayaan daerah.
5. **Riset teknologi animasi**: computer graphics, 2D/3D, motion capture, computer vision, VR/AR, simulasi, AI, dan preservasi digital.
6. **Riset industri dan pendidikan**: ekosistem studio, tenaga kerja, pendidikan animasi, kebijakan, ekonomi kreatif, dan distribusi.

Contoh sumber awal yang telah ditemukan untuk kurasi:
- Artikel BRIN tentang strategi pemulihan dan percepatan industri animasi Indonesia pascapandemi: https://ejournal.brin.go.id/jmi/article/view/8436
- Artikel BRIN-KITLV mengenai pemanfaatan arsip audiovisual sebagai data primer riset: https://brin.go.id/news/122220/brin-kitlv-dorong-pemanfaatan-arsip-audiovisual-sebagai-data-primer-dalam-riset
- Informasi BRIN tentang peran RIN dalam pemanfaatan hasil penelitian: https://www.brin.go.id/news/123609/peran-rin-dalam-mendukung-pemanfaatan-hasil-penelitian
- Portal Repositori Ilmiah Nasional: https://rin.brin.go.id/

Contoh ini adalah kandidat referensi untuk dikurasi, bukan bukti adanya kerja sama resmi dengan BRIN.

### 14.3 Pengalaman pengguna yang disarankan

Tambahkan bagian **Riset & Pengetahuan** di navigasi utama atau di bawah menu Jelajah, dengan halaman:

- Riset Animasi Indonesia
- Publikasi Ilmiah
- Dataset dan Arsip Riset
- Animasi untuk Sains dan Pendidikan
- Sejarah, Budaya, dan Animasi
- Teknologi dan Metode Produksi
- Kebijakan dan Industri Animasi
- Dokumentasi Audiovisual

Pada halaman detail film, tampilkan panel **Riset dan Referensi Terkait** hanya jika ada hubungan yang memiliki dasar sumber. Relasi dapat berupa topik, lokasi/budaya yang didokumentasikan, teknologi yang digunakan, kreator/peneliti yang disebut, atau film yang menjadi objek studi. Bedakan relasi langsung dari rekomendasi topikal.

Setiap kartu sumber menampilkan jenis publikasi, judul, penulis/lembaga, tahun, DOI/identifier, abstrak atau ringkasan editorial, lisensi/akses, dan tautan sumber asli. Tampilkan badge akses hanya berdasarkan metadata sumber, bukan perkiraan.

### 14.4 Metadata minimum sumber riset

- `research_item_id` (ID internal stabil)
- `title`, `alternative_title`, `abstract_or_description`
- `resource_type` (article, book, report, dataset, audiovisual, thesis, proceedings, other)
- `authors` / creator names, affiliations, contributor roles
- `publisher_or_repository` (mis. BRIN / RIN / jurnal)
- `publication_date`, `year`, date precision
- `doi`, `handle`, `uri`, identifier scheme
- `language`, `keywords`, subject classification
- `license`, `rights_holder`, `access_level`, embargo end date if supplied
- `source_record_uri`, `source_checked_at`, `metadata_provenance`
- `curation_status`, `verification_status`, `created_at`, `updated_at`

Relasi ke film, orang, studio, komunitas, festival, daerah, dan topik disimpan terpisah sebagai entitas penghubung dengan tipe relasi, sumber bukti, dan status verifikasi. Jangan memasukkan seluruh metadata riset ke kolom deskripsi film.

### 14.5 Kebijakan akses, lisensi, dan salinan

Peraturan BRIN Nomor 12 Tahun 2023 menyatakan metadata dalam sistem wajib serah/simpan dapat diakses publik, sedangkan akses teks lengkap bergantung pada status akses terbuka atau berakhirnya embargo; keputusan akses dan penggunaan kembali berada pada pemilik data dan lisensi harus dicantumkan. Karena itu:

- Metadata publik boleh dirujuk sesuai ketentuan sumber.
- Tautkan pengguna ke file penuh di repositori resmi jika aksesnya tersedia di sana.
- Jangan mengunduh dan meng-host ulang PDF, dataset, foto, footage, atau video hanya karena dapat diakses.
- Jangan menganggap metadata publik berarti file boleh disalin atau diolah ulang.
- Catat lisensi dan batas penggunaan pada setiap item.
- Jika lisensi tidak jelas, tampilkan metadata dan tautan sumber saja, dengan status hak penggunaan “belum diketahui”.
- Untuk dataset terbatas/embargo, jangan menampilkan isi file atau data sensitif. Tampilkan hanya metadata yang memang boleh dipublikasikan.
- Hormati atribusi, embargo, privasi subjek penelitian, dan ketentuan etik.

### 14.6 Tahapan integrasi teknis

**Tahap A — Curated links (aman untuk awal):**
- Editor menambahkan item riset secara manual melalui Admin.
- Validasi DOI/URL, penulis, tahun, lembaga, jenis sumber, lisensi, dan status akses.
- Simpan metadata minimal dan URL sumber asli.
- Tidak melakukan scraping massal atau mengunduh berkas.

**Tahap B — Metadata harvesting (setelah izin dan pemeriksaan teknis):**
- Periksa apakah RIN atau jurnal yang dituju menyediakan API, OAI-PMH, export metadata, atau endpoint resmi.
- Gunakan hanya endpoint resmi dan ketentuan penggunaan yang disetujui.
- Sinkronisasi metadata dengan identifier stabil, timestamp, dan provenance.
- Terapkan cache, rate limit, retry, dan log perubahan.
- Jangan menimpa metadata kurasi manusia secara otomatis; buat usulan pembaruan untuk review.

**Tahap C — Institutional collaboration (bila disepakati):**
- Sepakati ruang lingkup, PIC, hak akses, format metadata, lisensi, atribusi, retensi, dan tanggung jawab.
- Buat perjanjian atau surat persetujuan yang sesuai.
- Pertimbangkan pertukaran metadata atau tautan permanen, bukan replikasi repositori.
- Siapkan proses koreksi, takedown, dan penanganan permintaan pemilik data.

### 14.7 Prinsip editorial dan anti-hallucination

- Jangan menyebut penulis sebagai peneliti BRIN kecuali afiliasi pada publikasi mendukung klaim tersebut.
- Jangan mengubah abstrak menjadi kutipan langsung tanpa pemeriksaan.
- Ringkasan AnimaSipar harus diberi label “Ringkasan editorial AnimaSipar”.
- Bedakan sumber primer, publikasi ilmiah, berita lembaga, dan interpretasi editorial.
- Setiap hubungan riset-film harus memiliki alasan dan sumber.
- Catat tanggal pemeriksaan tautan dan lakukan pemeriksaan berkala.
- Berikan mekanisme koreksi dan pelaporan tautan rusak.

### 14.8 Acceptance criteria

- Setiap item riset memiliki identifier atau URL sumber asli dan provenance.
- Lisensi, akses, embargo, dan hak penggunaan dapat dibedakan dengan jelas.
- File pihak ketiga tidak di-host ulang tanpa izin.
- Relasi riset dengan film/orang/organisasi mempunyai tipe relasi dan bukti.
- Pengelola dapat membuat, memperbarui, meninjau, menyembunyikan, dan mengoreksi metadata.
- Sinkronisasi tidak menghapus perubahan editorial atau menciptakan duplikat.
- Halaman publik menyebut sumber dan tidak memberi kesan bahwa BRIN telah menjadi mitra resmi tanpa persetujuan.

