# Legacy Identifier Map

Former project spellings **AnimaSia** and **Animadia** can appear in source history. This file distinguishes the current product name, **AnimaSipar**, from technical compatibility identifiers that are not safe to rename blindly.

| Identifier | Where used | Action | Reason |
|---|---|---|---|
| `https://animasia.augies270.workers.dev` | Worker `SITE_ORIGIN` and deployment URL | Preserve for now | Existing website domain and CORS origin |
| `https://animasia-api.augies270.workers.dev` | Website/Admin/Editor API origin and Worker `API_ORIGIN` | Preserve for now | Existing API deployment URL |
| `animasia-api` / `animasia` | Worker/service and D1 binding names in messages/config | Preserve until Cloudflare configuration is inspected | Resource identifiers |
| `ANIMASIA_DATA`, `ANIMASIA_SYNC_PROMISE`, `ANIMASIA_*` | Browser globals | Preserve | Public page/editor runtime contract |
| `animasia.v3.*` | Browser `localStorage` keys | Preserve | Contains user-side accounts, ratings, comments, history, and preferences |
| `animasia_theme` | Theme cookie | Preserve | Avoid losing saved preference |
| `animasia_admin_key` | Admin `sessionStorage` key | Preserve | Existing Admin/Editor handoff contract |
| `animasia_visual_editor_draft_v5` | Visual Editor local draft key | Preserve | Protect unsaved/persisted editor drafts |
| `?animasia-editor=1` | Editor preview query parameter | Preserve | Editor/runtime contract |
| `animasia-media/` | R2 object key prefix | Preserve | Existing media object locations |
| `VISITOR_SALT` default `animasia` | Worker visitor hashing | Preserve | Changing it would change visitor hashes and deduplication identity |
| `AnimaSia_D1_Migration_v6.sql` | Historical source filename | Keep in legacy source package | Provenance; current migration has a normalized path |

## Safe rename sequence

1. Inspect live Cloudflare Worker names, routes, domains, D1/R2 bindings, and deployed page references.
2. Design dual-read/dual-write or redirect compatibility only where needed.
3. Migrate browser keys without discarding old values.
4. Migrate R2 keys only with a verified copy and rollback.
5. Update CORS origins and DNS/deploy configuration in a controlled order.
6. Remove legacy aliases only after telemetry and verification show no remaining clients depend on them.

The current product-facing brand is **AnimaSipar**. Historical source snapshots may still contain the former product names; technical identifiers above remain intentionally unchanged.
