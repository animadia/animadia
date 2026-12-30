// Gabung organisasi ganda: API terhadap SQLite asli, lalu alias di website, saran, dan impor.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

const copy = join(mkdtempSync(join(tmpdir(), "asipar-")), "worker.mjs");
writeFileSync(copy, readFileSync("api/animasipar-api-worker-system-v1.js", "utf8") + "\nexport { saveArchiveFilmMetadata };\n");
const { default: worker, saveArchiveFilmMetadata } = await import(pathToFileURL(copy));

const db = new DatabaseSync(":memory:");
db.exec(`
CREATE TABLE organizations(organization_id TEXT PRIMARY KEY,organization_name TEXT,organization_group TEXT,organization_type TEXT DEFAULT '',foundation_year INTEGER,address TEXT,
  city_or_base TEXT,official_website TEXT,notes TEXT,logo_asset_id TEXT,verification_status TEXT,archived_at TEXT,updated_at TEXT);
CREATE TABLE films(film_id TEXT PRIMARY KEY,legacy_studio_text TEXT,publication_status TEXT,verification_status TEXT,archived_at TEXT);
CREATE TABLE media_assets(asset_id TEXT PRIMARY KEY,entity_type TEXT,entity_id TEXT,asset_role TEXT,public_url TEXT,alt_text TEXT,approval_status TEXT,archived_at TEXT,updated_at TEXT);
CREATE TABLE sources(source_id TEXT PRIMARY KEY,entity_type TEXT,entity_id TEXT,source_url TEXT,source_title TEXT,created_at TEXT);
CREATE TABLE public_profiles(public_profile_id TEXT PRIMARY KEY,slug TEXT,linked_organization_id TEXT,profile_visibility TEXT);
CREATE TABLE v8_organization_memberships(membership_id TEXT PRIMARY KEY,organization_id TEXT,user_id TEXT,membership_status TEXT);
CREATE TABLE v8_content_edit_permissions(permission_id TEXT PRIMARY KEY,user_id TEXT,entity_type TEXT,entity_id TEXT,is_active INTEGER);
CREATE TABLE v8_contributions(contribution_id TEXT PRIMARY KEY,entity_type TEXT,entity_id TEXT,review_status TEXT);
CREATE TABLE film_organizations(film_id TEXT,organization_id TEXT,role TEXT);
CREATE TABLE ip_registry(ip_id TEXT PRIMARY KEY,owner_organization_name TEXT,owner_organization_id TEXT,owner_profile_slug TEXT,archived_at TEXT,updated_at TEXT);
INSERT INTO ip_registry(ip_id,owner_organization_name,owner_organization_id,owner_profile_slug) VALUES('ip1','ISI Yk','yk','isi-yk'),('ip2','Manimonki',NULL,NULL);

INSERT INTO organizations(organization_id,organization_name,organization_group,city_or_base,official_website,logo_asset_id,verification_status,archived_at) VALUES
 ('fsmr','ISI Yogyakarta FSMR','education','','',NULL,'needs_review',NULL),
 ('yk','ISI Yk','studio','Yogyakarta','https://isi.test','a1','verified',NULL),
 ('umn','Universitas Multimedia Nusantara','education','Tangerang',NULL,NULL,'verified',NULL),
 ('acc','Studio Akun','studio',NULL,NULL,NULL,'verified',NULL),
 ('old','Studio Ganda','studio',NULL,NULL,NULL,'verified','2026-01-01'),
 ('new','studio ganda','studio',NULL,NULL,NULL,'verified',NULL);
INSERT INTO films VALUES('f1','ISI Yk','published','verified',NULL),('f2','ISI Yogyakarta FSMR Animasi','published','verified',NULL),('f3','Manimonki','published','verified',NULL);
INSERT INTO media_assets VALUES('a1','organization','yk','logo','https://img.test/yk.png','Logo','approved',NULL,NULL);
INSERT INTO sources VALUES('s1','organization','yk','https://sumber.test','Sumber','2026-01-01');
INSERT INTO public_profiles VALUES('p1','isi-yk','yk','public');
INSERT INTO v8_organization_memberships VALUES('m1','acc','u1','active');
INSERT INTO v8_contributions VALUES('c1','organization','yk','pending'),('c2','organization','yk','approved');
INSERT INTO film_organizations VALUES('f1','yk','studio');
`);

const d1 = { prepare(sql) {
  const make = binds => ({
    bind: (...next) => make(next),
    async all() { return { results: db.prepare(sql).all(...binds) }; },
    async first() { return db.prepare(sql).get(...binds) ?? null; },
    async run() { return { meta: { changes: Number(db.prepare(sql).run(...binds).changes) } }; },
  });
  return make([]);
}, async batch(list) {
  // Seperti D1: satu batch = satu transaksi.
  db.exec("BEGIN");
  try { for (const item of list) await item.run(); db.exec("COMMIT"); }
  catch (error) { db.exec("ROLLBACK"); throw error; }
  return [];
} };

const env = { DB: d1, ADMIN_API_KEY: "k".repeat(40) };
const call = async (path, body) => {
  const response = await worker.fetch(new Request("https://api.test" + path, {
    method: body ? "POST" : "GET", headers: { Authorization: "Bearer " + env.ADMIN_API_KEY }, body: body ? JSON.stringify(body) : undefined
  }), env);
  return { status: response.status, ...(await response.json()) };
};
const admin = body => call("/api/v1/admin/organization-merge", body);
const publicOrgs = query => call("/api/v1/organizations?limit=200" + (query || ""));
const one = (sql, ...binds) => db.prepare(sql).get(...binds);

// Sebelum migrasi: fitur menunggu, website tetap jalan.
assert.equal((await admin()).ready, false);
assert.equal((await admin({ action: "merge", keep_id: "fsmr", merge_id: "yk", confirm: true })).status, 409);
let open = await publicOrgs();
assert.deepEqual([open.status, open.aliases], [200, []]);
assert.ok(!open.suppressed_names.includes("Studio Ganda"), "arsip duplikat tidak menyembunyikan yang aktif");

db.exec(readFileSync("database/migrations/0017_entity_merge.sql", "utf8"));
await publicOrgs(); // membuat tabel metadata organisasi
db.exec(`INSERT INTO organization_social_links(organization_id,provider,url,verification_status) VALUES
  ('yk','instagram','https://instagram.com/yk','verified'),('yk','youtube','https://youtube.com/yk','verified'),('fsmr','youtube','https://youtube.com/fsmr','verified');
  INSERT INTO organization_archive_metadata(organization_id,social_account_text) VALUES('yk','@isiyk');`);

let overview = await admin();
assert.equal(overview.ready, true);
db.exec("INSERT INTO film_archive_metadata(film_id,studio_organization_id,studio_profile_slug) VALUES('f1','yk','isi-yk')");

const TABLES = ["organizations", "media_assets", "sources", "public_profiles", "v8_contributions", "film_organizations", "film_archive_metadata", "ip_registry", "organization_social_links", "organization_archive_metadata"];
const snapshot = () => Object.fromEntries(TABLES.map(table => [table,
  db.prepare("SELECT * FROM " + table).all().map(row => { const { updated_at, ...rest } = row; return JSON.stringify(rest); }).sort()]));
const before = snapshot();

overview = await admin();
assert.deepEqual(overview.unlinked.map(x => [x.name, x.films, x.ips]), [["Manimonki", 1, 1], ["ISI Yogyakarta FSMR Animasi", 1, 0]]);
assert.deepEqual(overview.organizations.filter(x => x.organization_id === "yk").map(x => [x.films, x.has_account]), [[1, true]]);
assert.equal(overview.organizations.find(x => x.organization_id === "fsmr").films, 0);

const preview = await admin({ action: "preview", keep_id: "fsmr", merge_id: "yk" });
assert.deepEqual(preview.blockers, []);
assert.deepEqual(preview.changes, { ips: 1, films: 1, named_films: 1, film_links: 1, sources: 1, media: 1, social_links: ["instagram"], contributions: 1, public_profile: 1,
  filled_fields: ["city_or_base", "official_website", "logo_asset_id", "social_account"] });
assert.deepEqual(snapshot(), before, "pratinjau tidak mengubah apa pun");
assert.equal((await admin({ action: "merge", keep_id: "fsmr", merge_id: "yk" })).status, 400, "butuh konfirmasi");
assert.equal((await admin({ action: "preview", keep_id: "fsmr", merge_id: "fsmr" })).status, 400);

const first = await admin({ action: "merge", keep_id: "fsmr", merge_id: "yk", confirm: true });
assert.equal(first.status, 201);
assert.deepEqual({ ...one("SELECT studio_organization_id AS org,studio_profile_slug AS slug FROM film_archive_metadata WHERE film_id='f1'") }, { org: "fsmr", slug: "isi-yk" });
assert.equal(one("SELECT entity_id AS id FROM sources WHERE source_id='s1'").id, "fsmr");
assert.equal(one("SELECT organization_id AS id FROM film_organizations").id, "fsmr");
assert.equal(one("SELECT owner_organization_id AS id FROM ip_registry WHERE ip_id='ip1'").id, "fsmr");
assert.equal(one("SELECT entity_id AS id FROM v8_contributions WHERE contribution_id='c2'").id, "yk", "usulan yang sudah diputus tidak dipindah");
assert.deepEqual({ ...one("SELECT city_or_base,official_website,logo_asset_id,verification_status FROM organizations WHERE organization_id='fsmr'") },
  { city_or_base: "Yogyakarta", official_website: "https://isi.test", logo_asset_id: "a1", verification_status: "needs_review" });
assert.ok(one("SELECT archived_at FROM organizations WHERE organization_id='yk'").archived_at);
assert.equal(one("SELECT url FROM organization_social_links WHERE organization_id='fsmr' AND provider='youtube'").url, "https://youtube.com/fsmr", "milik ID utama tidak ditimpa");

open = await publicOrgs();
assert.deepEqual(open.aliases, [{ alias_name: "ISI Yk", organization_id: "fsmr", organization_name: "ISI Yogyakarta FSMR", organization_group: "education" }]);
assert.ok(open.suppressed_names.includes("ISI Yk"));
assert.ok(!open.results.some(row => row.organization_id === "yk"));
assert.equal(open.results.find(row => row.organization_id === "fsmr").profile_slug, "isi-yk");
assert.deepEqual((await publicOrgs("&q=Yk")).results.map(row => row.organization_id), ["fsmr"], "nama lama tetap bisa dicari");
assert.equal((await admin({ action: "preview", keep_id: "umn", merge_id: "yk" })).status, 409, "sudah digabung");

// Alias manual untuk nama studio pada data film.
assert.equal((await admin({ action: "alias_add", organization_id: "fsmr", alias_name: "ISI Yogyakarta FSMR Animasi" })).status, 201);
overview = await admin();
assert.equal(overview.organizations.find(x => x.organization_id === "fsmr").films, 2, "tautan ID + nama lewat alias");
assert.deepEqual(overview.unlinked.map(x => x.name), ["Manimonki"]);
assert.equal((await admin({ action: "alias_add", organization_id: "umn", alias_name: "isi yogyakarta fsmr animasi" })).status, 409);
assert.equal((await admin({ action: "alias_add", organization_id: "fsmr", alias_name: "Studio-Akun" })).status, 409, "nama organisasi aktif lain ditolak");
assert.equal((await admin({ action: "alias_add", organization_id: "yk", alias_name: "Apa Saja" })).status, 404);
assert.equal((await admin({ action: "alias_remove", alias_name: "ISI Yk" })).status, 409, "alias hasil gabung dibatalkan lewat Riwayat");

// Akun yang menempel menahan penggabungan.
const blocked = await admin({ action: "merge", keep_id: "umn", merge_id: "acc", confirm: true });
assert.equal(blocked.status, 409);
assert.match(blocked.error, /anggota akun/);
assert.equal((await admin({ action: "preview", keep_id: "acc", merge_id: "umn" })).blockers.length, 0);

// Film yang tautannya pindah ke kampus tetap bisa disimpan; tautan baru tetap harus studio.
await saveArchiveFilmMetadata(d1, "f1", { studio_organization_id: "fsmr", studio_social_handle: "@x" });
await assert.rejects(saveArchiveFilmMetadata(d1, "f2", { studio_organization_id: "umn" }), /tidak lagi tersedia/);
db.exec("UPDATE film_archive_metadata SET studio_social_handle=NULL WHERE film_id='f1'; DELETE FROM film_archive_metadata WHERE film_id='f2'");

// Gabung bertingkat: yang lama baru bisa dibatalkan setelah yang lebih baru.
const second = await admin({ action: "merge", keep_id: "umn", merge_id: "fsmr", confirm: true });
assert.equal(second.status, 201);
open = await publicOrgs();
assert.deepEqual(open.aliases.map(a => [a.alias_name, a.organization_id]).sort(), [["ISI Yk", "umn"], ["ISI Yogyakarta FSMR Animasi", "umn"], ["ISI Yogyakarta FSMR", "umn"]]);
assert.equal((await admin({ action: "undo", merge_id: first.merge_id })).status, 409);
assert.equal((await admin({ action: "undo", merge_id: second.merge_id })).status, 200);
assert.equal((await admin({ action: "undo", merge_id: first.merge_id })).status, 200);
assert.equal((await admin({ action: "undo", merge_id: first.merge_id })).status, 409);
assert.deepEqual(snapshot(), before, "dibatalkan = data kembali persis");
assert.deepEqual(db.prepare("SELECT alias_name,organization_id FROM organization_aliases").all().map(r => ({ ...r })), [{ alias_name: "ISI Yogyakarta FSMR Animasi", organization_id: "fsmr" }]);
assert.equal((await admin({ action: "alias_remove", alias_name: "ISI Yogyakarta FSMR Animasi" })).status, 200);

// Website publik: entri bawaan dengan nama lama dilebur ke nama resmi.
await import(pathToFileURL(join(process.cwd(), "website/org-aliases.js")));
const site = {
  films: [{ studio: "ISI Yk", studioProfileSlug: "isi-yk" }, { studio: "Manimonki" }],
  studios: [{ "Nama Studio": "ISI Yk", "Kota / Basis": "Yogyakarta", social: "@isiyk" }, { "Nama Studio": "Manimonki" }],
  campuses: [{ Nama: "ISI Yogyakarta FSMR", Kota: "", logoUrl: "https://img.test/f.png" }],
  communities: [{ Nama: "Komunitas Lama", "Akun / Basis": "@lama" }]
};
const alias = (alias_name, organization_id, organization_name, organization_group) => ({ alias_name, organization_id, organization_name, organization_group });
const moved = AnimaAliases.prepare(site, [alias("ISI Yk", "fsmr", "ISI Yogyakarta FSMR", "education"), alias("Komunitas Lama", "kb", "Komunitas Baru", "community")]);
assert.deepEqual(AnimaAliases.applyIps(site, [{ owner_organization_name: "ISI Yk" }, { owner_organization_name: "ISI Yk", owner_organization_id: "lain" }]).map(x => [x.owner_organization_name, x.owner_organization_id]),
  [["ISI Yogyakarta FSMR", "fsmr"], ["ISI Yk", "lain"]]);
assert.deepEqual([site.films[0].studio, site.films[0].studioOriginal, site.films[0].studioOrganizationId, site.films[0].studioProfileSlug], ["ISI Yogyakarta FSMR", "ISI Yk", "fsmr", ""]);
assert.equal(site.films[1].studio, "Manimonki");
AnimaAliases.finish(site, moved, new Set());
assert.deepEqual(site.studios.map(x => x["Nama Studio"]), ["Manimonki"]);
assert.deepEqual([site.campuses.length, site.campuses[0].organizationId, site.campuses[0].Kota, site.campuses[0].social, site.campuses[0].logoUrl], [1, "fsmr", "Yogyakarta", "@isiyk", "https://img.test/f.png"]);
assert.deepEqual(site.communities.map(x => [x.Nama, x.social]), [["Komunitas Baru", "@lama"]]);
const hidden = { studios: [{ "Nama Studio": "ISI Yk" }] };
AnimaAliases.finish(hidden, AnimaAliases.prepare(hidden, [alias("ISI Yk", "fsmr", "ISI Yogyakarta FSMR", "education")]), new Set(["isi yogyakarta fsmr"]));
assert.deepEqual([hidden.studios, hidden.campuses], [[], []], "organisasi resmi yang diarsipkan tidak dimunculkan lagi");

// Saran di Admin.
await import(pathToFileURL(join(process.cwd(), "website/admin-merge.js")));
for (const [a, b] of [["ISI Yk", "ISI YK FSMR"], ["ISI Yk", "ISI Yogyakarta FSMR"], ["Mani Monki", "Manimonki"], ["Studio Kasat Mata", "Kasat Mata Animation"], ["UMN", "Universitas Multimedia Nusantara"]]) {
  assert.ok(AnimaMerge.similarity(a, b), a + " ~ " + b);
}
for (const [a, b] of [["Universitas Indonesia", "Universitas Pendidikan Indonesia"], ["Komukka", "Manimonki"], ["SMK Negeri", "SMK Negeri 3"], ["Studio A", "Studio B"]]) {
  assert.equal(AnimaMerge.similarity(a, b), "", a + " != " + b);
}
const pairs = AnimaMerge.suggest([{ organization_id: "1", organization_name: "ISI Yk", films: 1 }, { organization_id: "2", organization_name: "ISI YK FSMR", films: 1, has_account: true }]);
assert.deepEqual(pairs.map(p => [p.keep.organization_id, p.merge.organization_id]), [["2", "1"]], "yang punya akun dipertahankan");
assert.deepEqual(AnimaMerge.suggestAliases([{ name: "ISI Yogyakarta FSMR Animasi", films: 3 }], [{ organization_id: "fsmr", organization_name: "ISI Yogyakarta FSMR" }]).map(x => x.organization.organization_id), ["fsmr"]);

// Impor: ID atau nama yang sudah digabung tidak mengisi data arsip diam-diam.
await import(pathToFileURL(join(process.cwd(), "website/admin-import.js")));
const redirect = AnimaImport.movedOrganizations({
  organizations: [{ organization_id: "fsmr", organization_name: "ISI Yogyakarta FSMR" }, { organization_id: "yk", organization_name: "ISI Yk", archived_at: "x" }],
  merges: [{ kept_id: "fsmr", merged_id: "yk" }], aliases: [{ alias_name: "ISI Yk", organization_id: "fsmr" }]
});
const plan = AnimaImport.planImport(
  [{ row: { organization_id: "yk", organization_name: "ISI Yk" }, line: 2 }, { row: { organization_name: "isi yk" }, line: 3 }, { row: { organization_id: "fsmr", city_or_base: "Bantul" }, line: 4 }],
  [{ organization_id: "fsmr", organization_name: "ISI Yogyakarta FSMR" }, { organization_id: "yk", organization_name: "ISI Yk", archived_at: "x" }],
  { id: "organization_id", title: "Organisasi", required: ["organization_name"], fields: [["organization_name", "Nama", "text"], ["city_or_base", "Kota", "text"]] },
  "organizations", { validate: (meta, value) => ({ value }), titleOf: row => row.organization_name, moved: redirect });
assert.deepEqual(plan.map(x => x.state), ["invalid", "invalid", "update"]);
assert.match(plan[0].detail, /digabung ke ISI Yogyakarta FSMR \(fsmr\)/);
// Rujukan lama di data film/IP diarahkan ke ID utama; ID baris film tidak ikut dicocokkan sebagai organisasi.
const refs = AnimaImport.planImport([{ row: { ip_name: "IP Satu", owner_organization_id: "yk" }, line: 2 }], [],
  { id: "ip_id", title: "IP", required: ["ip_name"], fields: [["ip_name", "Nama", "text"], ["owner_organization_id", "Pemilik", "text"]] },
  "ips", { validate: (meta, value) => ({ value }), titleOf: row => row.ip_name, moved: redirect });
assert.deepEqual([refs[0].state, refs[0].patch.owner_organization_id], ["create", "fsmr"]);

console.log("organization merge: passed");
