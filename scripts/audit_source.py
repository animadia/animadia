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
    with tempfile.TemporaryDirectory(prefix="animadia-js-check-") as tmp:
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


# Verify the embedded public catalogue without modifying it.
html = (ROOT / "website/index.html").read_text(encoding="utf-8")
m = re.search(r"window\.ANIMASIA_DATA\s*=\s*(\{.*?\})\s*;\s*</script>", html, re.S)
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
if "AnimaSipar" not in app or "Animadia" in app:
    raise SystemExit("FAIL: React reference must use the current AnimaSipar brand")

# Verify migration declarations and syntax by applying them to an in-memory SQLite DB.
v6_sql = (ROOT / "database/migrations/0006_legacy_v6.sql").read_text(encoding="utf-8")
v6_tables = re.findall(r"CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([A-Za-z0-9_]+)", v6_sql, re.I)
if len(v6_tables) != 23:
    raise SystemExit(f"FAIL: expected 23 v6 table declarations, found {len(v6_tables)}")
v7_sql = (ROOT / "database/migrations/0007_worker_v1_runtime_tables.sql").read_text(encoding="utf-8")
v7_tables = re.findall(r"CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([A-Za-z0-9_]+)", v7_sql, re.I)
if len(v7_tables) != 6:
    raise SystemExit(f"FAIL: expected 6 v7 runtime table declarations, found {len(v7_tables)}")
with sqlite3.connect(":memory:") as db:
    db.executescript(v6_sql)
    db.executescript(v7_sql)
    table_count = db.execute("SELECT count(*) FROM sqlite_master WHERE type='table'").fetchone()[0]
    if table_count != 29:
        raise SystemExit(f"FAIL: expected 29 tables after v6+v7 local migration test, found {table_count}")

# Verify the repository's selected software license and product identity.
license_text = (ROOT / "LICENSE").read_text(encoding="utf-8")
if not license_text.startswith("MIT License"):
    raise SystemExit("FAIL: root LICENSE must remain the selected MIT License")
policy_text = (ROOT / "docs/LICENSING_POLICY.md").read_text(encoding="utf-8")
if "**Selected software license: MIT License.**" not in policy_text:
    raise SystemExit("FAIL: licensing policy must identify MIT as the selected software license")

# Worker syntax and system identity.
worker = ROOT / "api/animasia-api-worker-system-v1.js"
worker_text = worker.read_text(encoding="utf-8")
if '"AnimaSipar - Sistem v1"' not in worker_text:
    raise SystemExit("FAIL: API Worker system identity must report AnimaSipar - Sistem v1")
if "const V7_TABLES = [" not in worker_text or "v7_runtime:" not in worker_text:
    raise SystemExit("FAIL: system status must report readiness for the six v7 runtime tables")
result = subprocess.run(["node", "--check", str(worker)], capture_output=True, text=True)
if result.returncode:
    print(result.stderr)
    raise SystemExit("FAIL: Worker JavaScript syntax check")

# Verify the split visible header/footer brand fragments are current.
public_html = (ROOT / "website/index.html").read_text(encoding="utf-8")
old_brand_fragments = [
    'className: "brand", onClick: () => go(\'home\') },\\n                "Anima",\\n                React.createElement("span", null, "Sia")',
    'className: "footer-brand", onClick: () => go(\'home\') },\\n                        "Anima",\\n                        React.createElement("span", null, "Sia")',
]
if any(fragment in public_html for fragment in old_brand_fragments):
    raise SystemExit("FAIL: public website header/footer still contain the old brand fragments")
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
    if expected_title not in page_text or "Animadia" in page_text:
        raise SystemExit(f"FAIL: {relative} must use the AnimaSipar page title and contain no old visible brand")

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
print("PASS: React reference uses exactly four canonical account types and maps legacy labels")
print("PASS: AnimaSipar brand label in React reference")
print("PASS: embedded static catalogue = 548 records")
print("WARN: workbook source = 587 records; 40 source titles are absent from embedded site data")
print("WARN: this audit does not connect to Cloudflare or validate production D1")
