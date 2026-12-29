// Runs the Admin film list query against a real SQLite database.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

const source = readFileSync("api/animasipar-api-worker-system-v1.js", "utf8");
const copy = join(mkdtempSync(join(tmpdir(), "asipar-")), "worker.mjs");
writeFileSync(copy, source + "\nexport { listAdminRows };\n");
const { listAdminRows } = await import(pathToFileURL(copy));

const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE films(film_id TEXT PRIMARY KEY,title TEXT,legacy_no TEXT,release_year INTEGER,year_or_period_note TEXT,production_category TEXT,
  legacy_creator_text TEXT,legacy_studio_text TEXT,publication_status TEXT,verification_status TEXT,archived_at TEXT,updated_at TEXT,poster_asset_id TEXT);
  CREATE TABLE media_assets(asset_id TEXT,public_url TEXT,alt_text TEXT,approval_status TEXT,archived_at TEXT);
  CREATE TABLE film_media_assignments(asset_id TEXT,film_id TEXT,media_role TEXT,is_active INT,is_primary INT,archived_at TEXT,display_order INT,created_at TEXT,alt_text_override TEXT);
  CREATE TABLE sources(entity_type TEXT,entity_id TEXT,source_url TEXT,source_title TEXT,created_at TEXT);
  CREATE TABLE film_archive_metadata(film_id TEXT PRIMARY KEY,studio_social_handle TEXT,creator_social_handle TEXT,poster_reference_notes TEXT,
  trailer_reference_notes TEXT,creator_profile_username TEXT,creator_person_id TEXT,studio_organization_id TEXT,studio_profile_slug TEXT);
  CREATE TABLE v7_film_media(film_key TEXT,kind TEXT,url TEXT);`);
const add = db.prepare("INSERT INTO films(film_id,title,publication_status,verification_status,archived_at,updated_at) VALUES(?,?,?,?,?,?)");
for (let i = 0; i < 250; i++) add.run("f" + i, "Film " + i, i < 29 ? "draft" : "published", i % 2 ? "verified" : "needs_review", null, String(1000 + i));
add.run("old", "Lama", "draft", "verified", "2026-01-01", "1");

const d1 = { prepare(sql) {
  const make = binds => ({
    bind: (...next) => make(next),
    async all() { return { results: db.prepare(sql).all(...binds) }; },
    async first() { return db.prepare(sql).get(...binds) ?? null; },
    async run() { db.prepare(sql).run(...binds); return { meta: { changes: 1 } }; },
  });
  return make([]);
}, async batch(list) { for (const item of list) await item.run(); return []; } };

const list = query => listAdminRows(d1, "films", new URL("https://x.test/?" + query));
const first = await list("");
assert.deepEqual([first.results.length, first.total, first.page_size], [100, 251, 100]);
for (const limit of [25, 50, 100, 200]) assert.equal((await list("limit=" + limit)).results.length, limit);
assert.equal((await list("limit=200&page=2")).results.length, 51);

const drafts = await list("publication=draft");
assert.deepEqual([drafts.total, drafts.results.length], [29, 29], "drafts beyond the first page are found; archived excluded");
assert.ok(drafts.results.every(row => row.publication_status === "draft"));
assert.equal((await list("publication=published")).total, 221);
assert.equal((await list("publication=archived")).total, 1);
assert.equal((await list("publication=draft&verification=verified")).total, 14);
assert.equal((await list("publication=draft&q=Film+1")).total, 11);
assert.equal(first.summary.draft, 29);
assert.equal(first.summary.published, 221);
// Organisasi dan kegiatan memakai query yang sama polanya; keduanya harus jalan.
db.exec(`CREATE TABLE organizations(organization_id TEXT PRIMARY KEY,organization_name TEXT,organization_group TEXT,organization_type TEXT,city_or_base TEXT,official_website TEXT,
  verification_status TEXT,archived_at TEXT,updated_at TEXT,logo_asset_id TEXT);
  CREATE TABLE organization_archive_metadata(organization_id TEXT PRIMARY KEY,social_account_text TEXT,updated_at TEXT);
  CREATE TABLE festival_events(event_id TEXT PRIMARY KEY,event_name TEXT,event_type TEXT,status TEXT,city_or_region TEXT,venue_or_address TEXT,organizer_name_legacy TEXT,
  verification_status TEXT,archived_at TEXT,updated_at TEXT,poster_asset_id TEXT);
  INSERT INTO organizations(organization_id,organization_name,verification_status,archived_at,updated_at) VALUES('o1','Studio A','verified',NULL,'2'),('o2','Studio B','needs_review','2026-01-01','1');
  INSERT INTO festival_events(event_id,event_name,status,verification_status,updated_at) VALUES('e1','Festival A','upcoming','verified','2'),('e2','Festival B','completed','needs_review','1');`);
const other = (kind, query) => listAdminRows(d1, kind, new URL("https://x.test/?" + query));
for (const [query, total] of [["", 2], ["verification=verified", 1], ["status=archived", 1], ["q=Studio+B", 1], ["all=1", 2]]) {
  assert.equal((await other("organizations", query)).total, total, "organizations " + query);
}
for (const [query, total] of [["", 2], ["status=upcoming", 1], ["verification=needs_review", 1], ["q=Festival&status=completed", 1]]) {
  assert.equal((await other("events", query)).total, total, "events " + query);
}
console.log("admin list: passed");
