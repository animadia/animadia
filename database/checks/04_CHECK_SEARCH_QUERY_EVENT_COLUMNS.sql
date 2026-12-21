-- AnimaSipar: read-only preflight before migration 0011.
-- Run this before applying 0011. It exposes column names and row count only.
-- Do not apply 0011 unless BOTH result_count and is_suggestion_click are absent.

PRAGMA table_info(search_query_events);

SELECT COUNT(*) AS existing_search_event_rows
FROM search_query_events;
