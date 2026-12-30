import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const copy = join(mkdtempSync(join(tmpdir(), "asipar-ai-")), "worker.mjs");
writeFileSync(copy, readFileSync("api/animasipar-api-worker-system-v1.js"));
const worker = (await import(pathToFileURL(copy))).default;

const calls = [];
const statement = {
  sql: "",
  values: [],
  bind(...values) { this.values = values; return this; },
  async all() {
    calls.push({ sql: this.sql, values: this.values });
    if (this.sql.includes("FROM films f")) return { results: [{
      film_id: "film_nussa", title: "Nussa", release_year: 2018,
      year_or_period_note: "Serial 2018–2021", production_category: "serial",
      festival_or_path: "", legacy_creator_text: "Bony Wirasmono",
      legacy_studio_text: "The Little Giantz & Visinema Pictures",
      synopsis: "Serial animasi keluarga.", source_label: "Arsip publik",
      trailer_url: null, official_watch_url: null, source_url: "https://example.org/nussa"
    }] };
    if (this.sql.includes("FROM organizations o")) return { results: [{
      organization_id: "org_visinema", organization_name: "Visinema",
      organization_group: "studio", organization_type: "Studio",
      foundation_year: null, city_or_base: "Jakarta",
      official_website: "https://visinema.co", verification_status: "verified", notes: ""
    }] };
    if (this.sql.includes("FROM festival_events e")) return { results: [] };
    return { results: [] };
  },
  async first() {
    calls.push({ sql: this.sql, values: this.values });
    return { public_films: 240, organization_records: 45, event_records: 12 };
  },
  async run() { return {}; }
};
const env = {
  DB: { prepare(sql) { const item = Object.create(statement); item.sql = sql; item.values = []; return item; } },
  AI: { async run(model, input) {
    assert.equal(model, "@cf/google/gemma-4-26b-a4b-it");
    assert.ok(input.messages.some(message => String(message.content).includes("film_nussa")));
    return { response: "Nussa adalah serial animasi yang tercatat dalam arsip. [ID: film_nussa]" };
  } }
};
const request = () => new Request("https://api.test/api/v1/assistant/ask", {
  method: "POST",
  headers: { Origin: "https://animasipar.augies270.workers.dev", "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.10" },
  body: JSON.stringify({ question: "Ceritakan Nussa", history: [] })
});
const response = await worker.fetch(request(), env);
assert.equal(response.status, 200);
const payload = await response.json();
assert.equal(payload.ok, true);
assert.match(payload.answer, /Nussa/);
assert.ok(payload.sources.some(source => source.id === "film_nussa"));
assert.ok(calls.some(call => call.sql.includes("publication_status='published'") && call.sql.includes("verification_status='verified'")));
assert.ok(calls.some(call => call.sql.includes("CAST(COALESCE(f.release_year,'') AS TEXT)")), "year must be searchable");
assert.ok(calls.every(call => !/\b(?:INSERT|UPDATE|DELETE|DROP)\b/i.test(call.sql)), "assistant retrieval must stay read-only");

const noAi = await worker.fetch(request(), { DB: env.DB });
assert.equal(noAi.status, 503);
const invalid = await worker.fetch(new Request("https://api.test/api/v1/assistant/ask", {
  method: "POST", headers: { "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.11" },
  body: JSON.stringify({ question: "" })
}), env);
assert.equal(invalid.status, 400);

console.log("archive assistant API: passed");
