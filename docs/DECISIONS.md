# AnimaSipar Decision Log

This file preserves product decisions that must not disappear during code maintenance. Add dated entries when decisions change. Do not silently rewrite old decisions.

## Confirmed decisions

### D-001 — Product name
The current product name is **AnimaSipar**. It supersedes the former product name **AnimaSia** and the intermediate brand **Animadia**. Use AnimaSipar in all new visible titles, labels, website copy, Admin/Editor interfaces, documentation headings, and API system identity. Keep historical names only when describing former source packages or provenance. Preserve infrastructure and compatibility identifiers until a separate migration has been designed and verified.

### D-002 — Preserve the existing UI
Do not rebuild or redesign the website from zero during maintenance. Preserve approved layouts, navigation, components, and revisions. Make focused fixes and additions. A redesign requires a separate explicit decision.

### D-003 — Four account types
- `consumer` — Penonton.
- `creator` — Kreator, combining Animator/Kreator.
- `studio` — Studio / Rumah Produksi.
- `community` — Komunitas.

Do not split Animator and Kreator into separate account types. The five-account saved-device limit is not an account type.

### D-004 — Archive integrity
Preserve the 587 final workbook records numbered 1–587. Do not mass-import them as new D1 films before matching, deduplication, and provenance review. Keep the uncertain/candidate list separate.

### D-005 — Review status
`needs_review` and `draft` records are not verified/public records. Do not promote creators, organizations, films, or media without review evidence.

### D-006 — Additive database changes
Back up D1 first and test against a copy. Do not run initial schema creation on an existing populated database. Do not reset, drop, or mass-delete production records during ordinary maintenance.

### D-007 — Honest implementation status
Every feature is labeled implemented, partial, planned, or blocked. A table or endpoint alone does not make a complete feature.

### D-008 — External data
Do not scrape IMDb, Letterboxd, or other providers without a permitted access method. Prefer manual entry or official/permitted APIs and preserve source/time/scale.

### D-009 — Secrets
Never commit `ADMIN_API_KEY`, passwords, password hashes, session tokens, cookies, API tokens, or private credentials. Use Worker secrets or an appropriate secret manager.

### D-010 — Preserve user revisions
Before changing a feature, check this log, product specification, and implementation status. A requested revision that is not represented in available files must be recorded as unresolved instead of guessed.

## Compatibility note

The supplied v1 source still contains legacy `ANIMASIA_*` JavaScript globals, `animasia.*` browser storage keys, the old Worker hostnames, media object prefixes, and database references. These are intentionally retained to avoid losing browser state or breaking existing deployments. Rename them only through an explicit compatibility migration.
