import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync("database/migrations/0016_ip_archive.sql", "utf8"));
db.prepare("INSERT INTO ip_registry(ip_id,ip_name,ip_slug) VALUES(?,?,?)").run("legacy_ip", "IP Lama", "ip-lama");

const copy = join(mkdtempSync(join(tmpdir(), "asipar-ip-rights-")), "worker.mjs");
writeFileSync(copy, readFileSync("api/animasipar-api-worker-system-v1.js", "utf8"));
const { default: worker } = await import(pathToFileURL(copy));

db.exec(`CREATE TABLE organizations(organization_id TEXT PRIMARY KEY,organization_name TEXT,archived_at TEXT);
CREATE TABLE public_profiles(profile_id TEXT PRIMARY KEY,linked_organization_id TEXT,profile_visibility TEXT,slug TEXT);`);

const d1 = {
  prepare(sql) {
    const make = binds => ({
      bind: (...next) => make(next),
      async all() { return { results: db.prepare(sql).all(...binds) }; },
      async first() { return db.prepare(sql).get(...binds) ?? null; },
      async run() { return { meta: { changes: Number(db.prepare(sql).run(...binds).changes) } }; },
    });
    return make([]);
  },
  async batch(list) {
    db.exec("BEGIN");
    try { for (const item of list) await item.run(); db.exec("COMMIT"); }
    catch (error) { db.exec("ROLLBACK"); throw error; }
    return [];
  }
};
const env = { DB: d1, ADMIN_API_KEY: "ip-rights-test-key-".padEnd(40, "x") };
const call = async (path, method = "GET", body) => {
  const response = await worker.fetch(new Request("https://api.test" + path, {
    method,
    headers: { Authorization: "Bearer " + env.ADMIN_API_KEY, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined
  }), env);
  return { status: response.status, body: await response.json() };
};

const legacyAdminList = await call("/api/v1/admin/ips");
assert.equal(legacyAdminList.status, 200, "legacy Admin list remains readable before migration");
const blockedWrite = await call("/api/v1/admin/ips", "POST", { ip_name: "Belum siap", ip_slug: "belum-siap" });
assert.equal(blockedWrite.status, 503, "new writes wait for the additive migration");

db.exec(readFileSync("database/migrations/0018_ip_rights_metadata.sql", "utf8"));
const columns = new Set(db.prepare("PRAGMA table_info(ip_registry)").all().map(row => row.name));
for (const field of ["work_format","rights_holder_name","rights_status","rights_evidence_url","rights_license_name","rights_notes","djki_recordation_status","djki_recordation_number","djki_recordation_url"]) {
  assert.ok(columns.has(field), "missing migration column: " + field);
}
const legacyDefaults = db.prepare("SELECT rights_status,djki_recordation_status FROM ip_registry WHERE ip_id='legacy_ip'").get();
assert.deepEqual({ ...legacyDefaults }, { rights_status: "unknown", djki_recordation_status: "unknown" });

const created = await call("/api/v1/admin/ips", "POST", {
  ip_name: "Komik Uji", ip_slug: "komik-uji", work_format: "comic",
  rights_holder_name: "Kreator Uji", rights_status: "creator_claimed",
  rights_evidence_url: "https://example.org/bukti", djki_recordation_status: "not_recorded"
});
assert.equal(created.status, 201);
const row = db.prepare("SELECT * FROM ip_registry WHERE ip_id=?").get(created.body.ip_id);
assert.equal(row.work_format, "comic");
assert.equal(row.rights_status, "creator_claimed");
assert.equal(row.djki_recordation_status, "not_recorded");

const defaults = await call("/api/v1/admin/ips", "POST", { ip_name: "Karakter Uji", ip_slug: "karakter-uji" });
assert.equal(defaults.status, 201);
const defaultRow = db.prepare("SELECT rights_status,djki_recordation_status FROM ip_registry WHERE ip_id=?").get(defaults.body.ip_id);
assert.deepEqual({ ...defaultRow }, { rights_status: "unknown", djki_recordation_status: "unknown" });

const invalidRights = await call("/api/v1/admin/ips", "POST", { ip_name: "Bad", ip_slug: "bad-ip", rights_status: "owned_by_everyone" });
assert.equal(invalidRights.status, 400);
const invalidUrl = await call("/api/v1/admin/ips", "POST", { ip_name: "Bad URL", ip_slug: "bad-url", rights_evidence_url: "http://example.org" });
assert.equal(invalidUrl.status, 400);
const missingNumber = await call("/api/v1/admin/ips", "POST", { ip_name: "DJKI", ip_slug: "djki-test", djki_recordation_status: "recorded" });
assert.equal(missingNumber.status, 400);

const patched = await call("/api/v1/admin/ips/" + encodeURIComponent(created.body.ip_id), "PATCH", {
  djki_recordation_status: "recorded", djki_recordation_number: "EC00202600001",
  djki_recordation_url: "https://example.org/djki", publication_status: "published",
  verification_status: "verified", rights_notes: "Catatan internal yang tidak boleh tampil di katalog publik."
});
assert.equal(patched.status, 200);
const updated = db.prepare("SELECT djki_recordation_status,djki_recordation_number FROM ip_registry WHERE ip_id=?").get(created.body.ip_id);
assert.deepEqual({ ...updated }, { djki_recordation_status: "recorded", djki_recordation_number: "EC00202600001" });

const list = await call("/api/v1/admin/ips?limit=20");
assert.equal(list.status, 200);
assert.ok(list.body.results.some(item => item.ip_id === created.body.ip_id && item.rights_status === "creator_claimed"));
const publicList = await call("/api/v1/ips");
assert.equal(publicList.status, 200);
const publicItem = publicList.body.results.find(item => item.ip_id === created.body.ip_id);
assert.equal(publicItem.rights_status, "creator_claimed");
assert.equal("rights_notes" in publicItem, false, "internal rights notes must not leak to the public list");
const publicDetail = await call("/api/v1/ips/komik-uji");
assert.equal(publicDetail.status, 200);
assert.equal("rights_notes" in publicDetail.body.ip, false, "internal rights notes must not leak to public detail");
console.log("IP rights metadata: passed");
