from html.parser import HTMLParser
from pathlib import Path
import json
import re
import sqlite3
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]

class InlineScriptParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self._active = False
        self._skip = False
        self._parts = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "script":
            attrs = dict(attrs)
            self._active = True
            self._skip = bool(attrs.get("src")) or attrs.get("type", "").lower() in {
                "application/json", "application/ld+json"
            }
            self._parts = []

    def handle_data(self, data):
        if self._active and not self._skip:
            self._parts.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "script" and self._active:
            if not self._skip:
                self.scripts.append("".join(self._parts))
            self._active = False
            self._skip = False
            self._parts = []


def check_inline_scripts(path: Path):
    parser = InlineScriptParser()
    parser.feed(path.read_text(encoding="utf-8"))
    checked = 0
    with tempfile.TemporaryDirectory(prefix="animasipar-js-check-") as tmp:
        for index, script in enumerate(parser.scripts, start=1):
            if not script.strip():
                continue
            js_path = Path(tmp) / f"{path.stem}-{index}.js"
            js_path.write_text(script, encoding="utf-8")
            result = subprocess.run(["node", "--check", str(js_path)], capture_output=True, text=True)
            if result.returncode:
                raise SystemExit(f"FAIL: inline JavaScript in {path.relative_to(ROOT)} script #{index}\n{result.stderr}")
            checked += 1
    return checked


# Public product identity audit: block the former product name in paths and text files.
# Animadia is the developer/maintainer identity and is allowed in attribution and repository metadata.
# The former product marker is assembled from character codes to avoid matching this audit itself.
blocked_markers = [
    "".join(chr(n) for n in [65, 110, 105, 109, 97, 83, 105, 97]),
]
text_suffixes = {
    ".md", ".txt", ".js", ".jsx", ".ts", ".tsx", ".html", ".json", ".jsonc",
    ".sql", ".py", ".yml", ".yaml", ".csv", ".toml", ".ini", ".sh", ".ps1", ".xml"
}
identity_findings = []
for candidate in ROOT.rglob("*"):
    if not candidate.is_file() or ".git" in candidate.parts:
        continue
    relative = candidate.relative_to(ROOT).as_posix()
    if any(marker.casefold() in relative.casefold() for marker in blocked_markers):
        identity_findings.append(relative)
        continue
    if candidate.suffix.lower() in text_suffixes:
        try:
            candidate_text = candidate.read_text(encoding="utf-8", errors="replace")
        except OSError as error:
            raise SystemExit(f"FAIL: cannot inspect {relative}: {error}")
        # Preserve the existing D1 resource and credential-derivation namespaces;
        # changing either would disconnect storage or lock out existing accounts.
        if relative == "api/wrangler.jsonc":
            legacy_d1_name = "".join(chr(n) for n in [97, 110, 105, 109, 97, 115, 105, 97, 45, 100, 97, 116, 97, 98, 97, 115, 101])
            candidate_text = candidate_text.replace('"database_name": "' + legacy_d1_name + '"', '"database_name": "<preserved-legacy-d1-name>"')
            github_repo_slug = "".join(["ani", "madia", "/", "ani", "madia"])
            candidate_text = candidate_text.replace('"GITHUB_REPOSITORY": "' + github_repo_slug + '"', '"GITHUB_REPOSITORY": "<configured-repository-slug>"')
        if relative == "api/animasipar-api-worker-system-v1.js":
            legacy_brand = "".join(chr(n) for n in [65, 110, 105, 109, 97, 100, 105, 97])
            # Exactly five references are required to read legacy password hashes and derive CSRF tokens.
            # Any additional reference is flagged instead of being silently ignored.
            if candidate_text.casefold().count(legacy_brand.casefold()) != 5:
                raise SystemExit("FAIL: unexpected former-brand text in the API Worker; review credential compatibility markers")
            candidate_text = re.sub(re.escape(legacy_brand), "<preserved-internal-credential-namespace>", candidate_text, flags=re.I)
        if any(marker.casefold() in candidate_text.casefold() for marker in blocked_markers):
            identity_findings.append(relative)
if identity_findings:
    raise SystemExit("FAIL: obsolete brand strings remain in repository files: " + ", ".join(identity_findings))
print("PASS: repository paths and text files use only the AnimaSipar identity")

# Verify the embedded public catalogue without modifying it.
html = (ROOT / "website/index.html").read_text(encoding="utf-8")
worker = (ROOT / "api/animasipar-api-worker-system-v1.js").read_text(encoding="utf-8")
admin_html = (ROOT / "website/admin.html").read_text(encoding="utf-8")
public_list_start = worker.find("async function listPublicFilms(db, url) {")
public_list_end = worker.find("\\n\\n// ===== v1:", public_list_start)
public_list = worker[public_list_start:public_list_end] if public_list_start >= 0 and public_list_end > public_list_start else ""
if not public_list:
    raise SystemExit("FAIL: public film listing query not found")
for required in ("f.publication_status='published'", "f.verification_status='verified'", "f.archived_at IS NULL", "m.approval_status='approved'"):
    if required not in public_list:
        raise SystemExit("FAIL: public film or poster visibility gate is missing: " + required)
if 'cachePublicResponse(json(await listPublicFilms(db,url),200,origin),origin,120)' not in worker:
    raise SystemExit("FAIL: public film edge cache must use the 120-second refresh window")

for required in ("f.publication_status='published'", "f.verification_status='verified'", "f.archived_at IS NULL", "m.approval_status='approved'"):
    if required not in public_list.group(1):
        raise SystemExit("FAIL: public film or poster visibility gate is missing: " + required)
if 'cachePublicResponse(json(await listPublicFilms(db,url),200,origin),origin,120)' not in worker:
    raise SystemExit("FAIL: public film edge cache must use the 120-second refresh window")

for required in ("f.publication_status='published'", "f.verification_status='verified'", "f.archived_at IS NULL", "m.approval_status='approved'"):
    if required not in public_list.group(1):
        raise SystemExit("FAIL: public film or poster visibility gate is missing: " + required)
if 'cachePublicResponse(json(await listPublicFilms(db,url),200,origin),origin,120)' not in worker:
    raise SystemExit("FAIL: public film edge cache must use the 120-second refresh window")
if "poster_approval_status" not in worker or "Layak tampil publik (Verified + Published)" not in admin_html:
    raise SystemExit("FAIL: Admin must disclose poster approval and the exact public-ready film count")
for required in ("a.media_role='poster'", "a.is_active=1", "m.approval_status='approved'"):
    if required not in public_list.group(1):
        raise SystemExit("FAIL: public catalogue must resolve approved assigned posters: " + required)
if "filmData?.complete === true" not in html:
    raise SystemExit("FAIL: public catalogue must prune seed-only titles only after a complete API snapshot")
if "data-clear-admin-search" not in admin_html or "filmBulkNote" not in admin_html:
    raise SystemExit("FAIL: Admin must explain selection blockers and provide a clear-search action")
media_audit_start = worker.find('if (url.pathname === "/api/v1/admin/media-audit" && request.method === "GET")')
media_audit_end = worker.find('if (url.pathname === "/api/v1/admin/media" && request.method === "POST")', media_audit_start)
media_audit_route = worker[media_audit_start:media_audit_end] if media_audit_start >= 0 and media_audit_end > media_audit_start else ""
if not media_audit_route or "await requireV6(db, origin)" not in media_audit_route:
    raise SystemExit("FAIL: Admin media audit route must be protected by the live v6 schema gate")
if re.search(r"\.(?:run|batch|exec)\s*\(", media_audit_route, re.I) or re.search(r"\b(?:INSERT|UPDATE|DELETE)\b", media_audit_route, re.I):
    raise SystemExit("FAIL: Admin media audit must be read-only")
for required in ("legacy_ref_count","active_assignment_count","broken_legacy_pointers","public_films_missing_approved_poster","direct_image_candidate"):
    if required not in media_audit_route:
        raise SystemExit("FAIL: Admin media audit is missing a required relationship/status check: " + required)
if 'id="runMediaAudit"' not in admin_html or "async function runMediaAudit()" not in admin_html or "media-audit" not in admin_html:
    raise SystemExit("FAIL: Admin must expose the authenticated read-only media audit control")
public_gate = re.search(r"async function getPublicFilmRecord\(db, filmId\)\s*\{(.*?)\n\}", worker, re.S)
if not public_gate or "publication_status='published'" not in public_gate.group(1) or "verification_status='verified'" not in public_gate.group(1) or "archived_at IS NULL" not in public_gate.group(1):
    raise SystemExit("FAIL: shared public-film lookup must require verified, published, non-archived films")
if worker.count("getPublicFilmRecord(db,filmId)") != 2:
    raise SystemExit("FAIL: only the content lookup and comment-submission path should need a separate public-film read")

public_list = re.search(r"async function listPublicFilms\\(db, url\\)\\s*\\{(.*?)\\n\\}", worker, re.S)
if not public_list or any(
    required not in public_list.group(1)
    for required in ("f.publication_status='published'", "f.verification_status='verified'", "f.archived_at IS NULL")
):
    raise SystemExit("FAIL: public film catalogue must require verified, published, non-archived films")
for required in (
    "JOIN films f ON f.film_id=a.film_id AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified'",
    "JOIN films f ON f.film_id=v.film_id AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified'",
    "JOIN films f ON f.film_id=r.film_id AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified'",
    "f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified' GROUP BY r.comment_id",
    "AND EXISTS (SELECT 1 FROM films f WHERE f.film_id=documentation_entries.film_id AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified')",
):
    if required not in worker:
        raise SystemExit("FAIL: public film visibility must be integrated into the existing data query: " + required[:90])
if "WHERE f.film_id=? AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified'" not in worker:
    raise SystemExit("FAIL: individual film detail endpoint is missing the verified-public filter")
if "WHERE archived_at IS NULL AND publication_status='published' AND verification_status='verified' AND legacy_studio_text IS NOT NULL" not in worker:
    raise SystemExit("FAIL: studio directory discovery must not reference unverified films")
print("PASS: detail endpoints and related film references use the shared public-film gate")

print("PASS: public film visibility, poster approval, and Admin sync status contracts")


# Execute the exact Admin media-audit SQL against a small SQLite fixture. This
# verifies query syntax and relationship/status counters without reading or
# changing production D1.
audit_ctes_match = re.search(r"const auditCtes = " + chr(96) + r"(.*?)" + chr(96) + r";", worker, re.S)
audit_summary_match = re.search(r"const summary = await db\.prepare\(auditCtes\+" + chr(96) + r"(.*?)" + chr(96) + r"\)\.first\(\);", worker, re.S)
audit_samples_match = re.search(r"const sampleResult = await db\.prepare\(auditCtes\+" + chr(96) + r"(.*?)" + chr(96) + r"\)\.all\(\);", worker, re.S)
if not (audit_ctes_match and audit_summary_match and audit_samples_match):
    raise SystemExit("FAIL: Admin media-audit SQL blocks could not be extracted for local validation")
audit_sql_ctes = audit_ctes_match.group(1)
audit_summary_sql = audit_sql_ctes + "\n" + audit_summary_match.group(1)
audit_samples_sql = audit_sql_ctes + "\n" + audit_samples_match.group(1)
with sqlite3.connect(":memory:") as audit_db:
    audit_db.executescript("""
        CREATE TABLE films(film_id TEXT PRIMARY KEY,title TEXT,poster_asset_id TEXT,archived_at TEXT,publication_status TEXT,verification_status TEXT);
        CREATE TABLE organizations(organization_id TEXT PRIMARY KEY,organization_name TEXT,logo_asset_id TEXT);
        CREATE TABLE festival_events(event_id TEXT PRIMARY KEY,event_name TEXT,poster_asset_id TEXT);
        CREATE TABLE media_assets(asset_id TEXT PRIMARY KEY,entity_type TEXT,entity_id TEXT,asset_role TEXT,public_url TEXT,source_url TEXT,alt_text TEXT,mime_type TEXT,file_size_bytes INTEGER,license_status TEXT,approval_status TEXT,created_at TEXT,archived_at TEXT);
        CREATE TABLE film_media_assignments(assignment_id TEXT PRIMARY KEY,film_id TEXT,asset_id TEXT,media_role TEXT,is_primary INTEGER,is_active INTEGER,archived_at TEXT);
        CREATE TABLE sources(entity_type TEXT,entity_id TEXT,source_url TEXT,created_at TEXT);
        INSERT INTO films VALUES
          ('f1','Film Satu','asset-good',NULL,'published','verified'),
          ('f2','Film Dua',NULL,NULL,'published','verified'),
          ('f3','Film Tiga','asset-social',NULL,'published','verified'),
          ('f4','Film Empat','asset-old',NULL,'published','verified'),
          ('f5','Film Draft',NULL,NULL,'draft','needs_review');
        INSERT INTO organizations VALUES('o1','Studio Contoh','asset-logo');
        INSERT INTO festival_events VALUES('e1','Festival Contoh',NULL);
        INSERT INTO media_assets VALUES
          ('asset-good','film','f1','poster','https://cdn.example/good.jpg',NULL,'Poster satu','image/jpeg',1000,'unknown','approved','2026-12-20',NULL),
          ('asset-pending','film','f2','poster','https://www.instagram.com/p/example/',NULL,'Poster dua',NULL,NULL,'unknown','pending','2026-12-21',NULL),
          ('asset-social','film','f3','poster','https://www.instagram.com/p/another/',NULL,'Poster tiga',NULL,NULL,'unknown','approved','2026-12-21',NULL),
          ('asset-unlinked','film','missing-film','poster','https://cdn.example/unlinked.webp',NULL,'Poster yatim','image/webp',500,'unknown','pending','2026-12-22',NULL),
          ('asset-logo','organization','o1','logo','https://cdn.example/logo.png',NULL,'Logo studio','image/png',800,'licensed','approved','2026-12-22',NULL),
          ('asset-old','film','f4','poster','https://cdn.example/old.jpg',NULL,'Poster lama','image/jpeg',700,'unknown','approved','2026-12-18','2026-12-23');
        INSERT INTO film_media_assignments VALUES
          ('a1','f1','asset-good','poster',1,1,NULL),
          ('a2','f1','asset-pending','poster',1,1,NULL),
          ('a3','f2','asset-pending','poster',1,1,NULL),
          ('a4','missing-film','asset-missing','poster',1,1,NULL);
    """)
    summary_cursor = audit_db.execute(audit_summary_sql)
    audit_summary = dict(zip([column[0] for column in summary_cursor.description], summary_cursor.fetchone()))
    sample_rows = audit_db.execute(audit_samples_sql).fetchall()
    audit_expectations = {
        "active_assets": 5, "archived_assets": 1, "approved_assets": 3, "pending_assets": 2,
        "active_poster_assets": 4, "active_logo_assets": 1, "non_direct_reference_urls": 2,
        "unlinked_active_assets": 1, "unknown_license_assets": 4, "flagged_poster_logo_assets": 4,
        "active_assignments": 4, "poster_assignments_not_approved": 3, "orphan_active_assignments": 1,
        "duplicate_primary_poster_films": 1, "broken_legacy_pointers": 1,
        "public_films_missing_approved_poster": 2, "public_films_with_non_direct_approved_poster": 1
    }
    for name, expected in audit_expectations.items():
        if audit_summary.get(name) != expected:
            raise SystemExit(f"FAIL: media audit {name} expected {expected}, found {audit_summary.get(name)}")
    if len(sample_rows) != 4:
        raise SystemExit(f"FAIL: media audit sample list expected 4 flagged assets, found {len(sample_rows)}")
print("PASS: Admin media audit SQL, relationship counts, approval checks, and flagged-asset samples")

m = re.search(r"window\.ANIMASIPAR_DATA\s*=\s*(\{.*?\})\s*;\s*</script>", html, re.S)
if not m:
    raise SystemExit("FAIL: embedded website catalogue JSON not found")
data = json.loads(m.group(1))
films = data.get("films", [])
if len(films) != 548 or data.get("meta", {}).get("filmCount") != 548:
    raise SystemExit(f"FAIL: embedded catalogue expected 548 records, found {len(films)}")

# Verify the workbook-vs-site reconciliation summary.
recon = json.loads((ROOT / "data/archive-reconciliation.json").read_text(encoding="utf-8"))
if recon["workbook_source_records"] != 587 or len(recon["missing_from_embedded_website"]) != 40:
    raise SystemExit("FAIL: archive reconciliation manifest does not match 587/40 baseline")
if recon["legacy_website_only_titles"] != ["Nussa (Film)"]:
    raise SystemExit("FAIL: website-only title list differs from the audited baseline")

# Verify the canonical account selector in the retained React reference.
app = (ROOT / "source/App.tsx").read_text(encoding="utf-8")
role_values = re.findall(r'<option\s+value="(consumer|creator|studio|community)"', app)
if role_values != ["consumer", "creator", "studio", "community"]:
    raise SystemExit(f"FAIL: App.tsx account selector must contain the four canonical types in order, got {role_values}")
if "accountRoleLabel(a.role)" not in app:
    raise SystemExit("FAIL: App.tsx must display legacy account labels through the compatibility mapper")
if "AnimaSipar" not in app:
    raise SystemExit("FAIL: React reference must use the AnimaSipar brand")

# Verify migration declarations and syntax by applying them to an in-memory SQLite DB.
v6_sql = (ROOT / "database/migrations/0006_legacy_v6.sql").read_text(encoding="utf-8")
v6_tables = re.findall(r"CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([A-Za-z0-9_]+)", v6_sql, re.I)
if len(v6_tables) != 23:
    raise SystemExit(f"FAIL: expected 23 v6 table declarations, found {len(v6_tables)}")
v7_sql = (ROOT / "database/migrations/0007_worker_v1_runtime_tables.sql").read_text(encoding="utf-8")
v7_tables = re.findall(r"CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([A-Za-z0-9_]+)", v7_sql, re.I)
if len(v7_tables) != 6:
    raise SystemExit(f"FAIL: expected 6 v7 runtime table declarations, found {len(v7_tables)}")
v8_sql = (ROOT / "database/migrations/0008_accounts_profiles_contributions_media.sql").read_text(encoding="utf-8")
v8_tables = re.findall(r"CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([A-Za-z0-9_]+)", v8_sql, re.I)
if len(v8_tables) != 13:
    raise SystemExit(f"FAIL: expected 13 v8 account/profile/media table declarations, found {len(v8_tables)}")
v9_sql = (ROOT / "database/migrations/0009_account_access_control.sql").read_text(encoding="utf-8")
v9_tables = re.findall(r"CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([A-Za-z0-9_]+)", v9_sql, re.I)
if len(v9_tables) != 6:
    raise SystemExit(f"FAIL: expected 6 v9 access/profile table declarations, found {len(v9_tables)}")
v10_sql = (ROOT / "database/migrations/0010_documentation_video_metadata.sql").read_text(encoding="utf-8")
if len(re.findall(r"ALTER\s+TABLE\s+[A-Za-z0-9_]+\s+ADD\s+COLUMN", v10_sql, re.I)) != 16:
    raise SystemExit("FAIL: v10 must add 16 documentation/video metadata columns")
with sqlite3.connect(":memory:") as db:
    db.executescript(v6_sql)
    db.executescript(v7_sql)
    table_count = db.execute("SELECT count(*) FROM sqlite_master WHERE type='table'").fetchone()[0]
    if table_count != 29:
        raise SystemExit(f"FAIL: expected 29 tables after v6+v7 local migration test, found {table_count}")
    db.executescript(v8_sql)
    table_count_v8 = db.execute("SELECT count(*) FROM sqlite_master WHERE type='table'").fetchone()[0]
    if table_count_v8 != 42:
        raise SystemExit(f"FAIL: expected 42 tables after additive v8 migration test, found {table_count_v8}")
    db.executescript(v9_sql)
    table_count_v9 = db.execute("SELECT count(*) FROM sqlite_master WHERE type='table'").fetchone()[0]
    if table_count_v9 != 48:
        raise SystemExit(f"FAIL: expected 48 tables after additive v9 migration test, found {table_count_v9}")
    v10_sql = (ROOT / "database/migrations/0010_documentation_video_metadata.sql").read_text(encoding="utf-8")
    db.executescript(v10_sql)
    table_count_v10 = db.execute("SELECT count(*) FROM sqlite_master WHERE type='table'").fetchone()[0]
    if table_count_v10 != 48:
        raise SystemExit(f"FAIL: v10 must remain additive without adding tables, found {table_count_v10} tables")
    expected_columns = {
        "documentation_entries": {"source_url","source_title","author_credit","rights_status","license_name","permission_note"},
        "documentation_media": {"media_type","alt_text","creator_credit","rights_status","license_name","permission_note"},
        "film_video_embeds": {"source_title","creator_credit","license_name","permission_note"}
    }
    for table_name, required_columns in expected_columns.items():
        found_columns = {row[1] for row in db.execute(f"PRAGMA table_info({table_name})").fetchall()}
        missing_columns = required_columns - found_columns
        if missing_columns:
            raise SystemExit(f"FAIL: v10 missing columns in {table_name}: " + ", ".join(sorted(missing_columns)))


# Reproduce the live production gap found in Cloudflare D1: the base film,
# user, media, and video tables exist, but both documentation tables are absent.
# The v10 migration must repair this partial rollout without replacing existing data.
with sqlite3.connect(":memory:") as db:
    db.executescript("""
        CREATE TABLE films (film_id TEXT PRIMARY KEY);
        CREATE TABLE app_users (user_id TEXT PRIMARY KEY);
        CREATE TABLE media_assets (asset_id TEXT PRIMARY KEY);
        CREATE TABLE film_video_embeds (
            video_id TEXT PRIMARY KEY,
            film_id TEXT NOT NULL,
            provider TEXT NOT NULL,
            video_role TEXT NOT NULL DEFAULT 'trailer',
            source_url TEXT NOT NULL,
            embed_url TEXT NOT NULL,
            external_video_id TEXT,
            thumbnail_url TEXT,
            title TEXT,
            description TEXT,
            language TEXT,
            duration_seconds INTEGER,
            rights_status TEXT NOT NULL DEFAULT 'unknown',
            is_primary INTEGER NOT NULL DEFAULT 0,
            is_active INTEGER NOT NULL DEFAULT 1,
            display_order INTEGER NOT NULL DEFAULT 0,
            source_id TEXT,
            verification_status TEXT NOT NULL DEFAULT 'needs_review',
            created_by_user_id TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            archived_at TEXT
        );
    """)
    db.executescript(v10_sql)
    for table_name in ("documentation_entries", "documentation_media"):
        if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table_name,)).fetchone():
            raise SystemExit(f"FAIL: v10 did not restore missing production table {table_name}")
    for table_name, required_columns in {
        "documentation_entries": {"source_url","rights_status","license_name","permission_note"},
        "documentation_media": {"media_type","alt_text","creator_credit","rights_status","license_name","permission_note"},
        "film_video_embeds": {"source_title","creator_credit","license_name","permission_note"},
    }.items():
        found = {row[1] for row in db.execute(f"PRAGMA table_info({table_name})").fetchall()}
        if required_columns - found:
            raise SystemExit(f"FAIL: production-compatible v10 migration missing columns in {table_name}: " + ", ".join(sorted(required_columns - found)))
print("PASS: v10 migration repairs partial production schema when documentation tables are missing")

# Reproduce the inspected live D1 legacy layout and prove the one-time
# preflight makes migration 0006 executable without replacing legacy tables.
preflight_sql = (ROOT / "database/migrations/LIVE_D1_PREPARE_0006.sql").read_text(encoding="utf-8")
with sqlite3.connect(":memory:") as db:
    db.execute("PRAGMA foreign_keys=ON")
    db.executescript("""
        CREATE TABLE films (film_id TEXT PRIMARY KEY);
        CREATE TABLE app_users (user_id TEXT PRIMARY KEY);
        CREATE TABLE media_assets (asset_id TEXT PRIMARY KEY);
        CREATE TABLE organizations (organization_id TEXT PRIMARY KEY);
        CREATE TABLE people (person_id TEXT PRIMARY KEY);
        CREATE TABLE sources (source_id TEXT PRIMARY KEY);
        CREATE TABLE comments (comment_id TEXT PRIMARY KEY);
        CREATE TABLE film_view_events (
            view_id TEXT PRIMARY KEY, film_id TEXT NOT NULL REFERENCES films(film_id),
            visitor_hash TEXT NOT NULL, viewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE film_popularity_windows (
            popularity_id TEXT PRIMARY KEY, film_id TEXT NOT NULL,
            window_start TEXT NOT NULL, window_end TEXT NOT NULL,
            view_count INTEGER NOT NULL DEFAULT 0,
            unique_visitor_count INTEGER NOT NULL DEFAULT 0,
            calculated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(film_id,window_start,window_end)
        );
        CREATE TABLE search_query_events (
            search_id TEXT PRIMARY KEY, query_text TEXT NOT NULL,
            normalized_query TEXT NOT NULL, visitor_hash TEXT,
            searched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE comment_reactions (
            reaction_id TEXT PRIMARY KEY, comment_id TEXT NOT NULL,
            user_id TEXT NOT NULL, reaction_type TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(comment_id,user_id)
        );
        CREATE TABLE film_video_embeds (
            video_id TEXT PRIMARY KEY, film_id TEXT NOT NULL, provider TEXT NOT NULL,
            video_role TEXT NOT NULL DEFAULT 'trailer', source_url TEXT NOT NULL,
            embed_url TEXT NOT NULL, external_video_id TEXT, thumbnail_url TEXT,
            title TEXT, description TEXT, language TEXT, duration_seconds INTEGER,
            rights_status TEXT NOT NULL DEFAULT 'unknown',
            is_primary INTEGER NOT NULL DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1,
            display_order INTEGER NOT NULL DEFAULT 0, source_id TEXT,
            verification_status TEXT NOT NULL DEFAULT 'needs_review',
            created_by_user_id TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, archived_at TEXT
        );
        INSERT INTO films(film_id) VALUES ('fixture-film');
        INSERT INTO film_view_events(view_id,film_id,visitor_hash)
            VALUES ('legacy-view-1','fixture-film','legacy-visitor-hash');
        INSERT INTO film_popularity_windows(popularity_id,film_id,window_start,window_end,view_count,unique_visitor_count)
            VALUES ('legacy-window-1','fixture-film','2026-01-01','2026-01-01 02:00:00',4,3);
        INSERT INTO search_query_events(search_id,query_text,normalized_query,visitor_hash)
            VALUES ('legacy-search-1','animasi','animasi','legacy-searcher');
    """)
    db.executescript(preflight_sql)
    expected_columns = {
        "film_view_events": {"visitor_key_hash","dedupe_bucket","referrer_group"},
        "film_popularity_windows": {"unique_viewers","computed_at"},
        "search_query_events": {"search_event_id","visitor_key_hash"},
    }
    for table_name, required in expected_columns.items():
        found = {row[1] for row in db.execute(f"PRAGMA table_info({table_name})")}
        if required - found:
            raise SystemExit(f"FAIL: preflight did not add {table_name} columns: " + ", ".join(sorted(required - found)))
    view = db.execute("SELECT visitor_key_hash,dedupe_bucket FROM film_view_events WHERE view_id='legacy-view-1'").fetchone()
    if view != ("legacy-visitor-hash","legacy:legacy-view-1"):
        raise SystemExit("FAIL: preflight did not backfill legacy view identity")
    popularity = db.execute("SELECT unique_viewers,computed_at,calculated_at FROM film_popularity_windows WHERE popularity_id='legacy-window-1'").fetchone()
    if popularity[0] != 3 or popularity[1] != popularity[2] or not popularity[1]:
        raise SystemExit("FAIL: preflight did not map legacy popularity fields")
    search = db.execute("SELECT search_event_id,visitor_key_hash FROM search_query_events WHERE search_id='legacy-search-1'").fetchone()
    if search != ("legacy-search-1","legacy-searcher"):
        raise SystemExit("FAIL: preflight did not map legacy search fields")
    try:
        db.executescript(v6_sql)
        db.executescript(v7_sql)
        db.executescript(v8_sql)
        db.executescript(v9_sql)
        db.executescript(v10_sql)
        v11_sql = (ROOT / "database/migrations/0011_repair_search_query_event_columns.sql").read_text(encoding="utf-8")
        db.executescript(v11_sql)
        search_columns = {row[1] for row in db.execute("PRAGMA table_info(search_query_events)").fetchall()}
        if not {"result_count", "is_suggestion_click"}.issubset(search_columns):
            raise SystemExit("FAIL: migration 0011 did not complete the search event v6 column contract")
        legacy_search = db.execute("SELECT search_event_id,result_count,is_suggestion_click FROM search_query_events WHERE search_id='legacy-search-1'").fetchone()
        if legacy_search != ("legacy-search-1", 0, 0):
            raise SystemExit("FAIL: migration 0011 did not preserve the legacy search row with safe defaults")
    except sqlite3.Error as error:
        raise SystemExit(f"FAIL: migration sequence 0006-0011 fails against inspected live D1 layout after preflight: {error}")
    index_names = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='index'")}
    if "idx_film_view_events_dedupe" not in index_names:
        raise SystemExit("FAIL: v6 did not create the view deduplication index after preflight")
    if db.execute("SELECT COUNT(*) FROM film_view_events").fetchone()[0] != 1:
        raise SystemExit("FAIL: existing film view event row was not preserved")
    if db.execute("SELECT COUNT(*) FROM film_popularity_windows").fetchone()[0] != 1:
        raise SystemExit("FAIL: existing popularity window row was not preserved")
    if db.execute("SELECT COUNT(*) FROM search_query_events").fetchone()[0] != 1:
        raise SystemExit("FAIL: existing search event row was not preserved")
for table_name in v6_tables:
    if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table_name,)).fetchone():
        raise SystemExit(f"FAIL: production simulation lacks v6 table {table_name}")
for table_name in v7_tables + v8_tables + v9_tables:
    if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table_name,)).fetchone():
        raise SystemExit(f"FAIL: production simulation lacks account/runtime table {table_name}")
print("PASS: live D1 preflight preserves legacy rows and migration sequence 0006-0011 completes the inspected schema")

# Verify the repository's selected software license and product identity.
license_text = (ROOT / "LICENSE").read_text(encoding="utf-8")
if not license_text.startswith("MIT License"):
    raise SystemExit("FAIL: root LICENSE must remain the selected MIT License")
policy_text = (ROOT / "docs/LICENSING_POLICY.md").read_text(encoding="utf-8")
if "**Selected software license: MIT License.**" not in policy_text:
    raise SystemExit("FAIL: licensing policy must identify MIT as the selected software license")

# Worker syntax and system identity.
worker = ROOT / "api/animasipar-api-worker-system-v1.js"
worker_text = worker.read_text(encoding="utf-8")
legacy_docs_start = worker_text.find("const docsMatch =")
legacy_docs_end = worker_text.find('if (url.pathname === "/api/v1/popular")', legacy_docs_start)
legacy_docs_route = worker_text[legacy_docs_start:legacy_docs_end] if legacy_docs_start >= 0 and legacy_docs_end > legacy_docs_start else ""
if "verification_status='verified'" not in legacy_docs_route or "rights_status IN ('permission_granted','licensed','public_domain')" not in legacy_docs_route:
    raise SystemExit("FAIL: legacy public documentation endpoint must enforce verification and rights approval")

legacy_video_start = worker_text.find("const videoMatch = url.pathname.match")
legacy_video_end = worker_text.find("const extRatingMatch", legacy_video_start)
legacy_video_route = worker_text[legacy_video_start:legacy_video_end] if legacy_video_start >= 0 and legacy_video_end > legacy_video_start else ""
if "verification_status='verified'" not in legacy_video_route or "rights_status IN ('permission_granted','licensed','public_domain')" not in legacy_video_route:
    raise SystemExit("FAIL: legacy public video endpoint must enforce verification and approved usage rights")
if '"AnimaSipar - Sistem v1"' not in worker_text:
    raise SystemExit("FAIL: API Worker system identity must report AnimaSipar - Sistem v1")
if 'from "hash-wasm"' in worker_text or "WebAssembly.compile(" in worker_text:
    raise SystemExit("FAIL: API Worker must not compile password-hashing WebAssembly at runtime")
if "v8PasswordVerifier" not in worker_text or "crypto.subtle.sign" not in worker_text:
    raise SystemExit("FAIL: account password verifier must use the server-side HMAC pepper")

legacy_csrf_namespace = "".join(chr(n) for n in [65, 110, 105, 109, 97, 100, 105, 97]) + "/session-csrf/v1" + chr(92) * 2 + "0"
if "async function v8CsrfToken(sessionToken)" not in worker_text or ('return v8Hash("' + legacy_csrf_namespace + '"+sessionToken);') not in worker_text:
    raise SystemExit("FAIL: account CSRF tokens must be stable and bound to the HttpOnly session secret")
if "const token=v8Random(), csrf=await v8CsrfToken(token);" not in worker_text:
    raise SystemExit("FAIL: newly issued sessions must store the stable session-bound CSRF token")
if "suppliedHash!==row.csrf_hash && !v8EqualSecret(supplied,stableToken)" not in worker_text:
    raise SystemExit("FAIL: CSRF validation must accept stable tokens and preserve existing random-token sessions")
if "const csrf=await v8CsrfToken(v8CookieValue(request,V8_COOKIE));" not in worker_text or "const csrf=v8Random();" in worker_text:
    raise SystemExit("FAIL: session bootstrap must return a stable CSRF token without rotating the token across tabs")
if 'const secretName = version === 1 ? "ADMIN_API_KEY" : "ACCOUNT_PASSWORD_PEPPER"' not in worker_text:
    raise SystemExit("FAIL: new account hashes must use the dedicated ACCOUNT_PASSWORD_PEPPER while preserving v1 compatibility")
if '"peppered-v1"' not in worker_text or '"peppered-v2"' not in worker_text:
    raise SystemExit("FAIL: account login must retain compatibility with existing v1 peppered credentials")
if 'hash-wasm@4.13.0/dist/argon2.umd.min.js' not in html or "derivePasswordProof" not in html or "password_proof" not in html:
    raise SystemExit("FAIL: browser account flows must derive the Argon2id proof before calling the API")
signup_start = worker_text.find('if(p==="/api/v1/auth/signup"')
login_start = worker_text.find('if(p==="/api/v1/auth/login"', signup_start)
signup_route = worker_text[signup_start:login_start] if signup_start >= 0 and login_start > signup_start else ""
if "const displayName=fullName;" not in signup_route:
    raise SystemExit("FAIL: a new account must initialize display_name from full_name")
if '.bind(accountId,displayName,role)' not in signup_route or '.bind(accountId,role,fullName,username,displayName,verification)' not in signup_route or '.bind(accountId,username,displayName)' not in signup_route:
    raise SystemExit("FAIL: all legacy/v8 account and profile display names must start from the full name")
if '"Username / @username (opsional)"' not in html:
    raise SystemExit("FAIL: signup form must label the optional handle as username, not nickname/display name")
if "SET failed_attempts=0,locked_until=NULL,updated_at=CURRENT_TIMESTAMP WHERE identifier_hash=? AND locked_until IS NOT NULL AND locked_until<=CURRENT_TIMESTAMP" not in worker_text:
    raise SystemExit("FAIL: expired login lockouts must reset the old failed-attempt counter using D1 UTC time")
if 'code:"password_security_not_ready"' not in worker_text or "const pepper=String(env[secretName]||\"\" )" in worker_text:
    raise SystemExit("FAIL: unavailable password pepper must be reported as a server error, not counted as a wrong password")
if 'if(pepper.length<32) return json({ok:false,code:"password_security_not_ready"' not in worker_text or 'console.error("Account password verifier unavailable:"' not in worker_text:
    raise SystemExit("FAIL: password verifier infrastructure failures must return 503 without incrementing lockout attempts")
if 'url.pathname.endsWith("/reset-password") && request.method === "POST"' not in worker_text:
    raise SystemExit("FAIL: Admin-only password recovery endpoint is missing")
if "if (!authorized(request, env)) return json({ error: \"Unauthorized.\" }, 401, origin);" not in worker_text:
    raise SystemExit("FAIL: Admin endpoints must be protected by ADMIN_API_KEY authorization")
if 'v8PasswordVerifier(env,salt,proof,2)' not in worker_text or "password_salt" not in worker_text or "password_proof" not in worker_text:
    raise SystemExit("FAIL: Admin password recovery must use a browser-derived Argon2id proof with the v2 server pepper")
if "UPDATE v8_account_credentials SET password_hash=?,password_changed_at=CURRENT_TIMESTAMP,failed_attempts=0,locked_until=NULL" not in worker_text:
    raise SystemExit("FAIL: Admin password recovery must replace the credential and clear credential lock state")
if "UPDATE v8_sessions SET revoked_at=COALESCE(revoked_at,CURRENT_TIMESTAMP) WHERE account_id=?" not in worker_text or "DELETE FROM v8_device_accounts WHERE account_id=?" not in worker_text:
    raise SystemExit("FAIL: password recovery must revoke existing sessions and trusted-device account slots")
if "password_reset_secret_missing" not in worker_text:
    raise SystemExit("FAIL: password recovery must fail safely when the new v2 pepper is unavailable")
if "async function v8LoginLockSeconds(db,identifierHash)" not in worker_text or "retry_after_seconds:retryAfterSeconds" not in worker_text:
    raise SystemExit("FAIL: login lockout API must return the actual remaining lock time")
if 'code:"login_locked"' not in worker_text or "datetime('now','+15 minutes')" not in worker_text:
    raise SystemExit("FAIL: login lockout must return a specific code and retain the 15-minute server lock")
if worker_text.count("v8LoginLockSeconds(db,") < 4:
    raise SystemExit("FAIL: lockout must be checked before challenge, before login, and refreshed after a failed attempt")
if "async function v8FindLoginAccount(db,identifier)" not in worker_text:
    raise SystemExit("FAIL: login must support the account's unique display name as a secondary identifier")
if "WHERE lower(a.display_name)=lower(?) AND a.account_status='active' LIMIT 2" not in worker_text or "aliases.results?.length===1 ? aliases.results[0] : null" not in worker_text:
    raise SystemExit("FAIL: display-name login alias must be unique to avoid ambiguous account selection")
if worker_text.count("await v8FindLoginAccount(db,identifier)") != 2:
    raise SystemExit("FAIL: both login challenge and password verification must resolve the same account identifier")
if "Gunakan username, nama lengkap, atau nama tampilan untuk masuk." not in html:
    raise SystemExit("FAIL: login helper text must describe supported identifiers")
if "const [loginLockUntil, setLoginLockUntil] = useState(0)" not in html or "setInterval(updateRemaining, 1000)" not in html or "Math.ceil((loginLockUntil - Date.now()) / 1000)" not in html:
    raise SystemExit("FAIL: login lockout timer must count down against the real deadline once per second")
if 'loginIsLocked && React.createElement("div", { className: "auth-message locked"' not in html or "loginIsLocked) }, authBusy ?" not in html:
    raise SystemExit("FAIL: locked account must show a live countdown and disable its Login button")
if 'const [showAuthPassword, setShowAuthPassword] = useState(false)' not in html:
    raise SystemExit("FAIL: password visibility must start hidden")
if 'type: showAuthPassword ? "text" : "password"' not in html or '"aria-label": showAuthPassword ? "Sembunyikan password" : "Tampilkan password"' not in html:
    raise SystemExit("FAIL: password visibility toggle must be accessible and switch the input type")
if 'setShowAuthPassword(false);' not in html:
    raise SystemExit("FAIL: password visibility must reset to hidden after form actions")
if "setAuthUser(current=>current?.account_id===updatedProfile.account_id?{...current,...updatedProfile}:current)" not in html:
    raise SystemExit("FAIL: profile name changes must update the signed-in account state immediately")
if "display_name:updatedProfile.display_name,avatar_url:updatedProfile.avatar_url" not in html:
    raise SystemExit("FAIL: the device account switcher must refresh the changed display name and avatar")
if "const V7_TABLES = [" not in worker_text or "v7_runtime:" not in worker_text:
    raise SystemExit("FAIL: system status must report readiness for the six v7 runtime tables")
if "const V8_REQUIRED_TABLES = [" not in worker_text or "migration_v8:" not in worker_text:
    raise SystemExit("FAIL: system status must report readiness for all 19 v8/v9 account tables")
if "const v6RequiredColumns = {" not in worker_text or "missing_columns: missingColumns" not in worker_text:
    raise SystemExit("FAIL: v6 readiness must verify existing-table columns, not table names alone")
for required_column in ("visitor_key_hash","dedupe_bucket","unique_viewers","computed_at","search_event_id"):
    if required_column not in worker_text or required_column not in (ROOT / "database/migrations/LIVE_D1_PREPARE_0006.sql").read_text(encoding="utf-8"):
        raise SystemExit(f"FAIL: live D1 preflight/readiness contract is missing {required_column}")
if re.search(r"\borganization_members\b", worker_text):
    raise SystemExit("FAIL: account runtime must not target a missing organization_members table")
if re.search(r"\bcontent_edit_permissions\b", worker_text):
    raise SystemExit("FAIL: account runtime must use the dedicated v8_content_edit_permissions table")
for table in ("v8_organization_memberships", "v8_content_edit_permissions"):
    if table not in worker_text or table not in v9_sql:
        raise SystemExit(f"FAIL: {table} must exist in the Worker contract and v9 migration")
if "created_by_user_id TEXT NOT NULL REFERENCES v8_accounts(account_id)" not in worker_text:
    raise SystemExit("FAIL: organization profile posts must reference the v8 account identity")
if "created_by_user_id TEXT NOT NULL REFERENCES v8_accounts(account_id)" not in v9_sql:
    raise SystemExit("FAIL: v9 organization profile posts must reference v8_accounts")
if "created_by_user_id TEXT NOT NULL REFERENCES app_users(user_id)" in worker_text or "created_by_user_id TEXT NOT NULL REFERENCES app_users(user_id)" in v9_sql:
    raise SystemExit("FAIL: organization profile posts must not reference legacy app_users")

if "v8_comment_reactions" not in worker_text or "v8_comment_reactions" not in v9_sql:
    raise SystemExit("FAIL: v8_comment_reactions must exist in both the Worker contract and v9 migration")
if '"documentation_submission"' not in worker_text or "document:'documentation_submission'" not in (ROOT / "website/index.html").read_text(encoding="utf-8"):
    raise SystemExit("FAIL: guest documentation submissions must be accepted by the API and public form")
if 'contribution_type==="documentation_submission"' not in worker_text or "VALUES(?,?,?,?,?,'article','draft','needs_review'" not in worker_text:
    raise SystemExit("FAIL: approved guest documentation must become a non-public draft until rights and verification are completed")

if 'const storedType=type==="documentation_submission"?"other":type;' not in worker_text:
    raise SystemExit("FAIL: documentation submissions must map to the existing v8 contribution enum without a destructive schema rebuild")
if worker_text.count("CASE WHEN contribution_type='other' AND section_key='documentation' THEN 'documentation_submission' ELSE contribution_type END AS contribution_type") != 2:
    raise SystemExit("FAIL: public and Admin contribution reads must restore the documentation_submission API type")
if 'contribution.contribution_type==="other"&&contribution.section_key==="documentation"' not in worker_text:
    raise SystemExit("FAIL: Admin approval must recognize schema-compatible documentation submissions")
if 'type!=="documentation_submission"&&sectionKey==="documentation"' not in worker_text:
    raise SystemExit("FAIL: the reserved documentation section marker must not be forgeable by other contribution types")
admin_html = (ROOT / "website/admin.html").read_text(encoding="utf-8")
if "hash-wasm@4.13.0/dist/argon2.umd.min.js" not in admin_html or "deriveAdminPasswordProof" not in admin_html or "data-review-account-reset" not in admin_html:
    raise SystemExit("FAIL: Admin must derive the password proof in-browser and expose a per-account reset action")
if "password_proof" not in admin_html or "password_salt" not in admin_html:
    raise SystemExit("FAIL: Admin recovery request must submit a salt and derived password proof")
public_index = (ROOT / "website/index.html").read_text(encoding="utf-8")
if 'data-kind="external-ratings"' not in admin_html or "'external-ratings':{title:" not in admin_html:
    raise SystemExit("FAIL: Admin must expose external rating snapshot management")
if "externalAdminMatch" not in worker_text or "external_film_rating_snapshots" not in worker_text:
    raise SystemExit("FAIL: external rating snapshot API/history is missing")
if "refresh_status='not_configured'" not in worker_text:
    raise SystemExit("FAIL: manual external rating snapshots must not claim automatic refresh is configured")

# Verify Admin lists use bounded server-side reads and retain explicit full exports.
for required in (
    "function adminListWindow(url)",
    "function adminSearchFilter(q,fields)",
    "LIMIT ? OFFSET ?",
    "cachedAdminListCount",
    "adminListCountCache",
    "COUNT(*) AS total FROM films f",
    "COUNT(*) AS total FROM organizations o",
    "COUNT(*) AS total FROM festival_events e",
    "adminListWindow(url),search=adminSearchFilter(page.q,[\"d.documentation_id\"",
    "adminListWindow(url),search=adminSearchFilter(page.q,[\"v.video_id\"",
    "adminListWindow(url),search=adminSearchFilter(page.q,[\"r.source_rating_id\"",
):
    if required not in worker_text:
        raise SystemExit("FAIL: Admin API server pagination/search contract is missing: " + required)
admin_list_block = worker_text[worker_text.index("async function listAdminRows(db, kind, url)"):worker_text.index("async function saveMetadata", worker_text.index("async function listAdminRows(db, kind, url)"))]
if "LIMIT 3000" in admin_list_block or "LIMIT ? OFFSET ?" not in admin_list_block:
    raise SystemExit("FAIL: Film, organization, and event Admin lists must use bounded SQL pagination")
for required in (
    "new URLSearchParams({page:String(pageNumber),limit:String(ADMIN_PAGE_SIZE)})",
    "params.set('q',requestedQuery)",
    "loadRows(n)",
    "adminPageCache",
    "request('/api/v1/admin/'+cfg.kind+'?all=1')",
    "request('/api/v1/admin/'+kind+'?all=1')",
):
    if required not in admin_html:
        raise SystemExit("FAIL: Admin UI pagination/search or explicit full-data workflow is missing: " + required)
if "adminSearchTimer=setTimeout(()=>loadRows(1),280)" not in admin_html:
    raise SystemExit("FAIL: Admin search must debounce server requests")
if "renderExternalRatings" not in public_index or "externalRatingsResponse" not in public_index:
    raise SystemExit("FAIL: public film pages must show external rating snapshots")
result = subprocess.run(["node", "--check", str(worker)], capture_output=True, text=True)
if result.returncode:
    print(result.stderr)
    raise SystemExit("FAIL: Worker JavaScript syntax check")

# Verify the split visible header/footer brand fragments are current.
public_html = (ROOT / "website/index.html").read_text(encoding="utf-8")
if public_html.count('React.createElement("span", null, "Sia")') != 0:
    raise SystemExit("FAIL: public website still contains an obsolete split brand fragment")
if public_html.count('React.createElement("span", null, "Sipar")') < 2:
    raise SystemExit("FAIL: public website header and footer must both display AnimaSipar")

# Verify the public-facing document titles use the current product name.
title_expectations = {
    "website/index.html": "<title>AnimaSipar - Sistem v1 | Arsip Animasi Indonesia</title>",
    "website/admin.html": "<title>Admin AnimaSipar - Sistem v1</title>",
    "website/editor.html": "<title>Editor Website · AnimaSipar</title>",
}
for relative, expected_title in title_expectations.items():
    page_text = (ROOT / relative).read_text(encoding="utf-8")
    if expected_title not in page_text:
        raise SystemExit(f"FAIL: {relative} must use the AnimaSipar page title")

inline_counts = {}
for relative in ("website/index.html", "website/admin.html", "website/editor.html"):
    inline_counts[relative] = check_inline_scripts(ROOT / relative)

print("PASS: MIT software license and licensing policy")
print("PASS: API Worker reports AnimaSipar - Sistem v1")
print("PASS: API system status reports v7 runtime table readiness")
print("PASS: public website, Admin, and Editor titles use AnimaSipar")
print("PASS: public website header and footer display AnimaSipar")
print("PASS: Worker JavaScript syntax")
print("PASS: HTML inline JavaScript syntax: " + ", ".join(f"{k} ({v} scripts)" for k, v in inline_counts.items()))
print("PASS: v6 migration declares 23 tables")
print("PASS: v7 Worker runtime migration declares 6 tables")
print("PASS: v6 + v7 migration scripts execute locally in SQLite (29 total tables)")
print("PASS: additive v8 account/profile/media migration executes locally in SQLite (42 total tables)")
print("PASS: React reference uses exactly four canonical account types and maps legacy labels")
print("PASS: AnimaSipar brand label in React reference")
print("PASS: embedded static catalogue = 548 records")
print("WARN: workbook source = 587 records; 40 source titles are absent from embedded site data")
print("WARN: this audit does not connect to Cloudflare or validate production D1")
