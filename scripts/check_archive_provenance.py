#!/usr/bin/env python3
"""Validate the additive provenance migration against an isolated SQLite database."""
from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
MIGRATION = ROOT / "database" / "migrations" / "0012_archive_provenance_ledger.sql"

def main() -> None:
    sql = MIGRATION.read_text(encoding="utf-8")
    db = sqlite3.connect(":memory:")
    db.execute("PRAGMA foreign_keys = ON")
    db.execute("CREATE TABLE v8_accounts (account_id TEXT PRIMARY KEY)")
    db.executescript(sql)

    db.execute(
        """INSERT INTO archive_provenance_events
        (provenance_event_id, entity_type, entity_id, event_type, source_url)
        VALUES (?, ?, ?, ?, ?)""",
        ("test_event_001", "film", "film_test_001", "source_added", "https://example.org/source"),
    )
    assert db.execute("SELECT COUNT(*) FROM archive_provenance_events").fetchone()[0] == 1

    for statement in (
        "UPDATE archive_provenance_events SET evidence_summary='rewritten' WHERE provenance_event_id='test_event_001'",
        "DELETE FROM archive_provenance_events WHERE provenance_event_id='test_event_001'",
    ):
        try:
            db.execute(statement)
        except sqlite3.IntegrityError:
            pass
        else:
            raise AssertionError("Append-only trigger did not reject mutation: " + statement)

    invalid_cases = [
        ("bad_entity", "unknown_entity", "x", "source_added", "https://example.org"),
        ("bad_url", "film", "x", "source_added", "http://example.org"),
    ]
    for event_id, entity_type, entity_id, event_type, source_url in invalid_cases:
        try:
            db.execute(
                """INSERT INTO archive_provenance_events
                (provenance_event_id, entity_type, entity_id, event_type, source_url)
                VALUES (?, ?, ?, ?, ?)""",
                (event_id, entity_type, entity_id, event_type, source_url),
            )
        except sqlite3.IntegrityError:
            pass
        else:
            raise AssertionError("Schema accepted invalid provenance data: " + event_id)

    print("PASS: provenance migration creates the ledger, accepts a valid event,")
    print("      rejects UPDATE/DELETE, and enforces entity type and HTTPS source URL.")

if __name__ == "__main__":
    main()
