WITH required(name) AS (
  VALUES
    ('v7_view_events'),
    ('v7_search_events'),
    ('v7_site_ratings'),
    ('v7_external_ratings'),
    ('v7_rating_summary'),
    ('v7_film_media')
)
SELECT required.name,
       CASE WHEN sqlite_master.name IS NOT NULL THEN 'READY' ELSE 'MISSING' END AS status
FROM required
LEFT JOIN sqlite_master
  ON sqlite_master.type = 'table'
 AND sqlite_master.name = required.name
ORDER BY required.name;
