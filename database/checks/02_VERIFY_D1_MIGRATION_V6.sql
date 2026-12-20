-- AnimaSipar: verifikasi migrasi D1 v6.
-- Jalankan setelah migrasi tambahan v6.
-- Semua 23 baris harus menunjukkan READY.
WITH required(table_name) AS (
  VALUES ('film_media_assignments'),('film_video_embeds'),('site_editor_blocks'),('site_editor_revisions'),
         ('external_film_ratings'),('external_film_rating_snapshots'),('film_view_events'),
         ('film_popularity_windows'),('search_query_events'),('search_suggestion_stats'),('comment_reactions'),
         ('contribution_claims'),('people_name_aliases'),('organization_verification_requests'),
         ('organization_memberships'),('film_edit_permissions'),('profile_posts'),('profile_post_media'),
         ('documentation_entries'),('documentation_media'),('user_password_credentials'),('user_sessions'),
         ('trusted_device_accounts')
)
SELECT required.table_name,
       CASE WHEN sqlite_master.name IS NULL THEN 'MISSING' ELSE 'READY' END AS status
FROM required
LEFT JOIN sqlite_master ON sqlite_master.type='table' AND sqlite_master.name=required.table_name
ORDER BY required.table_name;
