// Calls the Worker's fetch handler with a counting stand-in for D1.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const copy = join(mkdtempSync(join(tmpdir(), "asipar-")), "worker.mjs");
writeFileSync(copy, readFileSync("api/animasipar-api-worker-system-v1.js"));
const worker = (await import(pathToFileURL(copy))).default;

let queries = 0, failing = false;
const statement = {
  bind() { return this; },
  async first() { queries++; if (failing) throw new Error("boom"); return { total: 0 }; },
  async all() { queries++; if (failing) throw new Error("boom"); return { results: [] }; },
  async run() { return {}; },
};
const env = { DB: { prepare: () => statement, batch: async () => [] } };
const get = async (path, headers = {}) => {
  const before = queries;
  const response = await worker.fetch(new Request("https://api.test" + path, { headers }), env);
  return { status: response.status, used: queries - before };
};

console.error = () => {};
failing = true;
assert.equal((await get("/api/v1/films?limit=5")).status, 500);
failing = false;
assert.ok((await get("/api/v1/films?limit=5")).used > 0, "errors must not be cached");
assert.deepEqual(await get("/api/v1/films?limit=5"), { status: 200, used: 0 });
assert.ok((await get("/api/v1/films?limit=5&offset=5")).used > 0, "each page has its own entry");
assert.ok((await get("/api/v1/films?limit=5", { Authorization: "Bearer x" })).used > 0, "credentialed reads stay fresh");
console.log("public read cache: passed");
