// Backup aset: satu logo dan satu poster, gerbang hak, gagal lalu coba lagi, tanpa duplikat.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

const copy = join(mkdtempSync(join(tmpdir(), "asipar-")), "worker.mjs");
writeFileSync(copy, readFileSync("api/animasipar-api-worker-system-v1.js"));
const worker = (await import(pathToFileURL(copy))).default;

const sqlite = new DatabaseSync(":memory:");
sqlite.exec(`CREATE TABLE media_assets (asset_id TEXT PRIMARY KEY, entity_type TEXT, entity_id TEXT, asset_role TEXT, public_url TEXT, source_url TEXT, license_status TEXT, approval_status TEXT, archived_at TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)`);
const statement = (sql, args = []) => ({
  bind: (...values) => statement(sql, values),
  first: async () => sqlite.prepare(sql).get(...args) || null,
  all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
  run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } })
});
const env = { ADMIN_API_KEY: "k".repeat(40), GITHUB_TOKEN: "t".repeat(40), GITHUB_REPOSITORY: "test/repo",
  DB: { prepare: sql => statement(sql), batch: async list => Promise.all(list.map(s => s.run())) } };

// File contoh: uji tidak bergantung pada isi folder logo.
const logo = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const poster = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const stored = new Map();
let branch = false, failPut = false, puts = 0;
const reply = (status, data) => new Response(JSON.stringify(data), { status });
globalThis.fetch = async (input, options = {}) => {
  const url = new URL(String(input)), method = options.method || "GET";
  if (url.host === "img.test") return new Response(poster);
  assert.equal(url.host, "api.github.com");
  const path = url.pathname.replace("/repos/test/repo", "");
  if (path === "/git/ref/heads/animasipar-asset-backup") return branch ? reply(200, { object: { sha: "a" } }) : reply(404, {});
  if (path === "/git/ref/heads/main") return reply(200, { object: { sha: "m" } });
  if (path === "/git/refs") { branch = true; return reply(201, {}); }
  if (path === "/contents/website/assets/Logo/contoh.png") return reply(200, { content: logo.toString("base64") });
  const file = path.replace("/contents/", "");
  if (method === "GET") return stored.has(file) ? reply(200, {}) : reply(404, {});
  assert.equal(method, "PUT");
  if (failPut) return reply(500, {});
  const body = JSON.parse(options.body);
  assert.equal(body.branch, "animasipar-asset-backup", "salinan tidak boleh ditulis ke main");
  assert.equal(body.sha, undefined, "file lama tidak boleh ditimpa");
  puts++; stored.set(file, Buffer.from(body.content, "base64"));
  return reply(201, {});
};
console.log = (log => (...a) => { if (String(a[0]).startsWith("asset")) log(...a); })(console.log);

const call = async (body, key = env.ADMIN_API_KEY) => {
  const response = await worker.fetch(new Request("https://api.test/api/v1/admin/asset-backups", {
    method: body ? "POST" : "GET", headers: { Authorization: "Bearer " + key }, body: body && JSON.stringify(body) }), env);
  return { status: response.status, ...(await response.json()) };
};
const backup = id => call({ asset_id: id, rights_acknowledged: true });
const count = () => sqlite.prepare("SELECT COUNT(*) AS n FROM asset_backups").get().n;

assert.equal((await call(null, "x")).status, 401);
assert.equal((await call(null)).ready, false, "tanpa migrasi tidak ada tabel yang dibuat diam-diam");
assert.equal((await backup("logo-1")).status, 409);
sqlite.exec(readFileSync("database/migrations/0015_asset_backups.sql", "utf8"));

const add = sqlite.prepare("INSERT INTO media_assets (asset_id,entity_type,entity_id,asset_role,public_url,source_url,license_status,approval_status) VALUES (?,?,?,?,?,?,?,?)");
add.run("logo-1", "organization", "org-1", "logo", "/assets/Logo/contoh.png", "https://src.test/lg", "permission_granted", "approved");
add.run("poster-1", "film", "film-1", "poster", "https://img.test/p.jpg", "https://src.test/p", "licensed", "approved");
add.run("poster-2", "film", "film-2", "poster", "https://img.test/q.jpg", "https://src.test/q", "unknown", "approved");

assert.deepEqual((await call(null)).candidates.map(c => c.asset_id).sort(), ["logo-1", "poster-1"]);
assert.equal((await call({ asset_id: "logo-1" })).status, 400, "perlu konfirmasi hak");

const first = await backup("logo-1");
assert.equal(first.status, 201);
assert.equal(first.backup.sha256, createHash("sha256").update(logo).digest("hex"));
assert.equal(first.backup.file_size_bytes, logo.length);
assert.deepEqual(stored.get(first.backup.backup_path), logo);
assert.equal((await backup("logo-1")).already_backed_up, true);
assert.equal(puts, 1); assert.equal(count(), 1);

failPut = true;
const failed = await backup("poster-1");
assert.equal(failed.status, 502); assert.equal(failed.backup.status, "failed");
failPut = false;
const retried = await backup("poster-1");
assert.equal(retried.status, 201);
assert.equal(retried.backup.backup_id, failed.backup.backup_id, "coba lagi memakai baris log yang sama");
assert.equal(retried.backup.attempts, 2);
assert.equal(count(), 2);

const blocked = await backup("poster-2");
assert.equal(blocked.status, 409); assert.equal(blocked.backup.status, "skipped");
assert.equal((await backup("poster-2")).status, 409); assert.equal(count(), 3);
assert.equal(puts, 2);

// Isi sumber berubah: versi baru disimpan, versi lama tetap ada.
poster[7] = 9;
const version = await backup("poster-1");
assert.equal(version.status, 201);
assert.notEqual(version.backup.backup_path, retried.backup.backup_path);
assert.ok(stored.has(retried.backup.backup_path));
assert.equal((await call(null)).results.length, 4);
console.log("asset backup: passed");
