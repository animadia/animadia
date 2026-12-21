-- AnimaSipar D1 forward-only repair migration 0011.
-- Purpose: complete the v6 contract for the existing search_query_events table.
-- The production status endpoint reported that ONLY these two checked columns
-- are missing. The table already exists, so CREATE TABLE IF NOT EXISTS in 0006
-- cannot add them to the legacy table.
--
-- SAFETY:
-- 1. Create a fresh D1 Time Travel bookmark before running this migration.
-- 2. Run database/checks/04_CHECK_SEARCH_QUERY_EVENT_COLUMNS.sql first.
-- 3. Apply this file ONLY when both columns are absent.
-- 4. Run database/checks/05_VERIFY_SEARCH_QUERY_EVENT_COLUMNS.sql afterwards.
-- 5. Run /api/v1/system/status again and confirm migration_v6.status = "ready".
--
-- Additive only: no table replacement, row deletion, or rewrite.
-- Existing rows receive the documented default values (0) for both new fields.
-- Run exactly once. Do not rerun if either column already exists.

ALTER TABLE search_query_events
  ADD COLUMN result_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE search_query_events
  ADD COLUMN is_suggestion_click INTEGER NOT NULL DEFAULT 0
  CHECK (is_suggestion_click IN (0,1));
