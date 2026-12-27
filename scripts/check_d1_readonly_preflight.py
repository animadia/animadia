#!/usr/bin/env python3
"""Validate that the D1 schema preflight bundle remains strictly read-only."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SQL_PATH = ROOT / "database/checks/07_LIVE_D1_SCHEMA_INVENTORY.sql"
DOC_PATH = ROOT / "docs/D1_SCHEMA_PREFLIGHT.md"
CONFIG_PATH = ROOT / "api/wrangler.jsonc"

def require(ok: bool, message: str) -> None:
    if not ok:
        raise AssertionError(message)

def strip_comments(sql: str) -> str:
    sql = re.sub(r"/\\*.*?\\*/", "", sql, flags=re.S)
    return re.sub(r"--[^\\n]*", "", sql)

def main() -> None:
    sql = SQL_PATH.read_text(encoding="utf-8")
    clean = strip_comments(sql)
    statements = [part.strip() for part in clean.split(";") if part.strip()]
    require(len(statements) == 5, f"Expected five independent read-only statements, got {len(statements)}.")
    for index, statement in enumerate(statements, 1):
        require(re.match(r"^SELECT\\b", statement, re.I) is not None,
                f"Statement {index} is not a SELECT.")
        require(not re.search(r"\\b(INSERT|UPDATE|DELETE|REPLACE|ALTER|DROP|CREATE|ATTACH|DETACH|VACUUM|REINDEX)\\b", statement, re.I),
                f"Statement {index} contains a write/DDL keyword.")
    for required in ("sqlite_master", "pragma_table_info", "pragma_index_list",
                     "pragma_index_info", "pragma_foreign_key_list",
                     "d1_migrations", "schema_migrations"):
        require(required in clean, f"Inventory is missing {required}.")
    doc = DOC_PATH.read_text(encoding="utf-8")
    for required in ("not been run against production D1", "0010_documentation_video_metadata.sql",
                     "0011_repair_search_query_event_columns.sql", "0012_archive_provenance_ledger.sql",
                     "separate staging database"):
        require(required in doc, f"Preflight documentation is missing {required}.")
    config = CONFIG_PATH.read_text(encoding="utf-8")
    require('"binding": "DB"' in config and '"database_id": "f57550ac-a369-4c0e-9ff5-4c1a602f380c"' in config,
            "Expected existing D1 binding identity changed; review preflight documentation.")
    print("PASS: five-statement D1 schema inventory is SELECT-only; migration cautions and binding identity documented.")

if __name__ == "__main__":
    main()
