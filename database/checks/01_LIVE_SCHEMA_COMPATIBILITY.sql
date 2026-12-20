-- AnimaSipar: read-only live schema compatibility inspection.
-- Run this as ONE statement in the D1 Console.
-- This returns table definitions only; it does not read or modify user records.
-- Do NOT run migration 0006 until these definitions have been reviewed.

SELECT name, sql
FROM sqlite_master
WHERE type = 'table'
  AND name NOT LIKE 'sqlite_%'
  AND name IN (
    -- Core tables expected by the v1 Worker and v6 migration
    'films',
    'people',
    'organizations',
    'film_credits',
    'film_organizations',
    'media_assets',
    'festival_events',
    'app_users',
    'public_profiles',
    'comments',
    'film_ratings',
    'sources',

    -- v6 tables and possible existing equivalents
    'film_media_assignments',
    'film_video_embeds',
    'site_editor_blocks',
    'site_editor_revisions',
    'external_film_ratings',
    'external_film_rating_snapshots',
    'film_view_events',
    'film_popularity_windows',
    'search_query_events',
    'search_suggestion_stats',
    'comment_reactions',
    'contribution_claims',
    'contributor_claims',
    'people_name_aliases',
    'organization_verification_requests',
    'organization_memberships',
    'organization_members',
    'film_edit_permissions',
    'content_edit_permissions',
    'profile_posts',
    'profile_post_media',
    'documentation_entries',
    'documentation_media',
    'user_password_credentials',
    'user_sessions',
    'account_sessions',
    'trusted_device_accounts',
    'device_account_links',

    -- v7 runtime tables
    'v7_view_events',
    'v7_search_events',
    'v7_site_ratings',
    'v7_external_ratings',
    'v7_rating_summary',
    'v7_film_media'
  )
ORDER BY name;
