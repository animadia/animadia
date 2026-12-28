// Runs the Worker's cron handler against stand-ins for D1 and the GitHub API.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const source = readFileSync("api/animasipar-api-worker-system-v1.js", "utf8");
const copy = join(mkdtempSync(join(tmpdir(), "asipar-")), "worker.mjs");
writeFileSync(copy, source);

// Every quoted identifier counts as an existing table and column, so the schema probe passes.
const names = [...new Set(source.match(/"[a-z][a-z0-9_]+"/g))].map(s => s.slice(1, -1));
const columns = names.map(name => ({ name }));

const item = {
  asset_id: "asset-1", film_id: "film-1", original_public_url: "https://img.test/a.png",
  repo_path: "website/assets/posters/2020/a-asset1.png", public_path: "/assets/posters/2020/a-asset1.png",
  blob_sha: "a".repeat(40), mime_type: "image/png", file_size_bytes: 10,
};

async function run({ failRatings = false } = {}) {
  const worker = (await import(pathToFileURL(copy).href + "?" + Math.random())).default;
  const log = { mainUpdated: 0, d1Updated: 0 };
  const db = {
    prepare(sql) {
      return {
        bind() { return this; },
        async all() {
          if (failRatings && sql.includes("v7_site_ratings")) throw new Error("d1_daily_row_read_limit");
          if (sql.includes("sqlite_master")) return { results: columns };
          if (sql.startsWith("PRAGMA")) return { results: columns };
          return { results: [] };
        },
        async first() {
          if (sql.includes("WHERE m.asset_id=?")) return { asset_id: "asset-1", public_url: item.original_public_url };
          return { total: 0 };
        },
        async run() {
          if (sql.startsWith("UPDATE media_assets SET public_url")) log.d1Updated++;
          return { meta: { changes: 1 } };
        },
      };
    },
    batch: async () => [],
  };
  globalThis.fetch = async (url, init = {}) => {
    const path = String(url), method = init.method || "GET";
    const reply = body => new Response(JSON.stringify(body), { status: 200 });
    if (path.includes("/contents/")) return reply({ content: btoa(JSON.stringify({ version: 1, items: [item] })) });
    if (method === "PATCH" && path.endsWith("/refs/heads/main")) log.mainUpdated++;
    if (path.includes("/git/commits/")) return reply({ tree: { sha: "t" } });
    return reply({ sha: "s", object: { sha: "h" } });
  };
  const env = {
    DB: db, GITHUB_REPOSITORY: "owner/repo", GITHUB_TOKEN: "x".repeat(40),
    POSTER_AUTO_ARCHIVE_ENABLED: "true", POSTER_AUTO_ARCHIVE_RIGHTS_ACKNOWLEDGED: "true",
  };
  let job;
  await worker.scheduled({}, env, { waitUntil: p => { job = p; } });
  await job;
  return log;
}

console.log = ((log) => (...a) => { if (String(a[0]).startsWith("poster")) log(...a); })(console.log);
console.warn = console.error = () => {};
assert.deepEqual(await run(), { mainUpdated: 1, d1Updated: 1 }, "poster left in staging must be published on the next run");
assert.deepEqual(await run({ failRatings: true }), { mainUpdated: 1, d1Updated: 1 }, "a failed ratings step must not skip the backup");
console.log("poster backup cron: passed");
