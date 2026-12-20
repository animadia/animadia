-- AnimaSipar: pemeriksaan tabel dasar D1.
-- Jalankan sebelum migrasi tambahan v6.
-- Hasil setiap tabel dasar harus menunjukkan READY.
WITH required(table_name) AS (
  VALUES ('films'),('people'),('organizations'),('film_credits'),('film_organizations'),
         ('media_assets'),('festival_events'),('app_users'),('public_profiles'),
         ('comments'),('film_ratings'),('sources')
)
SELECT required.table_name,
       CASE WHEN sqlite_master.name IS NULL THEN 'MISSING' ELSE 'READY' END AS status
FROM required
LEFT JOIN sqlite_master ON sqlite_master.type='table' AND sqlite_master.name=required.table_name
ORDER BY required.table_name;
