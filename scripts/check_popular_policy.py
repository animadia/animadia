from pathlib import Path
import re

worker = Path("api/animasipar-api-worker-system-v1.js").read_text(encoding="utf-8")
homepage = Path("website/index.html").read_text(encoding="utf-8")

checks = {
    "V7 uses a rolling 14-day window": "viewed_at >= datetime('now','-14 days')" in worker,
    "V7 counts distinct visitors": "COUNT(DISTINCT visitor_hash)" in worker,
    "V7 requires at least 10 unique visitors": "HAVING COUNT(DISTINCT visitor_hash) >= 10" in worker,
    "V7 returns 14-day metric metadata": 'metric: "unique_visitors_14_days", window_days: 14' in worker,
    "V7 popular endpoint caps result count at six": bool(re.search(r'const limit = Math\.min\(Math\.max\(Number\(url\.searchParams\.get\("limit"\) \|\| 6\), 1\), 6\)', worker)),
    "Homepage hides Popular when there are no qualifying films": "popular.length > 0 && React.createElement(\"section\"" in homepage,
    "Homepage displays the 14-day and 10-visitor rule": "sedikitnya 10 pengunjung unik dalam 14 hari terakhir" in homepage,
    "Homepage displays no more than six Popular films": ".filter(Boolean).slice(0, 6)" in homepage,
}

failed = [name for name, passed in checks.items() if not passed]
for name, passed in checks.items():
    print(("PASS" if passed else "FAIL") + " - " + name)

if failed:
    raise SystemExit("Popular policy regression checks failed: " + "; ".join(failed))
