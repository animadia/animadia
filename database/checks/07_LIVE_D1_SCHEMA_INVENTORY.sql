-- AnimaSipar D1 live schema inventory (READ ONLY).
-- Run each SELECT separately in the Cloudflare D1 Console.
-- This script reads SQLite schema metadata only. It does not read archive rows
-- or write/alter/delete data. Save the result privately for schema review.
--
-- Capture the output with the UTC timestamp, database name/ID, and current
-- Git commit. Do not paste private record data or credentials into the report.

-- 1) All tables, views, indexes, and triggers, including migration ledgers.
SELECT type, name, tbl_name, sql
FROM sqlite_master
WHERE name NOT LIKE 'sqlite_%'
ORDER BY type, tbl_name, name;

-- 2) Every column, including declared type, nullability, default, and PK order.
SELECT
  t.name AS table_name,
  c.cid AS column_order,
  c.name AS column_name,
  c.type AS declared_type,
  c."notnull" AS is_not_null,
  c.dflt_value AS default_value,
  c.pk AS primary_key_order
FROM sqlite_master AS t
JOIN pragma_table_info(t.name) AS c ON 1 = 1
WHERE t.type = 'table'
  AND t.name NOT LIKE 'sqlite_%'
ORDER BY t.name, c.cid;

-- 3) Every index and its ordered columns, including uniqueness and origin.
SELECT
  t.name AS table_name,
  il.name AS index_name,
  il."unique" AS is_unique,
  il.origin AS index_origin,
  il.partial AS is_partial,
  ii.seqno AS column_order,
  ii.name AS column_name,
  ii.desc AS is_descending,
  ii.coll AS collation
FROM sqlite_master AS t
JOIN pragma_index_list(t.name) AS il ON 1 = 1
LEFT JOIN pragma_index_xinfo(il.name) AS ii ON 1 = 1
WHERE t.type = 'table'
  AND t.name NOT LIKE 'sqlite_%'
ORDER BY t.name, il.name, ii.seqno;

-- 4) Every foreign-key edge and its update/delete behavior.
SELECT
  t.name AS table_name,
  fk.id AS foreign_key_id,
  fk.seq AS column_order,
  fk."table" AS referenced_table,
  fk."from" AS source_column,
  fk."to" AS referenced_column,
  fk.on_update,
  fk.on_delete,
  fk.match
FROM sqlite_master AS t
JOIN pragma_foreign_key_list(t.name) AS fk ON 1 = 1
WHERE t.type = 'table'
  AND t.name NOT LIKE 'sqlite_%'
ORDER BY t.name, fk.id, fk.seq;

-- 5) Candidate migration-history tables. An empty result means no matching
-- conventional ledger name was found; it does not prove migrations were absent.
SELECT name, sql
FROM sqlite_master
WHERE type = 'table'
  AND lower(name) IN (
    'd1_migrations',
    'schema_migrations',
    'migration_history',
    'migrations',
    '_cf_migrations'
  )
ORDER BY name;
