// Admin permission decisions must claim a pending request and grant its ACL atomically.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const source = readFileSync("api/animasipar-api-worker-system-v1.js", "utf8");
const start = source.indexOf("async function v8ReviewPermissionRequest");
const end = source.indexOf("async function handleV8", start);
assert.ok(start >= 0 && end > start, "permission review helper must exist");
const review = new Function(source.slice(start, end) + "return v8ReviewPermissionRequest;")();

function database({ changes = 1 } = {}) {
  const calls = [];
  const db = {
    prepare(sql) {
      const statement = {
        sql,
        values: [],
        bind(...values) { this.values = values; return this; },
        async run() {
          calls.push({ type: "run", sql: this.sql, values: this.values });
          return { meta: { changes } };
        },
      };
      return statement;
    },
    async batch(statements) {
      calls.push({
        type: "batch",
        statements: statements.map(statement => ({ sql: statement.sql, values: statement.values })),
      });
      return statements.map((_, index) => ({ meta: { changes: index === 0 ? changes : 1 } }));
    },
  };
  return { db, calls };
}

let state = database();
let result = await review(state.db, "req_1", "approved", "Bukti sesuai");
assert.equal(result.ok, true);
assert.equal(result.request_status, "approved");
assert.equal(state.calls.length, 1);
assert.equal(state.calls[0].type, "batch");
assert.equal(state.calls[0].statements.length, 3);
assert.match(state.calls[0].statements[0].sql, /request_status='pending'/);
assert.match(state.calls[0].statements[1].sql, /request_status='approved'/);
assert.match(state.calls[0].statements[2].sql, /INSERT INTO v8_content_edit_permissions[\s\S]*SELECT[\s\S]*request_status='approved'/);
assert.deepEqual(state.calls[0].statements.map(item => item.values), [["Bukti sesuai", "req_1"], ["req_1", "req_1", "req_1", "req_1", "req_1"], ["req_1"]]);

state = database({ changes: 0 });
result = await review(state.db, "req_1", "approved", "");
assert.equal(result.ok, false);
assert.equal(result.status, 404);
assert.equal(state.calls[0].type, "batch");

state = database();
result = await review(state.db, "req_1", "rejected", "Tidak cocok");
assert.equal(result.ok, true);
assert.equal(result.request_status, "rejected");
assert.equal(state.calls[0].type, "run");
assert.match(state.calls[0].sql, /request_status='pending'/);
assert.equal(state.calls[0].values[0], "rejected");

state = database({ changes: 0 });
result = await review(state.db, "req_1", "needs_information", "");
assert.equal(result.ok, false);
assert.equal(result.status, 404);

state = database();
result = await review(state.db, "req_1", "owner", "");
assert.equal(result.ok, false);
assert.equal(result.status, 400);
assert.equal(state.calls.length, 0);

console.log("Admin permission review: 5 scenarios passed");
