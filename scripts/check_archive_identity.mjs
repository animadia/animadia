// Runs v8ArchiveIdentity from the Worker source against an in-memory stand-in for D1.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const source = readFileSync("api/animasipar-api-worker-system-v1.js", "utf8");
const start = source.indexOf("async function v8ArchiveIdentity");
const end = source.indexOf("async function v8PublicAccount");
const resolve = new Function(source.slice(start, end) + "return v8ArchiveIdentity;")();

const fakeDb = (tables, broken) => ({
  prepare(sql) {
    const table = /(?:table_info\(|FROM )(\w+)/.exec(sql)[1];
    const column = table === "people" ? "full_name" : "name";
    const id = table === "people" ? "person_id" : "organization_id";
    const statement = {
      bind(value) { this.value = value; return this; },
      async all() {
        if (table === broken) throw new Error("lookup failed");
        if (sql.startsWith("PRAGMA")) return { results: [{ name: id }, { name: column }] };
        const wanted = this.value.trim().toLowerCase();
        return { results: (tables[table] || []).filter(([, n]) => n.trim().toLowerCase() === wanted)
          .slice(0, 2).map(([entity_id, entity_name]) => ({ entity_id, entity_name })) };
      },
    };
    return statement;
  },
});

const match = (tables, name, broken) => resolve(fakeDb(tables, broken), name);
assert.equal((await match({ people: [["p1", "Sari"]] }, " sari ")).entity_id, "p1");
assert.equal((await match({ organizations: [["o1", "Studio Kita"]] }, "Studio Kita")).entity_type, "organization");
assert.equal(await match({ people: [["p1", "Sari"], ["p2", "SARI"]] }, "Sari"), null);
assert.equal(await match({ people: [["p1", "Kita"]], organizations: [["o1", "Kita"]] }, "Kita"), null);
assert.equal(await match({}, "Tidak Ada"), null);
assert.equal(await match({ people: [["p1", "Sari"]] }, "Sari", "organizations"), null);
console.log("archive identity: 6 cases passed");
