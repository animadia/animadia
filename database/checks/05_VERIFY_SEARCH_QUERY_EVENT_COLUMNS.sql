-- AnimaSipar: read-only post-migration verification for migration 0011.
-- All four required columns must report READY.

WITH required(column_name) AS (
  VALUES
    ('search_event_id'),
    ('normalized_query'),
    ('result_count'),
    ('is_suggestion_click')
),
present AS (
  SELECT name AS column_name
  FROM pragma_table_info('search_query_events')
)
SELECT required.column_name,
       CASE WHEN present.column_name IS NULL THEN 'MISSING' ELSE 'READY' END AS status
FROM required
LEFT JOIN present ON present.column_name = required.column_name
ORDER BY required.column_name;

-- Aggregate-only data integrity check. Does not expose search text or visitor IDs.
SELECT
  COUNT(*) AS total_rows,
  SUM(CASE WHEN result_count IS NULL OR result_count < 0 THEN 1 ELSE 0 END) AS invalid_result_count_rows,
  SUM(CASE WHEN is_suggestion_click IS NULL OR is_suggestion_click NOT IN (0,1) THEN 1 ELSE 0 END) AS invalid_suggestion_flag_rows,
  SUM(CASE WHEN result_count = 0 AND is_suggestion_click = 0 THEN 1 ELSE 0 END) AS rows_using_legacy_defaults
FROM search_query_events;
