/* Nama lama/nama lain organisasi diarahkan ke satu nama resmi. Murni (tanpa DOM) agar bisa dites. */
(function (root) {
  "use strict";
  const lower = value => String(value ?? "").trim().toLocaleLowerCase("id");
  const key = value => String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("id-ID").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const LISTS = [
    { list: "studios", group: "studio", name: "Nama Studio", city: "Kota / Basis", note: "Judul / Catatan", type: "Studio" },
    { list: "campuses", group: "education", name: "Nama", city: "Kota", note: "Catatan", type: "Kampus" },
    { list: "communities", group: "community", name: "Nama", city: "Akun / Basis", note: "Catatan", type: "Komunitas" }
  ];
  const SHARED = ["logoUrl", "logoAltText", "logoSourceUrl", "social", "profileSlug"];

  // Dipanggil sebelum data organisasi server digabung. Mengembalikan entri bawaan yang memakai nama lama.
  function prepare(db, aliases) {
    const map = new Map((aliases || []).filter(a => a.alias_name && a.organization_name).map(a => [key(a.alias_name), a]));
    const moved = [];
    db.aliasTargets = new Set([...map.values()].map(a => lower(a.organization_name)));
    db.aliasMap = map;
    if (!map.size) return moved;
    for (const film of db.films || []) {
      const alias = map.get(key(film.studio));
      if (!alias || film.studio === alias.organization_name) continue;
      film.studioOriginal = film.studio; // tetap bisa dicari dengan nama lama
      film.studio = alias.organization_name;
      film.studioOrganizationId = alias.organization_id;
      film.studioProfileSlug = "";
    }
    for (const spec of LISTS) {
      db[spec.list] = (db[spec.list] || []).filter(item => {
        const alias = map.get(key(item[spec.name]));
        if (!alias || item[spec.name] === alias.organization_name) return true;
        moved.push({ item, from: spec, alias });
        return false;
      });
    }
    return moved;
  }

  // Dipanggil setelah data server digabung: lengkapi entri resmi dengan isi entri lama.
  function finish(db, moved, suppressed) {
    for (const { item, from, alias } of moved) {
      const name = alias.organization_name;
      if (suppressed && suppressed.has(lower(name))) continue;
      let spec = null, target = null;
      for (const candidate of [...LISTS].sort((a, b) => (b.group === alias.organization_group) - (a.group === alias.organization_group))) {
        target = (db[candidate.list] || []).find(x => String(x.organizationId || "") === alias.organization_id || key(x[candidate.name]) === key(name));
        if (target) { spec = candidate; break; }
      }
      if (!target) {
        spec = LISTS.find(s => s.group === alias.organization_group) || from;
        target = { No: "", [spec.name]: name, Jenis: (spec === from && item.Jenis) || spec.type, [spec.city]: "", [spec.note]: "" };
        (db[spec.list] = db[spec.list] || []).push(target);
      }
      target.organizationId = alias.organization_id;
      for (const field of SHARED) if (!target[field] && item[field]) target[field] = item[field];
      const city = item[from.city];
      if (/^@/.test(city || "")) target.social = target.social || city; // komunitas menyimpan akun di kolom kota
      else if (!target[spec.city] && city) target[spec.city] = city;
      if (!target[spec.note] && item[from.note]) target[spec.note] = item[from.note];
    }
  }

  // Arsip IP dimuat terpisah; pemilik yang masih memakai nama lama diarahkan ke nama resmi.
  function applyIps(db, records) {
    for (const record of records) {
      const alias = db?.aliasMap?.get(key(record.owner_organization_name));
      if (!alias || (record.owner_organization_id && record.owner_organization_id !== alias.organization_id)) continue;
      record.owner_organization_name = alias.organization_name;
      record.owner_organization_id = alias.organization_id;
    }
    return records;
  }

  root.AnimaAliases = { key, prepare, finish, applyIps };
})(typeof window !== "undefined" ? window : globalThis);
