import assert from "node:assert/strict";
import "../website/admin-import.js";
const { AnimaImport } = globalThis;

const config = { title: "Data film", id: "film_id", required: ["title"], fields: [
  ["title", "Judul film", "text"], ["release_year", "Tahun rilis", "number"], ["trailer_url", "Trailer", "youtube"],
  ["verification_status", "Status verifikasi", "select"], ["publication_status", "Status publikasi", "select"] ] };
const checks = {
  titleOf: row => row.title,
  validate: ([, , type], raw) => type === "number" ? (Number.isFinite(Number(raw)) ? { value: Number(raw) } : { invalid: true })
    : type === "youtube" ? (String(raw).includes("youtu") ? { value: raw } : { invalid: true }) : { value: String(raw).trim() },
};
const existing = [
  { film_id: "a1", title: "Film 2 Fufu", release_year: 2025, trailer_url: "link-lama-bukan-youtube", verification_status: "verified", publication_status: "published" },
  { film_id: "b2", title: "Film 3 Fufu", release_year: 2025, verification_status: "needs_review", publication_status: "draft" },
];
const plan = rows => AnimaImport.planImport(rows.map((row, i) => ({ row, line: i + 2 })), existing, config, "films", checks);

assert.notEqual(AnimaImport.normalizedName("Film 2 Fufu"), AnimaImport.normalizedName("Film 3 Fufu"), "digits and letters must survive");

// Re-importing an export changes nothing, even when an old value would no longer validate.
assert.equal(plan([{ film_id: "a1", title: "Film 2 Fufu", release_year: "2025", trailer_url: "link-lama-bukan-youtube", verification_status: "verified", publication_status: "published" }])[0].state, "same");

const [update] = plan([{ film_id: "b2", title: "Film 3 Baru", publication_status: "published", verification_status: "verified" }]);
assert.equal(update.state, "update");
assert.deepEqual(update.patch, { title: "Film 3 Baru" }, "status is never changed by import");

const [create] = plan([{ film_id: "c3", title: "Film Baru", publication_status: "published" }]);
assert.deepEqual([create.state, create.patch.film_id, create.patch.publication_status, create.patch.verification_status], ["create", "c3", "draft", "needs_review"]);

assert.equal(plan([{ title: "Film 2 Fufu", release_year: "2025" }])[0].state, "same", "name match without an ID");
assert.equal(plan([{ film_id: "zz", title: "Film 2 Fufu" }])[0].state, "invalid", "new ID with an existing title is a likely duplicate");
assert.deepEqual(plan([{ film_id: "n1", title: "X" }, { film_id: "n1", title: "Y" }]).map(x => x.state), ["create", "invalid"]);
assert.match(plan([{ release_year: "2020" }])[0].detail, /Field wajib kosong: title/);
assert.match(plan([{ title: "Z", release_year: "dua ribu" }])[0].detail, /release_year/);

// Sheets are found by name, the header row may be lower, columns are matched by header.
const sheets = { PETUNJUK: [["ANIMASIPAR · EKSPOR"], ["Sheet", "FILM"]], Film: [["Arsip"], ["Tahun rilis", "Catatan lain", "ID", "Judul film"], [2020, "x", "d4", "Dé Badung"], ["", "", "", ""]] };
const found = AnimaImport.findSheet(Object.keys(sheets), "films", name => sheets[name], config);
assert.deepEqual([found.sheet, found.rows, found.ignored], ["Film", [{ row: { release_year: "2020", film_id: "d4", title: "Dé Badung" }, line: 3 }], ["Catatan lain"]]);
assert.throws(() => AnimaImport.findSheet(["Lain"], "films", () => [["a", "b"]], config), /Sheet di file: Lain/);
assert.equal(AnimaImport.cellText(new Date(2026, 11, 28, 23, 59, 48)), "2026-12-29");
console.log("admin import: passed");
