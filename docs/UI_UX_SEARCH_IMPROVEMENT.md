# AnimaSipar UI/UX and Search Improvement

## Purpose

Improve discovery of the Indonesian animation archive while preserving the deployed product, existing navigation direction, account model, data, and current application workflows.

## Implemented in this change

- Add a homepage discovery-pathways section that links to existing catalogue, studio, festival, history, about, and correction/contribution flows.
- Improve catalogue search matching so multiple query words can match independently and in any order.
- Normalize diacritics for more forgiving text matching.
- Extend the local film search index with publication year and optional alternate-title, director, animator, technique, and platform metadata when those fields exist.
- Update search placeholder copy to communicate broader catalogue discovery.
- Style the new discovery section for desktop, mobile, light theme, dark theme, keyboard focus, and reduced-motion preferences.

## Important boundaries

- The change does not modify archive records, the source workbook, API routes, authentication, permissions, or production D1.
- Existing account types and existing routes remain unchanged.
- The eight archive categories are a content taxonomy requirement, not a set of existing database filters. They must not be presented as working filters until the current data model and category mapping are audited.
- The homepage cards intentionally reuse existing destinations. They do not imply that a new research library, creator directory, map, or claim workflow has been implemented.

## Recommended next stages

1. Audit the current search API and schema to determine which fields are indexed server-side and which are only searchable in the browser.
2. Add a consistent, documented search contract across title, aliases, credits, studios, year, technique, platform, sources, and Indonesia relationship.
3. Add type-aware results for works, creators, studios, communities, festivals, and publications after their underlying records and permissions are confirmed.
4. Audit the existing archive category and metadata values before introducing the eight agreed primary categories as filters.
5. Add accessible advanced filters, clear-filter controls, result counts, empty states, and shareable filter URLs.
6. Implement creator/studio claim, source verification, and contribution review only when the corresponding UI, API, authorization, and database contracts are ready.
7. Test search relevance, keyboard navigation, screen readers, mobile layouts, and performance against the preserved archive baseline.

## Validation

Run the repository's prescribed checks:

```bash
python scripts/audit_source.py
node --check api/animasipar-api-worker-system-v1.js
```

A successful source check does not establish that Cloudflare deployment, live D1, or every end-to-end workflow has been verified.
