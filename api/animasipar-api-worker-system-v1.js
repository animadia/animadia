const SITE_ORIGIN = "https://animasipar.augies270.workers.dev";
const API_ORIGIN = "https://animasipar-api.augies270.workers.dev";

const TABLES = {
  films: {
    table: "films", id: "film_id", entity: "film", assetColumn: "poster_asset_id", assetRole: "poster",
    assetUrl: "poster_url", assetAlt: "poster_alt_text",
    required: ["title"],
    fields: ["legacy_no","title","release_year","year_or_period_note","synopsis","production_category","festival_or_path","legacy_creator_text","legacy_studio_text","trailer_url","official_watch_url","poster_asset_id","source_label","verification_status","publication_status"]
  },
  organizations: {
    table: "organizations", id: "organization_id", entity: "organization", assetColumn: "logo_asset_id", assetRole: "logo",
    assetUrl: "logo_url", assetAlt: "logo_alt_text",
    required: ["organization_name","organization_group","organization_type"],
    fields: ["organization_name","organization_group","organization_type","foundation_year","address","city_or_base","official_website","logo_asset_id","verification_status","notes","source_record_no"]
  },
  events: {
    table: "festival_events", id: "event_id", entity: "event", assetColumn: "poster_asset_id", assetRole: "poster",
    assetUrl: "poster_url", assetAlt: "poster_alt_text",
    required: ["event_name"],
    fields: ["event_name","event_type","start_date","end_date","status","venue_or_address","city_or_region","organizer_name_legacy","poster_asset_id","ticket_status","official_url","source_notes","verification_status"]
  }
};

function corsHeaders(origin) {
  const h = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff"
  });
  if (origin === SITE_ORIGIN) {
    h.set("Access-Control-Allow-Origin", origin);
    h.set("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,OPTIONS");
    h.set("Access-Control-Allow-Headers", "Content-Type,Authorization");
    h.set("Access-Control-Max-Age", "86400");
  }
  return h;
}

function json(data, status = 200, origin = "", extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders(origin)
  });
}

function authorized(request, env) {
  const expected = String(env.ADMIN_API_KEY || "");
  const got = String(request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!expected || expected.length < 32 || got.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

function validHttps(value) {
  try {
    const u = new URL(String(value || ""));
    return u.protocol === "https:" && u.hostname.length > 0 && String(value).length <= 2048;
  } catch { return false; }
}

function cleanBody(obj, allowed) {
  const out = {};
  for (const field of allowed) {
    if (Object.prototype.hasOwnProperty.call(obj, field)) {
      let value = obj[field];
      if (value === "__CLEAR__") value = null;
      if (typeof value === "string") value = value.trim();
      out[field] = value === "" ? null : value;
    }
  }
  return out;
}

function safeId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{3,100}$/.test(value);
}

function validateRecord(kind, data, origin) {
  if (kind === "organizations" && data.organization_group && !["studio","education","community"].includes(data.organization_group)) {
    return "organization_group harus studio, education, atau community.";
  }
  if (kind === "events" && data.status && !["upcoming","ongoing","completed","cancelled","needs_review"].includes(data.status)) {
    return "Status acara tidak valid.";
  }
  if (kind === "events" && data.ticket_status && !["free","paid","unknown"].includes(data.ticket_status)) {
    return "Status tiket tidak valid.";
  }
  if (kind === "films" && data.publication_status && !["draft","published","archived"].includes(data.publication_status)) {
    return "Status publikasi film tidak valid.";
  }
  if (data.verification_status && !["verified","unverified","needs_review","rejected"].includes(data.verification_status)) {
    return "Status verifikasi tidak valid.";
  }
  return null;
}

async function ensureSiteEdits(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS site_edits (
    site_key TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
}

async function readSiteEdits(db) {
  await ensureSiteEdits(db);
  const row = await db.prepare("SELECT payload_json, updated_at FROM site_edits WHERE site_key='main'").first();
  if (!row) return { edits: [], updated_at: null };
  try { return { edits: JSON.parse(row.payload_json || "[]"), updated_at: row.updated_at }; }
  catch { return { edits: [], updated_at: row.updated_at, warning: "Stored site edit payload was invalid." }; }
}

async function addExternalMedia(db, kind, entityId, url, altText) {
  const cfg = TABLES[kind];
  if (!cfg) throw new Error("Jenis media tidak dikenal.");
  if (url === "__CLEAR__" || url === null) {
    const current = await db.prepare(`SELECT ${cfg.assetColumn} AS asset_id FROM ${cfg.table} WHERE ${cfg.id}=?`).bind(entityId).first();
    if (current?.asset_id) {
      await db.prepare("UPDATE media_assets SET archived_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE asset_id=?").bind(current.asset_id).run();
    }
    await db.prepare(`UPDATE ${cfg.table} SET ${cfg.assetColumn}=NULL,updated_at=CURRENT_TIMESTAMP WHERE ${cfg.id}=?`).bind(entityId).run();
    return null;
  }
  if (url === undefined || url === "") return null;
  if (!validHttps(url)) throw new Error("URL gambar harus HTTPS yang valid.");
  const current = await db.prepare(`SELECT ${cfg.assetColumn} AS asset_id FROM ${cfg.table} WHERE ${cfg.id}=?`).bind(entityId).first();
  if (current?.asset_id) {
    const prior = await db.prepare("SELECT public_url,alt_text FROM media_assets WHERE asset_id=? AND archived_at IS NULL").bind(current.asset_id).first();
    if (prior?.public_url === url) {
      await db.prepare("UPDATE media_assets SET alt_text=?,updated_at=CURRENT_TIMESTAMP WHERE asset_id=?").bind(String(altText || "").slice(0,500),current.asset_id).run();
      return current.asset_id;
    }
    await db.prepare("UPDATE media_assets SET archived_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE asset_id=?").bind(current.asset_id).run();
  }
  const assetId = "asset_" + crypto.randomUUID().replace(/-/g, "");
  const objectKey = "external:" + assetId;
  await db.prepare(`INSERT INTO media_assets
    (asset_id,entity_type,entity_id,asset_role,storage_key,public_url,alt_text,source_url,license_status,approval_status,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?, 'unknown','pending',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`)
    .bind(assetId, cfg.entity, entityId, cfg.assetRole, objectKey, url, String(altText || "").slice(0,500), url).run();
  await db.prepare(`UPDATE ${cfg.table} SET ${cfg.assetColumn}=?,updated_at=CURRENT_TIMESTAMP WHERE ${cfg.id}=?`).bind(assetId, entityId).run();
  return assetId;
}

async function addSource(db, kind, entityId, sourceUrl, sourceTitle) {
  if (sourceUrl === "__CLEAR__" || sourceUrl === null) {
    const entityType = TABLES[kind].entity;
    const latest = await db.prepare("SELECT source_id,source_url,notes FROM sources WHERE entity_type=? AND entity_id=? ORDER BY created_at DESC LIMIT 1").bind(entityType,entityId).first();
    if (latest?.source_id) {
      const note = [latest.notes || "", latest.source_url ? "URL sumber sebelumnya: " + latest.source_url : "", "URL sumber dikosongkan melalui Admin AnimaSipar."].filter(Boolean).join("\n");
      await db.prepare("UPDATE sources SET source_url=NULL,notes=? WHERE source_id=?").bind(note.slice(0,4000),latest.source_id).run();
    }
    return;
  }
  if (sourceUrl === "") return;
  if (!validHttps(sourceUrl)) throw new Error("URL sumber harus HTTPS yang valid.");
  const entityType = TABLES[kind].entity;
  const existing = await db.prepare("SELECT source_id FROM sources WHERE entity_type=? AND entity_id=? AND source_url=? LIMIT 1")
    .bind(entityType, entityId, sourceUrl).first();
  if (existing) {
    if (sourceTitle) await db.prepare("UPDATE sources SET source_title=? WHERE source_id=?").bind(String(sourceTitle).slice(0,500), existing.source_id).run();
    return existing.source_id;
  }
  const sourceId = "src_" + crypto.randomUUID().replace(/-/g, "");
  await db.prepare(`INSERT INTO sources
    (source_id,entity_type,entity_id,source_title,source_url,checked_at,verification_status,notes,created_at)
    VALUES (?,?,?,?,?,NULL,'needs_review','Ditambahkan melalui Admin AnimaSipar.',CURRENT_TIMESTAMP)`)
    .bind(sourceId, entityType, entityId, String(sourceTitle || "Sumber arsip").slice(0,500), sourceUrl).run();
  return sourceId;
}

async function listAdminRows(db, kind) {
  const cfg = TABLES[kind];
  if (kind === "films") {
    return db.prepare(`SELECT f.*,
      (SELECT public_url FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL LIMIT 1) AS poster_url,
      (SELECT alt_text FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL LIMIT 1) AS poster_alt_text,
      (SELECT source_url FROM sources s WHERE s.entity_type='film' AND s.entity_id=f.film_id ORDER BY s.created_at DESC LIMIT 1) AS source_url,
      (SELECT source_title FROM sources s WHERE s.entity_type='film' AND s.entity_id=f.film_id ORDER BY s.created_at DESC LIMIT 1) AS source_title
      FROM films f ORDER BY f.updated_at DESC LIMIT 3000`).all();
  }
  if (kind === "organizations") {
    return db.prepare(`SELECT o.*,
      (SELECT public_url FROM media_assets m WHERE m.asset_id=o.logo_asset_id AND m.archived_at IS NULL LIMIT 1) AS logo_url,
      (SELECT alt_text FROM media_assets m WHERE m.asset_id=o.logo_asset_id AND m.archived_at IS NULL LIMIT 1) AS logo_alt_text,
      (SELECT source_url FROM sources s WHERE s.entity_type='organization' AND s.entity_id=o.organization_id ORDER BY s.created_at DESC LIMIT 1) AS source_url,
      (SELECT source_title FROM sources s WHERE s.entity_type='organization' AND s.entity_id=o.organization_id ORDER BY s.created_at DESC LIMIT 1) AS source_title
      FROM organizations o ORDER BY o.updated_at DESC LIMIT 3000`).all();
  }
  return db.prepare(`SELECT e.*,
    (SELECT public_url FROM media_assets m WHERE m.asset_id=e.poster_asset_id AND m.archived_at IS NULL LIMIT 1) AS poster_url,
    (SELECT alt_text FROM media_assets m WHERE m.asset_id=e.poster_asset_id AND m.archived_at IS NULL LIMIT 1) AS poster_alt_text,
    (SELECT source_url FROM sources s WHERE s.entity_type='event' AND s.entity_id=e.event_id ORDER BY s.created_at DESC LIMIT 1) AS source_url,
    (SELECT source_title FROM sources s WHERE s.entity_type='event' AND s.entity_id=e.event_id ORDER BY s.created_at DESC LIMIT 1) AS source_title
    FROM festival_events e ORDER BY e.updated_at DESC LIMIT 3000`).all();
}

async function saveMetadata(db, kind, id, body) {
  const cfg = TABLES[kind];
  if (kind === "films") await saveV7Film(db, id, body);
  if (Object.prototype.hasOwnProperty.call(body, cfg.assetUrl)) {
    await addExternalMedia(db, kind, id, body[cfg.assetUrl], body[cfg.assetAlt]);
  }
  if (Object.prototype.hasOwnProperty.call(body, "source_url")) {
    await addSource(db, kind, id, body.source_url, body.source_title);
  }
}

async function uploadMedia(request, env, db, origin) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401, origin);
  const bucket = env.MEDIA;
  if (!bucket) return json({ error: "Upload file belum aktif. Tambahkan bucket R2 binding bernama MEDIA pada Worker AnimaSipar API. Untuk sementara, gunakan kolom URL gambar HTTPS." }, 501, origin);
  const form = await request.formData();
  const file = form.get("file");
  if (!file || typeof file.arrayBuffer !== "function") return json({ error: "File gambar tidak ditemukan." }, 400, origin);
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type || "")) return json({ error: "Format gambar harus PNG, JPG, WEBP, atau GIF." }, 400, origin);
  if (file.size > 10 * 1024 * 1024) return json({ error: "Ukuran maksimal gambar 10 MB." }, 400, origin);

  const entityType = String(form.get("entity_type") || "");
  const entityId = String(form.get("entity_id") || "");
  const role = String(form.get("asset_role") || "");
  const entityToKind = { film: "films", organization: "organizations", event: "events" };
  const kind = entityToKind[entityType];
  if ((entityType || entityId || role) && (!kind || !safeId(entityId) || !["poster","logo"].includes(role))) {
    return json({ error: "Referensi media tidak valid." }, 400, origin);
  }
  if (kind && TABLES[kind].assetRole !== role) return json({ error: "Peran gambar tidak cocok dengan jenis data." }, 400, origin);
  if (kind) {
    const found = await db.prepare(`SELECT ${TABLES[kind].id} FROM ${TABLES[kind].table} WHERE ${TABLES[kind].id}=?`).bind(entityId).first();
    if (!found) return json({ error: "Simpan data utama terlebih dahulu sebelum mengunggah gambar." }, 404, origin);
  }

  const ext = ({ "image/png":"png", "image/jpeg":"jpg", "image/webp":"webp", "image/gif":"gif" })[file.type];
  const objectKey = "animasipar-media/" + crypto.randomUUID() + "." + ext;
  await bucket.put(objectKey, await file.arrayBuffer(), { httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" } });
  const publicUrl = API_ORIGIN + "/media/" + objectKey;
  let assetId = null;
  if (kind) {
    const prior = await db.prepare(`SELECT ${TABLES[kind].assetColumn} AS asset_id FROM ${TABLES[kind].table} WHERE ${TABLES[kind].id}=?`).bind(entityId).first();
    if (prior?.asset_id) {
      await db.prepare("UPDATE media_assets SET archived_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE asset_id=?").bind(prior.asset_id).run();
    }
    assetId = "asset_" + crypto.randomUUID().replace(/-/g, "");
    await db.prepare(`INSERT INTO media_assets
      (asset_id,entity_type,entity_id,asset_role,storage_key,public_url,mime_type,file_size_bytes,alt_text,source_url,license_status,approval_status,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,NULL,'unknown','pending',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`)
      .bind(assetId, entityType, entityId, role, objectKey, publicUrl, file.type, file.size, String(form.get("alt_text") || "").slice(0,500)).run();
    await db.prepare(`UPDATE ${TABLES[kind].table} SET ${TABLES[kind].assetColumn}=?,updated_at=CURRENT_TIMESTAMP WHERE ${TABLES[kind].id}=?`).bind(assetId, entityId).run();
  }
  return json({ ok: true, asset_id: assetId, key: objectKey, url: publicUrl }, 201, origin);
}

async function handleAdmin(request, env, db, url, origin) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401, origin);

  if (url.pathname === "/api/v1/admin/check" && request.method === "GET") {
    return json({ ok: true, message: "Admin API terhubung. Versi AnimaSipar - Sistem v1." }, 200, origin);
  }

  if (url.pathname === "/api/v1/admin/media" && request.method === "POST") {
    return uploadMedia(request, env, db, origin);
  }

  if (url.pathname === "/api/v1/admin/site-edits") {
    if (request.method === "GET") return json({ ok: true, ...(await readSiteEdits(db)) }, 200, origin);
    if (request.method === "PUT") {
      const body = await request.json().catch(() => null);
      if (!body || !Array.isArray(body.edits)) return json({ error: "Body harus berisi array edits." }, 400, origin);
      if (body.edits.length > 2000) return json({ error: "Maksimal 2000 perubahan visual." }, 400, origin);
      const allowedStyles = new Set(["width","height","fontSize","color","backgroundColor","borderRadius","objectFit","objectPosition","backgroundPosition","backgroundSize","textAlign","zIndex","moveX","moveY","padding","margin","display","backgroundImage"]);
      const safe = [];
      for (const raw of body.edits) {
        if (!raw || typeof raw.key !== "string" || raw.key.length > 1800 || typeof raw.page !== "string") continue;
        const p = { key: raw.key, page: raw.page.slice(0,80) };
        if (typeof raw.text === "string") p.text = raw.text.slice(0,12000);
        if (typeof raw.mediaKey === "string" && /^[a-z0-9:_-]{1,240}$/i.test(raw.mediaKey)) p.mediaKey = raw.mediaKey;
        if (raw.image && typeof raw.image === "object") {
          const src = String(raw.image.src || "");
          if (validHttps(src)) p.image = { src, alt: String(raw.image.alt || "").slice(0,500), title: String(raw.image.title || "").slice(0,500), background: raw.image.background === true };
        }
        if (raw.link && typeof raw.link === "object") {
          const href = String(raw.link.href || "");
          if (validHttps(href)) p.link = { href, target: raw.link.target === "_self" ? "_self" : "_blank" };
        }
        if (raw.styles && typeof raw.styles === "object") {
          p.styles = {};
          for (const [k,v] of Object.entries(raw.styles)) {
            if (!allowedStyles.has(k) || !(typeof v === "string" || typeof v === "number")) continue;
            const value = String(v).slice(0,120);
            if (k === "backgroundImage" && value && !/^url\(["']?https:\/\//i.test(value)) continue;
            p.styles[k] = value;
          }
        }
        if (typeof raw.hidden === "boolean") p.hidden = raw.hidden;
        if (Array.isArray(raw.insertAfter)) {
          p.insertAfter = raw.insertAfter.slice(0,20).filter(x => x && x.type === "image" && validHttps(x.src)).map(x => ({
            id: String(x.id || crypto.randomUUID()).slice(0,90), type: "image", src: String(x.src),
            alt: String(x.alt || "").slice(0,500), title: String(x.title || "").slice(0,500),
            width: String(x.width || "").slice(0,30), borderRadius: String(x.borderRadius || "").slice(0,30)
          }));
        }
        safe.push(p);
      }
      await ensureSiteEdits(db);
      await db.prepare("INSERT INTO site_edits(site_key,payload_json,updated_at) VALUES('main',?,CURRENT_TIMESTAMP) ON CONFLICT(site_key) DO UPDATE SET payload_json=excluded.payload_json,updated_at=CURRENT_TIMESTAMP")
        .bind(JSON.stringify(safe)).run();
      return json({ ok: true, saved: safe.length, message: "Perubahan visual berhasil diterbitkan." }, 200, origin);
    }
    return json({ error: "Method not allowed" }, 405, origin);
  }

  const m = url.pathname.match(/^\/api\/v1\/admin\/(films|organizations|events)(?:\/([^/]+)(\/archive)?)?$/);
  if (!m) return json({ error: "Endpoint admin tidak ditemukan." }, 404, origin);
  const kind = m[1], id = m[2] ? decodeURIComponent(m[2]) : null, archive = !!m[3], cfg = TABLES[kind];

  if (request.method === "GET" && !id) {
    const data = await listAdminRows(db, kind);
    return json({ ok: true, count: data.results.length, results: data.results }, 200, origin);
  }

  if (request.method === "POST" && !id) {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return json({ error: "JSON body tidak valid." }, 400, origin);
    const data = cleanBody(body, cfg.fields);
    for (const f of cfg.required) if (!data[f]) return json({ error: `Field wajib: ${f}` }, 400, origin);
    const validation = validateRecord(kind, data, origin);
    if (validation) return json({ error: validation }, 400, origin);
    const suppliedId = body[cfg.id];
    const newId = suppliedId && safeId(String(suppliedId)) ? String(suppliedId) : crypto.randomUUID();
    const existing = await db.prepare(`SELECT ${cfg.id} FROM ${cfg.table} WHERE ${cfg.id}=?`).bind(newId).first();
    if (existing) return json({ error: `ID ${newId} sudah ada. Pilih ID lain atau gunakan Edit.` }, 409, origin);
    data[cfg.id] = newId;
    const columns = Object.keys(data);
    const placeholders = columns.map(() => "?").join(",");
    await db.prepare(`INSERT INTO ${cfg.table} (${columns.join(",")}) VALUES (${placeholders})`).bind(...columns.map(k => data[k])).run();
    await saveMetadata(db, kind, newId, body);
    return json({ ok: true, id: newId, changes: 1 }, 201, origin);
  }

  if (request.method === "PATCH" && id && !archive) {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return json({ error: "JSON body tidak valid." }, 400, origin);
    const data = cleanBody(body, cfg.fields);
    const fields = Object.keys(data);
    const existing = await db.prepare(`SELECT ${cfg.id} FROM ${cfg.table} WHERE ${cfg.id}=?`).bind(id).first();
    if (!existing) return json({ error: "Data tidak ditemukan." }, 404, origin);
    const validation = validateRecord(kind, data, origin);
    if (validation) return json({ error: validation }, 400, origin);
    if (fields.length) {
      const sets = fields.map(f => `${f}=?`).concat(["updated_at=CURRENT_TIMESTAMP"]).join(",");
      await db.prepare(`UPDATE ${cfg.table} SET ${sets} WHERE ${cfg.id}=?`).bind(...fields.map(f => data[f]), id).run();
    }
    await saveMetadata(db, kind, id, body);
    if (!fields.length && !Object.prototype.hasOwnProperty.call(body,cfg.assetUrl) && !Object.prototype.hasOwnProperty.call(body,"source_url") && !V7_KEYS.some(k => k in body)) {
      return json({ error: "Tidak ada field yang diperbarui." }, 400, origin);
    }
    return json({ ok: true, changes: 1 }, 200, origin);
  }

  if (request.method === "POST" && id && archive) {
    const result = await db.prepare(`UPDATE ${cfg.table} SET archived_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE ${cfg.id}=?`).bind(id).run();
    return result.meta?.changes ? json({ ok: true, archived: true }, 200, origin) : json({ error: "Data tidak ditemukan." }, 404, origin);
  }
  return json({ error: "Method not allowed" }, 405, origin);
}

const V6_TABLES = [
  "film_media_assignments", "film_video_embeds", "site_editor_blocks", "site_editor_revisions",
  "external_film_ratings", "external_film_rating_snapshots", "film_view_events",
  "film_popularity_windows", "search_query_events", "search_suggestion_stats", "comment_reactions",
  "contribution_claims", "people_name_aliases", "organization_verification_requests",
  "organization_memberships", "film_edit_permissions", "profile_posts", "profile_post_media",
  "documentation_entries", "documentation_media", "user_password_credentials", "user_sessions",
  "trusted_device_accounts"
];

const V7_TABLES = [
  "v7_view_events", "v7_search_events", "v7_site_ratings",
  "v7_external_ratings", "v7_rating_summary", "v7_film_media"
];

async function getSystemStatus(db) {
  const rows = await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  const presentSet = new Set((rows.results || []).map(x => x.name));
  const present = V6_TABLES.filter(name => presentSet.has(name));
  const missing = V6_TABLES.filter(name => !presentSet.has(name));
  const status = missing.length === 0 ? "ready" : (present.length === 0 ? "pending" : "partial");
  const runtimePresent = V7_TABLES.filter(name => presentSet.has(name));
  const runtimeMissing = V7_TABLES.filter(name => !presentSet.has(name));
  const runtimeStatus = runtimeMissing.length === 0 ? "ready" : (runtimePresent.length === 0 ? "pending" : "partial");
  return {
    system: "AnimaSipar - Sistem v1",
    api_version: "system-v1.0.0",
    database: "connected",
    migration_v6: { status, present: present.length, required: V6_TABLES.length, missing, tables: present },
    v7_runtime: { status: runtimeStatus, present: runtimePresent.length, required: V7_TABLES.length, missing: runtimeMissing, tables: runtimePresent }
  };
}

async function requireV6(db, origin) {
  const state = await getSystemStatus(db);
  if (state.migration_v6.status !== "ready") {
    return json({
      error: "Skema D1 v6 belum lengkap. Jalankan migrasi tambahan database/migrations/0006_legacy_v6.sql setelah backup dan pemeriksaan tabel dasar.",
      migration_v6: state.migration_v6
    }, 503, origin);
  }
  return null;
}

async function listPublicFilms(db, url) {
  const q = (url.searchParams.get("q") || "").trim().slice(0,100);
  const category = (url.searchParams.get("category") || "").trim().slice(0,80);
  const from = Number(url.searchParams.get("year_from")), to = Number(url.searchParams.get("year_to"));
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 24),1),100);
  const offset = Math.max(Number(url.searchParams.get("offset") || 0),0);
  const where = ["f.publication_status='published'","f.archived_at IS NULL"];
  const binds = [];
  if (q) { where.push("(f.title LIKE ? OR f.legacy_creator_text LIKE ? OR f.legacy_studio_text LIKE ? OR f.year_or_period_note LIKE ? OR f.synopsis LIKE ?)"); const p=`%${q}%`; binds.push(p,p,p,p,p); }
  if (category) { where.push("f.production_category=?"); binds.push(category); }
  if (Number.isInteger(from) && from>0) { where.push("f.release_year>=?"); binds.push(from); }
  if (Number.isInteger(to) && to>0) { where.push("f.release_year<=?"); binds.push(to); }
  const clause=where.join(" AND ");
  const count=await db.prepare(`SELECT COUNT(*) AS total FROM films f WHERE ${clause}`).bind(...binds).first();
  const result=await db.prepare(`SELECT f.film_id,f.title,f.release_year,f.year_or_period_note,f.production_category,f.festival_or_path,f.legacy_creator_text,f.legacy_studio_text,f.trailer_url,f.official_watch_url,f.poster_asset_id,f.verification_status,
    (SELECT public_url FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL LIMIT 1) AS poster_url,
    (SELECT alt_text FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL LIMIT 1) AS poster_alt_text
    FROM films f WHERE ${clause} ORDER BY COALESCE(f.release_year,9999),f.title LIMIT ? OFFSET ?`).bind(...binds,limit,offset).all();
  return { ok:true,total:count?.total||0,limit,offset,results:result.results };
}


// ===== v1: tracking, rating gabungan, populer 2 jam, saran pencarian, banner/video =====
const V7_KEYS = ["banner_url","video_url","imdb_rating","imdb_votes","letterboxd_rating","letterboxd_votes"];
const FKEY = /^[\p{L}\p{N}-]{2,120}$/u;
let v7Ready = false;
const titleKey = t => String(t || "").toLowerCase().replace(/[^a-z0-9\u00C0-\u024F]+/g, " ").trim().replace(/ /g, "-").slice(0, 120);

async function ensureV7(db) {
  if (v7Ready) return;
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS v7_view_events (film_key TEXT NOT NULL, visitor_hash TEXT NOT NULL, bucket INTEGER NOT NULL, viewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(film_key,visitor_hash,bucket))"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_v7_view_time ON v7_view_events(viewed_at)"),
    db.prepare("CREATE TABLE IF NOT EXISTS v7_search_events (q_norm TEXT NOT NULL, q_display TEXT NOT NULL, visitor_hash TEXT NOT NULL, bucket INTEGER NOT NULL, searched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(q_norm,visitor_hash,bucket))"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_v7_search_time ON v7_search_events(searched_at)"),
    db.prepare("CREATE TABLE IF NOT EXISTS v7_site_ratings (film_key TEXT NOT NULL, visitor_hash TEXT NOT NULL, stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(film_key,visitor_hash))"),
    db.prepare("CREATE TABLE IF NOT EXISTS v7_external_ratings (film_key TEXT NOT NULL, provider TEXT NOT NULL CHECK (provider IN ('imdb','letterboxd')), avg_rating REAL, scale_max REAL NOT NULL, vote_count INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(film_key,provider))"),
    db.prepare("CREATE TABLE IF NOT EXISTS v7_rating_summary (film_key TEXT PRIMARY KEY, avg REAL, total_count INTEGER NOT NULL DEFAULT 0, detail_json TEXT, computed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"),
    db.prepare("CREATE TABLE IF NOT EXISTS v7_film_media (film_key TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('banner','video')), url TEXT NOT NULL, embed_url TEXT, provider TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(film_key,kind,url))")
  ]);
  v7Ready = true;
}

async function visitorHash(env, vid) {
  const v = String(vid || "");
  if (v.length < 8 || v.length > 80) return null;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode((env.VISITOR_SALT || "animasipar") + ":" + v));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// Rating gabungan = rata-rata berbobot jumlah suara (situs + IMDb + Letterboxd), skala 5.
// total_count = jumlah entri lintas platform, BUKAN pengguna unik.
async function recomputeRatings(db, only = null) {
  await ensureV7(db);
  const f = only ? " WHERE film_key=?" : "", b = only ? [only] : [];
  const site = await db.prepare("SELECT film_key, AVG(stars) AS avg, COUNT(*) AS n FROM v7_site_ratings" + f + " GROUP BY film_key").bind(...b).all();
  const ext = await db.prepare("SELECT film_key, provider, avg_rating, scale_max, vote_count FROM v7_external_ratings" + f).bind(...b).all();
  const map = new Map();
  const add = (k, p) => { if (p.n > 0) { if (!map.has(k)) map.set(k, []); map.get(k).push(p); } };
  for (const r of site.results) add(r.film_key, { source: "situs", avg5: r.avg, n: r.n });
  for (const r of ext.results) if (r.avg_rating != null) add(r.film_key, { source: r.provider, avg5: r.avg_rating / r.scale_max * 5, n: r.vote_count });
  const stmts = [];
  for (const [k, parts] of map) {
    const n = parts.reduce((s, p) => s + p.n, 0);
    const avg = parts.reduce((s, p) => s + p.avg5 * p.n, 0) / n;
    stmts.push(db.prepare("INSERT INTO v7_rating_summary(film_key,avg,total_count,detail_json,computed_at) VALUES(?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(film_key) DO UPDATE SET avg=excluded.avg,total_count=excluded.total_count,detail_json=excluded.detail_json,computed_at=CURRENT_TIMESTAMP").bind(k, avg, n, JSON.stringify(parts)));
  }
  for (let i = 0; i < stmts.length; i += 50) await db.batch(stmts.slice(i, i + 50));
}

async function sumRow(db, k) {
  const r = await db.prepare("SELECT avg,total_count,detail_json,computed_at FROM v7_rating_summary WHERE film_key=?").bind(k).first();
  return r ? { avg: r.avg, total_count: r.total_count, parts: JSON.parse(r.detail_json || "[]"), computed_at: r.computed_at } : null;
}

async function handleV7(request, env, db, url, origin) {
  const p = url.pathname, m = request.method;
  const isPost = m === "POST" && ["/api/v1/track/view", "/api/v1/track/search", "/api/v1/ratings"].includes(p);
  const isGet = m === "GET" && ["/api/v1/popular", "/api/v1/search/suggestions", "/api/v1/ratings", "/api/v1/media-map"].includes(p);
  if (!isPost && !isGet) return null;
  await ensureV7(db);
  if (isPost) {
    const body = (await request.json().catch(() => null)) || {};
    const vh = await visitorHash(env, body.vid);
    if (!vh) return json({ error: "Pengenal pengunjung tidak valid." }, 400, origin);
    const now = Math.floor(Date.now() / 1000);
    if (p === "/api/v1/track/search") {
      const disp = String(body.q || "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
      if (disp.length < 2 || /@|https?:|www\./i.test(disp)) return json({ ok: true, skipped: true }, 200, origin);
      await db.prepare("INSERT OR IGNORE INTO v7_search_events(q_norm,q_display,visitor_hash,bucket) VALUES(?,?,?,?)").bind(disp.toLowerCase(), disp, vh, Math.floor(now / 600)).run();
      return json({ ok: true }, 200, origin);
    }
    const key = String(body.film_key || "");
    if (!FKEY.test(key)) return json({ error: "film_key tidak valid." }, 400, origin);
    if (p === "/api/v1/track/view") {
      await db.prepare("INSERT OR IGNORE INTO v7_view_events(film_key,visitor_hash,bucket) VALUES(?,?,?)").bind(key, vh, Math.floor(now / 1800)).run();
      return json({ ok: true }, 200, origin);
    }
    const stars = Number(body.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return json({ error: "Bintang harus 1–5." }, 400, origin);
    await db.prepare("INSERT INTO v7_site_ratings(film_key,visitor_hash,stars,updated_at) VALUES(?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(film_key,visitor_hash) DO UPDATE SET stars=excluded.stars,updated_at=CURRENT_TIMESTAMP").bind(key, vh, stars).run();
    await recomputeRatings(db, key);
    return json({ ok: true, summary: await sumRow(db, key) }, 200, origin);
  }
  if (p === "/api/v1/popular") {
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 12), 1), 50);
    const r = await db.prepare("SELECT film_key, COUNT(DISTINCT visitor_hash) AS views FROM v7_view_events WHERE viewed_at >= datetime('now','-2 hours') GROUP BY film_key ORDER BY views DESC, MAX(viewed_at) DESC LIMIT ?").bind(limit).all();
    return json({ ok: true, window_hours: 2, results: r.results }, 200, origin);
  }
  if (p === "/api/v1/search/suggestions") {
    const q = (url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 60);
    const r = await db.prepare("SELECT MAX(q_display) AS display_query, COUNT(DISTINCT visitor_hash) AS searchers FROM v7_search_events WHERE searched_at >= datetime('now','-24 hours') AND q_norm LIKE ? ESCAPE '\\' GROUP BY q_norm HAVING searchers >= 2 ORDER BY searchers DESC, COUNT(*) DESC LIMIT 8").bind(q.replace(/[%_\\]/g, "\\$&") + "%").all();
    return json({ ok: true, results: r.results }, 200, origin);
  }
  if (p === "/api/v1/ratings") {
    const r = await db.prepare("SELECT film_key,avg,total_count,detail_json,computed_at FROM v7_rating_summary WHERE total_count>0").all();
    const ratings = {};
    for (const x of r.results) ratings[x.film_key] = { avg: x.avg, total_count: x.total_count, parts: JSON.parse(x.detail_json || "[]"), computed_at: x.computed_at };
    return json({ ok: true, ratings }, 200, origin);
  }
  const r = await db.prepare("SELECT film_key,kind,url,embed_url FROM v7_film_media ORDER BY created_at DESC").all();
  const media = {};
  for (const x of r.results) { const o = (media[x.film_key] = media[x.film_key] || {}); if (x.kind === "banner" && !o.banner) o.banner = x.url; if (x.kind === "video" && !o.video) o.video = x.embed_url; }
  return json({ ok: true, media }, 200, origin);
}

function parseVideo(u) {
  let x; try { x = new URL(u); } catch { return null; }
  if (x.protocol !== "https:") return null;
  const h = x.hostname.replace(/^www\./, "");
  let id = null;
  if (h === "youtu.be") id = x.pathname.slice(1).split("/")[0];
  else if (h === "youtube.com" || h === "m.youtube.com") id = x.searchParams.get("v") || (x.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/) || [])[1];
  if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) return { provider: "youtube", embed: "https://www.youtube-nocookie.com/embed/" + id };
  const v = h === "vimeo.com" ? x.pathname.match(/^\/(\d{6,12})/) : null;
  return v ? { provider: "vimeo", embed: "https://player.vimeo.com/video/" + v[1] } : null;
}

async function saveV7Film(db, filmId, body) {
  if (!V7_KEYS.some(k => k in body)) return;
  await ensureV7(db);
  const f = await db.prepare("SELECT title FROM films WHERE film_id=?").bind(filmId).first();
  if (!f) return;
  const key = titleKey(f.title);
  const has = k => body[k] !== undefined && body[k] !== null && body[k] !== "";
  const clear = kind => db.prepare("DELETE FROM v7_film_media WHERE film_key=? AND kind=?").bind(key, kind);
  if (body.banner_url === "__CLEAR__") await clear("banner").run();
  else if (has("banner_url")) {
    if (!validHttps(body.banner_url)) throw new Error("URL banner harus HTTPS yang valid.");
    await db.batch([clear("banner"), db.prepare("INSERT INTO v7_film_media(film_key,kind,url) VALUES(?,'banner',?)").bind(key, body.banner_url)]);
  }
  if (body.video_url === "__CLEAR__") await clear("video").run();
  else if (has("video_url")) {
    const v = parseVideo(body.video_url);
    if (!v) throw new Error("Link video harus YouTube atau Vimeo (HTTPS).");
    await db.batch([clear("video"), db.prepare("INSERT INTO v7_film_media(film_key,kind,url,embed_url,provider) VALUES(?,'video',?,?,?)").bind(key, body.video_url, v.embed, v.provider)]);
  }
  for (const [prov, scale] of [["imdb", 10], ["letterboxd", 5]]) {
    if (!has(prov + "_rating") && !has(prov + "_votes")) continue;
    const a = has(prov + "_rating") ? Number(body[prov + "_rating"]) : null;
    const n = has(prov + "_votes") ? Math.trunc(Number(body[prov + "_votes"])) : null;
    if ((a !== null && !(a >= 0 && a <= scale)) || (n !== null && !(n >= 0))) throw new Error("Nilai " + prov + " di luar rentang (rating 0–" + scale + ", suara ≥ 0).");
    await db.prepare("INSERT INTO v7_external_ratings(film_key,provider,avg_rating,scale_max,vote_count) VALUES(?,?,?,?,COALESCE(?,0)) ON CONFLICT(film_key,provider) DO UPDATE SET avg_rating=COALESCE(excluded.avg_rating,avg_rating), vote_count=CASE WHEN ? IS NULL THEN vote_count ELSE excluded.vote_count END, updated_at=CURRENT_TIMESTAMP").bind(key, prov, a, scale, n, n).run();
  }
  await recomputeRatings(db, key);
}

export default {
  async scheduled(event, env, ctx) {
    const db = env.DB || env.ID; if (!db) return;
    ctx.waitUntil((async () => { await recomputeRatings(db); await db.batch([db.prepare("DELETE FROM v7_view_events WHERE viewed_at < datetime('now','-3 days')"), db.prepare("DELETE FROM v7_search_events WHERE searched_at < datetime('now','-3 days')")]); })());
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers:corsHeaders(origin)});
    const db = env.DB || env.ID;
    if (!db) return json({ error:"D1 binding missing. Hubungkan binding DB ke database produksi." },500,origin);
    try {
      if (url.pathname === "/" || url.pathname === "/health") return json({ok:true,service:"AnimaSipar API",status:"healthy",database_binding:"available",version:"system-v1.0.0"},200,origin);
      if (url.pathname === "/api/v1/system/status" && request.method === "GET") {
        return json({ ok: true, ...(await getSystemStatus(db)) }, 200, origin);
      }
      if (url.pathname === "/api/v1/db-check" && request.method === "GET") {
        const r=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
        return json({ok:true,database:"connected",table_count:r.results.length,tables:r.results.map(x=>x.name)},200,origin);
      }
      if (url.pathname === "/api/v1/site-edits" && request.method === "GET") return json({ok:true,...(await readSiteEdits(db))},200,origin);
      if (url.pathname.startsWith("/media/") && request.method === "GET") {
        const bucket=env.MEDIA;
        if(!bucket) return new Response("Media storage unavailable",{status:404});
        const objectKey=decodeURIComponent(url.pathname.slice("/media/".length));
        if(!objectKey.startsWith("animasipar-media/") || objectKey.includes("..")) return new Response("Not found",{status:404});
        const object=await bucket.get(objectKey);
        if(!object) return new Response("Not found",{status:404});
        const h=new Headers(); object.writeHttpMetadata(h); h.set("etag",object.httpEtag); h.set("Cache-Control","public, max-age=31536000, immutable");
        return new Response(object.body,{headers:h});
      }
      const v7 = await handleV7(request,env,db,url,origin); if (v7) return v7;
      if (url.pathname.startsWith("/api/v1/admin/")) return handleAdmin(request,env,db,url,origin);
      if (request.method !== "GET") return json({error:"Method not allowed"},405,origin);
      if (url.pathname === "/api/v1/films") return json(await listPublicFilms(db,url),200,origin);
      const filmMatch=url.pathname.match(/^\/api\/v1\/films\/([^/]+)$/);
      if(filmMatch){
        const film=await db.prepare(`SELECT f.*,
          (SELECT public_url FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL LIMIT 1) AS poster_url,
          (SELECT alt_text FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL LIMIT 1) AS poster_alt_text
          FROM films f WHERE f.film_id=? AND f.archived_at IS NULL AND f.publication_status='published'`).bind(decodeURIComponent(filmMatch[1])).first();
        return film?json({ok:true,film},200,origin):json({error:"Film not found"},404,origin);
      }
      if(url.pathname==="/api/v1/organizations"){
        const group=(url.searchParams.get("group")||"").trim(),q=(url.searchParams.get("q")||"").trim().slice(0,100),limit=Math.min(Math.max(Number(url.searchParams.get("limit")||100),1),200);
        const where=["o.archived_at IS NULL"],binds=[];
        if(["studio","education","community"].includes(group)){where.push("o.organization_group=?");binds.push(group);}
        if(q){where.push("(o.organization_name LIKE ? OR o.notes LIKE ? OR o.city_or_base LIKE ?)");const p=`%${q}%`;binds.push(p,p,p);}
        const r=await db.prepare(`SELECT o.organization_id,o.organization_name,o.organization_group,o.organization_type,o.foundation_year,o.address,o.city_or_base,o.official_website,o.logo_asset_id,o.verification_status,
          (SELECT public_url FROM media_assets m WHERE m.asset_id=o.logo_asset_id AND m.archived_at IS NULL LIMIT 1) AS logo_url,
          (SELECT alt_text FROM media_assets m WHERE m.asset_id=o.logo_asset_id AND m.archived_at IS NULL LIMIT 1) AS logo_alt_text
          FROM organizations o WHERE ${where.join(" AND ")} ORDER BY o.organization_name LIMIT ?`).bind(...binds,limit).all();
        return json({ok:true,count:r.results.length,results:r.results},200,origin);
      }
      if(url.pathname==="/api/v1/events"){
        const status=url.searchParams.get("status")||"",limit=Math.min(Math.max(Number(url.searchParams.get("limit")||100),1),200),valid=["upcoming","ongoing","completed","cancelled","needs_review"];
        const sql=`SELECT e.*,(SELECT public_url FROM media_assets m WHERE m.asset_id=e.poster_asset_id AND m.archived_at IS NULL LIMIT 1) AS poster_url FROM festival_events e WHERE e.archived_at IS NULL`;
        const r=valid.includes(status)?await db.prepare(sql+" AND e.status=? ORDER BY e.start_date IS NULL,e.start_date LIMIT ?").bind(status,limit).all():await db.prepare(sql+" ORDER BY e.start_date IS NULL,e.start_date LIMIT ?").bind(limit).all();
        return json({ok:true,count:r.results.length,results:r.results},200,origin);
      }
      // Read-only routes backed by the additive D1 v6 migration.
      const mediaMatch = url.pathname.match(/^\/api\/v1\/films\/([^/]+)\/media$/);
      if (mediaMatch) {
        const blocked = await requireV6(db, origin); if (blocked) return blocked;
        const filmId = decodeURIComponent(mediaMatch[1]);
        const rows = await db.prepare(`SELECT a.assignment_id,a.media_role,a.placement_slot,a.title_override,
          COALESCE(a.alt_text_override,m.alt_text) AS alt_text,a.is_primary,a.display_order,a.starts_at,a.ends_at,
          a.rights_status,m.public_url,m.mime_type,m.file_size_bytes,m.width_px,m.height_px
          FROM film_media_assignments a JOIN media_assets m ON m.asset_id=a.asset_id
          WHERE a.film_id=? AND a.is_active=1 AND a.archived_at IS NULL AND m.archived_at IS NULL
          ORDER BY a.media_role,a.display_order,a.is_primary DESC`).bind(filmId).all();
        return json({ok:true,film_id:filmId,count:rows.results.length,results:rows.results},200,origin);
      }
      const videoMatch = url.pathname.match(/^\/api\/v1\/films\/([^/]+)\/videos$/);
      if (videoMatch) {
        const blocked = await requireV6(db, origin); if (blocked) return blocked;
        const filmId = decodeURIComponent(videoMatch[1]);
        const rows = await db.prepare(`SELECT video_id,provider,video_role,source_url,embed_url,external_video_id,
          thumbnail_url,title,description,language,duration_seconds,rights_status,is_primary,display_order,source_id
          FROM film_video_embeds WHERE film_id=? AND is_active=1 AND archived_at IS NULL
          AND verification_status='verified' ORDER BY is_primary DESC,display_order,created_at DESC`).bind(filmId).all();
        return json({ok:true,film_id:filmId,count:rows.results.length,results:rows.results},200,origin);
      }
      const extRatingMatch = url.pathname.match(/^\/api\/v1\/films\/([^/]+)\/external-ratings$/);
      if (extRatingMatch) {
        const blocked = await requireV6(db, origin); if (blocked) return blocked;
        const filmId = decodeURIComponent(extRatingMatch[1]);
        const rows = await db.prepare(`SELECT r.source_rating_id,r.provider,r.external_title_id,r.external_url,
          r.average_rating,r.rating_scale_max,r.normalized_rating_5,r.vote_count,r.access_permission_status,
          r.collected_at,r.refresh_interval_hours,r.next_refresh_at,r.refresh_status,
          (SELECT s.captured_at FROM external_film_rating_snapshots s WHERE s.source_rating_id=r.source_rating_id ORDER BY s.captured_at DESC LIMIT 1) AS latest_snapshot_at
          FROM external_film_ratings r WHERE r.film_id=? ORDER BY r.provider`).bind(filmId).all();
        return json({ok:true,film_id:filmId,count:rows.results.length,results:rows.results},200,origin);
      }
      const docsMatch = url.pathname.match(/^\/api\/v1\/films\/([^/]+)\/documentation$/);
      if (docsMatch) {
        const blocked = await requireV6(db, origin); if (blocked) return blocked;
        const filmId = decodeURIComponent(docsMatch[1]);
        const rows = await db.prepare(`SELECT documentation_id,title,summary,body_markdown,documentation_type,
          verification_status,published_at,created_at FROM documentation_entries
          WHERE film_id=? AND publication_status='published' ORDER BY published_at DESC,created_at DESC`).bind(filmId).all();
        return json({ok:true,film_id:filmId,count:rows.results.length,results:rows.results},200,origin);
      }
      if (url.pathname === "/api/v1/popular") {
        const blocked = await requireV6(db, origin); if (blocked) return blocked;
        const limit = Math.min(Math.max(Number(url.searchParams.get("limit")||12),1),50);
        const rows = await db.prepare(`SELECT f.film_id,f.title,f.release_year,SUM(w.view_count) AS view_count
          FROM film_popularity_windows w JOIN films f ON f.film_id=w.film_id
          WHERE w.window_end>=datetime('now','-2 hours') AND f.archived_at IS NULL
          AND f.verification_status='verified' AND f.publication_status='published'
          GROUP BY f.film_id,f.title,f.release_year ORDER BY view_count DESC LIMIT ?`).bind(limit).all();
        return json({ok:true,window_hours:2,count:rows.results.length,results:rows.results},200,origin);
      }
      if (url.pathname === "/api/v1/search/suggestions") {
        const blocked = await requireV6(db, origin); if (blocked) return blocked;
        const q = (url.searchParams.get("q")||"").trim().slice(0,80);
        const limit = Math.min(Math.max(Number(url.searchParams.get("limit")||8),1),20);
        const rows = q
          ? await db.prepare(`SELECT display_query,search_count_2h,unique_searchers_2h,trend_score
              FROM search_suggestion_stats WHERE visibility_status='visible' AND display_query LIKE ?
              ORDER BY trend_score DESC,search_count_2h DESC LIMIT ?`).bind(q+"%",limit).all()
          : await db.prepare(`SELECT display_query,search_count_2h,unique_searchers_2h,trend_score
              FROM search_suggestion_stats WHERE visibility_status='visible'
              ORDER BY trend_score DESC,search_count_2h DESC LIMIT ?`).bind(limit).all();
        return json({ok:true,count:rows.results.length,results:rows.results},200,origin);
      }
      return json({error:"Endpoint not found"},404,origin);
    } catch (error) {
      console.error("AnimaSipar API error",error);
      return json({error:"Internal server error",detail:String(error?.message||error).slice(0,500)},500,origin);
    }
  }
};
