/* Logika impor Excel/CSV Admin AnimaSipar. Murni (tanpa DOM) agar bisa dites. */
(function (root) {
  "use strict";

  // Nama sheet yang dikenali per modul (dibandingkan tanpa peduli huruf besar/spasi).
  const SHEET_NAMES = {
    films: ["film", "films"],
    organizations: ["organisasi", "organizations"],
    events: ["festival acara", "festival events", "events"],
    documents: ["dokumentasi", "documents", "documentation entries"],
    videos: ["video film", "videos", "film video embeds"],
    "external-ratings": ["rating eksternal", "external film ratings"],
    ips: ["ip registry", "ip data", "ip records", "arsip ip", "intellectual property"]
  };
  // Status tidak pernah diubah oleh impor; hanya lewat alur review di Admin.
  const PROTECTED = ["verification_status", "publication_status", "rights_status", "media_rights_status", "approval_status", "license_status"];

  const EMPTY = ["", "—", "-", "n/a", "na"];
  function cleanCell(value) {
    const text = String(value ?? "").trim();
    return EMPTY.includes(text.toLowerCase()) ? "" : text;
  }
  function normalizedName(value) {
    return String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("id-ID").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }
  function cellText(value) {
    if (value instanceof Date && !isNaN(value)) {
      // SheetJS memberi tanggal dekat tengah malam lokal; geser 12 jam lalu ambil tanggalnya.
      const d = new Date(value.getTime() + 12 * 3600 * 1000);
      return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
    }
    return value === null || value === undefined ? "" : String(value).trim();
  }

  // Judul kolom boleh berupa nama field (release_year) atau label form ("Tahun rilis").
  function headerMap(headers, config) {
    const lookup = new Map();
    for (const [field, label] of config.fields) {
      lookup.set(normalizedName(field), field);
      lookup.set(normalizedName(label), field);
    }
    lookup.set(normalizedName(config.id), config.id);
    lookup.set("id", config.id);
    return headers.map(header => lookup.get(normalizedName(header)) || null);
  }

  // Baris judul boleh bukan baris pertama (mis. ada judul dokumen di atasnya).
  function readTable(matrix, config) {
    const nameFields = [config.id, "title", "ip_name", "ip_slug", "organization_name", "event_name", "film_id"];
    for (let r = 0; r < Math.min(matrix.length, 10); r++) {
      const fields = headerMap((matrix[r] || []).map(cellText), config);
      if (fields.filter(Boolean).length < 2 || !fields.some(f => nameFields.includes(f))) continue;
      const rows = [];
      for (let i = r + 1; i < matrix.length; i++) {
        const row = {};
        let filled = false;
        fields.forEach((field, c) => {
          if (!field) return;
          const text = cellText(matrix[i]?.[c]);
          row[field] = text;
          if (text) filled = true;
        });
        if (filled) rows.push({ row, line: i + 1 });
      }
      return { rows, ignored: matrix[r].map(cellText).filter((h, c) => h && !fields[c]) };
    }
    return null;
  }

  function findSheet(sheetNames, kind, matrixOf, config) {
    const wanted = SHEET_NAMES[kind] || [];
    const named = sheetNames.find(name => wanted.includes(normalizedName(name)));
    for (const name of named ? [named] : sheetNames) {
      const table = readTable(matrixOf(name), config);
      if (table) return { sheet: name, ...table };
    }
    throw new Error("Tidak ada sheet dengan kolom " + config.title + " yang dikenali. Sheet di file: " + sheetNames.join(", ") + ".");
  }

  // Dari data Admin gabung: ID yang sudah digabung dan nama lain, masing-masing menunjuk ke ID utama.
  function movedOrganizations(data) {
    const active = new Map((data.organizations || []).filter(org => !org.archived_at).map(org => [org.organization_id, org]));
    const ids = new Map(), names = new Map();
    for (const merge of data.merges || []) {
      if (!merge.undone_at && active.has(merge.kept_id)) ids.set(merge.merged_id, active.get(merge.kept_id));
    }
    const official = new Set([...active.values()].map(org => normalizedName(org.organization_name)));
    for (const alias of data.aliases || []) {
      const key = normalizedName(alias.alias_name);
      if (!official.has(key) && active.has(alias.organization_id)) names.set(key, active.get(alias.organization_id));
    }
    return { ids, names };
  }

  /* items: [{row, sheet, line, conflict?}], existing: baris dari API.
     checks: {validate(meta, raw) -> {skip|invalid|clear|value}, titleOf(row), moved?} */
  function planImport(items, existing, config, kind, checks) {
    const byId = new Map(), byName = new Map();
    for (const row of existing) {
      const id = String(row[config.id] || row.id || "");
      if (id) byId.set(id, row);
      if (kind === "organizations" && checks.moved?.ids.has(id)) continue; // sudah digabung: jangan cocokkan lewat nama
      const name = normalizedName(checks.titleOf(row));
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push(row);
    }
    const seenIds = new Map(), seenNames = new Map();

    const merged = kind === "organizations" ? checks.moved : null;

    return items.map((item, index) => {
      let row = item.row;
      const line = item.line || index + 2;
      // Rujukan ke organisasi yang sudah digabung (pemilik IP, studio film) dipindah ke ID utama.
      for (const ref of ["studio_organization_id", "owner_organization_id"]) {
        const target = checks.moved?.ids.get(cleanCell(row[ref]));
        if (target) row = { ...row, [ref]: target.organization_id };
      }
      const id = cleanCell(row[config.id]);
      const name = cleanCell(row.title || row.ip_name || row.organization_name || row.event_name);
      const title = name || "Baris " + line;
      const where = (item.sheet ? item.sheet + " · " : "") + "baris " + line + " · ";
      const fail = detail => ({ index, line, title, id: id || "-", state: "invalid", detail: where + detail });
      if (item.conflict) return fail(item.conflict);

      // Duplikat di dalam file
      const nameKey = normalizedName(name) + "|" + cleanCell(row.release_year || row.first_release_year) + "|" + cleanCell(row.organization_group || row.ip_type);
      const seen = id ? seenIds : (name ? seenNames : null);
      const seenKey = id || nameKey;
      if (seen && !["documents", "videos", "external-ratings"].includes(kind)) {
        if (seen.has(seenKey)) return fail("Duplikat di dalam file (sama dengan baris " + seen.get(seenKey) + ").");
        seen.set(seenKey, line);
      }

      const moved = merged && (merged.ids.get(id) || (!id && merged.names.get(normalizedName(name))));
      if (moved) return fail("Sudah digabung ke " + moved.organization_name + " (" + moved.organization_id + "). Pakai ID itu di file.");

      let match = id ? byId.get(id) : null;
      if (!match && name) {
        let same = byName.get(normalizedName(name)) || [];
        const year = cleanCell(row.release_year);
        if (year) same = same.filter(x => !x.release_year || String(x.release_year) === year);
        if (id && same.length) return fail("ID " + id + " belum ada, tetapi judul/nama sama dengan ID " + String(same[0][config.id] || same[0].id) + ". Kemungkinan duplikat.");
        if (same.length > 1) return fail("Nama cocok dengan " + same.length + " entri. Isi kolom ID yang tepat.");
        match = same[0] || null;
      }

      const patch = {}, changed = [], invalid = [], held = [];
      for (const meta of config.fields) {
        const [field, , type] = meta;
        if (type === "file" || !(field in row)) continue;
        if (match && match.source_url && (field === "source_url" || field === "source_title")) continue;
        const raw = cleanCell(row[field]);
        if (!raw) continue;
        const old = String(match?.[field] ?? "");
        if (match && raw === old.trim()) continue; // nilai tidak berubah: tidak perlu divalidasi ulang
        if (match && PROTECTED.includes(field)) { held.push(field); continue; }
        if (!match && PROTECTED.includes(field)) continue;
        const parsed = checks.validate(meta, row[field]);
        if (parsed.skip) continue;
        if (parsed.invalid) { invalid.push(field + " (\"" + raw.slice(0, 60) + "\")"); continue; }
        if (parsed.value === null) {
          if (match && old) { patch[field] = null; changed.push(field + " (dikosongkan)"); }
        } else if (!match || String(parsed.value) !== old) {
          patch[field] = parsed.value;
          changed.push(field);
        }
      }
      if (invalid.length) return fail("Nilai tidak valid: " + invalid.join(", "));
      const note = held.length ? " Status tidak diubah oleh impor: " + held.join(", ") + "." : "";

      if (match) {
        const matchedId = String(match[config.id] || match.id);
        const base = { index, line, title, id: matchedId };
        if (!changed.length) return { ...base, state: "same", detail: where + "Tidak ada perubahan." + note };
        return { ...base, state: "update", detail: where + changed.join(", ") + note, patch };
      }
      for (const field of config.required) {
        if (!(patch[field] ?? cleanCell(row[field]))) return fail("Field wajib kosong: " + field);
      }
      if (kind === "films") { patch.verification_status = "needs_review"; patch.publication_status = "draft"; }
      if (kind === "ips") { patch.verification_status = "needs_review"; patch.publication_status = "draft"; }
      if (kind === "organizations") patch.verification_status = "needs_review";
      if (kind === "events") { patch.status = patch.status || "needs_review"; patch.verification_status = "needs_review"; }
      if (kind === "documents") { patch.publication_status = "draft"; patch.verification_status = "needs_review"; patch.rights_status = "unknown"; }
      if (kind === "videos") { patch.verification_status = "needs_review"; patch.rights_status = "unknown"; }
      if (id) patch[config.id] = id;
      return { index, line, title, id: id || "(dibuat otomatis)", state: "create", detail: where + "Baris baru: " + changed.join(", "), patch };
    });
  }

  root.AnimaImport = { cleanCell, normalizedName, cellText, readTable, findSheet, movedOrganizations, planImport, PROTECTED };
})(typeof window !== "undefined" ? window : globalThis);
