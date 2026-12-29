// Admin sets a media licence status; changing the image file resets it.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const copy = join(mkdtempSync(join(tmpdir(), "asipar-")), "worker.mjs");
writeFileSync(copy, readFileSync("api/animasipar-api-worker-system-v1.js"));
const worker = (await import(pathToFileURL(copy))).default;

const asset = { public_url: "https://img.test/a.png", source_url: "https://src.test/a", license_status: "unknown", entity_type: "film", entity_id: "film-1" };
const writes = [];
const env = { ADMIN_API_KEY: "k".repeat(40), DB: { batch: async () => [], prepare: sql => ({
  bind() { return this; },
  async first() { return sql.includes("FROM media_assets") ? asset : null; },
  async all() { return { results: [] }; },
  async run() { writes.push(sql); return { meta: { changes: 1 } }; },
}) } };
const patch = async (body, key = env.ADMIN_API_KEY) => {
  writes.length = 0;
  const response = await worker.fetch(new Request("https://api.test/api/v1/admin/media/asset_1", {
    method: "PATCH", headers: { Authorization: "Bearer " + key }, body: JSON.stringify(body) }), env);
  return response.status;
};
const changed = () => writes.filter(sql => sql.startsWith("UPDATE media_assets")).join(" ");

console.log = (log => (...a) => { if (String(a[0]).startsWith("media")) log(...a); })(console.log);
assert.equal(await patch({ license_status: "licensed" }, "wrong"), 401);
assert.equal(await patch({ license_status: "owned_by_us" }), 400);
assert.equal(await patch({ license_status: "licensed" }), 200);
assert.match(changed(), /SET license_status=\?/);
asset.source_url = "";
assert.equal(await patch({ license_status: "licensed" }), 409, "a permitted status needs a source URL");
assert.equal(changed(), "");
assert.equal(await patch({ public_url: "https://img.test/b.png" }), 200);
assert.match(changed(), /license_status='unknown'/);
assert.equal(await patch({ public_url: "https://instagram.com/p/x" }), 400, "a social media page is not an image");
assert.equal(await patch({ alt_text: "poster" }), 200);
assert.doesNotMatch(changed(), /license_status/);
console.log("media licence: passed");
