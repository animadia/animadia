// Identity claim reviews must be pending and cannot approve a second account for one archive identity.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const source = readFileSync("api/animasipar-api-worker-system-v1.js", "utf8");
const start = source.indexOf("async function v8ReviewIdentityClaim");
const end = source.indexOf("async function handleV8", start);
assert.ok(start >= 0 && end > start, "identity review helper must exist");
const review = new Function("crypto", source.slice(start, end) + "return v8ReviewIdentityClaim;")(globalThis.crypto);

function database({ claim = null, updateChanges = 1 } = {}) {
  const calls = [];
  const db = {
    prepare(sql) {
      const statement = {
        values: [],
        bind(...values) { this.values = values; return this; },
        async first() { calls.push({ type: "first", sql, values: this.values }); return claim; },
        async run() {
          calls.push({ type: "run", sql, values: this.values });
          return { meta: { changes: updateChanges } };
        },
      };
      return statement;
    },
    async batch(statements) {
      calls.push({ type: "batch", sql: statements.map(s => s.sql), values: statements.map(s => s.values) });
      return statements.map(() => ({ meta: { changes: 1 } }));
    },
  };
  return { db, calls };
}

const pending = { claim_id: "claim_1", entity_type: "person", entity_id: "person_1" };
let state = database({ claim: null });
let result = await review(state.db, "usr_1", "claim_missing", "verified", "");
assert.equal(result.ok, false);
assert.equal(result.status, 404);
assert.equal(state.calls.some(x => x.type === "run"), false);

state = database({ claim: pending, updateChanges: 0 });
result = await review(state.db, "usr_2", "claim_1", "verified", "");
assert.equal(result.ok, false);
assert.equal(result.status, 409);
assert.match(state.calls[1].sql, /NOT EXISTS/);
assert.equal(state.calls.some(x => x.type === "batch"), false);

state = database({ claim: pending });
result = await review(state.db, "usr_1", "claim_1", "verified", "Bukti cocok");
assert.equal(result.ok, true);
assert.equal(result.request_status, "approved");
assert.equal(state.calls[1].values[1], "claim_1");
assert.match(state.calls[1].sql, /request_status='pending' AND NOT EXISTS/);
assert.equal(state.calls[2].type, "batch");
assert.equal(state.calls[2].sql.length, 3);

state = database({ claim: pending });
result = await review(state.db, "usr_1", "claim_1", "rejected", "Bukti tidak cocok");
assert.equal(result.ok, true);
assert.equal(result.request_status, "rejected");
assert.equal(state.calls[1].values[0], "rejected");
assert.equal(state.calls[2].type, "run");
console.log("identity claim review: 4 scenarios passed");
