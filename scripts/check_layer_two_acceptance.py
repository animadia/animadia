#!/usr/bin/env python3
"""Guard the trusted-archive release contract against accidental regression."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)

def main() -> None:
    register = (ROOT / "docs/LAYER_TWO_ACCEPTANCE_REGISTER.md").read_text(encoding="utf-8")
    runbook = (ROOT / "docs/D1_BACKUP_RESTORE_RUNBOOK.md").read_text(encoding="utf-8")
    plan = (ROOT / "docs/ANIMASIPAR_MASTER_IMPROVEMENT_PLAN.md").read_text(encoding="utf-8")
    migration = (ROOT / "database/migrations/0012_archive_provenance_ledger.sql").read_text(encoding="utf-8")
    api = (ROOT / "api/animasipar-api-worker-system-v1.js").read_text(encoding="utf-8")

    for gate in ("T2.1", "T2.2", "T2.3", "T2.4", "T2.5", "T2.6"):
        require(gate in register, f"Trusted archive acceptance register is missing {gate}.")
    for phrase in ("staging D1 database", "Never test a restore against the production database",
                   "SHA-256", "Restore acceptance"):
        require(phrase in runbook, f"D1 recovery runbook is missing safety requirement: {phrase}.")
    require("LAYER_TWO_ACCEPTANCE_REGISTER.md" in plan, "Master plan must link the layer-two acceptance register.")
    require("D1_BACKUP_RESTORE_RUNBOOK.md" in plan, "Master plan must link the D1 recovery runbook.")

    require("trg_archive_provenance_no_update" in migration, "Provenance UPDATE guard is missing.")
    require("trg_archive_provenance_no_delete" in migration, "Provenance DELETE guard is missing.")
    require("BEFORE UPDATE ON archive_provenance_events" in migration, "Provenance UPDATE trigger target changed.")
    require("BEFORE DELETE ON archive_provenance_events" in migration, "Provenance DELETE trigger target changed.")

    helper = "async function v8RecordProvenanceIfAvailable"
    require(helper in api, "Expected provenance integration helper was not found.")
    helper_start = api.index(helper)
    helper_end = api.find("\n}", helper_start)
    require(helper_end > helper_start, "Could not isolate provenance helper for source-level check.")
    helper_source = api[helper_start:helper_end]
    require("archive_provenance_events" in helper_source and "verification_status" in helper_source,
            "Provenance helper no longer records evidence review state.")
    require("if(!table) return false" in helper_source,
            "Provenance helper must remain explicitly conditional until production migration is verified.")

    print("PASS: layer-two acceptance gates, guarded D1 recovery runbook,")
    print("      append-only provenance triggers, and conditional integration contract.")
    
if __name__ == "__main__":
    main()
