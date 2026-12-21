# AnimaSipar Master Revision Baseline

**Status:** requirements inventory supplied by the project owner on 20 December 2026. This is a preservation and implementation reference, not a claim that every item is already implemented.

This baseline consolidates the seven major work groups and the more detailed requirements supplied by the owner. Keep requirements separate from verified implementation status. When a requirement is changed, record the decision rather than silently dropping the old direction.

## 1. Public website, navigation, and visual revisions

Preserve and develop the existing website rather than rebuilding its design from zero.

- Homepage: featured banner and carousel; Populer; Terbaru; Terakhir Dilihat; Segera di Bioskop; and people behind the works/creators.
- Film catalogue: category filters, year-period filters, search, and sorting.
- Film detail: production information, creator credits, trailer, ratings, documentation, and discussion.
- Directories: studios, production houses, communities, schools, and universities/campuses.
- Organization profile: logo, category, domicile, and supporting information.
- Creator profile: avatar, identity/verification status, and works list.
- Festival and event sections: Terbaru/Populer, Coming Soon, Arsip, and Perlu Verifikasi.
- Contribution forms: data corrections, festival proposals, documentation, and cinema schedules.
- Light and dark themes.
- Mobile navigation remains visible and horizontally scrollable.
- Preserve recorded visual revisions: page width corrections, directory tooltips, logo placement on posters, centered directory grids, and the v5 navigation direction (Film, Studio, Festival; no hamburger menu or side drawer).

Changing one page must not remove other previously approved sections, controls, responsive behavior, or interactions.

## 2. Accounts, profiles, authentication, and authorization

There are exactly four account types. Animator and Kreator are one combined account type.

| Website label | Stored identity | Required capabilities |
|---|---|---|
| Penonton | `consumer` | Rating, comments, reactions, and festival submissions |
| Kreator | `creator` | Creator profile, works, contribution claims, feed, bio, links, and avatar |
| Studio / Rumah Produksi | `studio` | Organization identity and editing rights after verification and authorization |
| Komunitas | `community` | Community identity and organization verification workflow |

Account and identity requirements:

- Real server-backed login, not browser-local profiles as the source of identity.
- Password hashing with Argon2id. Admin-only password recovery must accept a browser-derived Argon2id proof, use the dedicated account pepper, and revoke existing sessions/trusted-device slots without deleting the account or profile.
- Secure server sessions using `Secure`, `HttpOnly`, and `SameSite` cookies.
- Maximum five saved accounts per trusted device. This is a device/account-switching limit, not a fifth account type.
- Account switching must not store or request the password again merely to switch among previously authenticated accounts.
- Creator and organization identity verification.
- A blue verification badge represents verified identity, never online/presence status.
- Studio and community verification requests.
- Organization membership management.
- Roles and permissions derived from active organization membership.
- Film-specific edit permissions in addition to organization-level permissions.
- Creator contribution claims, including claims that have not yet been approved by a studio.
- Dispute and correction workflows for film/organization relationships, with review history and evidence.

A local profile selector or a database table alone does not satisfy the full account feature. Authentication, authorization, UI, API, database contract, and tests must agree.

## 3. Film archive, multiple media assets, and video

One film may have multiple media items at the same time:

| Media type | Intended use |
|---|---|
| Poster | Vertical film poster |
| Banner | Homepage banner or carousel image |
| Backdrop | Film detail page background |
| Still | Individual scene image |
| Gallery | Production gallery |
| Thumbnail | Video thumbnail |

Each media item should retain the applicable metadata: alt text, caption, creator credit, rights holder, license, source, review status, and display order.

A film may also have multiple video entries:

- Teaser
- Trailer
- Full film
- Behind the scenes
- Interview
- Documentation

Initial supported video providers are YouTube and Vimeo. Validate the URL and construct a safe embed. Do not accept arbitrary user-provided iframe, HTML, or JavaScript.

## 4. Ratings, popularity, and search

- Native AnimaSipar ratings are stored on the server.
- IMDb and Letterboxd ratings are stored separately by provider.
- External rating snapshots retain update history.
- Counts across providers must not be described as unique people/users.
- External refresh target: approximately every five hours, and only through permitted APIs or access methods.
- Popularity is calculated on the server from a rolling two-hour visit window.
- Terakhir Dilihat is a separate per-user/device history and must not be conflated with Populer.
- Search suggestions use recent aggregated search queries.
- Comment reactions support like/dislike with one active reaction per user per comment.

Do not assume that a surface or table means its ingestion, retention, deduplication, privacy, scheduling, or update workflow is complete.

## 5. Documentation, calendar, and contributions

Film documentation is a content system, not merely a comment field. Supported content types include text, images, GIFs, YouTube/Vimeo video, PDF, and external links.

Each documentation item should retain source, credit, rights/permission, and publication status. Unverified material must not be presented as official.

Festival dates, documentation dates, and banner display periods use date/time pickers and persist explicit time values and timezone information.

Creators can submit contribution claims. Other users can submit corrections and proposals. Claims and contributions require review status and an audit trail; pending or unverified entries must remain visibly unverified.

## 6. Admin and Visual Editor

### Admin data management

- Add and edit films.
- Add and edit organizations.
- Add and edit festivals/events.
- Manage posters, logos, sources, alt text, verification status, and publication status.
- Import Excel with a preview before applying changes.
- Export D1 data to Excel.
- Upload images using R2 when the production binding is configured.

### Visual Editor v5

- Select Element and Navigate Site modes.
- Click an element to select it.
- Right-click contextual actions.
- Edit text and links.
- Replace images.
- Adjust crop, image position, alt text, and title.
- Change color, dimensions, padding, and margin.
- Drag elements with X/Y offsets.
- Hide, show, and reset elements.
- Undo and Redo.
- Insert images.
- Deploy/publish changes through the Admin API to D1.

Known v5 limitations must remain explicit: free DOM tree restructuring and insertion of complex sections or rich text blocks are not supported by the supplied editor. Do not describe those as implemented unless a later editor actually provides them.

## 7. Cross-version audit and implementation truth

The owner identified a gap between the historical prototype UI, v5 package, v6 requirements, migration SQL, and the API Worker:

- The older `index(6).html` account selector had five legacy options (Konsumen, Komunitas, Animator, Kreator, Studio) and local-browser profiles. It does not match the four canonical account types or the server-authentication design.
- The v6 design defines 23 additional tables covering media, video, external ratings, popularity, search, contribution claims, identity verification, memberships, edit permissions, documentation, and authentication.
- The imported API Worker v5 source is not proof that the complete v6 account, rating, creator-claim, or studio-authorization flows exist.
- The earlier Visual Editor v5 notes describe a set of capabilities and limitations; do not imply it is a full block editor or has free DOM restructuring.
- The earlier v5 package notes 548 titles, while the later workbook/source inventory has 587 records. Reconcile records before importing or publishing anything.
- Keep the 587-record workbook and its review states intact. The 548-record website snapshot, 40 workbook-only titles, and one site-only legacy record remain a reconciliation task, not authorization for blind import.

## Implementation and change-control rule

For each requirement, track at least one of: **implemented**, **partial**, **planned**, **blocked**, or **not verified**. A requirement is complete only when the relevant UI, API, database contract, authorization, validation, error handling, and tests are complete. Preserve this baseline when implementing individual requests. The supplied inventory is not a verbatim transcript of every historical prompt; it is the consolidated requirements record available at this point.
