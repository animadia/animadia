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
    h.set("Access-Control-Allow-Headers", "Content-Type,Authorization,X-Device-ID,X-CSRF-Token");
    h.set("Access-Control-Allow-Credentials", "true");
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

function cachePublicResponse(response, origin, ttlSeconds = 600) {
  if (origin !== SITE_ORIGIN || response.status !== 200) return response;
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "public, max-age=0, s-maxage=" + Math.max(30, Math.min(Number(ttlSeconds) || 600, 3600)));
  headers.set("Vary", "Origin");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// Cache-Control alone does not make Cloudflare store a Worker response, so every visit reached D1.
// Each isolate keeps successful public catalogue responses for a short time instead.
const publicReadCache = new Map();
const PUBLIC_READ_TTL_SECONDS = { "/api/v1/films": 300, "/api/v1/organizations": 300, "/api/v1/events": 600, "/api/v1/ips": 300, "/api/v1/popular": 300, "/api/v1/ratings": 60, "/api/v1/media-map": 300, "/api/v1/home-curation": 300 };
const PUBLIC_READ_CACHE_MAX = 80;

async function withPublicReadCache(request, url, produce) {
  const ttl = request.method === "GET" ? PUBLIC_READ_TTL_SECONDS[url.pathname] : 0;
  // Requests carrying credentials (Admin, signed-in editors) always read fresh data.
  if (!ttl || request.headers.get("Authorization")) {
    const response = await produce();
    if (request.method !== "GET" && request.method !== "OPTIONS" && response.ok && /^\/api\/v1\/(admin|organizations)\//.test(url.pathname)) publicReadCache.clear();
    return response;
  }
  const key = (request.headers.get("Origin") || "") + " " + url.pathname + url.search;
  const hit = publicReadCache.get(key);
  if (hit && hit.expires > Date.now()) return new Response(hit.body, { status: 200, headers: hit.headers });
  const response = await produce();
  if (response.status === 200) {
    const body = await response.clone().text();
    if (publicReadCache.size >= PUBLIC_READ_CACHE_MAX) publicReadCache.delete(publicReadCache.keys().next().value);
    publicReadCache.set(key, { body, headers: [...response.headers], expires: Date.now() + ttl * 1000 });
  }
  return response;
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
function imageReferenceUrlProblem(value) {
  if (!validHttps(value)) return "URL gambar harus HTTPS yang valid.";
  let u; try { u = new URL(String(value)); } catch { return "URL gambar tidak valid."; }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  if (/(^|\.)(instagram\.com|facebook\.com|fb\.watch|threads\.net|tiktok\.com|x\.com|twitter\.com|pinterest\.com)$/.test(host)) return "URL tersebut adalah halaman media sosial, bukan file gambar. Simpan sebagai sumber/referensi.";
  if (host === "youtu.be" || /(^|\.)youtube\.com$/.test(host) || /(^|\.)vimeo\.com$/.test(host)) return "URL tersebut adalah halaman video, bukan file gambar. Simpan sebagai tautan video.";
  if (/\.(?:html?|php|aspx?)$/i.test(u.pathname)) return "URL tersebut tampak seperti halaman website, bukan file gambar.";
  return "";
}

function videoReference(sourceUrl,provider){
  if(!validHttps(sourceUrl)) return {error:"Tautan video harus HTTPS yang valid."};
  let url;
  try{url=new URL(sourceUrl);}catch{return {error:"Tautan video tidak valid."};}
  const host=url.hostname.toLowerCase().replace(/^www\./,"");
  if(provider==="youtube"){
    let id="";
    if(host==="youtu.be") id=url.pathname.split("/").filter(Boolean)[0]||"";
    else if(host==="youtube.com"||host.endsWith(".youtube.com")){
      id=url.searchParams.get("v")||url.pathname.match(/\/(?:embed|shorts|live)\/([^/]+)/)?.[1]||"";
    }
    if(!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return {error:"URL YouTube tidak dikenali."};
    return {provider:"youtube",external_video_id:id,embed_url:"https://www.youtube-nocookie.com/embed/"+id};
  }
  if(provider==="vimeo"){
    if(host!=="vimeo.com"&&!host.endsWith(".vimeo.com")) return {error:"Gunakan tautan Vimeo untuk provider Vimeo."};
    const id=url.pathname.split("/").filter(Boolean).reverse().find(part=>/^\d{5,14}$/.test(part))||"";
    if(!id) return {error:"ID video Vimeo tidak dikenali."};
    return {provider:"vimeo",external_video_id:id,embed_url:"https://player.vimeo.com/video/"+id};
  }
  if(provider==="other") return {provider:"other",external_video_id:null,embed_url:sourceUrl};
  return {error:"Provider video tidak valid."};
}

const DOC_RIGHTS = new Set(["unknown","permission_granted","licensed","public_domain","rejected"]);
const DOC_PUBLIC_RIGHTS = ["permission_granted","licensed","public_domain"];
const DOC_TYPES = new Set(["article","production_note","making_of","interview","research","archive_note","other"]);
const VIDEO_ROLES = new Set(["teaser","trailer","full_film","clip","behind_the_scenes","interview","making_of","documentation","other"]);
const documentationMetadataReady = new WeakSet();
async function ensureDocumentationMetadata(db){
  if(documentationMetadataReady.has(db)) return;
  const requirements={
    documentation_entries:["source_url","source_title","author_credit","rights_status","license_name","permission_note"],
    documentation_media:["media_type","alt_text","creator_credit","rights_status","license_name","permission_note"],
    film_video_embeds:["source_title","creator_credit","license_name","permission_note"]
  };
  const missing=[];
  for(const [table,required] of Object.entries(requirements)){
    const columns=(await db.prepare("PRAGMA table_info("+table+")").all()).results||[];
    const present=new Set(columns.map(row=>row.name));
    for(const column of required) if(!present.has(column)) missing.push(table+"."+column);
  }
  if(missing.length) throw new Error("Migrasi 0010 belum diterapkan. Kolom belum tersedia: "+missing.join(", "));
  documentationMetadataReady.add(db);
}

async function saveDocumentationAttachment(db,documentationId,body){
  const sourceUrl=String(body.media_url||"").trim();
  if(!sourceUrl) return;
  if(!validHttps(sourceUrl)) throw new Error("URL lampiran harus HTTPS yang valid.");
  const mediaType=String(body.media_type||"link");
  if(!["image","gif","video","pdf","link"].includes(mediaType)) throw new Error("Jenis lampiran tidak valid.");
  const rights=String(body.media_rights_status||"unknown");
  if(!DOC_RIGHTS.has(rights)) throw new Error("Status hak lampiran tidak valid.");
  const media=await db.prepare("SELECT documentation_media_id,source_url FROM documentation_media WHERE documentation_id=? ORDER BY display_order DESC,created_at DESC LIMIT 1").bind(documentationId).first();
  const fields=[mediaType,String(body.media_alt_text||"").slice(0,500),String(body.media_creator_credit||"").slice(0,250),rights,String(body.media_license_name||"").slice(0,180),String(body.media_permission_note||"").slice(0,1000),String(body.media_caption||"").slice(0,1000)];
  let provider="other",embedUrl=null;
  if(mediaType==="video"){
    const youtube=videoReference(sourceUrl,"youtube");
    const vimeo=videoReference(sourceUrl,"vimeo");
    if(!youtube.error){provider="youtube";embedUrl=youtube.embed_url;}
    else if(!vimeo.error){provider="vimeo";embedUrl=vimeo.embed_url;}
  }
  if(media?.source_url===sourceUrl){
    await db.prepare("UPDATE documentation_media SET media_type=?,alt_text=?,creator_credit=?,rights_status=?,license_name=?,permission_note=?,caption=?,provider=?,embed_url=?,source_url=? WHERE documentation_media_id=?")
      .bind(...fields,provider,embedUrl,sourceUrl,media.documentation_media_id).run();
    return;
  }
  const order=await db.prepare("SELECT COALESCE(MAX(display_order),-1)+1 AS next_order FROM documentation_media WHERE documentation_id=?").bind(documentationId).first();
  await db.prepare("INSERT INTO documentation_media(documentation_media_id,documentation_id,provider,source_url,embed_url,media_role,display_order,caption,media_type,alt_text,creator_credit,rights_status,license_name,permission_note) VALUES(?,?,?,?,?,'attachment',?,?,?,?,?,?,?,?)")
    .bind("docmedia_"+crypto.randomUUID().replace(/-/g,""),documentationId,provider,sourceUrl,embedUrl,Number(order?.next_order||0),fields[6],fields[0],fields[1],fields[2],fields[3],fields[4],fields[5]).run();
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

function validateRecord(kind, data, origin, existing = null) {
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
  if (kind === "films") {
    const verification = data.verification_status ?? existing?.verification_status;
    const existingPublishedLegacy = existing?.publication_status === "published" && existing?.verification_status !== "verified";
    if (data.publication_status === "published" && verification !== "verified" && !existingPublishedLegacy) {
      return "Film baru hanya dapat diterbitkan setelah verifikasi data menjadi verified.";
    }
    const changingVerification = Object.prototype.hasOwnProperty.call(data,"verification_status") &&
      data.verification_status !== existing?.verification_status;
    if (changingVerification && data.verification_status !== "verified" &&
        existing?.publication_status === "published" &&
        !["draft","archived"].includes(data.publication_status)) {
      return "Turunkan publikasi ke draft atau arsipkan film sebelum menurunkan status verifikasinya.";
    }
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
  const urlProblem = imageReferenceUrlProblem(url);
  if (urlProblem) throw new Error(urlProblem);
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


const archiveFilmMetadataReady = new WeakSet();
const archiveOrganizationMetadataReady = new WeakSet();

async function ensureArchiveFilmMetadata(db) {
  if (archiveFilmMetadataReady.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS film_archive_metadata (
    film_id TEXT PRIMARY KEY,
    studio_social_handle TEXT,
    creator_social_handle TEXT,
    poster_reference_notes TEXT,
    trailer_reference_notes TEXT,
    creator_profile_username TEXT,
    creator_person_id TEXT,
    studio_organization_id TEXT,
    studio_profile_slug TEXT,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  const columns=new Set(((await db.prepare("PRAGMA table_info(film_archive_metadata)").all()).results||[]).map(row=>row.name));
  for(const [name,type] of [["creator_profile_username","TEXT"],["creator_person_id","TEXT"],["studio_organization_id","TEXT"],["studio_profile_slug","TEXT"]]){
    if(!columns.has(name)) await db.prepare("ALTER TABLE film_archive_metadata ADD COLUMN "+name+" "+type).run();
  }
  archiveFilmMetadataReady.add(db);
}

async function saveArchiveFilmMetadata(db, filmId, body) {
  const keys=["studio_social_handle","creator_social_handle","poster_reference_notes","trailer_reference_notes","creator_profile_username","creator_person_id","studio_organization_id","studio_profile_slug"];
  if(!keys.some(k=>Object.prototype.hasOwnProperty.call(body,k))) return;
  await ensureArchiveFilmMetadata(db);
  const current=await db.prepare("SELECT "+keys.join(",")+" FROM film_archive_metadata WHERE film_id=?").bind(filmId).first()||{};
  const values=keys.map(k=>{
    if(!Object.prototype.hasOwnProperty.call(body,k)) return current[k]??null;
    const value=body[k]==="__CLEAR__"?null:String(body[k]??"").trim();
    return value||null;
  });
  const creatorIndex=keys.indexOf("creator_profile_username"),personIndex=keys.indexOf("creator_person_id"),studioIndex=keys.indexOf("studio_organization_id");
  const creatorUsername=values[creatorIndex],personId=values[personIndex],organizationId=values[studioIndex];
  if(creatorUsername&&personId) throw new Error("Pilih satu profil Kreator: akun atau identitas arsip, bukan keduanya.");
  if(creatorUsername){
    const profile=await db.prepare("SELECT username FROM v8_accounts WHERE lower(username)=lower(?) AND account_type='creator' AND account_status='active' LIMIT 1").bind(creatorUsername).first();
    if(!profile) throw new Error("Profil Kreator yang dipilih tidak lagi tersedia. Cari ulang nama sebelum menyimpan.");
  }
  if(personId){
    const columns=new Set(((await db.prepare("PRAGMA table_info(people)").all()).results||[]).map(row=>row.name));
    const idColumn=["person_id","people_id","id"].find(name=>columns.has(name));
    if(!idColumn) throw new Error("Identitas orang arsip yang dipilih tidak tersedia.");
    const person=await db.prepare("SELECT "+idColumn+" AS person_id FROM people WHERE "+idColumn+"=? LIMIT 1").bind(personId).first();
    if(!person) throw new Error("Profil orang arsip yang dipilih tidak lagi tersedia. Cari ulang nama sebelum menyimpan.");
  }
  if(organizationId){
    // Tautan yang sudah tersimpan boleh dipertahankan walau kelompoknya bukan studio (misalnya hasil gabung ke kampus).
    const kept=organizationId===current.studio_organization_id;
    const organization=await db.prepare("SELECT organization_id FROM organizations WHERE organization_id=? AND (organization_group='studio' OR ?=1) AND archived_at IS NULL LIMIT 1").bind(organizationId,kept?1:0).first();
    if(!organization) throw new Error("Profil studio yang dipilih tidak lagi tersedia. Cari ulang nama sebelum menyimpan.");
  }
  const studioSlug=values[keys.indexOf("studio_profile_slug")];
  if(studioSlug&&!organizationId){
    const studioName=String(body.legacy_studio_text||"").trim();
    if(!studioName||v8Slug(studioName)!==studioSlug) throw new Error("Profil studio arsip tidak cocok dengan nama studio pada film.");
  }
  await db.prepare(`INSERT INTO film_archive_metadata
    (film_id,studio_social_handle,creator_social_handle,poster_reference_notes,trailer_reference_notes,creator_profile_username,creator_person_id,studio_organization_id,studio_profile_slug,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(film_id) DO UPDATE SET
      studio_social_handle=excluded.studio_social_handle,
      creator_social_handle=excluded.creator_social_handle,
      poster_reference_notes=excluded.poster_reference_notes,
      trailer_reference_notes=excluded.trailer_reference_notes,
      creator_profile_username=excluded.creator_profile_username,
      creator_person_id=excluded.creator_person_id,
      studio_organization_id=excluded.studio_organization_id,
      studio_profile_slug=excluded.studio_profile_slug,
      updated_at=CURRENT_TIMESTAMP`).bind(filmId,...values).run();
}

async function ensureArchiveOrganizationMetadata(db) {
  if (archiveOrganizationMetadataReady.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS organization_archive_metadata (
    organization_id TEXT PRIMARY KEY,
    social_account_text TEXT,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS organization_social_links (
    organization_id TEXT NOT NULL REFERENCES organizations(organization_id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('website','youtube','instagram','facebook','tiktok','x','linkedin','other')),
    url TEXT NOT NULL,
    verification_status TEXT NOT NULL DEFAULT 'needs_review' CHECK (verification_status IN ('verified','partially_verified','needs_review','rejected')),
    evidence_notes TEXT NOT NULL DEFAULT '',
    source_batch TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (organization_id, provider)
  )`).run();
  archiveOrganizationMetadataReady.add(db);
}

async function saveArchiveOrganizationMetadata(db, organizationId, body) {
  if(!Object.prototype.hasOwnProperty.call(body,"archive_social_account")) return;
  await ensureArchiveOrganizationMetadata(db);
  const value=body.archive_social_account==="__CLEAR__"?null:String(body.archive_social_account??"").trim()||null;
  await db.prepare(`INSERT INTO organization_archive_metadata(organization_id,social_account_text,updated_at)
    VALUES (?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(organization_id) DO UPDATE SET social_account_text=excluded.social_account_text,updated_at=CURRENT_TIMESTAMP`)
    .bind(organizationId,value).run();
}

const adminListCountCache = new Map();
const ADMIN_LIST_COUNT_CACHE_TTL_MS = 30_000;
async function cachedAdminListCount(key,statement){
  const cached=adminListCountCache.get(key);
  if(cached&&cached.expiresAt>Date.now()) return cached.total;
  const row=await statement.first(),total=Number(row?.total||0);
  if(adminListCountCache.size>250)adminListCountCache.clear();
  adminListCountCache.set(key,{total,expiresAt:Date.now()+ADMIN_LIST_COUNT_CACHE_TTL_MS});
  return total;
}
function adminListWindow(url){
  const all=url.searchParams.get("all")==="1";
  const page=Math.max(1,Math.min(100000,Math.trunc(Number(url.searchParams.get("page")||1)||1)));
  const limit=all?10000:Math.max(1,Math.min(200,Math.trunc(Number(url.searchParams.get("limit")||100)||100)));
  const q=String(url.searchParams.get("q")||"").trim().slice(0,100).replace(/[%_]/g,"");
  const pick=(name,allowed)=>{const value=String(url.searchParams.get(name)||"");return allowed.includes(value)?value:"";};
  // "status" adalah parameter lama (halaman Admin yang masih ter-cache) dan status kegiatan.
  const status=String(url.searchParams.get("status")||"").trim().slice(0,40);
  const publications=["draft","published","archived"],verifications=["needs_review","pending","verified","unverified","rejected"];
  return {all,page,limit,offset:all?0:(page-1)*limit,q,status,
    sort:pick("sort",["name_asc","name_desc","unverified","verified"]),
    publication:pick("publication",publications)||(publications.includes(status)?status:""),
    verification:pick("verification",verifications)||(verifications.includes(status)?status:"")};
}
// Urutan pilihan Admin. Nama kolom berasal dari kode, bukan dari permintaan.
function adminOrder(sort,alias,name,fallback){
  const byName=alias+"."+name+" COLLATE NOCASE";
  if(sort==="name_asc") return byName+" ASC";
  if(sort==="name_desc") return byName+" DESC";
  if(sort==="unverified") return "("+alias+".verification_status='verified') ASC,"+byName;
  if(sort==="verified") return "("+alias+".verification_status='verified') DESC,"+byName;
  return fallback;
}
function adminSearchFilter(q,fields){
  if(!q)return {sql:"",binds:[]};
  return {sql:" WHERE ("+fields.map(field=>field+" LIKE ?").join(" OR ")+")",binds:fields.map(()=>"%"+q+"%")};
}
// Pencarian + filter status. "archived" berarti diarsipkan; draft/published hanya yang belum diarsipkan.
function adminListFilter(page,alias,fields,kind){
  const search=adminSearchFilter(page.q,fields);
  const where=search.sql?[search.sql.replace(" WHERE ","")]:[],binds=[...search.binds];
  if(kind==="films"&&page.publication){
    if(page.publication==="archived") where.push("("+alias+".archived_at IS NOT NULL OR "+alias+".publication_status='archived')");
    else{where.push(alias+".archived_at IS NULL AND "+alias+".publication_status=?");binds.push(page.publication);}
  }
  if(page.verification){where.push(alias+".verification_status=?");binds.push(page.verification);}
  if(kind!=="films"&&page.status==="archived") where.push(alias+".archived_at IS NOT NULL");
  if(kind==="events"&&["upcoming","ongoing","completed","cancelled"].includes(page.status)){where.push(alias+".status=?");binds.push(page.status);}
  const key=[kind,page.q.toLocaleLowerCase("id-ID"),page.publication,page.verification,page.status].join("|");
  return {sql:where.length?" WHERE "+where.join(" AND "):"",binds,key};
}
// Ringkasan seluruh database (bukan hanya halaman yang tampil).
async function adminFilmSummary(db){
  const cached=adminListCountCache.get("film-summary");
  if(cached&&cached.expiresAt>Date.now()) return cached.total;
  const row=await db.prepare(`SELECT COUNT(*) AS total,
    SUM(CASE WHEN archived_at IS NOT NULL OR publication_status='archived' THEN 1 ELSE 0 END) AS archived,
    SUM(CASE WHEN archived_at IS NULL AND publication_status='draft' THEN 1 ELSE 0 END) AS draft,
    SUM(CASE WHEN archived_at IS NULL AND publication_status='published' THEN 1 ELSE 0 END) AS published,
    SUM(CASE WHEN archived_at IS NULL AND publication_status='published' AND verification_status='verified' THEN 1 ELSE 0 END) AS public_ready,
    SUM(CASE WHEN archived_at IS NULL AND verification_status='needs_review' THEN 1 ELSE 0 END) AS needs_review
    FROM films`).first();
  adminListCountCache.set("film-summary",{total:row,expiresAt:Date.now()+ADMIN_LIST_COUNT_CACHE_TTL_MS});
  return row;
}
async function listAdminRows(db, kind, url) {
  const page=adminListWindow(url);
  let results=[],total=0;
  if (kind === "films") {
    await ensureArchiveFilmMetadata(db);
    const search=adminListFilter(page,"f",["f.title","f.film_id","f.legacy_no","f.legacy_creator_text","f.legacy_studio_text","f.production_category","f.publication_status","f.verification_status","f.year_or_period_note","CAST(f.release_year AS TEXT)"],"films");
    if(!page.all){
      total=await cachedAdminListCount(search.key,db.prepare("SELECT COUNT(*) AS total FROM films f"+search.sql).bind(...search.binds));
    }
    const result=await db.prepare(`SELECT f.*,am.studio_social_handle,am.creator_social_handle,am.poster_reference_notes,am.trailer_reference_notes,
    am.creator_profile_username,am.creator_person_id,am.studio_organization_id,am.studio_profile_slug,
      COALESCE(
        (SELECT m.public_url FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL LIMIT 1),
        (SELECT m.public_url FROM film_media_assignments a JOIN media_assets m ON m.asset_id=a.asset_id
          WHERE a.film_id=f.film_id AND a.media_role='poster' AND a.is_active=1 AND a.archived_at IS NULL AND m.archived_at IS NULL
          ORDER BY a.is_primary DESC,a.display_order ASC,a.created_at DESC LIMIT 1)
      ) AS poster_url,
      COALESCE(
        (SELECT m.alt_text FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL LIMIT 1),
        (SELECT COALESCE(a.alt_text_override,m.alt_text) FROM film_media_assignments a JOIN media_assets m ON m.asset_id=a.asset_id
          WHERE a.film_id=f.film_id AND a.media_role='poster' AND a.is_active=1 AND a.archived_at IS NULL AND m.archived_at IS NULL
          ORDER BY a.is_primary DESC,a.display_order ASC,a.created_at DESC LIMIT 1)
      ) AS poster_alt_text,
      COALESCE(
        (SELECT m.approval_status FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL LIMIT 1),
        (SELECT m.approval_status FROM film_media_assignments a JOIN media_assets m ON m.asset_id=a.asset_id
          WHERE a.film_id=f.film_id AND a.media_role='poster' AND a.is_active=1 AND a.archived_at IS NULL AND m.archived_at IS NULL
          ORDER BY a.is_primary DESC,a.display_order ASC,a.created_at DESC LIMIT 1)
      ) AS poster_approval_status,
      (SELECT a.asset_id FROM film_media_assignments a JOIN media_assets m ON m.asset_id=a.asset_id
        WHERE a.film_id=f.film_id AND a.media_role='poster' AND a.is_active=1 AND a.is_primary=1
          AND a.archived_at IS NULL AND m.archived_at IS NULL
        ORDER BY a.display_order ASC,a.created_at DESC LIMIT 1) AS poster_assignment_asset_id
      FROM (SELECT * FROM films f${search.sql} ORDER BY ${adminOrder(page.sort,"f","title","f.updated_at DESC")},f.film_id LIMIT ? OFFSET ?) f
      LEFT JOIN film_archive_metadata am ON am.film_id=f.film_id
      ORDER BY ${adminOrder(page.sort,"f","title","f.updated_at DESC")},f.film_id`).bind(...search.binds,page.all?10000:page.limit,page.offset).all();
    results=await attachV7FilmBanners(db,await attachSources(db,"film",result.results||[],"film_id"));
  } else if (kind === "organizations") {
    await ensureArchiveOrganizationMetadata(db);
    const search=adminListFilter(page,"o",["o.organization_name","o.organization_id","o.organization_group","o.organization_type","o.city_or_base","o.official_website","o.verification_status"],"organizations");
    if(!page.all){
      total=await cachedAdminListCount(search.key,db.prepare("SELECT COUNT(*) AS total FROM organizations o"+search.sql).bind(...search.binds));
    }
    const result=await db.prepare(`SELECT o.*,am.social_account_text AS archive_social_account,
      (SELECT public_url FROM media_assets m WHERE m.asset_id=o.logo_asset_id AND m.archived_at IS NULL LIMIT 1) AS logo_url,
      (SELECT alt_text FROM media_assets m WHERE m.asset_id=o.logo_asset_id AND m.archived_at IS NULL LIMIT 1) AS logo_alt_text
      FROM organizations o LEFT JOIN organization_archive_metadata am ON am.organization_id=o.organization_id${search.sql}
      ORDER BY ${adminOrder(page.sort,"o","organization_name","o.updated_at DESC")} LIMIT ? OFFSET ?`).bind(...search.binds,page.all?10000:page.limit,page.offset).all();
    results=await attachSources(db,"organization",result.results||[],"organization_id");
  } else {
    const search=adminListFilter(page,"e",["e.event_name","e.event_id","e.event_type","e.status","e.city_or_region","e.venue_or_address","e.organizer_name_legacy","e.verification_status"],"events");
    if(!page.all){
      total=await cachedAdminListCount(search.key,db.prepare("SELECT COUNT(*) AS total FROM festival_events e"+search.sql).bind(...search.binds));
    }
    const result=await db.prepare(`SELECT e.*,
      (SELECT public_url FROM media_assets m WHERE m.asset_id=e.poster_asset_id AND m.archived_at IS NULL LIMIT 1) AS poster_url,
      (SELECT alt_text FROM media_assets m WHERE m.asset_id=e.poster_asset_id AND m.archived_at IS NULL LIMIT 1) AS poster_alt_text
      FROM festival_events e${search.sql} ORDER BY ${adminOrder(page.sort,"e","event_name","e.updated_at DESC")} LIMIT ? OFFSET ?`).bind(...search.binds,page.all?10000:page.limit,page.offset).all();
    results=await attachSources(db,"event",result.results||[],"event_id");
  }
  if(page.all)total=results.length;
  const summary=kind==="films"&&!page.all?await adminFilmSummary(db):null;
  return {summary,results,total,page:page.all?1:page.page,page_size:page.all?results.length:page.limit,all:page.all};
}
async function saveMetadata(db, kind, id, body) {
  const cfg = TABLES[kind];
  if (kind === "films") {
    await saveV7Film(db, id, body);
    await saveArchiveFilmMetadata(db,id,body);
  }
  if (kind === "organizations") await saveArchiveOrganizationMetadata(db,id,body);
  if (Object.prototype.hasOwnProperty.call(body, cfg.assetUrl)) {
    await addExternalMedia(db, kind, id, body[cfg.assetUrl], body[cfg.assetAlt]);
  }
  if (Object.prototype.hasOwnProperty.call(body, "source_url")) {
    await addSource(db, kind, id, body.source_url, body.source_title);
  }
}


function posterGithubRepository(env) {
  const repository = String(env.GITHUB_REPOSITORY || "").trim();
  if (!/^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/.test(repository)) {
    throw new Error("Konfigurasi repositori GitHub belum tersedia pada Worker AnimaSipar.");
  }
  return repository;
}
const POSTER_GITHUB_STAGING_BRANCH = "animasipar-poster-staging";
const POSTER_GITHUB_MANIFEST_PATH = "website/assets/posters/.animasipar-staging.json";
const POSTER_MIGRATION_MAX_BYTES = 1 * 1024 * 1024;
const POSTER_MIGRATION_LINK_SQL = [
  "m.entity_type='film'",
  "m.asset_role='poster'",
  "m.archived_at IS NULL",
  "f.archived_at IS NULL",
  "f.publication_status='published'",
  "f.verification_status='verified'",
  "(f.poster_asset_id=m.asset_id OR EXISTS (",
  " SELECT 1 FROM film_media_assignments a",
  " WHERE a.film_id=f.film_id AND a.asset_id=m.asset_id",
  " AND a.media_role='poster' AND a.is_active=1 AND a.archived_at IS NULL",
  "))"
].join(" AND ");

function posterIsArchivedPath(value) {
  const raw = String(value || "").split(/[?#]/, 1)[0];
  const localPath = /^\/assets\/posters\/(?:undated|(?:18|19|20|21|22)\d{2})\/[a-z0-9][a-z0-9._-]{0,100}\.(?:png|jpg|webp)$/i;
  if (localPath.test(raw)) return true;
  try {
    const parsed = new URL(raw);
    return parsed.origin === SITE_ORIGIN && localPath.test(parsed.pathname);
  } catch {
    return false;
  }
}

function posterImageType(bytes) {
  if (bytes.length >= 8 &&
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
    return { mime: "image/png", extension: "png" };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", extension: "jpg" };
  }
  if (bytes.length >= 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return { mime: "image/webp", extension: "webp" };
  }
  return null;
}

function posterRemoteUrlProblem(value) {
  const problem = imageReferenceUrlProblem(value);
  if (problem) return problem;
  let parsed;
  try { parsed = new URL(String(value)); } catch { return "URL poster tidak valid."; }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const privateIpv4 =
    /^(0|10|127|169\.254|192\.168)\./.test(host) ||
    /^172\.(1[6-9]|2[0-9]|3[01])\./.test(host);
  const ipLiteral = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(":") || host.startsWith("[");
  const privateIpv6 = host === "::1" || host === "::" ||
    /^(fc|fd|fe80:)/i.test(host);
  if (parsed.username || parsed.password || host === "localhost" ||
      host.endsWith(".localhost") || host.endsWith(".local") ||
      host.endsWith(".internal") || privateIpv4 || privateIpv6 || ipLiteral) {
    return "Alamat sumber bukan host gambar publik yang aman untuk diarsipkan.";
  }
  return "";
}

async function downloadPosterImage(sourceUrl) {
  let currentUrl = String(sourceUrl || "");
  let response = null;
  for (let redirects = 0; redirects <= 5; redirects++) {
    const sourceProblem = posterRemoteUrlProblem(currentUrl);
    if (sourceProblem) throw new Error(sourceProblem);
    try {
      response = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        headers: {
          "Accept": "image/png,image/jpeg,image/webp,*/*;q=0.5",
          "User-Agent": "AnimaSipar-Poster-Archive/1.0"
        }
      });
    } catch {
      throw new Error("Sumber poster tidak dapat dihubungi.");
    }
    if (![301,302,303,307,308].includes(response.status)) break;
    if (redirects === 5) throw new Error("Sumber poster terlalu banyak mengalihkan tautan.");
    const location = response.headers.get("location");
    if (!location) throw new Error("Pengalihan poster tidak menyediakan alamat tujuan.");
    try {
      currentUrl = new URL(location, currentUrl).toString();
    } catch {
      throw new Error("Alamat pengalihan poster tidak valid.");
    }
  }
  if (!response || !response.ok) throw new Error("Sumber poster merespons HTTP " + (response?.status || "tidak diketahui") + ".");
  const finalProblem = posterRemoteUrlProblem(currentUrl);
  if (finalProblem) throw new Error("Pengalihan sumber ditolak: " + finalProblem);
  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > POSTER_MIGRATION_MAX_BYTES) {
    throw new Error("File poster lebih dari 1 MB. Kompres gambar ke PNG/JPG/WebP yang lebih ringan.");
  }
  if (!response.body) throw new Error("Sumber tidak mengirim file gambar.");
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    total += part.value.byteLength;
    if (total > POSTER_MIGRATION_MAX_BYTES) {
      try { await reader.cancel(); } catch {}
      throw new Error("File poster lebih dari 1 MB. Kompres gambar ke PNG/JPG/WebP yang lebih ringan.");
    }
    chunks.push(part.value);
  }
  if (!total) throw new Error("File poster kosong.");
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const type = posterImageType(bytes);
  if (!type) {
    throw new Error("Tautan tidak mengirim file PNG, JPG, atau WebP langsung. Halaman media sosial/HTML tidak dapat diarsipkan.");
  }
  return { bytes, mime: type.mime, extension: type.extension, size: total };
}

function posterBytesBase64(bytes) {
  let binary = "";
  const chunkSize = 0x4000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
  }
  return btoa(binary);
}

function posterArchivePath(row, extension) {
  const yearText = String(row.release_year || "").trim();
  const year = /^(18|19|20|21|22)\d{2}$/.test(yearText) ? yearText : "undated";
  const title = String(row.title || "film");
  const slug = title.normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "film";
  const suffix = String(row.asset_id || "asset").replace(/[^A-Za-z0-9]/g, "").slice(-12).toLowerCase();
  const filename = slug + "-" + (suffix || "poster") + "." + extension;
  const repoPath = "website/assets/posters/" + year + "/" + filename;
  return { repo_path: repoPath, public_path: "/assets/posters/" + year + "/" + filename };
}

async function posterGithubApi(env, path, method = "GET", body = null) {
  const token = String(env.GITHUB_TOKEN || "").trim();
  if (token.length < 20) {
    const error = new Error("Secret GITHUB_TOKEN belum tersedia pada Worker animasipar-api.");
    error.status = 401;
    throw error;
  }
  const response = await fetch("https://api.github.com" + path, {
    method,
    headers: {
      "Authorization": "Bearer " + token,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      "User-Agent": "AnimaSipar-Poster-Archive"
    },
    body: body === null ? undefined : JSON.stringify(body)
  });
  const raw = await response.text();
  let data = {};
  if (raw) {
    try { data = JSON.parse(raw); } catch { data = {}; }
  }
  if (!response.ok) {
    const message = response.status === 401 || response.status === 403
      ? "GitHub menolak akses. Pastikan token memiliki izin Contents: Read and write untuk repositori yang dikonfigurasi."
      : "Permintaan ke GitHub gagal (HTTP " + response.status + ").";
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

async function posterGithubGetRef(env, branch) {
  try {
    return await posterGithubApi(
      env,
      "/repos/" + posterGithubRepository(env) + "/git/ref/heads/" + encodeURIComponent(branch)
    );
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

async function posterEnsureStagingBranch(env) {
  let ref = await posterGithubGetRef(env, POSTER_GITHUB_STAGING_BRANCH);
  if (ref) return ref;
  const mainRef = await posterGithubApi(env, "/repos/" + posterGithubRepository(env) + "/git/ref/heads/main");
  try {
    await posterGithubApi(env, "/repos/" + posterGithubRepository(env) + "/git/refs", "POST", {
      ref: "refs/heads/" + POSTER_GITHUB_STAGING_BRANCH,
      sha: mainRef.object.sha
    });
  } catch (error) {
    if (error.status !== 422) throw error;
  }
  ref = await posterGithubGetRef(env, POSTER_GITHUB_STAGING_BRANCH);
  if (!ref) throw new Error("Branch persiapan poster GitHub tidak dapat dibuat.");
  return ref;
}

function posterDecodeBase64Text(value) {
  const binary = atob(String(value || "").replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function posterReadStagingManifest(env) {
  const ref = await posterGithubGetRef(env, POSTER_GITHUB_STAGING_BRANCH);
  if (!ref) return { ref: null, manifest: { version: 1, items: [] } };
  let file;
  try {
    file = await posterGithubApi(
      env,
      "/repos/" + posterGithubRepository(env) + "/contents/" + POSTER_GITHUB_MANIFEST_PATH +
      "?ref=" + encodeURIComponent(POSTER_GITHUB_STAGING_BRANCH)
    );
  } catch (error) {
    if (error.status === 404) return { ref, manifest: { version: 1, items: [] } };
    throw error;
  }
  let manifest;
  try {
    manifest = JSON.parse(posterDecodeBase64Text(file.content));
  } catch {
    throw new Error("Manifest migrasi poster di branch GitHub tidak valid.");
  }
  if (!manifest || !Array.isArray(manifest.items) || manifest.items.length > 1500) {
    throw new Error("Daftar persiapan poster GitHub tidak valid atau melewati batas aman.");
  }
  return { ref, manifest: { version: 1, items: manifest.items } };
}

async function posterCreateGitBlob(env, content, encoding) {
  return posterGithubApi(
    env,
    "/repos/" + posterGithubRepository(env) + "/git/blobs",
    "POST",
    { content, encoding }
  );
}

async function posterCommitTreeToBranch(env, branch, expectedHead, elements, message) {
  const ref = await posterGithubGetRef(env, branch);
  if (!ref) throw new Error("Branch GitHub tujuan tidak ditemukan.");
  if (expectedHead && ref.object.sha !== expectedHead) {
    throw new Error("Branch GitHub berubah bersamaan. Pindai ulang sebelum melanjutkan.");
  }
  const parent = await posterGithubApi(
    env,
    "/repos/" + posterGithubRepository(env) + "/git/commits/" + ref.object.sha
  );
  const tree = await posterGithubApi(
    env,
    "/repos/" + posterGithubRepository(env) + "/git/trees",
    "POST",
    { base_tree: parent.tree.sha, tree: elements }
  );
  const commit = await posterGithubApi(
    env,
    "/repos/" + posterGithubRepository(env) + "/git/commits",
    "POST",
    { message, tree: tree.sha, parents: [ref.object.sha] }
  );
  await posterGithubApi(
    env,
    "/repos/" + posterGithubRepository(env) + "/git/refs/heads/" + encodeURIComponent(branch),
    "PATCH",
    { sha: commit.sha, force: false }
  );
  return commit.sha;
}

async function posterMigrationCandidate(db, assetId) {
  return db.prepare(
    "SELECT m.asset_id,m.entity_id AS film_id,m.public_url,m.source_url,m.mime_type,m.file_size_bytes," +
    "m.license_status,m.approval_status,f.title,f.release_year " +
    "FROM media_assets m JOIN films f ON f.film_id=m.entity_id " +
    "WHERE m.asset_id=? AND " + POSTER_MIGRATION_LINK_SQL +
    " AND m.approval_status='approved' AND COALESCE(m.license_status,'unknown') IN ('permission_granted','licensed','public_domain')" +
    " AND m.public_url IS NOT NULL AND TRIM(m.public_url)<>''"
  ).bind(assetId).first();
}

async function handlePosterMigrationScan(env, db, url, origin) {
  const blocked = await requireV6(db, origin);
  if (blocked) return blocked;
  let manifestState = { ref: null, manifest: { version: 1, items: [] } };
  const githubConfigured = String(env.GITHUB_TOKEN || "").trim().length >= 20;
  if (githubConfigured) {
    try {
      manifestState = await posterReadStagingManifest(env);
    } catch (error) {
      return json({
        error: error.message || "Tidak dapat membaca branch persiapan poster GitHub.",
        code: "poster_github_access_failed"
      }, 502, origin);
    }
  }
  const stagedIds = manifestState.manifest.items
    .map(item => String(item.asset_id || ""))
    .filter(id => safeId(id))
    .slice(0, 800);
  const skipSql = stagedIds.length
    ? " AND m.asset_id NOT IN (" + stagedIds.map(() => "?").join(",") + ")"
    : "";
  const baseSql =
    " FROM media_assets m JOIN films f ON f.film_id=m.entity_id WHERE " +
    POSTER_MIGRATION_LINK_SQL +
    " AND m.approval_status='approved' AND COALESCE(m.license_status,'unknown') IN ('permission_granted','licensed','public_domain')" +
    " AND m.public_url IS NOT NULL AND TRIM(m.public_url)<>''" +
    " AND m.public_url NOT LIKE '/assets/posters/%' AND m.public_url NOT LIKE ?" + skipSql;
  try {
    const sitePattern = SITE_ORIGIN + "/assets/posters/%";
    const count = await db.prepare("SELECT COUNT(DISTINCT m.asset_id) AS total" + baseSql)
      .bind(sitePattern, ...stagedIds).first();
    const diagnostics = await db.prepare(
      "SELECT " +
      "COUNT(DISTINCT CASE WHEN m.approval_status='pending' THEN m.asset_id END) AS pending_approval_count," +
      "COUNT(DISTINCT CASE WHEN LOWER(COALESCE(m.license_status,'unknown')) IN ('unknown','unverified','') THEN m.asset_id END) AS unknown_rights_count," +
      "COUNT(DISTINCT CASE WHEN m.public_url LIKE '/assets/posters/%' OR m.public_url LIKE ? THEN m.asset_id END) AS already_archived_count" +
      " FROM media_assets m JOIN films f ON f.film_id=m.entity_id WHERE " + POSTER_MIGRATION_LINK_SQL
    ).bind(sitePattern).first();
    const limit = Math.max(1, Math.min(50, Math.trunc(Number(url.searchParams.get("limit") || 50))));
    const afterDate = String(url.searchParams.get("after_created_at") || "");
    const afterAsset = String(url.searchParams.get("after_asset_id") || "");
    const cursorSql = afterDate && afterAsset
      ? " AND (m.created_at>? OR (m.created_at=? AND m.asset_id>?))"
      : "";
    const rows = await db.prepare(
      "SELECT m.asset_id,m.entity_id AS film_id,m.public_url,m.source_url,m.mime_type,m.file_size_bytes," +
      "m.license_status,m.approval_status,m.created_at,f.title,f.release_year" +
      baseSql + cursorSql +
      " ORDER BY m.created_at ASC,m.asset_id ASC LIMIT ?"
    ).bind(
      sitePattern, ...stagedIds,
      ...(cursorSql ? [afterDate, afterDate, afterAsset] : []),
      limit + 1
    ).all();
    const rawRows = rows.results || [];
    const hasMore = rawRows.length > limit;
    const results = rawRows.slice(0, limit).map(item => {
      const urlProblem = posterRemoteUrlProblem(item.public_url);
      return { ...item, can_download: !urlProblem, url_problem: urlProblem || null };
    });
    const last = results[results.length - 1];
    return json({
      ok: true,
      github_configured: githubConfigured,
      staging_branch_ready: !!manifestState.ref,
      staged_count: manifestState.manifest.items.length,
      total_remaining: Number(count?.total || 0),
      pending_approval_count: Number(diagnostics?.pending_approval_count || 0),
      unknown_rights_count: Number(diagnostics?.unknown_rights_count || 0),
      already_archived_count: Number(diagnostics?.already_archived_count || 0),
      checked_at: new Date().toISOString(),
      results,
      page_size: limit,
      has_more: hasMore,
      next_cursor: hasMore && last ? {
        created_at: last.created_at,
        asset_id: last.asset_id
      } : null
    }, 200, origin);
  } catch (error) {
    console.error("Admin poster migration scan failed:", String(error?.message || error).slice(0, 160));
    return json({ error: "Pemindaian poster dari D1 tidak berhasil. Periksa kesiapan tabel media dan relasi poster." }, 503, origin);
  }
}

async function handlePosterMigrationStage(request, env, db, origin) {
  const blocked = await requireV6(db, origin);
  if (blocked) return blocked;
  const body = await request.json().catch(() => ({}));
  if (body.rights_acknowledged !== true) {
    return json({ error: "Konfirmasi hak penyimpanan poster publik diperlukan sebelum memindahkan file." }, 400, origin);
  }
  const ids = Array.isArray(body.asset_ids) ? [...new Set(body.asset_ids.map(String))] : [];
  if (!ids.length || ids.length > 2 || ids.some(id => !safeId(id))) {
    return json({ error: "Pilih 1 sampai 2 ID aset poster yang valid untuk satu batch." }, 400, origin);
  }
  if (!String(env.GITHUB_TOKEN || "").trim()) {
    return json({ error: "Secret GITHUB_TOKEN belum tersedia pada Worker animasipar-api." }, 503, origin);
  }
  let staging;
  try {
    await posterEnsureStagingBranch(env);
    staging = await posterReadStagingManifest(env);
    const manifest = staging.manifest;
    const known = new Set(manifest.items.map(item => String(item.asset_id || "")));
    const results = [];
    const newItems = [];
    const imageElements = [];
    for (const assetId of ids) {
      if (known.has(assetId)) {
        results.push({ asset_id: assetId, status: "already_staged", message: "Poster sudah ada di antrean GitHub sementara." });
        continue;
      }
      const row = await posterMigrationCandidate(db, assetId);
      if (!row) {
        results.push({ asset_id: assetId, status: "skipped", message: "Poster tidak lagi memenuhi syarat film publik dan media yang disetujui." });
        continue;
      }
      if (posterIsArchivedPath(row.public_url)) {
        results.push({ asset_id: assetId, status: "already_archived", message: "Poster sudah menggunakan path GitHub." });
        continue;
      }
      try {
        const downloaded = await downloadPosterImage(row.public_url);
        const location = posterArchivePath(row, downloaded.extension);
        const blob = await posterCreateGitBlob(env, posterBytesBase64(downloaded.bytes), "base64");
        const item = {
          asset_id: row.asset_id,
          film_id: row.film_id,
          original_public_url: row.public_url,
          repo_path: location.repo_path,
          public_path: location.public_path,
          blob_sha: blob.sha,
          mime_type: downloaded.mime,
          file_size_bytes: downloaded.size,
          license_status: row.license_status || "unknown",
          staged_at: new Date().toISOString()
        };
        newItems.push(item);
        imageElements.push({ path: location.repo_path, mode: "100644", type: "blob", sha: blob.sha });
        known.add(assetId);
        results.push({ asset_id: assetId, status: "staged", title: row.title, path: location.repo_path });
      } catch (error) {
        results.push({ asset_id: assetId, status: "failed", title: row.title, message: String(error?.message || "Gagal mengambil gambar.").slice(0, 220) });
      }
    }
    if (!newItems.length) {
      return json({ ok: true, staged_count: 0, staged_total: manifest.items.length, results }, 200, origin);
    }
    const nextManifest = {
      version: 1,
      items: [...manifest.items, ...newItems]
    };
    const manifestBlob = await posterCreateGitBlob(env, JSON.stringify(nextManifest, null, 2), "utf-8");
    imageElements.push({
      path: POSTER_GITHUB_MANIFEST_PATH,
      mode: "100644",
      type: "blob",
      sha: manifestBlob.sha
    });
    const commitSha = await posterCommitTreeToBranch(
      env,
      POSTER_GITHUB_STAGING_BRANCH,
      staging.ref?.object?.sha || null,
      imageElements,
      "Stage AnimaSipar poster archive batch (" + newItems.length + " files)"
    );
    return json({
      ok: true,
      staged_count: newItems.length,
      staged_total: nextManifest.items.length,
      staging_commit: commitSha,
      results
    }, 200, origin);
  } catch (error) {
    console.error("Admin poster staging failed:", String(error?.message || error).slice(0, 180));
    return json({
      error: String(error?.message || "Gagal menyimpan poster ke branch GitHub sementara.").slice(0, 240),
      code: "poster_github_stage_failed"
    }, 502, origin);
  }
}

async function handlePosterMigrationPublish(request, env, db, origin) {
  const blocked = await requireV6(db, origin);
  if (blocked) return blocked;
  const body = await request.json().catch(() => ({}));
  if (body.rights_acknowledged !== true) {
    return json({ error: "Konfirmasi hak penyimpanan poster publik diperlukan sebelum publikasi." }, 400, origin);
  }
  if (!String(env.GITHUB_TOKEN || "").trim()) {
    return json({ error: "Secret GITHUB_TOKEN belum tersedia pada Worker animasipar-api." }, 503, origin);
  }
  try {
    const staging = await posterReadStagingManifest(env);
    if (!staging.ref || !staging.manifest.items.length) {
      return json({ error: "Belum ada poster yang disiapkan pada branch GitHub sementara." }, 409, origin);
    }
    const ready = [];
    const results = [];
    for (const item of staging.manifest.items) {
      if (!safeId(String(item.asset_id || "")) ||
          !/^website\/assets\/posters\/[A-Za-z0-9._/-]+$/.test(String(item.repo_path || "")) ||
          String(item.repo_path).includes("..") ||
          !/^[0-9a-f]{40}$/.test(String(item.blob_sha || "")) ||
          String(item.public_path || "") !== "/" + String(item.repo_path || "").slice("website/".length)) {
        results.push({ asset_id: item.asset_id || "", status: "skipped", message: "Metadata file GitHub tidak valid." });
        continue;
      }
      const row = await posterMigrationCandidate(db, String(item.asset_id));
      if (row && row.public_url === item.public_path) {
        results.push({ asset_id: item.asset_id, status: "already_published", path: item.public_path });
        continue;
      }
      if (!row || row.public_url !== item.original_public_url) {
        results.push({ asset_id: item.asset_id, status: "skipped", message: "Relasi film/poster berubah sejak persiapan. URL lama tetap dipertahankan." });
        continue;
      }
      ready.push({ item, row });
    }
    if (!ready.length) {
      const latestStage = await posterGithubGetRef(env, POSTER_GITHUB_STAGING_BRANCH);
      let stagingReset = false;
      let remaining = staging.manifest.items.length;
      if (latestStage?.object?.sha === staging.ref?.object?.sha) {
        const mainRef = await posterGithubApi(env, "/repos/" + posterGithubRepository(env) + "/git/ref/heads/main");
        await posterGithubApi(
          env,
          "/repos/" + posterGithubRepository(env) + "/git/refs/heads/" + encodeURIComponent(POSTER_GITHUB_STAGING_BRANCH),
          "PATCH",
          { sha: mainRef.object.sha, force: true }
        );
        stagingReset = true;
        remaining = 0;
      }
      return json({
        ok: true,
        published_count: 0,
        already_published_count: results.filter(item => item.status === "already_published").length,
        skipped_count: results.filter(item => item.status === "skipped").length,
        remaining_staged_count: remaining,
        staging_reset: stagingReset,
        results,
        message: "Tidak ada file baru yang perlu dipublikasikan. Item yang sudah berubah atau tak lagi memenuhi syarat dikeluarkan dari antrean."
      }, 200, origin);
    }
    const mainRef = await posterGithubApi(env, "/repos/" + posterGithubRepository(env) + "/git/ref/heads/main");
    const mainCommit = await posterGithubApi(
      env,
      "/repos/" + posterGithubRepository(env) + "/git/commits/" + mainRef.object.sha
    );
    const elements = ready.map(({ item }) => ({
      path: item.repo_path,
      mode: "100644",
      type: "blob",
      sha: item.blob_sha
    }));
    const tree = await posterGithubApi(
      env,
      "/repos/" + posterGithubRepository(env) + "/git/trees",
      "POST",
      { base_tree: mainCommit.tree.sha, tree: elements }
    );
    const commit = await posterGithubApi(
      env,
      "/repos/" + posterGithubRepository(env) + "/git/commits",
      "POST",
      {
        message: "Archive " + ready.length + " AnimaSipar poster files",
        tree: tree.sha,
        parents: [mainRef.object.sha]
      }
    );
    await posterGithubApi(
      env,
      "/repos/" + posterGithubRepository(env) + "/git/refs/heads/main",
      "PATCH",
      { sha: commit.sha, force: false }
    );
    let publishedCount = 0;
    for (const { item, row } of ready) {
      const update = await db.prepare(
        "UPDATE media_assets SET public_url=?,source_url=COALESCE(NULLIF(source_url,''),?)," +
        "storage_key=?,mime_type=?,file_size_bytes=?,updated_at=CURRENT_TIMESTAMP " +
        "WHERE asset_id=? AND public_url=? AND archived_at IS NULL AND approval_status='approved' " +
        "AND EXISTS (SELECT 1 FROM films f WHERE f.film_id=media_assets.entity_id " +
        "AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified' " +
        "AND (f.poster_asset_id=media_assets.asset_id OR EXISTS (" +
        "SELECT 1 FROM film_media_assignments a WHERE a.film_id=f.film_id AND a.asset_id=media_assets.asset_id " +
        "AND a.media_role='poster' AND a.is_active=1 AND a.archived_at IS NULL)))"
      ).bind(
        item.public_path,
        item.original_public_url,
        "github:" + item.repo_path,
        item.mime_type,
        item.file_size_bytes,
        item.asset_id,
        item.original_public_url
      ).run();
      if (Number(update.meta?.changes || 0) > 0) {
        publishedCount++;
        results.push({ asset_id: item.asset_id, status: "published", path: item.public_path });
      } else {
        results.push({ asset_id: item.asset_id, status: "database_update_pending", path: item.public_path, message: "File sudah ada di GitHub; D1 belum berubah karena relasi diperbarui bersamaan." });
      }
    }
    const alreadyPublishedCount = results.filter(item => item.status === "already_published").length;
    const retryIds = new Set(results.filter(item => item.status === "database_update_pending").map(item => String(item.asset_id)));
    const retryItems = staging.manifest.items.filter(item => retryIds.has(String(item.asset_id)));
    let remaining = retryItems.length;
    let stagingReset = false;
    let manifestPruned = false;
    const latestStage = await posterGithubGetRef(env, POSTER_GITHUB_STAGING_BRANCH);
    if (latestStage?.object?.sha === staging.ref?.object?.sha) {
      if (retryItems.length === 0) {
        const latestMain = await posterGithubApi(env, "/repos/" + posterGithubRepository(env) + "/git/ref/heads/main");
        await posterGithubApi(
          env,
          "/repos/" + posterGithubRepository(env) + "/git/refs/heads/" + encodeURIComponent(POSTER_GITHUB_STAGING_BRANCH),
          "PATCH",
          { sha: latestMain.object.sha, force: true }
        );
        stagingReset = true;
      } else {
        const manifestBlob = await posterCreateGitBlob(
          env,
          JSON.stringify({ version: 1, items: retryItems }, null, 2),
          "utf-8"
        );
        await posterCommitTreeToBranch(
          env,
          POSTER_GITHUB_STAGING_BRANCH,
          staging.ref.object.sha,
          [{ path: POSTER_GITHUB_MANIFEST_PATH, mode: "100644", type: "blob", sha: manifestBlob.sha }],
          "Retain AnimaSipar poster items requiring a database retry"
        );
        manifestPruned = retryItems.length < staging.manifest.items.length;
      }
    } else {
      remaining = staging.manifest.items.length;
    }
    return json({
      ok: true,
      published_count: publishedCount,
      already_published_count: alreadyPublishedCount,
      skipped_count: results.filter(item => item.status === "skipped").length,
      remaining_staged_count: Math.max(0, remaining),
      manifest_pruned: manifestPruned,
      commit_sha: commit.sha,
      staging_reset: stagingReset,
      deployment_note: "File poster sudah masuk ke main. Workflow website akan menerbitkan aset dari folder website.",
      results
    }, 200, origin);
  } catch (error) {
    console.error("Admin poster publish failed:", String(error?.message || error).slice(0, 180));
    return json({
      error: String(error?.message || "Publikasi poster GitHub gagal. URL poster lama tidak diubah bila proses commit gagal."),
      code: "poster_github_publish_failed"
    }, 502, origin);
  }
}


const MEDIA_FILE_TYPES = {
  "image/png":"png","image/jpeg":"jpg","image/webp":"webp","image/gif":"gif",
  "video/mp4":"mp4","video/webm":"webm","video/quicktime":"mov",
  "application/pdf":"pdf","text/plain":"txt","text/csv":"csv","application/zip":"zip",
  "application/msword":"doc","application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":"pptx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":"xlsx"
};
function mediaUploadLimit(mime){
  if(mime.startsWith("image/")) return 10*1024*1024;
  if(mime.startsWith("video/")) return 90*1024*1024;
  return 20*1024*1024;
}
async function uploadMedia(request, env, db, origin) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401, origin);
  const bucket = env.MEDIA;
  if (!bucket) return json({ error: "Upload file belum aktif. Buat bucket R2 dan tambahkan binding bernama MEDIA pada Worker animasipar-api." }, 501, origin);
  let form;
  try { form=await request.formData(); } catch { return json({error:"Form upload tidak valid."},400,origin); }
  const file=form.get("file");
  if(!file||typeof file.stream!=="function") return json({error:"Pilih file terlebih dahulu."},400,origin);
  const mime=String(file.type||"").toLowerCase(),ext=MEDIA_FILE_TYPES[mime];
  if(!ext) return json({error:"Format file belum didukung. Gunakan PNG, JPG, WEBP, GIF, MP4, WEBM, MOV, PDF, TXT, CSV, DOC, DOCX, PPTX, XLSX, atau ZIP."},415,origin);
  const limit=mediaUploadLimit(mime);
  if(!Number.isFinite(file.size)||file.size<=0||file.size>limit) return json({error:"Ukuran file melewati batas untuk jenis ini ("+Math.round(limit/1024/1024)+" MB)."},413,origin);
  const entityType=String(form.get("entity_type")||"");
  const entityId=String(form.get("entity_id")||"");
  const role=String(form.get("asset_role")||"");
  const entityToKind={film:"films",organization:"organizations",event:"events"};
  const kind=entityToKind[entityType];
  if(entityType||entityId||role){
    if(!kind||!safeId(entityId)||!["poster","logo"].includes(role)) return json({error:"Referensi media tidak valid."},400,origin);
    if(TABLES[kind].assetRole!==role) return json({error:"Peran gambar tidak cocok dengan jenis data."},400,origin);
    if(!mime.startsWith("image/")) return json({error:"Poster dan logo harus berupa file gambar."},415,origin);
    const found=await db.prepare(`SELECT ${TABLES[kind].id} FROM ${TABLES[kind].table} WHERE ${TABLES[kind].id}=?`).bind(entityId).first();
    if(!found) return json({error:"Simpan data utama terlebih dahulu sebelum mengunggah gambar."},404,origin);
  }
  const objectKey="animasipar-media/"+(kind?entityType+"/":"uploads/")+crypto.randomUUID()+"."+ext;
  try{
    await bucket.put(objectKey,file.stream(),{
      httpMetadata:{contentType:mime,cacheControl:"public, max-age=31536000, immutable"},
      customMetadata:{originalName:String(file.name||"file").replace(/[\\/\\\\\u0000-\u001f]/g,"_").slice(0,180),uploadedAt:new Date().toISOString()}
    });
  }catch(error){
    console.error("R2 media upload failed:",String(error?.message||"r2_put_failed").slice(0,140));
    return json({error:"Penyimpanan file gagal. Coba lagi."},502,origin);
  }
  const publicUrl=API_ORIGIN+"/media/"+objectKey;
  let assetId=null;
  if(kind){
    const prior=await db.prepare(`SELECT ${TABLES[kind].assetColumn} AS asset_id FROM ${TABLES[kind].table} WHERE ${TABLES[kind].id}=?`).bind(entityId).first();
    if(prior?.asset_id) await db.prepare("UPDATE media_assets SET archived_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE asset_id=?").bind(prior.asset_id).run();
    assetId="asset_"+crypto.randomUUID().replace(/-/g,"");
    await db.prepare(`INSERT INTO media_assets
      (asset_id,entity_type,entity_id,asset_role,storage_key,public_url,mime_type,file_size_bytes,alt_text,source_url,license_status,approval_status,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,NULL,'unknown','pending',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`)
      .bind(assetId,entityType,entityId,role,objectKey,publicUrl,mime,file.size,String(form.get("alt_text")||"").slice(0,500)).run();
    await db.prepare(`UPDATE ${TABLES[kind].table} SET ${TABLES[kind].assetColumn}=?,updated_at=CURRENT_TIMESTAMP WHERE ${TABLES[kind].id}=?`).bind(assetId,entityId).run();
  }
  return json({ok:true,asset_id:assetId,key:objectKey,url:publicUrl,mime_type:mime,file_size_bytes:file.size},201,origin);
}

async function uploadProfileMedia(request,env,db,origin){
  try{await ensureV8(db);}catch{return json({error:"Layanan akun belum siap."},503,origin);}
  const auth=await v8Session(request,db,true);
  if(!auth) return json({error:"Login diperlukan atau sesi keamanan kedaluwarsa."},401,origin);
  const bucket=env.MEDIA;
  if(!bucket) return json({error:"Upload foto belum aktif. Bucket R2 dengan binding MEDIA belum tersedia."},501,origin);
  let form;
  try{form=await request.formData();}catch{return json({error:"Form upload tidak valid."},400,origin);}
  const file=form.get("file"),role=String(form.get("asset_role")||"");
  if(!file||typeof file.stream!=="function") return json({error:"Pilih file terlebih dahulu."},400,origin);
  if(!["avatar","cover","post"].includes(role)) return json({error:"Tujuan upload profil tidak valid."},400,origin);
  const mime=String(file.type||"").toLowerCase(),ext=MEDIA_FILE_TYPES[mime];
  if(!ext) return json({error:"Format file belum didukung."},415,origin);
  const limit=mediaUploadLimit(mime);
  if(!Number.isFinite(file.size)||file.size<=0||file.size>limit) return json({error:"Ukuran file melewati batas "+Math.round(limit/1024/1024)+" MB."},413,origin);
  if(role!=="post"&&!mime.startsWith("image/")) return json({error:"Foto profil dan cover harus berupa gambar."},415,origin);
  if(role!=="post"&&file.size<8192) return json({error:"Foto profil dan cover harus berukuran minimal 8 KB."},400,origin);
  const accountId=auth.session.account_id;
  const objectKey="animasipar-media/profiles/"+accountId+"/"+role+"/"+crypto.randomUUID()+"."+ext;
  try{
    await bucket.put(objectKey,file.stream(),{
      httpMetadata:{contentType:mime,cacheControl:"public, max-age=31536000, immutable"},
      customMetadata:{accountId,assetRole:role,uploadedAt:new Date().toISOString()}
    });
  }catch(error){
    console.error("Profile media upload failed:",String(error?.message||"r2_put_failed").slice(0,140));
    return json({error:"Penyimpanan file gagal. Coba lagi."},502,origin);
  }
  const publicUrl=API_ORIGIN+"/media/"+objectKey;
  if(role==="avatar"||role==="cover"){
    const mediaId="profilemedia_"+crypto.randomUUID().replace(/-/g,"");
    await db.prepare("INSERT INTO v8_profile_media(media_id,account_id,asset_role,source_url,public_url,storage_key,rights_status,archive_status,created_at,updated_at) VALUES(?,?,?,?,?,?,'unverified','pending',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)")
      .bind(mediaId,accountId,role,publicUrl,publicUrl,objectKey).run();
    const column=role==="avatar"?"avatar_url":"cover_url";
    await db.prepare("UPDATE v8_profiles SET "+column+"=?,updated_at=CURRENT_TIMESTAMP WHERE account_id=?").bind(publicUrl,accountId).run();
    if(role==="avatar") await db.prepare("UPDATE v8_accounts SET avatar_url=?,updated_at=CURRENT_TIMESTAMP WHERE account_id=?").bind(publicUrl,accountId).run();
  }
  return json({ok:true,url:publicUrl,asset_role:role,mime_type:mime,file_size_bytes:file.size},201,origin);
}

// ── Backup aset (poster & logo): satu file per permintaan, tanpa jadwal massal ──
// Salinan disimpan di branch terpisah sehingga tidak pernah ikut terbit di website.
const ASSET_BACKUP_BRANCH = "animasipar-asset-backup";

async function assetBackupReady(db) {
  return Boolean(await db.prepare("SELECT 1 AS ok FROM sqlite_master WHERE type='table' AND name='asset_backups'").first());
}

async function assetBackupBytes(env, publicUrl) {
  const url = String(publicUrl || "");
  let path = url;
  if (url.startsWith(SITE_ORIGIN + "/")) path = url.slice(SITE_ORIGIN.length);
  let bytes;
  if (url.startsWith(API_ORIGIN + "/media/")) {
    if (!env.MEDIA) throw new Error("Penyimpanan R2 belum aktif.");
    const object = await env.MEDIA.get(url.slice((API_ORIGIN + "/media/").length).split(/[?#]/)[0]);
    if (!object) throw new Error("File tidak ditemukan di R2.");
    if (object.size > POSTER_MIGRATION_MAX_BYTES) throw new Error("File lebih dari 1 MB.");
    bytes = new Uint8Array(await object.arrayBuffer());
  } else if (path.startsWith("/assets/")) {
    // Aset situs dibaca dari repositori; Worker tidak bisa mengambil Worker lain di workers.dev.
    const clean = path.split(/[?#]/)[0];
    if (clean.includes("..")) throw new Error("Jalur aset tidak valid.");
    const file = await posterGithubApi(env, "/repos/" + posterGithubRepository(env) + "/contents/website" + clean + "?ref=main");
    if (!file.content) throw new Error("File tidak ditemukan di repositori atau lebih dari 1 MB.");
    bytes = Uint8Array.from(atob(String(file.content).replace(/\s/g, "")), c => c.charCodeAt(0));
  } else {
    return downloadPosterImage(url);
  }
  const type = posterImageType(bytes);
  if (!type || bytes.length > POSTER_MIGRATION_MAX_BYTES) throw new Error("File bukan PNG/JPG/WebP atau lebih dari 1 MB.");
  return { bytes, mime: type.mime, extension: type.extension, size: bytes.length };
}

async function assetBackupBranch(env) {
  const repo = "/repos/" + posterGithubRepository(env);
  if (await posterGithubGetRef(env, ASSET_BACKUP_BRANCH)) return;
  const main = await posterGithubApi(env, repo + "/git/ref/heads/main");
  try {
    await posterGithubApi(env, repo + "/git/refs", "POST", { ref: "refs/heads/" + ASSET_BACKUP_BRANCH, sha: main.object.sha });
  } catch (error) {
    if (error.status !== 422) throw error;
  }
}

async function backupOneAsset(env, db, assetId) {
  const asset = await db.prepare("SELECT * FROM media_assets WHERE asset_id=?").bind(assetId).first();
  if (!asset) return { status: 404, body: { error: "Aset tidak ditemukan." } };
  const source = String(asset.public_url || "");
  // Baris yang belum berhasil dipakai ulang agar percobaan ulang tidak menggandakan log.
  let row = await db.prepare("SELECT * FROM asset_backups WHERE asset_id=? AND source_url=? AND status<>'success' ORDER BY created_at DESC LIMIT 1").bind(assetId, source).first();
  const done = await db.prepare("SELECT * FROM asset_backups WHERE asset_id=? AND source_url=? AND status='success' ORDER BY updated_at DESC LIMIT 1").bind(assetId, source).first();

  async function record(values) {
    const data = { file_name: "", mime_type: "", file_size_bytes: 0, sha256: "", backup_path: "", reason: "", ...values };
    if (!row) {
      row = { backup_id: "backup_" + crypto.randomUUID().replace(/-/g, "") };
      await db.prepare("INSERT INTO asset_backups (backup_id,asset_id,entity_type,entity_id,asset_role,source_url,origin_url,status,sha256) VALUES (?,?,?,?,?,?,?,'pending','')")
        .bind(row.backup_id, assetId, asset.entity_type, asset.entity_id, asset.asset_role, source, String(asset.source_url || "")).run();
    }
    await db.prepare("UPDATE asset_backups SET status=?,reason=?,file_name=?,mime_type=?,file_size_bytes=?,sha256=?,backup_path=?,attempts=attempts+?,updated_at=CURRENT_TIMESTAMP WHERE backup_id=?")
      .bind(data.status, String(data.reason).slice(0, 300), data.file_name, data.mime_type, data.file_size_bytes, data.sha256, data.backup_path, data.attempted ? 1 : 0, row.backup_id).run();
    return db.prepare("SELECT * FROM asset_backups WHERE backup_id=?").bind(row.backup_id).first();
  }

  const blocked = asset.archived_at ? "Aset sudah diarsipkan."
    : !DOC_PUBLIC_RIGHTS.includes(asset.license_status) ? "Hak penggunaan belum jelas (" + (asset.license_status || "unknown") + ")."
    : asset.approval_status !== "approved" ? "Media belum disetujui."
    : !source ? "Aset tidak mempunyai URL." : "";
  if (blocked) {
    // Riwayat salinan yang sudah berhasil tidak ditimpa.
    return { status: 409, body: { error: blocked, backup: done && !row ? done : await record({ status: "skipped", reason: blocked }) } };
  }

  try {
    const image = await assetBackupBytes(env, source);
    const digest = await crypto.subtle.digest("SHA-256", image.bytes);
    const sha = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
    const same = await db.prepare("SELECT * FROM asset_backups WHERE asset_id=? AND source_url=? AND sha256=? AND status='success'").bind(assetId, source, sha).first();
    if (same) {
      if (row) await record({ status: "skipped", reason: "Sudah tercadang pada " + same.updated_at });
      return { status: 200, body: { ok: true, already_backed_up: true, backup: same } };
    }

    const safe = value => String(value || "").replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80);
    const fileName = sha + "." + image.extension;
    const path = ["backups", safe(asset.entity_type), safe(asset.entity_id), safe(asset.asset_role), fileName].join("/");
    const contents = "/repos/" + posterGithubRepository(env) + "/contents/" + path;
    await assetBackupBranch(env);
    // Nama file = checksum: file yang sudah ada berisi sama dan tidak pernah ditimpa.
    try {
      await posterGithubApi(env, contents + "?ref=" + ASSET_BACKUP_BRANCH);
    } catch (error) {
      if (error.status !== 404) throw error;
      await posterGithubApi(env, contents, "PUT", { message: "Backup aset " + safe(assetId), content: posterBytesBase64(image.bytes), branch: ASSET_BACKUP_BRANCH });
    }
    const saved = await record({ status: "success", attempted: true, file_name: fileName, mime_type: image.mime, file_size_bytes: image.size, sha256: sha, backup_path: path });
    return { status: 201, body: { ok: true, backup: saved } };
  } catch (error) {
    const reason = String(error?.message || error).slice(0, 300);
    return { status: 502, body: { error: reason, backup: await record({ status: "failed", attempted: true, reason }) } };
  }
}

async function handleAssetBackups(request, env, db, url, origin) {
  if (!await assetBackupReady(db)) {
    return json({ ok: false, ready: false, error: "Tabel log belum ada. Backup D1, lalu jalankan database/migrations/0015_asset_backups.sql." }, request.method === "GET" ? 200 : 409, origin);
  }
  if (request.method === "GET") {
    const results = await db.prepare("SELECT * FROM asset_backups ORDER BY updated_at DESC,backup_id LIMIT 100").all();
    const candidates = await db.prepare(`SELECT m.asset_id,m.entity_type,m.entity_id,m.asset_role,m.public_url,m.license_status FROM media_assets m
      WHERE m.archived_at IS NULL AND m.approval_status='approved' AND m.license_status IN (${DOC_PUBLIC_RIGHTS.map(() => "?").join(",")})
        AND NOT EXISTS (SELECT 1 FROM asset_backups b WHERE b.asset_id=m.asset_id AND b.source_url=m.public_url AND b.status='success')
      ORDER BY m.updated_at DESC LIMIT 50`).bind(...DOC_PUBLIC_RIGHTS).all();
    return json({ ok: true, ready: true, results: results.results || [], candidates: candidates.results || [] }, 200, origin);
  }
  if (request.method !== "POST") return json({ error: "Metode tidak didukung." }, 405, origin);
  const body = await request.json().catch(() => ({}));
  if (body.rights_acknowledged !== true) return json({ error: "Konfirmasi hak penggunaan diperlukan." }, 400, origin);
  const assetId = String(body.asset_id || "").trim();
  if (!assetId || Array.isArray(body.asset_id)) return json({ error: "Isi satu asset_id." }, 400, origin);
  const result = await backupOneAsset(env, db, assetId);
  return json(result.body, result.status, origin);
}


let ipArchiveSchemaReady = false;
async function ensureIpArchiveSchema(db) {
  if (ipArchiveSchemaReady) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS ip_registry (
      ip_id TEXT PRIMARY KEY, ip_name TEXT NOT NULL, ip_slug TEXT NOT NULL UNIQUE,
      ip_stage TEXT, ip_type TEXT, ip_category TEXT, first_release_year INTEGER,
      creator_name TEXT, owner_organization_name TEXT, status TEXT, description TEXT,
      ip_name_alt TEXT, notes TEXT, source_url TEXT,
      verification_status TEXT NOT NULL DEFAULT 'needs_review',
      publication_status TEXT NOT NULL DEFAULT 'draft',
      source_title TEXT, collection_note TEXT,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, archived_at TEXT,
      owner_organization_id TEXT, owner_profile_slug TEXT,
      banner_url TEXT, poster_url TEXT, poster_alt_text TEXT
    )`),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_ip_registry_public ON ip_registry(publication_status, archived_at, ip_name)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_ip_registry_owner ON ip_registry(owner_organization_id, archived_at)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_ip_registry_stage_category ON ip_registry(ip_stage, ip_category)")
  ]);
  ipArchiveSchemaReady = true;
}

const ipArchiveRightsSchemaReady = new WeakSet();
async function ensureIpArchiveRightsSchema(db) {
  if (ipArchiveRightsSchemaReady.has(db)) return;
  const columns = (await db.prepare("PRAGMA table_info(ip_registry)").all()).results || [];
  const present = new Set(columns.map(column => column.name));
  const required = [
    "work_format", "rights_holder_name", "rights_status", "rights_evidence_url",
    "rights_license_name", "rights_notes", "djki_recordation_status",
    "djki_recordation_number", "djki_recordation_url"
  ];
  const missing = required.filter(column => !present.has(column));
  if (missing.length) {
    throw new Error("Migrasi 0018 belum diterapkan. Kolom belum tersedia: " + missing.join(", "));
  }
  ipArchiveRightsSchemaReady.add(db);
}

// Gabung organisasi ganda: nama lama jadi alias, data dipindah ke satu ID, bisa dibatalkan.
// Aktif setelah database/migrations/0017_entity_merge.sql dijalankan.
const orgNameKey = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("id-ID").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const MERGE_FILL_FIELDS = ["organization_type", "foundation_year", "address", "city_or_base", "official_website", "notes", "logo_asset_id"];
// Akun/izin yang menempel pada ID yang digabung tidak dipindah otomatis: itu akan memindahkan hak akses.
const MERGE_BLOCKERS = [
  ["v8_organization_memberships", "organization_id=? AND membership_status IN ('pending','active')", "anggota akun"],
  ["organization_memberships", "organization_id=? AND membership_status IN ('pending','active')", "anggota akun lama"],
  ["v8_content_edit_permissions", "entity_type='organization' AND entity_id=? AND is_active=1", "izin edit akun"],
  ["film_edit_permissions", "organization_id=? AND permission_status IN ('pending','active')", "izin edit film"],
  ["v8_organization_profile_links", "organization_id=?", "tautan profil dari pemilik akun"],
  ["v8_organization_profile_posts", "organization_id=?", "postingan profil"],
  ["organization_verification_requests", "organization_id=? AND request_status='pending'", "pengajuan verifikasi tertunda"],
  ["v8_identity_claim_requests", "entity_type='organization' AND entity_id=? AND request_status='pending'", "klaim profil tertunda"],
  ["v8_permission_requests", "entity_type='organization' AND entity_id=? AND request_status='pending'", "permintaan akses tertunda"]
];
const isEmptyValue = value => value === null || value === undefined || String(value).trim() === "";

async function organizationAliases(db) {
  try {
    const rows = await db.prepare("SELECT a.alias_name,a.organization_id,a.merge_id,o.organization_name,o.organization_group FROM organization_aliases a JOIN organizations o ON o.organization_id=a.organization_id ORDER BY a.alias_name").all();
    return rows.results || [];
  } catch (error) {
    // Migrasi 0017 belum dijalankan.
    if (/no such table/i.test(String(error?.message || error))) return [];
    throw error;
  }
}

async function databaseTables(db) {
  const rows = await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  return new Set((rows.results || []).map(row => row.name));
}

async function planOrganizationMerge(db, keepId, mergeId) {
  if (!keepId || !mergeId) return { status: 400, error: "Pilih ID utama dan organisasi yang digabung." };
  if (keepId === mergeId) return { status: 400, error: "Pilih dua organisasi yang berbeda." };
  const find = db.prepare("SELECT * FROM organizations WHERE organization_id=?");
  const keep = await find.bind(keepId).first(), merged = await find.bind(mergeId).first();
  if (!keep || !merged) return { status: 404, error: "Organisasi tidak ditemukan." };
  if (keep.archived_at) return { status: 409, error: "ID utama sedang diarsipkan. Pilih organisasi yang aktif." };
  if (await db.prepare("SELECT 1 AS ok FROM organization_merges WHERE merged_id=? AND undone_at IS NULL").bind(mergeId).first()) {
    return { status: 409, error: "Organisasi ini sudah pernah digabung. Batalkan dulu lewat Riwayat." };
  }
  const tables = await databaseTables(db);
  const rows = async (table, sql, ...binds) => tables.has(table) ? (await db.prepare(sql).bind(...binds).all()).results || [] : [];

  const blockers = [];
  for (const [table, where, label] of MERGE_BLOCKERS) {
    const [row] = await rows(table, "SELECT COUNT(*) AS n FROM " + table + " WHERE " + where, mergeId);
    if (row?.n) blockers.push({ label, count: Number(row.n) });
  }

  const moved = {
    films: await rows("film_archive_metadata", "SELECT film_id AS id,studio_profile_slug AS slug FROM film_archive_metadata WHERE studio_organization_id=?", mergeId),
    film_links: (await rows("film_organizations", "SELECT rowid AS id FROM film_organizations WHERE organization_id=?", mergeId)).map(r => r.id),
    sources: (await rows("sources", "SELECT source_id AS id FROM sources WHERE entity_type='organization' AND entity_id=?", mergeId)).map(r => r.id),
    media: (await rows("media_assets", "SELECT asset_id AS id FROM media_assets WHERE entity_type='organization' AND entity_id=?", mergeId)).map(r => r.id),
    social: (await rows("organization_social_links", "SELECT provider AS id FROM organization_social_links WHERE organization_id=? AND provider NOT IN (SELECT provider FROM organization_social_links WHERE organization_id=?)", mergeId, keepId)).map(r => r.id),
    contributions: (await rows("v8_contributions", "SELECT contribution_id AS id FROM v8_contributions WHERE entity_type='organization' AND entity_id=? AND review_status='pending'", mergeId)).map(r => r.id),
    ips: await rows("ip_registry", "SELECT ip_id AS id,owner_profile_slug AS slug FROM ip_registry WHERE owner_organization_id=?", mergeId),
    profiles: []
  };
  const profiles = await rows("public_profiles", "SELECT public_profile_id AS id,slug,linked_organization_id AS owner FROM public_profiles WHERE linked_organization_id IN (?,?)", keepId, mergeId);
  const keptProfile = profiles.find(row => row.owner === keepId);
  if (!keptProfile) moved.profiles = profiles.filter(row => row.owner === mergeId).map(row => row.id);
  const profileSlug = keptProfile?.slug || profiles.find(row => row.owner === mergeId)?.slug || null;

  const filled = {};
  for (const field of MERGE_FILL_FIELDS) {
    if (field in keep && isEmptyValue(keep[field]) && !isEmptyValue(merged[field])) filled[field] = { from: keep[field] ?? null, to: merged[field] };
  }
  let accountText = null;
  const texts = await rows("organization_archive_metadata", "SELECT organization_id,social_account_text FROM organization_archive_metadata WHERE organization_id IN (?,?)", keepId, mergeId);
  const keptText = texts.find(row => row.organization_id === keepId), mergedText = texts.find(row => row.organization_id === mergeId);
  if (!isEmptyValue(mergedText?.social_account_text) && isEmptyValue(keptText?.social_account_text)) {
    accountText = { existed: Boolean(keptText), from: keptText?.social_account_text ?? null, to: mergedText.social_account_text };
  }
  // Film tanpa tautan ID tetapi memakai nama itu akan ikut lewat alias.
  const mergedKey = orgNameKey(merged.organization_name);
  const namedFilms = (await rows("films", "SELECT trim(legacy_studio_text) AS name,COUNT(*) AS n FROM films WHERE archived_at IS NULL AND legacy_studio_text IS NOT NULL GROUP BY trim(legacy_studio_text)"))
    .filter(row => orgNameKey(row.name) === mergedKey).reduce((total, row) => total + Number(row.n), 0);
  return { keep, merged, blockers, moved, filled, accountText, profileSlug, namedFilms };
}

function mergeSummary(plan) {
  const brief = row => ({ organization_id: row.organization_id, organization_name: row.organization_name, organization_group: row.organization_group, verification_status: row.verification_status });
  return {
    keep: brief(plan.keep), merged: brief(plan.merged), blockers: plan.blockers,
    changes: {
      ips: plan.moved.ips.length, films: plan.moved.films.length, named_films: plan.namedFilms, film_links: plan.moved.film_links.length, sources: plan.moved.sources.length, media: plan.moved.media.length,
      social_links: plan.moved.social, contributions: plan.moved.contributions.length, public_profile: plan.moved.profiles.length,
      filled_fields: [...Object.keys(plan.filled), ...(plan.accountText ? ["social_account"] : [])]
    }
  };
}

async function applyOrganizationMerge(db, plan) {
  const { keep, merged, moved, filled, accountText, profileSlug } = plan;
  const keepId = keep.organization_id, mergeId = merged.organization_id;
  const id = "merge_" + crypto.randomUUID().replace(/-/g, "");
  const list = values => JSON.stringify(values);
  const statements = [];
  const move = (values, sql, ...binds) => { if (values.length) statements.push(db.prepare(sql).bind(...binds, list(values))); };

  if (moved.films.length) statements.push(db.prepare("UPDATE film_archive_metadata SET studio_organization_id=?,studio_profile_slug=?,updated_at=CURRENT_TIMESTAMP WHERE studio_organization_id=?").bind(keepId, profileSlug, mergeId));
  if (moved.ips.length) statements.push(db.prepare("UPDATE ip_registry SET owner_organization_id=?,owner_profile_slug=?,updated_at=CURRENT_TIMESTAMP WHERE owner_organization_id=?").bind(keepId, profileSlug, mergeId));
  move(moved.film_links, "UPDATE OR IGNORE film_organizations SET organization_id=? WHERE rowid IN (SELECT value FROM json_each(?))", keepId);
  move(moved.sources, "UPDATE sources SET entity_id=? WHERE source_id IN (SELECT value FROM json_each(?))", keepId);
  move(moved.media, "UPDATE media_assets SET entity_id=?,updated_at=CURRENT_TIMESTAMP WHERE asset_id IN (SELECT value FROM json_each(?))", keepId);
  if (moved.social.length) statements.push(db.prepare("UPDATE organization_social_links SET organization_id=? WHERE organization_id=? AND provider IN (SELECT value FROM json_each(?))").bind(keepId, mergeId, list(moved.social)));
  move(moved.contributions, "UPDATE v8_contributions SET entity_id=? WHERE contribution_id IN (SELECT value FROM json_each(?))", keepId);
  move(moved.profiles, "UPDATE public_profiles SET linked_organization_id=? WHERE public_profile_id IN (SELECT value FROM json_each(?))", keepId);
  if (accountText) statements.push(db.prepare("INSERT INTO organization_archive_metadata(organization_id,social_account_text,updated_at) VALUES (?,?,CURRENT_TIMESTAMP) ON CONFLICT(organization_id) DO UPDATE SET social_account_text=excluded.social_account_text,updated_at=CURRENT_TIMESTAMP").bind(keepId, accountText.to));
  const fields = Object.keys(filled);
  if (fields.length) statements.push(db.prepare("UPDATE organizations SET " + fields.map(field => field + "=?").join(",") + ",updated_at=CURRENT_TIMESTAMP WHERE organization_id=?").bind(...fields.map(field => filled[field].to), keepId));
  statements.push(db.prepare("UPDATE organizations SET archived_at=COALESCE(archived_at,CURRENT_TIMESTAMP),updated_at=CURRENT_TIMESTAMP WHERE organization_id=?").bind(mergeId));

  // Alias lama milik organisasi yang digabung ikut pindah; nama resminya menjadi alias baru.
  const repointed = ((await db.prepare("SELECT alias_key FROM organization_aliases WHERE organization_id=?").bind(mergeId).all()).results || []).map(row => row.alias_key);
  if (repointed.length) statements.push(db.prepare("UPDATE organization_aliases SET organization_id=? WHERE organization_id=?").bind(keepId, mergeId));
  const aliasKey = orgNameKey(merged.organization_name);
  const previousAlias = aliasKey ? await db.prepare("SELECT alias_name,organization_id,merge_id FROM organization_aliases WHERE alias_key=?").bind(aliasKey).first() : null;
  if (aliasKey) statements.push(db.prepare("INSERT INTO organization_aliases(alias_key,alias_name,organization_id,merge_id) VALUES (?,?,?,?) ON CONFLICT(alias_key) DO UPDATE SET alias_name=excluded.alias_name,organization_id=excluded.organization_id,merge_id=excluded.merge_id").bind(aliasKey, merged.organization_name, keepId, id));

  const changes = { moved, filled, accountText, profileSlug, mergedArchivedAt: merged.archived_at ?? null, repointed, aliasKey, previousAlias: previousAlias || null };
  statements.push(db.prepare("INSERT INTO organization_merges(merge_id,kept_id,merged_id,kept_name,merged_name,changes_json) VALUES (?,?,?,?,?,?)")
    .bind(id, keepId, mergeId, keep.organization_name, merged.organization_name, JSON.stringify(changes)));
  await db.batch(statements);
  return id;
}

async function undoOrganizationMerge(db, id) {
  const merge = await db.prepare("SELECT * FROM organization_merges WHERE merge_id=?").bind(id).first();
  if (!merge) return { status: 404, error: "Catatan penggabungan tidak ditemukan." };
  if (merge.undone_at) return { status: 409, error: "Penggabungan ini sudah dibatalkan." };
  if (await db.prepare("SELECT 1 AS ok FROM organization_merges WHERE merged_id=? AND undone_at IS NULL").bind(merge.kept_id).first()) {
    return { status: 409, error: "ID utamanya sudah digabung lagi ke organisasi lain. Batalkan yang lebih baru dulu." };
  }
  const keepId = merge.kept_id, mergeId = merge.merged_id;
  const c = JSON.parse(merge.changes_json), moved = c.moved;
  const list = values => JSON.stringify(values);
  const statements = [];
  // Hanya baris yang masih menunjuk ke ID utama yang dikembalikan; perubahan sesudahnya tidak ditimpa.
  const back = (values, sql) => { if (values.length) statements.push(db.prepare(sql).bind(mergeId, keepId, list(values))); };
  for (const slug of new Set(moved.films.map(film => film.slug ?? null))) {
    statements.push(db.prepare("UPDATE film_archive_metadata SET studio_organization_id=?,studio_profile_slug=?,updated_at=CURRENT_TIMESTAMP WHERE studio_organization_id=? AND film_id IN (SELECT value FROM json_each(?))")
      .bind(mergeId, slug, keepId, list(moved.films.filter(film => (film.slug ?? null) === slug).map(film => film.id))));
  }
  for (const slug of new Set((moved.ips || []).map(ip => ip.slug ?? null))) {
    statements.push(db.prepare("UPDATE ip_registry SET owner_organization_id=?,owner_profile_slug=?,updated_at=CURRENT_TIMESTAMP WHERE owner_organization_id=? AND ip_id IN (SELECT value FROM json_each(?))")
      .bind(mergeId, slug, keepId, list(moved.ips.filter(ip => (ip.slug ?? null) === slug).map(ip => ip.id))));
  }
  back(moved.film_links, "UPDATE OR IGNORE film_organizations SET organization_id=? WHERE organization_id=? AND rowid IN (SELECT value FROM json_each(?))");
  back(moved.sources, "UPDATE sources SET entity_id=? WHERE entity_id=? AND source_id IN (SELECT value FROM json_each(?))");
  back(moved.media, "UPDATE media_assets SET entity_id=?,updated_at=CURRENT_TIMESTAMP WHERE entity_id=? AND asset_id IN (SELECT value FROM json_each(?))");
  back(moved.social, "UPDATE organization_social_links SET organization_id=? WHERE organization_id=? AND provider IN (SELECT value FROM json_each(?))");
  back(moved.contributions, "UPDATE v8_contributions SET entity_id=? WHERE entity_id=? AND contribution_id IN (SELECT value FROM json_each(?))");
  back(moved.profiles, "UPDATE public_profiles SET linked_organization_id=? WHERE linked_organization_id=? AND public_profile_id IN (SELECT value FROM json_each(?))");
  if (c.accountText) {
    statements.push(c.accountText.existed
      ? db.prepare("UPDATE organization_archive_metadata SET social_account_text=?,updated_at=CURRENT_TIMESTAMP WHERE organization_id=? AND social_account_text=?").bind(c.accountText.from, keepId, c.accountText.to)
      : db.prepare("DELETE FROM organization_archive_metadata WHERE organization_id=? AND social_account_text=?").bind(keepId, c.accountText.to));
  }
  for (const [field, value] of Object.entries(c.filled)) {
    if (!MERGE_FILL_FIELDS.includes(field)) continue;
    statements.push(db.prepare("UPDATE organizations SET " + field + "=?,updated_at=CURRENT_TIMESTAMP WHERE organization_id=? AND " + field + "=?").bind(value.from, keepId, value.to));
  }
  statements.push(db.prepare("UPDATE organizations SET archived_at=?,updated_at=CURRENT_TIMESTAMP WHERE organization_id=?").bind(c.mergedArchivedAt, mergeId));
  if (c.repointed.length) statements.push(db.prepare("UPDATE organization_aliases SET organization_id=? WHERE organization_id=? AND alias_key IN (SELECT value FROM json_each(?))").bind(mergeId, keepId, list(c.repointed)));
  if (c.aliasKey) {
    statements.push(db.prepare("DELETE FROM organization_aliases WHERE alias_key=? AND merge_id=?").bind(c.aliasKey, id));
    if (c.previousAlias) {
      // Alias yang tadinya sudah ada dikembalikan seperti semula.
      statements.push(db.prepare("INSERT OR IGNORE INTO organization_aliases(alias_key,alias_name,organization_id,merge_id) VALUES (?,?,?,?)")
        .bind(c.aliasKey, c.previousAlias.alias_name, c.previousAlias.organization_id, c.previousAlias.merge_id));
    }
  }
  statements.push(db.prepare("UPDATE organization_merges SET undone_at=CURRENT_TIMESTAMP WHERE merge_id=? AND undone_at IS NULL").bind(id));
  await db.batch(statements);
  return { status: 200 };
}

async function organizationMergeOverview(db) {
  const tables = await databaseTables(db);
  const rows = async (table, sql) => tables.has(table) ? (await db.prepare(sql).all()).results || [] : [];
  const organizations = await rows("organizations", "SELECT organization_id,organization_name,organization_group,verification_status,city_or_base,archived_at FROM organizations ORDER BY organization_name");
  const accounts = new Set();
  for (const [table, sql] of [
    ["public_profiles", "SELECT DISTINCT linked_organization_id AS id FROM public_profiles WHERE linked_organization_id IS NOT NULL"],
    ["v8_organization_memberships", "SELECT DISTINCT organization_id AS id FROM v8_organization_memberships WHERE membership_status='active'"]
  ]) for (const row of await rows(table, sql)) accounts.add(row.id);
  const aliases = await organizationAliases(db);
  // Jumlah film per organisasi: lewat tautan ID, atau nama studio pada film bila belum tertaut.
  const films = await rows("films", "SELECT trim(f.legacy_studio_text) AS name,am.studio_organization_id AS org FROM films f LEFT JOIN film_archive_metadata am ON am.film_id=f.film_id WHERE f.archived_at IS NULL");
  const owners = new Map(aliases.map(a => [orgNameKey(a.alias_name), a.organization_id]));
  for (const org of organizations) if (!org.archived_at) owners.set(orgNameKey(org.organization_name), org.organization_id);
  const counts = new Map(), unknown = new Map();
  const taken = new Set([...owners.keys(), ...organizations.map(org => orgNameKey(org.organization_name))]);
  const note = (name, field) => {
    const key = orgNameKey(name);
    if (!key || taken.has(key)) return;
    const entry = unknown.get(name) || { name, films: 0, ips: 0 };
    entry[field]++;
    unknown.set(name, entry);
  };
  for (const film of films) {
    const name = String(film.name || "");
    const owner = film.org || owners.get(orgNameKey(name));
    if (owner) counts.set(owner, (counts.get(owner) || 0) + 1);
    note(name, "films");
  }
  for (const ip of await rows("ip_registry", "SELECT trim(owner_organization_name) AS name FROM ip_registry WHERE archived_at IS NULL AND owner_organization_id IS NULL AND owner_organization_name IS NOT NULL")) note(String(ip.name || ""), "ips");
  for (const org of organizations) Object.assign(org, { films: counts.get(org.organization_id) || 0, has_account: accounts.has(org.organization_id) });
  const unlinked = [...unknown.values()].sort((a, b) => b.films + b.ips - a.films - a.ips || a.name.localeCompare(b.name));
  const merges = await rows("organization_merges", "SELECT merge_id,kept_id,merged_id,kept_name,merged_name,created_at,undone_at FROM organization_merges ORDER BY created_at DESC LIMIT 100");
  return { organizations, aliases, merges, unlinked };
}

async function handleOrganizationMerge(request, env, db, url, origin) {
  const ready = Boolean(await db.prepare("SELECT 1 AS ok FROM sqlite_master WHERE type='table' AND name='organization_merges'").first());
  if (!ready) {
    return json({ ok: false, ready: false, error: "Tabel alias belum ada. Backup D1, lalu jalankan database/migrations/0017_entity_merge.sql." }, request.method === "GET" ? 200 : 409, origin);
  }
  await ensureArchiveFilmMetadata(db);
  await ensureArchiveOrganizationMetadata(db);
  if (request.method === "GET") return json({ ok: true, ready: true, ...(await organizationMergeOverview(db)) }, 200, origin);
  if (request.method !== "POST") return json({ error: "Metode tidak didukung." }, 405, origin);
  const body = await request.json().catch(() => ({}));
  const action = String(body.action || "");
  const text = value => String(value || "").trim().slice(0, 200);

  if (action === "preview" || action === "merge") {
    const plan = await planOrganizationMerge(db, text(body.keep_id), text(body.merge_id));
    if (plan.error) return json({ error: plan.error }, plan.status, origin);
    if (action === "preview") return json({ ok: true, ...mergeSummary(plan) }, 200, origin);
    if (body.confirm !== true) return json({ error: "Konfirmasi diperlukan." }, 400, origin);
    if (plan.blockers.length) {
      return json({ error: "Tidak bisa digabung: organisasi ini masih punya " + plan.blockers.map(b => b.count + " " + b.label).join(", ") + ". Jadikan dia ID utama, atau selesaikan dulu akunnya." }, 409, origin);
    }
    const mergeId = await applyOrganizationMerge(db, plan);
    return json({ ok: true, merge_id: mergeId, ...mergeSummary(plan) }, 201, origin);
  }
  if (action === "undo") {
    const result = await undoOrganizationMerge(db, text(body.merge_id));
    return json(result.error ? { error: result.error } : { ok: true }, result.status, origin);
  }
  if (action === "alias_add") {
    const name = text(body.alias_name), key = orgNameKey(name), organizationId = text(body.organization_id);
    if (!key) return json({ error: "Isi nama lain (alias)." }, 400, origin);
    const organizations = (await db.prepare("SELECT organization_id,organization_name FROM organizations WHERE archived_at IS NULL").all()).results || [];
    const target = organizations.find(row => row.organization_id === organizationId);
    if (!target) return json({ error: "Pilih organisasi tujuan yang aktif." }, 404, origin);
    if (name === target.organization_name) return json({ error: "Nama itu sudah nama resminya." }, 400, origin);
    const clash = organizations.find(row => row.organization_id !== organizationId && orgNameKey(row.organization_name) === key);
    if (clash) return json({ error: "Nama itu dipakai organisasi aktif lain (" + clash.organization_name + "). Gunakan Gabungkan." }, 409, origin);
    const existing = await db.prepare("SELECT organization_id FROM organization_aliases WHERE alias_key=?").bind(key).first();
    if (existing) return json({ error: existing.organization_id === organizationId ? "Alias itu sudah tercatat." : "Alias itu sudah dipakai organisasi lain." }, 409, origin);
    await db.prepare("INSERT INTO organization_aliases(alias_key,alias_name,organization_id) VALUES (?,?,?)").bind(key, name, organizationId).run();
    return json({ ok: true }, 201, origin);
  }
  if (action === "alias_remove") {
    const key = orgNameKey(text(body.alias_name));
    const existing = await db.prepare("SELECT merge_id FROM organization_aliases WHERE alias_key=?").bind(key).first();
    if (!existing) return json({ error: "Alias tidak ditemukan." }, 404, origin);
    if (existing.merge_id) return json({ error: "Alias ini berasal dari penggabungan. Batalkan penggabungannya lewat Riwayat." }, 409, origin);
    await db.prepare("DELETE FROM organization_aliases WHERE alias_key=?").bind(key).run();
    return json({ ok: true }, 200, origin);
  }
  return json({ error: "Aksi tidak dikenal." }, 400, origin);
}

async function proxySiparalokaKnowledgeAdmin(request,env,url,origin){
  const token=String(env.SIPARALOKA_KB_ADMIN_TOKEN||"");
  if(token.length<32)return json({
    error:"Koneksi Knowledge Center belum dikonfigurasi. Secret server SIPARALOKA_KB_ADMIN_TOKEN belum tersedia.",
    code:"knowledge_proxy_not_configured"
  },503,origin);
  if(!["GET","POST","PATCH"].includes(request.method)){
    return json({error:"Metode Knowledge Center tidak diizinkan."},405,origin);
  }
  const base=String(env.SIPARALOKA_KB_API_BASE||"https://siparaloka-ai.augies270.workers.dev").replace(/\/$/,"");
  let target;
  try{
    target=new URL(url.pathname+url.search,base);
    if(target.protocol!=="https:")throw new Error("HTTPS required");
  }catch{
    return json({error:"Alamat layanan Knowledge Center tidak valid."},503,origin);
  }
  const headers=new Headers({
    "Accept":"application/json",
    "Authorization":"Bearer "+token
  });
  let body;
  if(request.method!=="GET"){
    const contentType=request.headers.get("Content-Type")||"";
    if(!contentType.toLowerCase().includes("application/json")){
      return json({error:"Knowledge Center hanya menerima application/json."},415,origin);
    }
    body=await request.text();
    if(new TextEncoder().encode(body).length>750000){
      return json({error:"Payload Knowledge Center melebihi 750 KB."},413,origin);
    }
    headers.set("Content-Type","application/json");
  }
  const service=env.SIPARALOKA_KB;
  if(!service||typeof service.fetch!=="function"){
    return json({error:"Service Binding SIPARALOKA_KB belum terhubung ke Worker siparaloka-ai.",code:"knowledge_service_binding_missing"},503,origin);
  }
  try{
    const upstreamRequest=new Request(target.toString(),{
      method:request.method,
      headers,
      ...(body!==undefined?{body}:{}),
      redirect:"manual"
    });
    const upstream=await service.fetch(upstreamRequest);
    const raw=await upstream.text();
    let data;
    try{data=raw?JSON.parse(raw):{ok:upstream.ok};}
    catch{return json({error:"Layanan Siparaloka mengirim respons non-JSON.",code:"knowledge_upstream_invalid"},502,origin);}
    return json(data,upstream.status,origin);
  }catch(error){
    return json({
      error:"Tidak dapat menghubungi layanan Knowledge Center Siparaloka.",
      code:"knowledge_upstream_unavailable"
    },502,origin);
  }
}

async function diagnoseSiparalokaKnowledgeAdmin(env,origin){
  const token=String(env.SIPARALOKA_KB_ADMIN_TOKEN||"");
  if(token.length<32){
    return json({
      ok:false,
      code:"knowledge_proxy_not_configured",
      error:"Secret SIPARALOKA_KB_ADMIN_TOKEN belum tersedia atau kurang dari 32 karakter pada Worker animasipar-api."
    },200,origin);
  }
  const base=String(env.SIPARALOKA_KB_API_BASE||"https://siparaloka-ai.augies270.workers.dev").replace(/\/$/,"");
  let target;
  try{
    target=new URL("/api/v1/admin/knowledge/documents?limit=1",base);
    if(target.protocol!=="https:")throw new Error("HTTPS required");
  }catch{
    return json({
      ok:false,
      code:"knowledge_proxy_invalid_base",
      error:"Alamat Worker Siparaloka pada konfigurasi API tidak valid."
    },200,origin);
  }
  const service=env.SIPARALOKA_KB;
  if(!service||typeof service.fetch!=="function"){
    return json({
      ok:false,
      code:"knowledge_service_binding_missing",
      error:"Service Binding SIPARALOKA_KB belum terhubung ke Worker siparaloka-ai."
    },200,origin);
  }
  try{
    const upstreamRequest=new Request(target.toString(),{
      method:"GET",
      headers:{
        "Accept":"application/json",
        "Authorization":"Bearer "+token
      },
      redirect:"manual"
    });
    const upstream=await service.fetch(upstreamRequest);
    const contentType=String(upstream.headers.get("content-type")||"");
    const raw=await upstream.text();
    let data=null;
    try{data=raw?JSON.parse(raw):null;}catch{}
    if(!data||typeof data!=="object"||Array.isArray(data)){
      return json({
        ok:false,
        code:"knowledge_upstream_invalid",
        upstream_status:upstream.status,
        upstream_content_type:contentType,
        error:"Worker siparaloka-ai mengirim respons non-JSON (HTTP "+upstream.status+")."
      },200,origin);
    }
    if(!upstream.ok||data.ok!==true||!Array.isArray(data.results)||!Number.isFinite(Number(data.total))){
      const code=String(data.code||"upstream_http_error");
      let message="Siparaloka menolak pemeriksaan Knowledge Base (HTTP "+upstream.status+", kode "+code+").";
      if(code==="unauthorized")message="Secret SIPARALOKA_KB_ADMIN_TOKEN pada animasipar-api tidak cocok dengan KB_ADMIN_TOKEN pada siparaloka-ai.";
      else if(code==="admin_not_configured")message="Secret KB_ADMIN_TOKEN belum terbaca pada Worker siparaloka-ai.";
      else if(code==="knowledge_database_not_configured")message="Database D1 KB_DB belum terhubung pada Worker siparaloka-ai.";
      else if(code==="knowledge_proxy_not_configured")message="Secret proxy Knowledge Center belum tersedia pada Worker animasipar-api.";
      return json({
        ok:false,
        code,
        upstream_status:upstream.status,
        error:message
      },200,origin);
    }
    return json({
      ok:true,
      code:"knowledge_proxy_connected",
      upstream_status:upstream.status,
      message:"Koneksi Knowledge Center berhasil."
    },200,origin);
  }catch{
    return json({
      ok:false,
      code:"knowledge_upstream_unavailable",
      error:"Worker animasipar-api tidak dapat menjangkau siparaloka-ai. Periksa status dan URL Worker Siparaloka."
    },200,origin);
  }
}

async function handleAdmin(request, env, db, url, origin) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401, origin);
  if(url.pathname==="/api/v1/admin/knowledge/diagnostics"){
    if(request.method!=="GET")return json({ok:false,error:"Metode diagnostik hanya GET."},405,origin);
    return await diagnoseSiparalokaKnowledgeAdmin(env,origin);
  }
  if(url.pathname.startsWith("/api/v1/admin/knowledge")){
    return await proxySiparalokaKnowledgeAdmin(request,env,url,origin);
  }

  // Presence is now derived from active WebSocket sessions in Durable Objects, not D1.
  if (request.method !== "GET") adminListCountCache.clear();


  const ipAdminMatch=url.pathname.match(/^\/api\/v1\/admin\/ips(?:\/([^/]+)(\/archive)?)?$/);
  if(ipAdminMatch){
    try{await ensureIpArchiveSchema(db);}catch(error){return json({error:"Skema Arsip IP belum siap: "+String(error?.message||error).slice(0,240)},503,origin);}
    const id=ipAdminMatch[1]?decodeURIComponent(ipAdminMatch[1]):null;
    const archive=!!ipAdminMatch[2];
    if(request.method==="GET"&&!id){
      const page=adminListWindow(url);
      const search=adminSearchFilter(page.q,["i.ip_id","i.ip_name","i.ip_slug","i.ip_name_alt","i.ip_stage","i.ip_type","i.ip_category","i.creator_name","i.owner_organization_name","i.description"]);
      const verification=String(url.searchParams.get("verification")||"");
      const publication=String(url.searchParams.get("publication")||"");
      const where=publication==="archived"?["(i.archived_at IS NOT NULL OR i.publication_status='archived')"]:["i.archived_at IS NULL"],binds=[...search.binds];
      if(search.sql)where.push(search.sql.replace(/^ WHERE /,""));
      if(["needs_review","pending","verified","unverified","rejected"].includes(verification)){where.push("i.verification_status=?");binds.push(verification);}
      if(["draft","published"].includes(publication)){where.push("i.publication_status=?");binds.push(publication);}
      const status=String(url.searchParams.get("status")||"");
      if(status){where.push("i.status=?");binds.push(status);}
      const count=page.all?null:await cachedAdminListCount("ips|"+page.q.toLocaleLowerCase("id-ID")+"|"+verification+"|"+publication+"|"+status,db.prepare("SELECT COUNT(*) AS total FROM ip_registry i WHERE "+where.join(" AND ")).bind(...binds));
      const rows=await db.prepare("SELECT i.* FROM ip_registry i WHERE "+where.join(" AND ")+" ORDER BY "+adminOrder(String(url.searchParams.get("sort")||""),"i","ip_name","i.ip_name COLLATE NOCASE")+" LIMIT ? OFFSET ?").bind(...binds,page.all?10000:page.limit,page.offset).all();
      const results=rows.results||[],total=page.all?results.length:Number(count||0);
      return json({ok:true,count:total,total,page:page.all?1:page.page,page_size:page.all?results.length:page.limit,total_pages:Math.max(1,Math.ceil(total/Math.max(1,page.limit))),results},200,origin);
    }
    if(request.method==="POST"&&!id){
      try{await ensureIpArchiveRightsSchema(db);}catch(error){return json({error:"Skema metadata hak IP belum siap: "+String(error?.message||error).slice(0,240)},503,origin);}
      const body=await request.json().catch(()=>null);
      if(!body||typeof body!=="object"||Array.isArray(body))return json({error:"JSON body tidak valid."},400,origin);
      const name=String(body.ip_name||"").trim().slice(0,240),slug=String(body.ip_slug||"").trim().toLowerCase();
      const ipId=String(body.ip_id||("ip_"+crypto.randomUUID().replace(/-/g,""))).trim();
      if(!name||!slug)return json({error:"Nama IP dan slug wajib diisi."},400,origin);
      if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return json({error:"Slug IP hanya boleh berisi huruf kecil, angka, dan tanda hubung."},400,origin);
      if(!/^[A-Za-z0-9_-]{2,120}$/.test(ipId))return json({error:"ip_id tidak valid."},400,origin);
      const year=body.first_release_year==null||body.first_release_year===""?null:Number(body.first_release_year);
      if(year!==null&&(!Number.isInteger(year)||year<1800||year>2100))return json({error:"Tahun rilis pertama tidak valid."},400,origin);
      for(const field of ["source_url","banner_url","poster_url","rights_evidence_url","djki_recordation_url"]){const value=String(body[field]||"").trim();if(value&&!validHttps(value))return json({error:field+" harus berupa URL HTTPS."},400,origin);}
      const rightsStatus=String(body.rights_status||"unknown"),djkiStatus=String(body.djki_recordation_status||"unknown");
      if(!["unknown","creator_claimed","evidence_reviewed","licensed","disputed","public_domain_claimed"].includes(rightsStatus))return json({error:"Status hak cipta IP tidak valid."},400,origin);
      if(!["unknown","not_recorded","submitted","recorded","rejected"].includes(djkiStatus))return json({error:"Status pencatatan DJKI tidak valid."},400,origin);
      if(djkiStatus==="recorded"&&!String(body.djki_recordation_number||"").trim())return json({error:"Nomor pencatatan wajib diisi jika status DJKI tercatat."},400,origin);
      const verification=String(body.verification_status||"needs_review"),publication=String(body.publication_status||"draft");
      if(!["needs_review","pending","verified","unverified","rejected"].includes(verification)||!["draft","published","archived"].includes(publication))return json({error:"Status verifikasi atau publikasi tidak valid."},400,origin);
      const fields=["ip_stage","ip_type","ip_category","work_format","creator_name","owner_organization_name","owner_organization_id","owner_profile_slug","rights_holder_name","rights_status","rights_evidence_url","rights_license_name","rights_notes","djki_recordation_status","djki_recordation_number","djki_recordation_url","status","description","ip_name_alt","notes","source_url","source_title","collection_note","banner_url","poster_url","poster_alt_text"];
      const values=fields.map(field=>field==="rights_status"?rightsStatus:field==="djki_recordation_status"?djkiStatus:(String(body[field]??"").trim()||null));
      try{
        await db.prepare("INSERT INTO ip_registry(ip_id,ip_name,ip_slug,"+fields.join(",")+",first_release_year,verification_status,publication_status,created_at,updated_at) VALUES(?,?,?,"+fields.map(()=>"?").join(",")+",?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)")
          .bind(ipId,name,slug,...values,year,verification,publication).run();
      }catch(error){return json({error:/UNIQUE|constraint/i.test(String(error?.message||error))?"ID atau slug IP sudah digunakan.":String(error?.message||error).slice(0,240)},409,origin);}
      return json({ok:true,id:ipId,ip_id:ipId,message:"Entri IP tersimpan sebagai arsip untuk ditinjau."},201,origin);
    }
    if(request.method==="PATCH"&&id&&!archive){
      try{await ensureIpArchiveRightsSchema(db);}catch(error){return json({error:"Skema metadata hak IP belum siap: "+String(error?.message||error).slice(0,240)},503,origin);}
      const body=await request.json().catch(()=>null);
      if(!body||typeof body!=="object"||Array.isArray(body))return json({error:"JSON body tidak valid."},400,origin);
      const current=await db.prepare("SELECT * FROM ip_registry WHERE ip_id=? AND archived_at IS NULL").bind(id).first();
      if(!current)return json({error:"Entri IP tidak ditemukan."},404,origin);
      const allowed=["ip_name","ip_slug","ip_stage","ip_type","ip_category","work_format","first_release_year","creator_name","owner_organization_name","status","description","ip_name_alt","notes","source_url","verification_status","publication_status","source_title","collection_note","owner_organization_id","owner_profile_slug","rights_holder_name","rights_status","rights_evidence_url","rights_license_name","rights_notes","djki_recordation_status","djki_recordation_number","djki_recordation_url","banner_url","poster_url","poster_alt_text"];
      const data={};
      for(const field of allowed)if(Object.prototype.hasOwnProperty.call(body,field))data[field]=body[field]==="__CLEAR__"?null:(typeof body[field]==="string"?body[field].trim():body[field]);
      const merged={...current,...data};
      if(!String(merged.ip_name||"").trim()||!String(merged.ip_slug||"").trim())return json({error:"Nama IP dan slug wajib diisi."},400,origin);
      merged.ip_slug=String(merged.ip_slug).toLowerCase();
      if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(merged.ip_slug))return json({error:"Slug IP hanya boleh berisi huruf kecil, angka, dan tanda hubung."},400,origin);
      if(merged.first_release_year!==null&&merged.first_release_year!==""&&(!Number.isInteger(Number(merged.first_release_year))||Number(merged.first_release_year)<1800||Number(merged.first_release_year)>2100))return json({error:"Tahun rilis pertama tidak valid."},400,origin);
      if(!["needs_review","pending","verified","unverified","rejected"].includes(String(merged.verification_status))||!["draft","published","archived"].includes(String(merged.publication_status)))return json({error:"Status verifikasi atau publikasi tidak valid."},400,origin);
      if(!["unknown","creator_claimed","evidence_reviewed","licensed","disputed","public_domain_claimed"].includes(String(merged.rights_status||"unknown")))return json({error:"Status hak cipta IP tidak valid."},400,origin);
      if(!["unknown","not_recorded","submitted","recorded","rejected"].includes(String(merged.djki_recordation_status||"unknown")))return json({error:"Status pencatatan DJKI tidak valid."},400,origin);
      if(merged.djki_recordation_status==="recorded"&&!String(merged.djki_recordation_number||"").trim())return json({error:"Nomor pencatatan wajib diisi jika status DJKI tercatat."},400,origin);
      for(const field of ["source_url","banner_url","poster_url","rights_evidence_url","djki_recordation_url"]){const value=String(merged[field]||"").trim();if(value&&!validHttps(value))return json({error:field+" harus berupa URL HTTPS."},400,origin);}
      const fields=Object.keys(data);
      if(fields.length){
        try{
          const sets=fields.map(field=>field+"=?").concat(["updated_at=CURRENT_TIMESTAMP"]).join(",");
          await db.prepare("UPDATE ip_registry SET "+sets+" WHERE ip_id=?").bind(...fields.map(field=>field==="first_release_year"?(data[field]===""?null:data[field]):data[field]),id).run();
        }catch(error){return json({error:/UNIQUE|constraint/i.test(String(error?.message||error))?"Slug IP sudah digunakan.":String(error?.message||error).slice(0,240)},409,origin);}
      }
      return json({ok:true,ip_id:id,changes:fields.length},200,origin);
    }
    if(request.method==="POST"&&id&&archive){
      const result=await db.prepare("UPDATE ip_registry SET archived_at=CURRENT_TIMESTAMP,publication_status='archived',updated_at=CURRENT_TIMESTAMP WHERE ip_id=? AND archived_at IS NULL").bind(id).run();
      return result.meta?.changes?json({ok:true,archived:true},200,origin):json({error:"Entri IP tidak ditemukan."},404,origin);
    }
    return json({error:"Method not allowed"},405,origin);
  }

  if (url.pathname === "/api/v1/admin/check" && request.method === "GET") {
    return json({ ok: true, message: "Admin API terhubung. Versi AnimaSipar - Sistem v1." }, 200, origin);
  }
  if (url.pathname === "/api/v1/admin/system-status" && request.method === "GET") {
    return json({ok:true,...(await getSystemStatus(db))},200,origin);
  }
  if (url.pathname === "/api/v1/admin/review-summary" && request.method === "GET") {
    try { await ensureV8(db); await ensureFilmCreditSchema(db); }
    catch(error) { return json({error:"Antrean review belum siap.",detail:String(error?.message||error).slice(0,300)},503,origin); }
    const checks=await Promise.all([
      db.prepare("SELECT COUNT(*) AS n FROM v8_accounts WHERE account_status='active' AND verification_status IN ('pending','unverified')").first(),
      db.prepare("SELECT COUNT(*) AS n FROM v8_identity_claim_requests WHERE request_status='pending'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM v8_contributions WHERE review_status='pending'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM v8_comments WHERE moderation_status='pending'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM media_assets WHERE archived_at IS NULL AND approval_status='pending'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM v8_profile_media WHERE rights_status='unverified'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM v8_organization_memberships WHERE membership_status='pending'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM v8_permission_requests WHERE request_status='pending'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM v8_film_credit_requests WHERE request_status='pending'").first()
    ]);
    const keys=["accounts","identity_claims","contributions","comments","media","profile_media","memberships","permissions","credits"];
    const counts={};let total=0;
    keys.forEach((name,index)=>{counts[name]=Number(checks[index]?.n||0);total+=counts[name];});
    return json({ok:true,total_pending:total,counts,checked_at:new Date().toISOString()},200,origin);
  }
  if (url.pathname === "/api/v1/admin/film-credit-requests" && request.method === "GET") {
    try { await ensureV8(db); await ensureFilmCreditSchema(db); }
    catch(error) { return json({error:"Antrean kredit belum siap.",detail:String(error?.message||error).slice(0,300)},503,origin); }
    const status=String(url.searchParams.get("status")||"pending");
    if(!["pending","approved","rejected","needs_information","all"].includes(status)) return json({error:"Filter status kredit tidak valid."},400,origin);
    const where=status==="all"?"":"WHERE r.request_status=?";
    const rows=await db.prepare("SELECT r.credit_request_id,r.film_id,f.title AS film_title,r.account_id,a.full_name,a.display_name,a.username,r.role_key,r.role_label,r.contributor_note,r.source_url,r.request_status,r.created_at FROM v8_film_credit_requests r JOIN films f ON f.film_id=r.film_id JOIN v8_accounts a ON a.account_id=r.account_id "+where+" ORDER BY r.created_at ASC LIMIT 300").bind(...(status==="all"?[]:[status])).all();
    return json({ok:true,status,count:rows.results?.length||0,results:rows.results||[]},200,origin);
  }
  if (url.pathname.startsWith("/api/v1/admin/film-credit-requests/") && request.method === "PATCH") {
    try { await ensureV8(db); await ensureFilmCreditSchema(db); }
    catch(error) { return json({error:"Antrean kredit belum siap.",detail:String(error?.message||error).slice(0,300)},503,origin); }
    const id=decodeURIComponent(url.pathname.slice("/api/v1/admin/film-credit-requests/".length));
    const body=await request.json().catch(()=>({}));
    const status=String(body.request_status||"");
    if(!["approved","rejected","needs_information"].includes(status)) return json({error:"Status usulan kredit tidak valid."},400,origin);
    const row=await db.prepare("SELECT credit_request_id FROM v8_film_credit_requests WHERE credit_request_id=? AND request_status='pending'").bind(id).first();
    if(!row) return json({error:"Usulan kredit tidak ditemukan atau sudah diproses."},404,origin);
    await db.prepare("UPDATE v8_film_credit_requests SET request_status=?,reviewer_note=?,reviewed_by='admin_api',reviewed_at=CURRENT_TIMESTAMP WHERE credit_request_id=?").bind(status,String(body.reviewer_note||"").slice(0,1000),id).run();
    return json({ok:true,credit_request_id:id,request_status:status,message:status==="approved"?"Kredit disetujui dan ditampilkan pada detail film.":"Status usulan kredit diperbarui."},200,origin);
  }



  if (url.pathname === "/api/v1/admin/poster-migration/scan" && request.method === "GET") {
    return await handlePosterMigrationScan(env, db, url, origin);
  }
  if (url.pathname === "/api/v1/admin/poster-migration/stage" && request.method === "POST") {
    return await handlePosterMigrationStage(request, env, db, origin);
  }
  if (url.pathname === "/api/v1/admin/poster-migration/publish" && request.method === "POST") {
    return await handlePosterMigrationPublish(request, env, db, origin);
  }

  if (url.pathname === "/api/v1/admin/asset-backups") return handleAssetBackups(request, env, db, url, origin);
  if (url.pathname === "/api/v1/admin/organization-merge") return handleOrganizationMerge(request, env, db, url, origin);
  if (url.pathname === "/api/v1/admin/media-audit" && request.method === "GET") {
    const blocked = await requireV6(db, origin);
    if (blocked) return blocked;
    try {
      const auditCtes = `
        WITH legacy_refs AS (
          SELECT poster_asset_id AS asset_id FROM films WHERE poster_asset_id IS NOT NULL AND TRIM(poster_asset_id)<>''
          UNION ALL
          SELECT logo_asset_id AS asset_id FROM organizations WHERE logo_asset_id IS NOT NULL AND TRIM(logo_asset_id)<>''
          UNION ALL
          SELECT poster_asset_id AS asset_id FROM festival_events WHERE poster_asset_id IS NOT NULL AND TRIM(poster_asset_id)<>''
        ),
        legacy_counts AS (
          SELECT asset_id,COUNT(*) AS legacy_ref_count FROM legacy_refs GROUP BY asset_id
        ),
        active_assignments AS (
          SELECT assignment_id,film_id,asset_id,media_role,is_primary
          FROM film_media_assignments
          WHERE is_active=1 AND archived_at IS NULL
        ),
        assignment_counts AS (
          SELECT asset_id,COUNT(*) AS active_assignment_count,
            SUM(CASE WHEN media_role='poster' THEN 1 ELSE 0 END) AS active_poster_assignment_count
          FROM active_assignments GROUP BY asset_id
        ),
        active_media AS (
          SELECT m.asset_id,m.entity_type,m.entity_id,m.asset_role,m.public_url,m.source_url,m.alt_text,
            m.mime_type,m.file_size_bytes,m.license_status,m.approval_status,m.created_at,
            COALESCE(l.legacy_ref_count,0) AS legacy_ref_count,
            COALESCE(a.active_assignment_count,0) AS active_assignment_count,
            COALESCE(a.active_poster_assignment_count,0) AS active_poster_assignment_count,
            CASE
              WHEN (
                LOWER(COALESCE(m.mime_type,'')) LIKE 'image/%'
                OR LOWER(SUBSTR(COALESCE(m.public_url,''),1,INSTR(COALESCE(m.public_url,'')||'?','?')-1)) GLOB '*.jpg'
                OR LOWER(SUBSTR(COALESCE(m.public_url,''),1,INSTR(COALESCE(m.public_url,'')||'?','?')-1)) GLOB '*.jpeg'
                OR LOWER(SUBSTR(COALESCE(m.public_url,''),1,INSTR(COALESCE(m.public_url,'')||'?','?')-1)) GLOB '*.png'
                OR LOWER(SUBSTR(COALESCE(m.public_url,''),1,INSTR(COALESCE(m.public_url,'')||'?','?')-1)) GLOB '*.webp'
                OR LOWER(SUBSTR(COALESCE(m.public_url,''),1,INSTR(COALESCE(m.public_url,'')||'?','?')-1)) GLOB '*.gif'
                OR LOWER(SUBSTR(COALESCE(m.public_url,''),1,INSTR(COALESCE(m.public_url,'')||'?','?')-1)) GLOB '*.avif'
              )
              AND NOT (
                LOWER(COALESCE(m.public_url,'')) LIKE '%instagram.com/%'
                OR LOWER(COALESCE(m.public_url,'')) LIKE '%facebook.com/%'
                OR LOWER(COALESCE(m.public_url,'')) LIKE '%threads.net/%'
                OR LOWER(COALESCE(m.public_url,'')) LIKE '%tiktok.com/%'
                OR LOWER(COALESCE(m.public_url,'')) LIKE '%x.com/%'
                OR LOWER(COALESCE(m.public_url,'')) LIKE '%twitter.com/%'
                OR LOWER(COALESCE(m.public_url,'')) LIKE '%pinterest.com/%'
                OR LOWER(COALESCE(m.public_url,'')) LIKE '%youtube.com/%'
                OR LOWER(COALESCE(m.public_url,'')) LIKE '%vimeo.com/%'
                OR LOWER(COALESCE(m.public_url,'')) LIKE '%wikipedia.org/wiki/%'
                OR LOWER(COALESCE(m.public_url,'')) LIKE '%artstation.com/artwork/%'
                OR LOWER(COALESCE(m.public_url,'')) LIKE '%blenderartists.org/t/%'
              )
              THEN 1 ELSE 0
            END AS direct_image_candidate
          FROM media_assets m
          LEFT JOIN legacy_counts l ON l.asset_id=m.asset_id
          LEFT JOIN assignment_counts a ON a.asset_id=m.asset_id
          WHERE m.archived_at IS NULL
        )
      `;
      const summary = await db.prepare(auditCtes+`
        SELECT
          COUNT(*) AS active_assets,
          (SELECT COUNT(*) FROM media_assets WHERE archived_at IS NOT NULL) AS archived_assets,
          SUM(CASE WHEN approval_status='approved' THEN 1 ELSE 0 END) AS approved_assets,
          SUM(CASE WHEN approval_status='pending' THEN 1 ELSE 0 END) AS pending_assets,
          SUM(CASE WHEN approval_status='rejected' THEN 1 ELSE 0 END) AS rejected_assets,
          SUM(CASE WHEN asset_role='poster' THEN 1 ELSE 0 END) AS active_poster_assets,
          SUM(CASE WHEN asset_role='logo' THEN 1 ELSE 0 END) AS active_logo_assets,
          SUM(CASE WHEN public_url IS NULL OR TRIM(public_url)='' THEN 1 ELSE 0 END) AS missing_public_url_assets,
          SUM(CASE WHEN public_url IS NOT NULL AND TRIM(public_url)<>'' AND direct_image_candidate=0 THEN 1 ELSE 0 END) AS non_direct_reference_urls,
          SUM(CASE WHEN legacy_ref_count=0 AND active_assignment_count=0 THEN 1 ELSE 0 END) AS unlinked_active_assets,
          SUM(CASE WHEN COALESCE(license_status,'unknown') IN ('unknown','unverified','') THEN 1 ELSE 0 END) AS unknown_license_assets,
          SUM(CASE WHEN asset_role IN ('poster','logo') AND (
            public_url IS NULL OR TRIM(public_url)='' OR direct_image_candidate=0
            OR (legacy_ref_count=0 AND active_assignment_count=0)
            OR COALESCE(approval_status,'')<>'approved'
            OR COALESCE(license_status,'unknown') IN ('unknown','unverified','')
          ) THEN 1 ELSE 0 END) AS flagged_poster_logo_assets,
          (SELECT COUNT(*) FROM active_assignments) AS active_assignments,
          (SELECT COUNT(*) FROM active_assignments WHERE media_role='poster') AS active_poster_assignments,
          (SELECT COUNT(*) FROM active_assignments a LEFT JOIN active_media m ON m.asset_id=a.asset_id
            WHERE a.media_role='poster' AND (m.asset_id IS NULL OR COALESCE(m.approval_status,'')<>'approved')) AS poster_assignments_not_approved,
          (SELECT COUNT(*) FROM active_assignments a
            LEFT JOIN films f ON f.film_id=a.film_id
            LEFT JOIN active_media m ON m.asset_id=a.asset_id
            WHERE f.film_id IS NULL OR f.archived_at IS NOT NULL OR m.asset_id IS NULL) AS orphan_active_assignments,
          (SELECT COUNT(*) FROM (
            SELECT film_id FROM active_assignments
            WHERE media_role='poster' AND is_primary=1
            GROUP BY film_id HAVING COUNT(*)>1
          )) AS duplicate_primary_poster_films,
          (SELECT COUNT(*) FROM legacy_refs r
            LEFT JOIN media_assets m ON m.asset_id=r.asset_id
            WHERE m.asset_id IS NULL OR m.archived_at IS NOT NULL) AS broken_legacy_pointers,
          (SELECT COUNT(*) FROM films f
            WHERE f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified'
            AND NOT EXISTS (
              SELECT 1 FROM active_media m
              WHERE m.asset_role='poster' AND m.approval_status='approved' AND m.public_url IS NOT NULL AND TRIM(m.public_url)<>''
                AND (m.asset_id=f.poster_asset_id OR EXISTS (
                  SELECT 1 FROM active_assignments a
                  WHERE a.film_id=f.film_id AND a.asset_id=m.asset_id AND a.media_role='poster'
                ))
            )) AS public_films_missing_approved_poster,
          (SELECT COUNT(*) FROM films f
            WHERE f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified'
            AND EXISTS (
              SELECT 1 FROM active_media m
              WHERE m.asset_role='poster' AND m.approval_status='approved' AND m.public_url IS NOT NULL AND TRIM(m.public_url)<>''
                AND m.direct_image_candidate=0
                AND (m.asset_id=f.poster_asset_id OR EXISTS (
                  SELECT 1 FROM active_assignments a
                  WHERE a.film_id=f.film_id AND a.asset_id=m.asset_id AND a.media_role='poster'
                ))
            )) AS public_films_with_non_direct_approved_poster
        FROM active_media
      `).first();
      const sampleResult = await db.prepare(auditCtes+`
        SELECT m.asset_id,m.entity_type,m.entity_id,m.asset_role,m.public_url,m.source_url,m.alt_text,
          m.mime_type,m.file_size_bytes,m.license_status,m.approval_status,m.created_at,
          m.legacy_ref_count,m.active_assignment_count,m.active_poster_assignment_count,m.direct_image_candidate,
          CASE
            WHEN m.entity_type='film' THEN (SELECT f.title FROM films f WHERE f.film_id=m.entity_id LIMIT 1)
            WHEN m.entity_type='organization' THEN (SELECT o.organization_name FROM organizations o WHERE o.organization_id=m.entity_id LIMIT 1)
            WHEN m.entity_type='event' THEN (SELECT e.event_name FROM festival_events e WHERE e.event_id=m.entity_id LIMIT 1)
            ELSE NULL
          END AS entity_name
        FROM active_media m
        WHERE m.asset_role IN ('poster','logo') AND (
          m.public_url IS NULL OR TRIM(m.public_url)='' OR m.direct_image_candidate=0
          OR (m.legacy_ref_count=0 AND m.active_assignment_count=0)
          OR COALESCE(m.approval_status,'')<>'approved'
          OR COALESCE(m.license_status,'unknown') IN ('unknown','unverified','')
        )
        ORDER BY CASE WHEN m.public_url IS NULL OR TRIM(m.public_url)='' THEN 0
          WHEN m.direct_image_candidate=0 THEN 1
          WHEN m.approval_status<>'approved' THEN 2 ELSE 3 END,m.created_at DESC
        LIMIT 40
      `).all();
      const samples=(await attachMediaSources(db,sampleResult.results||[])).map(item=>{
        const issues=[];
        if(!item.public_url||!String(item.public_url).trim()) issues.push("URL gambar kosong");
        else if(!Number(item.direct_image_candidate)) issues.push("URL bukan kandidat file gambar langsung");
        if(Number(item.legacy_ref_count)===0&&Number(item.active_assignment_count)===0) issues.push("Belum tertaut ke film/organisasi/acara");
        if(item.approval_status!=="approved") issues.push(item.approval_status==="rejected"?"Media ditolak":"Belum disetujui");
        if(!item.license_status||["unknown","unverified"].includes(item.license_status)) issues.push("Status hak/lisensi belum diketahui");
        return {...item,issues};
      });
      return json({
        ok:true,checked_at:new Date().toISOString(),summary:summary||{},
        samples,sample_limit:40,samples_truncated:Number(summary?.flagged_poster_logo_assets||0)>samples.length
      },200,origin);
    } catch(error) {
      console.error("Admin media audit failed:",String(error?.message||error).slice(0,180));
      return json({error:"Audit media tidak berhasil dijalankan. Periksa kesiapan skema media dan D1."},503,origin);
    }
  }

  if (url.pathname === "/api/v1/admin/media" && request.method === "POST") {
    return uploadMedia(request, env, db, origin);
  }

  if (url.pathname === "/api/v1/admin/media" && request.method === "GET") {
    const mediaStatus=(url.searchParams.get("status")||"pending").trim();
    const validMediaStatuses=["pending","approved","rejected","all"];
    if(!validMediaStatuses.includes(mediaStatus)) return json({error:"Filter status media tidak valid."},400,origin);
    const mediaWhere=["m.archived_at IS NULL"],mediaBinds=[];
    if(mediaStatus!=="all"){mediaWhere.push("m.approval_status=?");mediaBinds.push(mediaStatus);}
    const rows=await db.prepare(`SELECT m.asset_id,m.entity_type,m.entity_id,m.asset_role,m.storage_key,m.public_url,m.source_url,m.alt_text,m.mime_type,m.file_size_bytes,m.license_status,m.approval_status,m.created_at,m.updated_at,
      CASE
        WHEN m.entity_type='film' THEN (SELECT f.title FROM films f WHERE f.film_id=m.entity_id LIMIT 1)
        WHEN m.entity_type='organization' THEN (SELECT o.organization_name FROM organizations o WHERE o.organization_id=m.entity_id LIMIT 1)
        WHEN m.entity_type='event' THEN (SELECT e.event_name FROM festival_events e WHERE e.event_id=m.entity_id LIMIT 1)
        ELSE NULL
      END AS entity_name
      FROM media_assets m WHERE ${mediaWhere.join(" AND ")} ORDER BY m.created_at DESC LIMIT 500`).bind(...mediaBinds).all();
    const media=await attachMediaSources(db,rows.results||[]);
    return json({ok:true,status:mediaStatus,count:media.length,results:media},200,origin);
  }
  if (url.pathname.startsWith("/api/v1/admin/media/") && request.method === "PATCH") {
    const assetId=decodeURIComponent(url.pathname.slice("/api/v1/admin/media/".length));
    const body=await request.json().catch(()=>({}));
    const asset=await db.prepare("SELECT public_url,source_url,alt_text,license_status,entity_type,asset_role,storage_key,approval_status FROM media_assets WHERE asset_id=? AND archived_at IS NULL").bind(assetId).first();
    if(!asset) return json({error:"Media tidak ditemukan."},404,origin);
    const editableKeys=["public_url","source_url","alt_text"];
    const hasEdits=editableKeys.some(field=>Object.prototype.hasOwnProperty.call(body,field));
    if(hasEdits){
      const publicUrl=Object.prototype.hasOwnProperty.call(body,"public_url")?String(body.public_url||"").trim():String(asset.public_url||"");
      const sourceUrl=Object.prototype.hasOwnProperty.call(body,"source_url")?String(body.source_url||"").trim():String(asset.source_url||"");
      const altText=Object.prototype.hasOwnProperty.call(body,"alt_text")?String(body.alt_text||"").trim():String(asset.alt_text||"");
      const urlProblem=publicUrl&&!posterIsArchivedPath(publicUrl)?imageReferenceUrlProblem(publicUrl):"";
      if(urlProblem) return json({error:urlProblem},400,origin);
      if(sourceUrl&&!validHttps(sourceUrl)) return json({error:"URL sumber harus menggunakan HTTPS."},400,origin);
      if(altText.length>500) return json({error:"Alt text maksimal 500 karakter."},400,origin);
      // Status hak melekat pada file tertentu; ganti file berarti harus diperiksa ulang.
      const licenseReset=publicUrl!==String(asset.public_url||"")?",license_status='unknown'":"";
      const result=await db.prepare("UPDATE media_assets SET public_url=?,source_url=?,alt_text=?,approval_status='pending'"+licenseReset+",updated_at=CURRENT_TIMESTAMP WHERE asset_id=? AND archived_at IS NULL")
        .bind(publicUrl,sourceUrl,altText,assetId).run();
      return result.meta?.changes?json({ok:true,asset_id:assetId,approval_status:"pending",message:"Informasi media diperbarui dan dikembalikan ke antrean review."},200,origin):json({error:"Media tidak ditemukan."},404,origin);
    }
    if(Object.prototype.hasOwnProperty.call(body,"license_status")){
      const license=String(body.license_status||"");
      if(!DOC_RIGHTS.has(license)) return json({error:"Status hak/lisensi tidak valid."},400,origin);
      const evidence=String(asset.source_url||"");
      if(DOC_PUBLIC_RIGHTS.includes(license)&&!validHttps(evidence)) return json({error:"Isi URL sumber (HTTPS) dulu sebagai dasar status hak ini."},409,origin);
      const result=await db.prepare("UPDATE media_assets SET license_status=?,updated_at=CURRENT_TIMESTAMP WHERE asset_id=? AND archived_at IS NULL").bind(license,assetId).run();
      if(!result.meta?.changes) return json({error:"Media tidak ditemukan."},404,origin);
      const note="Status hak media "+assetId+": "+(asset.license_status||"unknown")+" -> "+license;
      console.log("AnimaSipar rights review:",note);
      const owner=await db.prepare("SELECT entity_id FROM media_assets WHERE asset_id=?").bind(assetId).first();
      const recorded=await v8RecordProvenanceIfAvailable(db,{entityType:asset.entity_type==="event"?"festival":asset.entity_type,entityId:owner?.entity_id,eventType:"rights_reviewed",sourceUrl:evidence,sourceTitle:"Tinjauan hak media",evidenceSummary:note});
      return json({ok:true,asset_id:assetId,license_status:license,history_recorded:recorded,message:"Status hak disimpan."},200,origin);
    }
    const approval=String(body.approval_status||"");
    if(!["pending","approved","rejected"].includes(approval)) return json({error:"Status penayangan media tidak valid."},400,origin);
    if(approval==="approved"){
      const archivedPoster = asset.entity_type==="film" && asset.asset_role==="poster" &&
        String(asset.storage_key||"").startsWith("github:website/assets/posters/") &&
        posterIsArchivedPath(asset.public_url);
      const imageProblem=archivedPoster?"":imageReferenceUrlProblem(asset.public_url||asset.source_url);
      if(imageProblem) return json({error:imageProblem},409,origin);
    }
    const result=await db.prepare("UPDATE media_assets SET approval_status=?,updated_at=CURRENT_TIMESTAMP WHERE asset_id=? AND archived_at IS NULL").bind(approval,assetId).run();
    return result.meta?.changes?json({ok:true,asset_id:assetId,approval_status:approval,license_status:asset.license_status||"unknown",message:approval==="approved"?"Media ditampilkan di arsip; status hak dan kepemilikan tidak diubah.":approval==="rejected"?"Media disembunyikan dari arsip.":"Media dikembalikan ke antrean review."},200,origin):json({error:"Media tidak ditemukan."},404,origin);
  }
  const documentMatch=url.pathname.match(/^\/api\/v1\/admin\/documents(?:\/([^/]+)(\/archive)?)?$/);
  if(documentMatch){
    try{await ensureDocumentationMetadata(db);}catch(error){return json({error:error.message,code:"documentation_schema_not_ready"},503,origin);}
    const id=documentMatch[1]?decodeURIComponent(documentMatch[1]):null,archive=!!documentMatch[2];
    if(request.method==="GET"&&!id){
      const page=adminListWindow(url),search=adminSearchFilter(page.q,["d.documentation_id","d.film_id","d.title","d.documentation_type","d.publication_status","d.verification_status","d.source_title","d.author_credit"]);
      const totalCount=page.all?null:await cachedAdminListCount("documents|"+page.q.toLocaleLowerCase("id-ID"),db.prepare("SELECT COUNT(*) AS total FROM documentation_entries d"+search.sql).bind(...search.binds));
      const rows=await db.prepare(`SELECT d.*,
        (SELECT COUNT(*) FROM documentation_media m WHERE m.documentation_id=d.documentation_id) AS attachment_count,
        (SELECT m.source_url FROM documentation_media m WHERE m.documentation_id=d.documentation_id ORDER BY m.display_order DESC,m.created_at DESC LIMIT 1) AS media_url,
        (SELECT m.media_type FROM documentation_media m WHERE m.documentation_id=d.documentation_id ORDER BY m.display_order DESC,m.created_at DESC LIMIT 1) AS media_type,
        (SELECT m.alt_text FROM documentation_media m WHERE m.documentation_id=d.documentation_id ORDER BY m.display_order DESC,m.created_at DESC LIMIT 1) AS media_alt_text,
        (SELECT m.caption FROM documentation_media m WHERE m.documentation_id=d.documentation_id ORDER BY m.display_order DESC,m.created_at DESC LIMIT 1) AS media_caption
        FROM documentation_entries d${search.sql} ORDER BY d.updated_at DESC LIMIT ? OFFSET ?`).bind(...search.binds,page.all?10000:page.limit,page.offset).all();
      const results=rows.results||[],total=page.all?results.length:Number(totalCount||0);
      return json({ok:true,count:total,total,page:page.all?1:page.page,page_size:page.all?results.length:page.limit,total_pages:Math.max(1,Math.ceil(total/Math.max(1,page.limit))),results},200,origin);
    }
    if(request.method==="POST"&&!id){
      const body=await request.json().catch(()=>null);
      if(!body||typeof body!=="object") return json({error:"JSON body tidak valid."},400,origin);
      const filmId=String(body.film_id||"").trim(),title=String(body.title||"").trim().slice(0,240);
      if(!filmId||!title) return json({error:"ID film dan judul dokumentasi wajib diisi."},400,origin);
      const film=await db.prepare("SELECT film_id FROM films WHERE film_id=? AND archived_at IS NULL").bind(filmId).first();
      if(!film) return json({error:"Film tidak ditemukan."},404,origin);
      const type=String(body.documentation_type||"article"),publication=String(body.publication_status||"draft"),verification=String(body.verification_status||"needs_review"),rights=String(body.rights_status||"unknown");
      if(!DOC_TYPES.has(type)||!["draft","published","archived"].includes(publication)||!["needs_review","verified","rejected"].includes(verification)||!DOC_RIGHTS.has(rights)) return json({error:"Jenis, status publikasi, verifikasi, atau hak dokumentasi tidak valid."},400,origin);
      const sourceUrl=String(body.source_url||"").trim();
      if(sourceUrl&&!validHttps(sourceUrl)) return json({error:"URL sumber dokumentasi harus HTTPS."},400,origin);
      if(publication==="published"&&(verification!=="verified"||!DOC_PUBLIC_RIGHTS.includes(rights))) return json({error:"Publikasi memerlukan verifikasi dan status hak penggunaan yang jelas."},409,origin);
      const docId=body.documentation_id&&safeId(String(body.documentation_id))?String(body.documentation_id):"doc_"+crypto.randomUUID().replace(/-/g,"");
      await db.prepare("INSERT INTO documentation_entries(documentation_id,film_id,title,summary,body_markdown,documentation_type,publication_status,verification_status,published_at,source_url,source_title,author_credit,rights_status,license_name,permission_note,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)")
        .bind(docId,filmId,title,String(body.summary||"").slice(0,5000)||null,String(body.body_markdown||"").slice(0,30000)||null,type,publication,verification,publication==="published"?new Date().toISOString():null,sourceUrl||null,String(body.source_title||"").slice(0,250)||null,String(body.author_credit||"").slice(0,250)||null,rights,String(body.license_name||"").slice(0,180)||null,String(body.permission_note||"").slice(0,2000)||null).run();
      try{await saveDocumentationAttachment(db,docId,body);}catch(error){return json({error:"Dokumentasi tersimpan, tetapi lampiran gagal diproses: "+error.message,documentation_id:docId},422,origin);}
      return json({ok:true,id:docId,documentation_id:docId},201,origin);
    }
    if(request.method==="PATCH"&&id&&!archive){
      const body=await request.json().catch(()=>null);
      if(!body||typeof body!=="object") return json({error:"JSON body tidak valid."},400,origin);
      const current=await db.prepare("SELECT * FROM documentation_entries WHERE documentation_id=?").bind(id).first();
      if(!current) return json({error:"Dokumentasi tidak ditemukan."},404,origin);
      const allowed=["film_id","title","summary","body_markdown","documentation_type","publication_status","verification_status","source_url","source_title","author_credit","rights_status","license_name","permission_note"];
      const data={};
      for(const field of allowed) if(Object.prototype.hasOwnProperty.call(body,field)) data[field]=body[field]==="__CLEAR__"?null:(typeof body[field]==="string"?body[field].trim():body[field]);
      const merged={...current,...data};
      if(!String(merged.film_id||"").trim()||!String(merged.title||"").trim()) return json({error:"ID film dan judul dokumentasi wajib diisi."},400,origin);
      const film=await db.prepare("SELECT film_id FROM films WHERE film_id=? AND archived_at IS NULL").bind(merged.film_id).first();
      if(!film) return json({error:"Film tidak ditemukan."},404,origin);
      if(!DOC_TYPES.has(String(merged.documentation_type))||!["draft","published","archived"].includes(String(merged.publication_status))||!["needs_review","verified","rejected"].includes(String(merged.verification_status))||!DOC_RIGHTS.has(String(merged.rights_status))) return json({error:"Metadata dokumentasi tidak valid."},400,origin);
      if(merged.source_url&&!validHttps(merged.source_url)) return json({error:"URL sumber dokumentasi harus HTTPS."},400,origin);
      if(merged.publication_status==="published"&&(merged.verification_status!=="verified"||!DOC_PUBLIC_RIGHTS.includes(merged.rights_status))) return json({error:"Publikasi memerlukan verifikasi dan status hak penggunaan yang jelas."},409,origin);
      const fields=Object.keys(data);
      if(fields.length){
        const sets=fields.map(field=>field+"=?").concat(["published_at=CASE WHEN ?='published' AND published_at IS NULL THEN CURRENT_TIMESTAMP ELSE published_at END","updated_at=CURRENT_TIMESTAMP"]).join(",");
        await db.prepare("UPDATE documentation_entries SET "+sets+" WHERE documentation_id=?").bind(...fields.map(field=>data[field]),merged.publication_status,id).run();
      }
      try{await saveDocumentationAttachment(db,id,body);}catch(error){return json({error:"Metadata tersimpan, tetapi lampiran gagal diproses: "+error.message},422,origin);}
      return json({ok:true,documentation_id:id,changes:1},200,origin);
    }
    if(request.method==="POST"&&id&&archive){
      const result=await db.prepare("UPDATE documentation_entries SET publication_status='archived',updated_at=CURRENT_TIMESTAMP WHERE documentation_id=?").bind(id).run();
      return result.meta?.changes?json({ok:true,archived:true},200,origin):json({error:"Dokumentasi tidak ditemukan."},404,origin);
    }
    return json({error:"Method not allowed"},405,origin);
  }

  const videoMatch=url.pathname.match(/^\/api\/v1\/admin\/videos(?:\/([^/]+)(\/archive)?)?$/);
  if(videoMatch){
    try{await ensureDocumentationMetadata(db);}catch(error){return json({error:error.message,code:"documentation_schema_not_ready"},503,origin);}
    const id=videoMatch[1]?decodeURIComponent(videoMatch[1]):null,archive=!!videoMatch[2];
    if(request.method==="GET"&&!id){
      const page=adminListWindow(url),search=adminSearchFilter(page.q,["v.video_id","v.film_id","f.title","v.title","v.provider","v.video_role","v.verification_status","v.source_title"]);
      const baseWhere="v.archived_at IS NULL"+(search.sql?" AND "+search.sql.slice(7):"");
      const totalCount=page.all?null:await cachedAdminListCount("videos|"+page.q.toLocaleLowerCase("id-ID"),db.prepare("SELECT COUNT(*) AS total FROM film_video_embeds v LEFT JOIN films f ON f.film_id=v.film_id WHERE "+baseWhere).bind(...search.binds));
      const rows=await db.prepare(`SELECT v.*,f.title AS film_title FROM film_video_embeds v LEFT JOIN films f ON f.film_id=v.film_id WHERE ${baseWhere} ORDER BY v.film_id,v.display_order,v.created_at DESC LIMIT ? OFFSET ?`).bind(...search.binds,page.all?10000:page.limit,page.offset).all();
      const results=rows.results||[],total=page.all?results.length:Number(totalCount||0);
      return json({ok:true,count:total,total,page:page.all?1:page.page,page_size:page.all?results.length:page.limit,total_pages:Math.max(1,Math.ceil(total/Math.max(1,page.limit))),results},200,origin);
    }
    if(request.method==="POST"&&!id){
      const body=await request.json().catch(()=>null);
      if(!body||typeof body!=="object") return json({error:"JSON body tidak valid."},400,origin);
      const filmId=String(body.film_id||"").trim(),source=String(body.source_url||"").trim(),provider=String(body.provider||"");
      const role=String(body.video_role||"trailer"),rights=String(body.rights_status||"unknown"),verification=String(body.verification_status||"needs_review");
      if(!filmId||!source) return json({error:"ID film dan URL video wajib diisi."},400,origin);
      const film=await db.prepare("SELECT film_id FROM films WHERE film_id=? AND archived_at IS NULL").bind(filmId).first();
      if(!film) return json({error:"Film tidak ditemukan."},404,origin);
      if(!VIDEO_ROLES.has(role)||!["unknown","permission_granted","licensed","public_domain","rejected"].includes(rights)||!["needs_review","verified","rejected"].includes(verification)) return json({error:"Jenis video, hak penggunaan, atau status verifikasi tidak valid."},400,origin);
      const reference=videoReference(source,provider);
      if(reference.error) return json({error:reference.error},400,origin);
      const videoId=body.video_id&&safeId(String(body.video_id))?String(body.video_id):"vid_"+crypto.randomUUID().replace(/-/g,"");
      const primary=Number(body.is_primary)===1?1:0,active=Number(body.is_active)===0?0:1;
      if(primary) await db.prepare("UPDATE film_video_embeds SET is_primary=0,updated_at=CURRENT_TIMESTAMP WHERE film_id=?").bind(filmId).run();
      await db.prepare("INSERT INTO film_video_embeds(video_id,film_id,provider,video_role,source_url,embed_url,external_video_id,title,description,language,duration_seconds,rights_status,is_primary,is_active,display_order,verification_status,source_title,creator_credit,license_name,permission_note,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)")
        .bind(videoId,filmId,reference.provider,role,source,reference.embed_url,reference.external_video_id,String(body.title||"").slice(0,240)||null,String(body.description||"").slice(0,5000)||null,String(body.language||"").slice(0,40)||null,Number.isFinite(Number(body.duration_seconds))&&body.duration_seconds!==""?Number(body.duration_seconds):null,rights,primary,active,Math.max(0,Number(body.display_order)||0),verification,String(body.source_title||"").slice(0,250)||null,String(body.creator_credit||"").slice(0,250)||null,String(body.license_name||"").slice(0,180)||null,String(body.permission_note||"").slice(0,1500)||null).run();
      return json({ok:true,id:videoId,video_id:videoId},201,origin);
    }
    if(request.method==="PATCH"&&id&&!archive){
      const body=await request.json().catch(()=>null);
      if(!body||typeof body!=="object") return json({error:"JSON body tidak valid."},400,origin);
      const current=await db.prepare("SELECT * FROM film_video_embeds WHERE video_id=?").bind(id).first();
      if(!current) return json({error:"Video tidak ditemukan."},404,origin);
      const merged={...current,...body},filmId=String(merged.film_id||"").trim(),source=String(merged.source_url||"").trim(),provider=String(merged.provider||"");
      const role=String(merged.video_role||"trailer"),rights=String(merged.rights_status||"unknown"),verification=String(merged.verification_status||"needs_review");
      if(!filmId||!source||!VIDEO_ROLES.has(role)||!["unknown","permission_granted","licensed","public_domain","rejected"].includes(rights)||!["needs_review","verified","rejected"].includes(verification)) return json({error:"Metadata video tidak valid."},400,origin);
      const film=await db.prepare("SELECT film_id FROM films WHERE film_id=? AND archived_at IS NULL").bind(filmId).first();
      if(!film) return json({error:"Film tidak ditemukan."},404,origin);
      const reference=videoReference(source,provider);
      if(reference.error) return json({error:reference.error},400,origin);
      const fields=["film_id","video_role","title","description","language","duration_seconds","rights_status","is_primary","is_active","display_order","verification_status","source_title","creator_credit","license_name","permission_note"];
      const data={};
      for(const field of fields) if(Object.prototype.hasOwnProperty.call(body,field)) data[field]=body[field];
      data.provider=reference.provider;data.source_url=source;data.embed_url=reference.embed_url;data.external_video_id=reference.external_video_id;
      const primary=Number(data.is_primary??current.is_primary)===1;
      if(primary) await db.prepare("UPDATE film_video_embeds SET is_primary=0,updated_at=CURRENT_TIMESTAMP WHERE film_id=? AND video_id<>?").bind(filmId,id).run();
      const sets=Object.keys(data).map(field=>field+"=?").concat(["updated_at=CURRENT_TIMESTAMP"]).join(",");
      await db.prepare("UPDATE film_video_embeds SET "+sets+" WHERE video_id=?").bind(...Object.values(data),id).run();
      return json({ok:true,video_id:id,changes:1},200,origin);
    }
    if(request.method==="POST"&&id&&archive){
      const result=await db.prepare("UPDATE film_video_embeds SET is_active=0,archived_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE video_id=?").bind(id).run();
      return result.meta?.changes?json({ok:true,archived:true},200,origin):json({error:"Video tidak ditemukan."},404,origin);
    }
    return json({error:"Method not allowed"},405,origin);
  }

  const externalAdminMatch=url.pathname.match(/^\/api\/v1\/admin\/external-ratings(?:\/([^/]+)(\/archive)?)?$/);
  if(externalAdminMatch){
    const blocked=await requireV6(db,origin);if(blocked)return blocked;
    const id=externalAdminMatch[1]?decodeURIComponent(externalAdminMatch[1]):null;
    const archive=!!externalAdminMatch[2];
    if(request.method==="GET"&&!id){
      const page=adminListWindow(url),search=adminSearchFilter(page.q,["r.source_rating_id","r.film_id","f.title","r.provider","r.external_title_id","r.external_url","r.access_permission_status","r.refresh_status"]);
      const totalCount=page.all?null:await cachedAdminListCount("external-ratings|"+page.q.toLocaleLowerCase("id-ID"),db.prepare("SELECT COUNT(*) AS total FROM external_film_ratings r JOIN films f ON f.film_id=r.film_id"+search.sql).bind(...search.binds));
      const rows=await db.prepare(`SELECT r.*,f.title AS film_title,
        (SELECT s.captured_at FROM external_film_rating_snapshots s WHERE s.source_rating_id=r.source_rating_id ORDER BY s.captured_at DESC LIMIT 1) AS latest_snapshot_at,
        (SELECT s.collection_note FROM external_film_rating_snapshots s WHERE s.source_rating_id=r.source_rating_id ORDER BY s.captured_at DESC LIMIT 1) AS collection_note,
        (SELECT COUNT(*) FROM external_film_rating_snapshots s WHERE s.source_rating_id=r.source_rating_id) AS snapshot_count
        FROM external_film_ratings r JOIN films f ON f.film_id=r.film_id${search.sql}
        ORDER BY f.title,r.provider LIMIT ? OFFSET ?`).bind(...search.binds,page.all?10000:page.limit,page.offset).all();
      const results=rows.results||[],total=page.all?results.length:Number(totalCount||0);
      return json({ok:true,count:total,total,page:page.all?1:page.page,page_size:page.all?results.length:page.limit,total_pages:Math.max(1,Math.ceil(total/Math.max(1,page.limit))),results},200,origin);
    }
    if((request.method==="POST"&&!id)||(request.method==="PATCH"&&id&&!archive)){
      const body=await request.json().catch(()=>null);
      if(!body||typeof body!=="object") return json({error:"JSON body tidak valid."},400,origin);
      const current=id?await db.prepare("SELECT * FROM external_film_ratings WHERE source_rating_id=?").bind(id).first():null;
      if(id&&!current) return json({error:"Snapshot rating tidak ditemukan."},404,origin);
      const filmId=String(body.film_id??current?.film_id??"").trim();
      const provider=String(body.provider??current?.provider??"");
      const allowedProviders=["imdb","letterboxd","official_site","other"];
      if(!filmId||!allowedProviders.includes(provider)) return json({error:"Film dan penyedia rating wajib dipilih."},400,origin);
      const film=await db.prepare("SELECT film_id FROM films WHERE film_id=? AND archived_at IS NULL").bind(filmId).first();
      if(!film) return json({error:"Film tidak ditemukan."},404,origin);
      const ratingScale=Number(body.rating_scale_max??current?.rating_scale_max??(provider==="imdb"?10:5));
      const average=Number(body.average_rating??current?.average_rating);
      const voteCountRaw=body.vote_count??current?.vote_count??null;
      const voteCount=voteCountRaw===null||voteCountRaw===""?null:Number(voteCountRaw);
      if(!Number.isFinite(ratingScale)||ratingScale<=0||ratingScale>100||!Number.isFinite(average)||average<0||average>ratingScale) return json({error:"Rating dan skala rating tidak valid."},400,origin);
      if(voteCount!==null&&(!Number.isInteger(voteCount)||voteCount<0||voteCount>1000000000)) return json({error:"Jumlah suara harus bilangan bulat non-negatif."},400,origin);
      const externalUrl=String(body.external_url??current?.external_url??"").trim();
      if(externalUrl&&!validHttps(externalUrl)) return json({error:"URL sumber eksternal harus HTTPS."},400,origin);
      const accessStatus=String(body.access_permission_status??current?.access_permission_status??"manual_only");
      if(!["approved","application_pending","not_available","manual_only","unknown"].includes(accessStatus)) return json({error:"Status izin akses tidak valid."},400,origin);
      const externalTitleId=String(body.external_title_id??current?.external_title_id??"").trim().slice(0,180)||null;
      const note=String(body.collection_note||"Catatan dimasukkan manual oleh Admin.").slice(0,1000);
      const normalized=Math.round((average/ratingScale)*5*1000)/1000;
      const ratingId=current?.source_rating_id||"ext_"+crypto.randomUUID().replace(/-/g,"");
      const duplicate=await db.prepare("SELECT source_rating_id FROM external_film_ratings WHERE film_id=? AND provider=? AND source_rating_id<>?").bind(filmId,provider,ratingId).first();
      if(duplicate) return json({error:"Film tersebut sudah memiliki entri untuk penyedia rating ini. Edit entri yang sudah ada."},409,origin);
      if(current){
        await db.prepare("UPDATE external_film_ratings SET film_id=?,provider=?,external_title_id=?,external_url=?,average_rating=?,rating_scale_max=?,normalized_rating_5=?,vote_count=?,collection_method='manual_entry',access_permission_status=?,collected_at=CURRENT_TIMESTAMP,refresh_interval_hours=5,next_refresh_at=NULL,refresh_status='not_configured',refresh_error=NULL,updated_at=CURRENT_TIMESTAMP WHERE source_rating_id=?")
          .bind(filmId,provider,externalTitleId,externalUrl||null,average,ratingScale,normalized,voteCount,accessStatus,ratingId).run();
      }else{
        await db.prepare("INSERT INTO external_film_ratings(source_rating_id,film_id,provider,external_title_id,external_url,average_rating,rating_scale_max,normalized_rating_5,vote_count,collection_method,access_permission_status,collected_at,refresh_interval_hours,next_refresh_at,refresh_status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,'manual_entry',?,CURRENT_TIMESTAMP,5,NULL,'not_configured',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)")
          .bind(ratingId,filmId,provider,externalTitleId,externalUrl||null,average,ratingScale,normalized,voteCount,accessStatus).run();
      }
      const saved=await db.prepare("SELECT source_rating_id FROM external_film_ratings WHERE film_id=? AND provider=?").bind(filmId,provider).first();
      await db.prepare("INSERT INTO external_film_rating_snapshots(snapshot_id,source_rating_id,average_rating,rating_scale_max,normalized_rating_5,vote_count,captured_at,collection_note) VALUES(?,?,?,?,?,?,CURRENT_TIMESTAMP,?)")
        .bind("extsnap_"+crypto.randomUUID().replace(/-/g,""),saved.source_rating_id,average,ratingScale,normalized,voteCount,note).run();
      return json({ok:true,id:saved.source_rating_id,source_rating_id:saved.source_rating_id,normalized_rating_5:normalized,refresh_status:"not_configured",message:"Snapshot manual tersimpan. Refresh otomatis belum diaktifkan."},current?200:201,origin);
    }
    if(request.method==="POST"&&id&&archive){
      const result=await db.prepare("UPDATE external_film_ratings SET refresh_status='paused',next_refresh_at=NULL,updated_at=CURRENT_TIMESTAMP WHERE source_rating_id=?").bind(id).run();
      return result.meta?.changes?json({ok:true,paused:true},200,origin):json({error:"Entri rating tidak ditemukan."},404,origin);
    }
    return json({error:"Method not allowed"},405,origin);
  }

  if (url.pathname === "/api/v1/admin/profile-media" && request.method === "GET") {
    try { await ensureV8(db); } catch(error) { return json({error:"Layanan akun belum siap. Migrasi database belum diterapkan.",code:"account_schema_not_ready"},503,origin); }
    const rows=await db.prepare("SELECT media_id,account_id,asset_role,source_url,public_url,rights_status,archive_status,created_at FROM v8_profile_media ORDER BY created_at DESC LIMIT 300").all();
    return json({ok:true,results:rows.results||[]},200,origin);
  }
  if (url.pathname.startsWith("/api/v1/admin/profile-media/") && request.method === "PATCH") {
    try { await ensureV8(db); } catch(error) { return json({error:"Layanan akun belum siap. Migrasi database belum diterapkan.",code:"account_schema_not_ready"},503,origin); }
    const mediaId=decodeURIComponent(url.pathname.slice("/api/v1/admin/profile-media/".length));
    const body=await request.json().catch(()=>({}));
    const rights=String(body.rights_status||"");
    if(!["approved","rejected","unverified"].includes(rights)) return json({error:"Status hak penggunaan tidak valid."},400,origin);
    const result=await db.prepare("UPDATE v8_profile_media SET rights_status=?,updated_at=CURRENT_TIMESTAMP WHERE media_id=?").bind(rights,mediaId).run();
    return result.meta?.changes?json({ok:true,media_id:mediaId,rights_status:rights},200,origin):json({error:"Media profil tidak ditemukan."},404,origin);
  }


  if (url.pathname === "/api/v1/admin/accounts" || url.pathname === "/api/v1/admin/contributions" || url.pathname === "/api/v1/admin/comments" || url.pathname === "/api/v1/admin/memberships" || url.pathname === "/api/v1/admin/permission-requests" || url.pathname.startsWith("/api/v1/admin/accounts/") || url.pathname.startsWith("/api/v1/admin/contributions/") || url.pathname.startsWith("/api/v1/admin/comments/") || url.pathname.startsWith("/api/v1/admin/memberships/") || url.pathname.startsWith("/api/v1/admin/permission-requests/")) {
    try { await ensureV8(db); } catch(error) { return json({error:"Layanan akun belum siap. Migrasi database belum diterapkan.",code:"account_schema_not_ready"},503,origin); }
    if (url.pathname === "/api/v1/admin/memberships" && request.method === "GET") {
      const status=String(url.searchParams.get("status")||"pending");
      const rows=await db.prepare("SELECT m.membership_id,m.organization_id,o.organization_name,m.user_id,COALESCE(a.full_name,u.display_name,'Akun lama') AS full_name,a.username,a.account_type,m.member_role,m.membership_status,m.created_at FROM v8_organization_memberships m JOIN organizations o ON o.organization_id=m.organization_id LEFT JOIN app_users u ON u.user_id=m.user_id LEFT JOIN v8_accounts a ON a.account_id=m.user_id WHERE m.membership_status=? ORDER BY m.created_at ASC LIMIT 300").bind(status).all();
      return json({ok:true,results:rows.results||[]},200,origin);
    }
    if (url.pathname.startsWith("/api/v1/admin/memberships/") && request.method === "PATCH") {
      const id=decodeURIComponent(url.pathname.slice("/api/v1/admin/memberships/".length));
      const body=await request.json().catch(()=>({}));
      const status=String(body.membership_status||"");
      const role=String(body.member_role||"member");
      if(!["active","rejected","removed"].includes(status)||!["owner","admin","editor","member"].includes(role)) return json({error:"Status atau peran anggota tidak valid."},400,origin);
      const exists=await db.prepare("SELECT membership_id FROM v8_organization_memberships WHERE membership_id=?").bind(id).first();
      if(!exists) return json({error:"Keanggotaan tidak ditemukan."},404,origin);
      await db.prepare("UPDATE v8_organization_memberships SET membership_status=?,member_role=?,updated_at=CURRENT_TIMESTAMP WHERE membership_id=?").bind(status,status==="active"?role:"member",id).run();
      return json({ok:true,membership_id:id,membership_status:status,member_role:status==="active"?role:"member"},200,origin);
    }
    if (url.pathname === "/api/v1/admin/permission-requests" && request.method === "GET") {
      const status=String(url.searchParams.get("status")||"pending");
      const rows=await db.prepare("SELECT r.request_id,r.account_id,r.entity_type,r.entity_id,r.permission_level,r.requester_note,r.request_status,r.created_at,a.full_name,a.username,a.account_type FROM v8_permission_requests r JOIN v8_accounts a ON a.account_id=r.account_id WHERE r.request_status=? ORDER BY r.created_at ASC LIMIT 300").bind(status).all();
      return json({ok:true,results:rows.results||[]},200,origin);
    }
    if (url.pathname.startsWith("/api/v1/admin/permission-requests/") && request.method === "PATCH") {
      const id=decodeURIComponent(url.pathname.slice("/api/v1/admin/permission-requests/".length));
      const body=await request.json().catch(()=>({}));
      const result=await v8ReviewPermissionRequest(db,id,String(body.request_status||""),body.reviewer_note);
      return result.ok?json(result,200,origin):json({error:result.error},result.status,origin);
    }
    if (url.pathname.startsWith("/api/v1/admin/accounts/") && url.pathname.endsWith("/reset-password") && request.method === "POST") {
      const prefix="/api/v1/admin/accounts/", suffix="/reset-password";
      const accountId=decodeURIComponent(url.pathname.slice(prefix.length,-suffix.length));
      if(!accountId||accountId.length>100) return json({error:"ID akun tidak valid."},400,origin);
      const account=await db.prepare("SELECT account_id,username,full_name,display_name,account_status FROM v8_accounts WHERE account_id=?").bind(accountId).first();
      if(!account) return json({error:"Akun tidak ditemukan."},404,origin);
      if(account.account_status!=="active") return json({error:"Password hanya dapat dipulihkan untuk akun yang berstatus aktif."},409,origin);
      const credential=await db.prepare("SELECT account_id FROM v8_account_credentials WHERE account_id=?").bind(accountId).first();
      if(!credential) return json({error:"Data kredensial akun tidak ditemukan. Akun tidak diubah."},409,origin);
      const body=await request.json().catch(()=>({}));
      const saltBytes=v8DecodeBase64Url(String(body.password_salt||""));
      const proofBytes=v8DecodeBase64Url(String(body.password_proof||""));
      if(saltBytes?.length!==16||proofBytes?.length!==32) return json({error:"Bukti password tidak valid. Ulangi proses reset dari panel Admin."},400,origin);
      const pepper=String(env.ACCOUNT_PASSWORD_PEPPER||"");
      if(pepper.length<32) return json({ok:false,code:"password_reset_secret_missing",error:"ACCOUNT_PASSWORD_PEPPER belum tersedia pada environment Production API. Kredensial akun belum diubah."},503,origin);
      const salt=v8EncodeBase64Url(saltBytes), proof=v8EncodeBase64Url(proofBytes);
      let passwordHash;
      try{
        passwordHash=v8FormatCredentialHash(salt,await v8PasswordVerifier(env,salt,proof,2));
      }catch(error){
        console.error("Admin password reset verifier unavailable:",{account_id:accountId});
        return json({ok:false,code:"password_reset_verifier_unavailable",error:"Verifier password tidak tersedia. Kredensial akun belum diubah."},503,origin);
      }
      const identifiers=[account.username,account.full_name,account.display_name].filter(Boolean);
      const identifierHashes=[...new Set(await Promise.all(identifiers.map(value=>v8Hash(String(value).trim().replace(/^@/,"").toLowerCase()))))];
      const statements=[
        db.prepare("UPDATE v8_account_credentials SET password_hash=?,password_changed_at=CURRENT_TIMESTAMP,failed_attempts=0,locked_until=NULL,updated_at=CURRENT_TIMESTAMP WHERE account_id=?").bind(passwordHash,accountId),
        db.prepare("UPDATE v8_sessions SET revoked_at=COALESCE(revoked_at,CURRENT_TIMESTAMP) WHERE account_id=?").bind(accountId),
        db.prepare("DELETE FROM v8_device_accounts WHERE account_id=?").bind(accountId),
        ...identifierHashes.map(hash=>db.prepare("DELETE FROM v8_login_attempts WHERE identifier_hash=?").bind(hash))
      ];
      const results=await db.batch(statements);
      if(!results?.[0]?.meta?.changes) return json({error:"Kredensial akun gagal diperbarui. Tidak ada data profil yang diubah."},500,origin);
      return json({ok:true,account_id:accountId,password_reset:true,sessions_revoked:true,trusted_devices_cleared:true,message:"Password akun berhasil diperbarui. Semua sesi dan perangkat tepercaya lama telah dicabut."},200,origin);
    }
    if (url.pathname === "/api/v1/admin/accounts" && request.method === "GET") {
      const status = String(url.searchParams.get("status") || "").slice(0,40);
      const accountStatus = String(url.searchParams.get("account_status") || "").slice(0,40);
      const query = String(url.searchParams.get("q") || "").trim().slice(0,120);
      const page = Math.max(1,Math.min(100000,Number.parseInt(url.searchParams.get("page")||"1",10)||1));
      const limit = Math.max(1,Math.min(100,Number.parseInt(url.searchParams.get("limit")||"20",10)||20));
      const clauses = [], binds = [];
      if(status){clauses.push("a.verification_status=?");binds.push(status);}
      if(accountStatus){clauses.push("a.account_status=?");binds.push(accountStatus);}
      if(query){
        clauses.push("(a.full_name LIKE ? OR a.username LIKE ? OR a.display_name LIKE ? OR a.account_type LIKE ? OR a.account_id LIKE ?)");
        const term="%"+query+"%";binds.push(term,term,term,term,term,term,term,term,term);
      }
      const where=clauses.length?"WHERE "+clauses.join(" AND "):"";
      const count=await db.prepare("SELECT COUNT(*) AS total FROM v8_accounts a "+where).bind(...binds).first();
      const rows=await db.prepare("SELECT a.account_id,a.account_type,a.full_name,a.username,a.display_name,a.account_status,a.verification_status,a.created_at,c.claim_id,c.entity_type,c.entity_id,c.requested_name AS claim_requested_name,c.requester_note AS claim_requester_note,c.request_status AS claim_status FROM v8_accounts a LEFT JOIN v8_identity_claim_requests c ON c.claim_id=(SELECT c2.claim_id FROM v8_identity_claim_requests c2 WHERE c2.account_id=a.account_id ORDER BY CASE WHEN c2.request_status='pending' THEN 0 ELSE 1 END,c2.created_at DESC LIMIT 1) "+where+" ORDER BY a.created_at DESC LIMIT ? OFFSET ?").bind(...binds,limit,(page-1)*limit).all();
      return json({ok:true,results:rows.results||[],total:Number(count?.total||0),page,limit,credentials_exposed:false},200,origin);
    }
    if (url.pathname.startsWith("/api/v1/admin/accounts/") && request.method === "PATCH") {
      const id=decodeURIComponent(url.pathname.slice("/api/v1/admin/accounts/".length));
      const body=await request.json().catch(()=>({}));
      const status=String(body.verification_status||"");
      if (!["pending","verified","rejected","unverified"].includes(status)) return json({error:"Status verifikasi tidak valid."},400,origin);
      const account=await db.prepare("SELECT account_id FROM v8_accounts WHERE account_id=?").bind(id).first();
      if(!account) return json({error:"Akun tidak ditemukan."},404,origin);
      if(body.claim_id){
        const review=await v8ReviewIdentityClaim(db,id,String(body.claim_id),status,String(body.reviewer_note||"").slice(0,1000));
        if(!review.ok) return json({ok:false,error:review.error},review.status,origin);
      }else{
        await db.prepare("UPDATE v8_accounts SET verification_status=?,updated_at=CURRENT_TIMESTAMP WHERE account_id=?").bind(status,id).run();
      }
      return json({ok:true,account:await v8PublicAccount(db,id),credentials_exposed:false},200,origin);
    }
    if (url.pathname === "/api/v1/admin/contributions" && request.method === "GET") {
      const status=String(url.searchParams.get("status")||"pending");
      const rows=await db.prepare("SELECT contribution_id,CASE WHEN contribution_type='other' AND section_key='documentation' THEN 'documentation_submission' ELSE contribution_type END AS contribution_type,entity_type,entity_id,section_key,title,body,event_date,source_url,contributor_name,review_status,reviewer_note,created_at FROM v8_contributions WHERE review_status=? ORDER BY created_at ASC LIMIT 300").bind(status).all();
      return json({ok:true,results:rows.results||[]},200,origin);
    }
    if (url.pathname.startsWith("/api/v1/admin/contributions/") && request.method === "PATCH") {
      const id=decodeURIComponent(url.pathname.slice("/api/v1/admin/contributions/".length));
      const body=await request.json().catch(()=>({}));
      const status=String(body.review_status||"");
      if(!["approved","rejected","needs_information"].includes(status)) return json({error:"Status kontribusi tidak valid."},400,origin);
      const contribution=await db.prepare("SELECT contribution_id,contribution_type,entity_type,entity_id,section_key,title,body,event_date,source_url,contributor_name,account_id FROM v8_contributions WHERE contribution_id=? AND review_status='pending'").bind(id).first();
      if(!contribution) return json({error:"Kontribusi tidak ditemukan atau sudah diproses."},404,origin);
      let createdOrganizationId=null;
      const isDocumentationSubmission=contribution.contribution_type==="documentation_submission"||(contribution.contribution_type==="other"&&contribution.section_key==="documentation");
      if(status==="approved"&&isDocumentationSubmission){
        if(contribution.entity_type!=="film"||!contribution.entity_id) return json({error:"Dokumentasi tidak memiliki hubungan film yang valid."},409,origin);
        const film=await db.prepare("SELECT film_id FROM films WHERE film_id=? AND archived_at IS NULL").bind(contribution.entity_id).first();
        if(!film) return json({error:"Film terkait tidak ditemukan. Dokumentasi tidak dibuat."},404,origin);
        const source=contribution.source_url||null;
        if(source&&!validHttps(source)) return json({error:"URL sumber dokumentasi tidak valid."},422,origin);
        const documentationId="doc_"+crypto.randomUUID().replace(/-/g,"");
        await db.batch([
          db.prepare("INSERT INTO documentation_entries(documentation_id,film_id,title,summary,body_markdown,documentation_type,publication_status,verification_status,source_url,author_credit,rights_status,permission_note,created_at,updated_at) VALUES(?,?,?,?,?,'article','draft','needs_review',?,?, 'unknown',?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)")
            .bind(documentationId,contribution.entity_id,contribution.title,String(contribution.body||"").slice(0,5000)||null,String(contribution.body||"").slice(0,30000)||null,source,String(contribution.contributor_name||"Anonim").slice(0,250),source?"Sumber pengirim tercatat. Admin harus memeriksa izin penggunaan sebelum menerbitkan.":"Hak penggunaan belum diperiksa. Admin perlu meninjau sumber dan izin sebelum menerbitkan."),
          db.prepare("UPDATE v8_contributions SET review_status='approved',reviewer_note=?,reviewed_at=CURRENT_TIMESTAMP WHERE contribution_id=?")
            .bind(String(body.reviewer_note||"Diterima sebagai draft. Verifikasi hak penggunaan sebelum menerbitkan.").slice(0,1000),id)
        ]);
        await v8RecordProvenanceIfAvailable(db,{entityType:"documentation",entityId:documentationId,sourceUrl:source,sourceTitle:contribution.title,evidenceSummary:contribution.body,actorAccountId:contribution.account_id});
        return json({ok:true,contribution_id:id,review_status:"approved",documentation_id:documentationId,publication_status:"draft",message:"Usulan dokumentasi dipindahkan ke tab Dokumentasi sebagai draft. Verifikasi hak penggunaan sebelum menerbitkan."},200,origin);
      }
      if(status==="approved"&&contribution.contribution_type==="organization_application"){
        const group=contribution.section_key;
        if(!["studio","community"].includes(group)) return json({error:"Jenis profil organisasi tidak valid."},409,origin);
        const owner=await db.prepare("SELECT account_type,verification_status,full_name FROM v8_accounts WHERE account_id=?").bind(contribution.account_id).first();
        if(!owner||owner.verification_status!=="verified"||owner.account_type!==group) return json({error:"Akun pengaju tidak lagi memenuhi syarat verifikasi untuk memiliki profil organisasi."},409,origin);
        let details={};
        try{details=JSON.parse(contribution.body||"{}");}catch{return json({error:"Rincian pengajuan organisasi tidak valid."},422,origin);}
        const duplicate=await db.prepare("SELECT organization_id FROM organizations WHERE lower(trim(organization_name))=lower(trim(?)) AND organization_group=? AND archived_at IS NULL LIMIT 1").bind(contribution.title,group).first();
        if(duplicate) return json({error:"Organisasi dengan nama ini sudah ada. Hubungkan pengaju ke profil yang ada melalui klaim identitas."},409,origin);
        createdOrganizationId="org_"+crypto.randomUUID().replace(/-/g,"");
        const baseSlug=v8Slug(contribution.title)||"organisasi";
        const slugTaken=await db.prepare("SELECT public_profile_id FROM public_profiles WHERE slug=? LIMIT 1").bind(baseSlug).first();
        const publicSlug=slugTaken?baseSlug+"-"+createdOrganizationId.slice(-8):baseSlug;
        const batch=[
          db.prepare("INSERT INTO organizations(organization_id,organization_name,organization_group,organization_type,foundation_year,address,city_or_base,official_website,verification_status,notes) VALUES(?,?,?,?,?,?,?,?, 'verified',?)").bind(createdOrganizationId,contribution.title,group,v8CleanText(details.organization_type,100)||(group==="studio"?"Studio animasi":"Komunitas animasi"),details.foundation_year||null,v8CleanText(details.address,250)||null,v8CleanText(details.city_or_base,180)||null,v8SafeUrl(details.official_website)||null,v8CleanText(details.notes,3000)||null),
          db.prepare("INSERT INTO v8_organization_memberships(membership_id,organization_id,user_id,member_role,membership_status) VALUES(?,?,?,'owner','active')").bind("mbr_"+crypto.randomUUID().replace(/-/g,""),createdOrganizationId,contribution.account_id),
          db.prepare("INSERT INTO public_profiles(public_profile_id,display_name,profile_type,slug,linked_organization_id,bio_public,verification_status,profile_visibility) VALUES(?,?,?,?,?,?, 'verified','public')").bind("pub_"+crypto.randomUUID().replace(/-/g,""),contribution.title,group,publicSlug,createdOrganizationId,v8CleanText(details.notes,3000)||null),
          db.prepare("UPDATE v8_contributions SET review_status='approved',reviewer_note=?,reviewed_at=CURRENT_TIMESTAMP WHERE contribution_id=?").bind(String(body.reviewer_note||"").slice(0,1000),id)
        ];
        await db.batch(batch);
        const organizationSource=details.official_website&&validHttps(details.official_website)?details.official_website:contribution.source_url;
        await v8RecordProvenanceIfAvailable(db,{entityType:"organization",entityId:createdOrganizationId,sourceUrl:organizationSource,sourceTitle:contribution.title,evidenceSummary:details.notes||contribution.body,actorAccountId:contribution.account_id});
      }else{
        await db.prepare("UPDATE v8_contributions SET review_status=?,reviewer_note=?,reviewed_at=CURRENT_TIMESTAMP WHERE contribution_id=?")
          .bind(status,String(body.reviewer_note||"").slice(0,1000),id).run();
        if(status==="approved"){
          const entityMap={film:"film",person:"person",organization:"organization",festival:"festival"};
          const mapped=entityMap[String(contribution.entity_type||"")];
          if(mapped) await v8RecordProvenanceIfAvailable(db,{entityType:mapped,entityId:contribution.entity_id,sourceUrl:contribution.source_url,sourceTitle:contribution.title,evidenceSummary:contribution.body,actorAccountId:contribution.account_id});
        }
      }
      return json({ok:true,contribution_id:id,review_status:status,organization_id:createdOrganizationId},200,origin);
    }
    if (url.pathname === "/api/v1/admin/comments" && request.method === "GET") {
      const rows=await db.prepare("SELECT comment_id,film_id,parent_id,display_name,body,moderation_status,created_at FROM v8_comments WHERE moderation_status IN ('pending','published') ORDER BY created_at DESC LIMIT 300").all();
      return json({ok:true,results:rows.results||[]},200,origin);
    }
    if (url.pathname.startsWith("/api/v1/admin/comments/") && request.method === "PATCH") {
      const id=decodeURIComponent(url.pathname.slice("/api/v1/admin/comments/".length));
      const body=await request.json().catch(()=>({}));
      const status=String(body.moderation_status||"");
      if(!["published","pending","hidden","rejected"].includes(status)) return json({error:"Status komentar tidak valid."},400,origin);
      await db.prepare("UPDATE v8_comments SET moderation_status=? WHERE comment_id=?").bind(status,id).run();
      return json({ok:true,comment_id:id,moderation_status:status},200,origin);
    }
    return json({error:"Method not allowed"},405,origin);
  }

  if (url.pathname === "/api/v1/admin/home-curation") {
    if (request.method === "GET") {
      const films=await db.prepare("SELECT f.film_id,f.title,f.release_year,(SELECT m.public_url FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL AND m.approval_status='approved' LIMIT 1) AS poster_url FROM films f WHERE f.archived_at IS NULL AND f.verification_status='verified' AND f.publication_status='published' ORDER BY f.title COLLATE NOCASE LIMIT 500").all();
      const available=await attachV7FilmBanners(db,films.results||[]);
      return json({ok:true,...(await readHomeCuration(db)),available_films:available},200,origin);
    }
    if (request.method === "PUT") {
      const body=await request.json().catch(()=>null);
      if(!body||!Array.isArray(body.featured_film_ids))return json({error:"Daftar film pilihan tidak valid."},400,origin);
      const featured=[...new Set(body.featured_film_ids.map(x=>String(x||"").trim()).filter(Boolean))];
      const banner=String(body.banner_film_id||"").trim()||null;
      if(featured.length>6)return json({error:"Maksimal enam film pilihan."},400,origin);
      const ids=[...new Set([...(banner?[banner]:[]),...featured])];
      if(ids.length){
        const rows=await db.prepare("SELECT film_id FROM films WHERE film_id IN ("+ids.map(()=>"?").join(",")+") AND archived_at IS NULL AND verification_status='verified' AND publication_status='published'").bind(...ids).all();
        if((rows.results||[]).length!==ids.length)return json({error:"Pilihan memuat film yang belum terverifikasi, belum diterbitkan, atau sudah diarsipkan."},409,origin);
      }
      await ensureHomeCuration(db);
      const payload=JSON.stringify({banner_film_id:banner,featured_film_ids:featured});
      await db.prepare("INSERT INTO home_curation(curation_key,payload_json,updated_at) VALUES('main',?,CURRENT_TIMESTAMP) ON CONFLICT(curation_key) DO UPDATE SET payload_json=excluded.payload_json,updated_at=CURRENT_TIMESTAMP").bind(payload).run();
      return json({ok:true,...(await readHomeCuration(db))},200,origin);
    }
    return json({error:"Method not allowed."},405,origin);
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
        if (typeof raw.mediaKey === "string" && /^[a-z0-9:_-]{1,240}$/i.test(raw.mediaKey)) p.mediaKey = raw.mediaKey;
        if (typeof raw.text === "string") p.text = raw.text.slice(0,12000);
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

  if (url.pathname === "/api/v1/admin/films/bulk-status" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return json({ error: "JSON body tidak valid." }, 400, origin);
    const action = String(body.action || "");
    if (!["verify","publish"].includes(action)) return json({ error: "Aksi massal harus verify atau publish." }, 400, origin);
    if (!Array.isArray(body.film_ids) || body.film_ids.length < 1 || body.film_ids.length > 100) {
      return json({ error: "Pilih antara 1 sampai 100 film per proses." }, 400, origin);
    }
    const ids = body.film_ids;
    if (ids.some(id => typeof id !== "string" || !safeId(id))) return json({ error: "Daftar ID film tidak valid." }, 400, origin);
    if (new Set(ids).size !== ids.length) return json({ error: "Daftar ID film mengandung duplikat." }, 400, origin);
    const placeholders = ids.map(() => "?").join(",");
    const sql = action === "verify"
      ? `UPDATE films SET verification_status='verified',updated_at=CURRENT_TIMESTAMP
         WHERE film_id IN (${placeholders}) AND archived_at IS NULL
         AND COALESCE(publication_status,'') <> 'archived'
         AND verification_status <> 'verified'
         RETURNING film_id`
      : `UPDATE films SET publication_status='published',updated_at=CURRENT_TIMESTAMP
         WHERE film_id IN (${placeholders}) AND archived_at IS NULL
         AND COALESCE(publication_status,'') NOT IN ('published','archived')
         AND verification_status='verified'
         RETURNING film_id`;
    const result = await db.prepare(sql).bind(...ids).all();
    const updatedIds = (result.results || []).map(row => String(row.film_id));
    const updatedSet = new Set(updatedIds);
    const skippedIds = ids.filter(id => !updatedSet.has(id));
    return json({
      ok: true,
      action,
      requested_count: ids.length,
      updated_count: updatedIds.length,
      skipped_count: skippedIds.length,
      updated_ids: updatedIds,
      skipped_ids: skippedIds,
      message: action === "verify" ? "Verifikasi massal selesai." : "Publikasi massal selesai."
    }, 200, origin);
  }

  const m = url.pathname.match(/^\/api\/v1\/admin\/(films|organizations|events)(?:\/([^/]+)(\/archive)?)?$/);
  if (!m) return json({ error: "Endpoint admin tidak ditemukan." }, 404, origin);
  const kind = m[1], id = m[2] ? decodeURIComponent(m[2]) : null, archive = !!m[3], cfg = TABLES[kind];

  if (request.method === "GET" && !id) {
    const data = await listAdminRows(db, kind, url);
    return json({ ok:true,summary:data.summary,count:data.total,total:data.total,page:data.page,page_size:data.page_size,total_pages:Math.max(1,Math.ceil(data.total/Math.max(1,data.page_size))),results:data.results },200,origin);
  }

  if (request.method === "POST" && !id) {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return json({ error: "JSON body tidak valid." }, 400, origin);
    const data = cleanBody(body, cfg.fields);
    for (const f of cfg.required) if (!data[f]) return json({ error: `Field wajib: ${f}` }, 400, origin);
    if (Object.prototype.hasOwnProperty.call(body, cfg.assetUrl) && body[cfg.assetUrl] !== null && body[cfg.assetUrl] !== "" && body[cfg.assetUrl] !== "__CLEAR__") {
      const imageProblem = imageReferenceUrlProblem(body[cfg.assetUrl]);
      if (imageProblem) return json({ error: imageProblem }, 400, origin);
    }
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
    const existing = await db.prepare(`SELECT * FROM ${cfg.table} WHERE ${cfg.id}=?`).bind(id).first();
    if (!existing) return json({ error: "Data tidak ditemukan." }, 404, origin);
    if (Object.prototype.hasOwnProperty.call(body, cfg.assetUrl) && body[cfg.assetUrl] !== null && body[cfg.assetUrl] !== "" && body[cfg.assetUrl] !== "__CLEAR__") {
      const imageProblem = imageReferenceUrlProblem(body[cfg.assetUrl]);
      if (imageProblem) return json({ error: imageProblem }, 400, origin);
    }
    const validation = validateRecord(kind, data, origin, existing);
    if (validation) return json({ error: validation }, 400, origin);
    if (fields.length) {
      const sets = fields.map(f => `${f}=?`).concat(["updated_at=CURRENT_TIMESTAMP"]).join(",");
      await db.prepare(`UPDATE ${cfg.table} SET ${sets} WHERE ${cfg.id}=?`).bind(...fields.map(f => data[f]), id).run();
    }
    await saveMetadata(db, kind, id, body);
    const archiveMetadataChanged=kind==="films"&&["studio_social_handle","creator_social_handle","poster_reference_notes","trailer_reference_notes","creator_profile_username","creator_person_id","studio_organization_id","studio_profile_slug"].some(k=>Object.prototype.hasOwnProperty.call(body,k));
    if (!fields.length && !archiveMetadataChanged && !Object.prototype.hasOwnProperty.call(body,cfg.assetUrl) && !Object.prototype.hasOwnProperty.call(body,"source_url") && !V7_KEYS.some(k => k in body)) {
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

const V8_REQUIRED_TABLES = [
  "v8_accounts","v8_account_credentials","v8_profiles","v8_profile_links","v8_profile_posts",
  "v8_sessions","v8_device_accounts","v8_identity_claim_requests","v8_login_attempts",
  "v8_comments","v8_comment_reactions","v8_contributions","v8_profile_media","v8_media_archive_jobs","v8_permission_requests",
  "v8_organization_profile_links","v8_organization_profile_posts","v8_organization_memberships","v8_content_edit_permissions"
];

const systemStatusCache = new WeakMap();
const SYSTEM_STATUS_CACHE_TTL_MS = 60_000;

async function getSystemStatus(db) {
  const cached=systemStatusCache.get(db);
  if(cached&&cached.expiresAt>Date.now()) return cached.value;
  const rows = await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
  const presentSet = new Set((rows.results || []).map(x => x.name));
  const present = V6_TABLES.filter(name => presentSet.has(name));
  const missing = V6_TABLES.filter(name => !presentSet.has(name));
  // A table name alone is not enough: the live D1 database contains older
  // same-name versions of several v6 tables. Check the columns used by v6.
  const v6RequiredColumns = {
    film_view_events: ["view_id","film_id","visitor_key_hash","viewed_at","dedupe_bucket","referrer_group"],
    film_popularity_windows: ["popularity_id","film_id","window_start","window_end","view_count","unique_viewers","computed_at"],
    search_query_events: ["search_event_id","normalized_query","visitor_key_hash","searched_at","result_count","is_suggestion_click"],
    comment_reactions: ["reaction_id","comment_id","user_id","reaction_type","created_at","updated_at"],
    film_media_assignments: ["assignment_id","film_id","asset_id","media_role","placement_slot","is_primary","is_active","display_order","rights_status","created_by_user_id","created_at","updated_at","archived_at"],
    film_video_embeds: ["video_id","film_id","provider","video_role","source_url","embed_url","external_video_id","thumbnail_url","title","description","language","duration_seconds","rights_status","is_primary","is_active","display_order","source_id","verification_status","created_by_user_id","created_at","updated_at","archived_at"]
  };
  const missingColumns = [];
  for (const [table, required] of Object.entries(v6RequiredColumns)) {
    if (!presentSet.has(table)) continue;
    const info = (await db.prepare("PRAGMA table_info("+table+")").all()).results || [];
    const columns = new Set(info.map(row => row.name));
    for (const column of required) if (!columns.has(column)) missingColumns.push(table+"."+column);
  }
  const status = missing.length === 0 && missingColumns.length === 0
    ? "ready" : (present.length === 0 ? "pending" : "partial");
  const runtimePresent = V7_TABLES.filter(name => presentSet.has(name));
  const runtimeMissing = V7_TABLES.filter(name => !presentSet.has(name));
  const runtimeStatus = runtimeMissing.length === 0 ? "ready" : (runtimePresent.length === 0 ? "pending" : "partial");
  const accountPresent = V8_REQUIRED_TABLES.filter(name => presentSet.has(name));
  const accountMissing = V8_REQUIRED_TABLES.filter(name => !presentSet.has(name));
  const accountStatus = accountMissing.length === 0 ? "ready" : (accountPresent.length === 0 ? "pending" : "partial");
  const documentationColumns={
    documentation_entries:["source_url","source_title","author_credit","rights_status","license_name","permission_note"],
    documentation_media:["media_type","alt_text","creator_credit","rights_status","license_name","permission_note"],
    film_video_embeds:["source_title","creator_credit","license_name","permission_note"]
  };
  const documentationMissing=[];
  for(const [table,columns] of Object.entries(documentationColumns)){
    const info=(await db.prepare("PRAGMA table_info("+table+")").all()).results||[];
    const names=new Set(info.map(row=>row.name));
    for(const column of columns) if(!names.has(column)) documentationMissing.push(table+"."+column);
  }
  const documentationRequired=Object.values(documentationColumns).reduce((total,columns)=>total+columns.length,0);
  const documentationPresent=documentationRequired-documentationMissing.length;
  const documentationStatus=documentationMissing.length===0?"ready":(documentationPresent===0?"pending":"partial");
  const statusPayload = {
    system: "AnimaSipar - Sistem v1",
    api_version: "system-v1.0.0",
    database: "connected",
    migration_v6: { status, present: present.length, required: V6_TABLES.length, missing, missing_columns: missingColumns, tables: present },
    v7_runtime: { status: runtimeStatus, present: runtimePresent.length, required: V7_TABLES.length, missing: runtimeMissing, tables: runtimePresent },
    migration_v8: { status: accountStatus, present: accountPresent.length, required: V8_REQUIRED_TABLES.length, missing: accountMissing, tables: accountPresent },
    migration_v10: { status: documentationStatus, present: documentationPresent, required: documentationRequired, missing: documentationMissing }
  };
  systemStatusCache.set(db,{expiresAt:Date.now()+SYSTEM_STATUS_CACHE_TTL_MS,value:statusPayload});
  return statusPayload;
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

async function getPublicFilmRecord(db, filmId) {
  const id=String(filmId||"").trim();
  if(!id) return null;
  return db.prepare("SELECT film_id FROM films WHERE film_id=? AND archived_at IS NULL AND publication_status='published' AND verification_status='verified'").bind(id).first();
}

// Resolve the public poster from the legacy film pointer or the active, approved poster assignment.
async function listPublicFilms(db, url) {
  await ensureArchiveFilmMetadata(db);
  const q = (url.searchParams.get("q") || "").trim().slice(0,100);
  const category = (url.searchParams.get("category") || "").trim().slice(0,80);
  const from = Number(url.searchParams.get("year_from")), to = Number(url.searchParams.get("year_to"));
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 24),1),100);
  const offset = Math.max(Number(url.searchParams.get("offset") || 0),0);
  const where = ["f.publication_status='published'","f.verification_status='verified'","f.archived_at IS NULL"];
  const binds = [];
  if (q) { where.push("(f.title LIKE ? OR f.legacy_creator_text LIKE ? OR f.legacy_studio_text LIKE ? OR f.year_or_period_note LIKE ? OR f.synopsis LIKE ?)"); const p=`%${q}%`; binds.push(p,p,p,p,p); }
  if (category) { where.push("f.production_category=?"); binds.push(category); }
  if (Number.isInteger(from) && from>0) { where.push("f.release_year>=?"); binds.push(from); }
  if (Number.isInteger(to) && to>0) { where.push("f.release_year<=?"); binds.push(to); }
  const clause=where.join(" AND ");
  const count=await db.prepare(`SELECT COUNT(*) AS total FROM films f WHERE ${clause}`).bind(...binds).first();
  const result=await db.prepare(`SELECT f.film_id,f.title,f.release_year,f.year_or_period_note,f.production_category,f.festival_or_path,f.legacy_creator_text,f.legacy_studio_text,f.trailer_url,f.official_watch_url,f.poster_asset_id,f.verification_status,f.synopsis,f.source_label,
    am.studio_social_handle,am.creator_social_handle,am.poster_reference_notes,am.trailer_reference_notes,
        COALESCE(
      (SELECT m.public_url FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL AND m.approval_status='approved' LIMIT 1),
      (SELECT m.public_url FROM film_media_assignments a JOIN media_assets m ON m.asset_id=a.asset_id
        WHERE a.film_id=f.film_id AND a.media_role='poster' AND a.is_active=1 AND a.archived_at IS NULL
          AND m.archived_at IS NULL AND m.approval_status='approved'
        ORDER BY a.is_primary DESC,a.display_order ASC,a.created_at DESC LIMIT 1)
    ) AS poster_url,
        COALESCE(
      (SELECT m.alt_text FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL AND m.approval_status='approved' LIMIT 1),
      (SELECT COALESCE(a.alt_text_override,m.alt_text) FROM film_media_assignments a JOIN media_assets m ON m.asset_id=a.asset_id
        WHERE a.film_id=f.film_id AND a.media_role='poster' AND a.is_active=1 AND a.archived_at IS NULL
          AND m.archived_at IS NULL AND m.approval_status='approved'
        ORDER BY a.is_primary DESC,a.display_order ASC,a.created_at DESC LIMIT 1)
    ) AS poster_alt_text,
    am.creator_profile_username,am.creator_person_id,am.studio_organization_id,am.studio_profile_slug
    FROM (SELECT * FROM films f WHERE ${clause} ORDER BY COALESCE(f.release_year,9999),f.title,f.film_id LIMIT ? OFFSET ?) f
    LEFT JOIN film_archive_metadata am ON am.film_id=f.film_id
    ORDER BY COALESCE(f.release_year,9999),f.title,f.film_id`).bind(...binds,limit,offset).all();
  return { ok:true,total:count?.total||0,limit,offset,results:await attachV7FilmBanners(db,await attachSources(db,"film",result.results||[],"film_id","poster_source_url","poster_source_title")) };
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

// D1 menghitung setiap baris yang dipindai. Subquery per baris ke tabel tanpa indeks
// memindai seluruh tabel sources untuk tiap film, jadi sumber dibaca sekali per daftar.
async function attachSources(db, entityType, rows, idField, urlKey = "source_url", titleKey = "source_title") {
  const ids = [...new Set(rows.map(row => row[idField]).filter(Boolean))];
  const latest = new Map();
  if (ids.length) {
    const found = await db.prepare("SELECT entity_id,source_url,source_title FROM sources WHERE entity_type=? AND entity_id IN (SELECT value FROM json_each(?)) ORDER BY created_at DESC")
      .bind(entityType, JSON.stringify(ids)).all();
    for (const source of found.results || []) if (!latest.has(source.entity_id)) latest.set(source.entity_id, source);
  }
  return rows.map(row => {
    const source = latest.get(row[idField]);
    const next = { ...row, [urlKey]: source?.source_url ?? null };
    if (titleKey) next[titleKey] = source?.source_title ?? null;
    return next;
  });
}
// Antrean media berisi beberapa jenis entitas; satu pembacaan per jenis.
async function attachMediaSources(db, rows) {
  const byAsset = new Map();
  for (const type of new Set(rows.map(row => row.entity_type))) {
    const group = rows.filter(row => row.entity_type === type);
    for (const row of await attachSources(db, type, group, "entity_id", "reference_source_url", null)) byAsset.set(row.asset_id, row);
  }
  return rows.map(row => byAsset.get(row.asset_id));
}

async function attachV7FilmBanners(db, rows) {
  if(!Array.isArray(rows)||!rows.length) return rows||[];
  await ensureV7(db);
  const keyed=[...new Set(rows.map(row=>titleKey(row.title)).filter(Boolean))];
  if(!keyed.length)return rows;
  const byKey=new Map();
  for(let offset=0;offset<keyed.length;offset+=90){
    const chunk=keyed.slice(offset,offset+90),placeholders=chunk.map(()=>"?").join(",");
    const result=await db.prepare("SELECT film_key,url FROM v7_film_media WHERE kind='banner' AND film_key IN ("+placeholders+")").bind(...chunk).all();
    for(const item of result.results||[])byKey.set(item.film_key,item.url);
  }
  return rows.map(row=>({...row,banner_url:byKey.get(titleKey(row.title))||null}));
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


async function ensureHomeCuration(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS home_curation (
    curation_key TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
}
async function readHomeCuration(db) {
  await ensureHomeCuration(db);
  await ensureV7(db);
  const row=await db.prepare("SELECT payload_json,updated_at FROM home_curation WHERE curation_key='main'").first();
  let config={banner_film_id:null,featured_film_ids:[]};
  if(row){try{config={...config,...JSON.parse(row.payload_json||"{}")};}catch{}}
  const ids=[...new Set([config.banner_film_id,...(Array.isArray(config.featured_film_ids)?config.featured_film_ids:[])].filter(Boolean).map(String))];
  if(!ids.length)return {banner:null,featured:[],updated_at:row?.updated_at||null};
  const marks=ids.map(()=>"?").join(",");
  const result=await db.prepare(`SELECT f.film_id,f.title,f.release_year,
    (SELECT m.public_url FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL AND m.approval_status='approved' LIMIT 1) AS poster_url
    FROM films f WHERE f.film_id IN (${marks}) AND f.archived_at IS NULL
    AND f.verification_status='verified' AND f.publication_status='published'`).bind(...ids).all();
  const enriched=await attachV7FilmBanners(db,result.results||[]);
  const byId=new Map(enriched.map(x=>[String(x.film_id),x]));
  const banner=byId.get(String(config.banner_film_id))||null;
  const featured=(Array.isArray(config.featured_film_ids)?config.featured_film_ids:[]).map(id=>byId.get(String(id))).filter(Boolean).slice(0,6);
  return {banner,featured,updated_at:row?.updated_at||null};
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
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 6), 1), 6);
    // Tren populer memakai jendela bergulir 14 hari; riwayat kunjungan lama tetap tersimpan.
    const r = await db.prepare("SELECT film_key, COUNT(DISTINCT visitor_hash) AS views FROM v7_view_events WHERE viewed_at >= datetime('now','-14 days') GROUP BY film_key HAVING COUNT(DISTINCT visitor_hash) >= 10 ORDER BY views DESC, MAX(viewed_at) DESC LIMIT ?").bind(limit).all();
    return json({ ok: true, metric: "unique_visitors_14_days", window_days: 14, results: r.results }, 200, origin);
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
    const parsed = parseVideo(body.video_url);
    const direct = !parsed && validHttps(body.video_url) &&
      String(body.video_url).startsWith(API_ORIGIN + "/media/animasipar-media/") &&
      /\.(mp4|webm|mov)(?:[?#].*)?$/i.test(String(body.video_url))
      ? { provider:"other", embed:String(body.video_url) } : null;
    const v = parsed || direct;
    if (!v) throw new Error("Video harus menggunakan YouTube/Vimeo HTTPS atau file video yang diunggah ke arsip media.");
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


/* ===== v8 account, profile, comment and contribution runtime ===== */
const V8_DDL = [
  "CREATE TABLE IF NOT EXISTS v8_accounts (account_id TEXT PRIMARY KEY, account_type TEXT NOT NULL CHECK(account_type IN ('consumer','creator','studio','community')), full_name TEXT NOT NULL, username TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL, account_status TEXT NOT NULL DEFAULT 'active' CHECK(account_status IN ('active','suspended','closed')), verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK(verification_status IN ('unverified','pending','verified','rejected')), avatar_url TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE INDEX IF NOT EXISTS idx_v8_accounts_name ON v8_accounts(lower(full_name))",
  "CREATE INDEX IF NOT EXISTS idx_v8_accounts_verification ON v8_accounts(verification_status,created_at)",
  "CREATE TABLE IF NOT EXISTS v8_account_credentials (account_id TEXT PRIMARY KEY REFERENCES v8_accounts(account_id), password_hash TEXT NOT NULL, hash_algorithm TEXT NOT NULL DEFAULT 'argon2id' CHECK(hash_algorithm='argon2id'), password_changed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS v8_profiles (account_id TEXT PRIMARY KEY REFERENCES v8_accounts(account_id), username TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL, biography TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '', website TEXT NOT NULL DEFAULT '', avatar_url TEXT, cover_url TEXT, profile_layout_json TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS v8_profile_links (account_id TEXT NOT NULL REFERENCES v8_accounts(account_id), provider TEXT NOT NULL CHECK(provider IN ('website','instagram','x','facebook','letterboxd','imdb','linkedin')), url TEXT NOT NULL, display_order INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(account_id,provider))",
  "CREATE TABLE IF NOT EXISTS v8_profile_posts (post_id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES v8_accounts(account_id), body TEXT NOT NULL DEFAULT '', media_json TEXT NOT NULL DEFAULT '[]', visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','unlisted','private')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE INDEX IF NOT EXISTS idx_v8_profile_posts_account ON v8_profile_posts(account_id,created_at DESC)",
  "CREATE TABLE IF NOT EXISTS v8_sessions (session_id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES v8_accounts(account_id), token_hash TEXT NOT NULL UNIQUE, device_hash TEXT NOT NULL, csrf_hash TEXT NOT NULL, expires_at TEXT NOT NULL, last_used_at TEXT, revoked_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE INDEX IF NOT EXISTS idx_v8_sessions_account ON v8_sessions(account_id,expires_at,revoked_at)",
  "CREATE INDEX IF NOT EXISTS idx_v8_sessions_device ON v8_sessions(device_hash,expires_at)",
  "CREATE TABLE IF NOT EXISTS v8_device_accounts (device_hash TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES v8_accounts(account_id), display_order INTEGER NOT NULL CHECK(display_order BETWEEN 1 AND 5), last_authenticated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at TEXT NOT NULL, PRIMARY KEY(device_hash,account_id), UNIQUE(device_hash,display_order))",
  "CREATE INDEX IF NOT EXISTS idx_v8_device_accounts_expiry ON v8_device_accounts(device_hash,expires_at)",
  "CREATE TABLE IF NOT EXISTS v8_identity_claim_requests (claim_id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES v8_accounts(account_id), entity_type TEXT NOT NULL CHECK(entity_type IN ('person','organization')), entity_id TEXT NOT NULL, requested_name TEXT NOT NULL, request_status TEXT NOT NULL DEFAULT 'pending' CHECK(request_status IN ('pending','approved','rejected','more_information')), requester_note TEXT NOT NULL DEFAULT '', reviewed_by TEXT, reviewer_note TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TEXT)",
  "CREATE INDEX IF NOT EXISTS idx_v8_identity_claim_status ON v8_identity_claim_requests(request_status,created_at)",
  "CREATE TABLE IF NOT EXISTS v8_login_attempts (identifier_hash TEXT PRIMARY KEY, failed_attempts INTEGER NOT NULL DEFAULT 0, locked_until TEXT, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS v8_comments (comment_id TEXT PRIMARY KEY, film_id TEXT NOT NULL, parent_id TEXT, account_id TEXT REFERENCES v8_accounts(account_id), visitor_hash TEXT NOT NULL, display_name TEXT NOT NULL, body TEXT NOT NULL, moderation_status TEXT NOT NULL DEFAULT 'pending' CHECK(moderation_status IN ('published','pending','hidden','rejected')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE INDEX IF NOT EXISTS idx_v8_comments_film ON v8_comments(film_id,moderation_status,created_at)",
  "CREATE INDEX IF NOT EXISTS idx_v8_comments_parent ON v8_comments(parent_id)",
  "CREATE TABLE IF NOT EXISTS v8_comment_reactions (reaction_id TEXT PRIMARY KEY, comment_id TEXT NOT NULL REFERENCES v8_comments(comment_id) ON DELETE CASCADE, actor_key TEXT NOT NULL, account_id TEXT REFERENCES v8_accounts(account_id), visitor_hash TEXT NOT NULL, reaction_type TEXT NOT NULL CHECK(reaction_type IN ('like','dislike')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(comment_id,actor_key))",
  "CREATE INDEX IF NOT EXISTS idx_v8_comment_reactions_comment ON v8_comment_reactions(comment_id,reaction_type)",
  "CREATE TABLE IF NOT EXISTS v8_contributions (contribution_id TEXT PRIMARY KEY, contribution_type TEXT NOT NULL CHECK(contribution_type IN ('data_report','profile_correction','festival_info','festival_schedule','festival_update','film_information','organization_application','other')), entity_type TEXT NOT NULL DEFAULT '', entity_id TEXT NOT NULL DEFAULT '', section_key TEXT NOT NULL DEFAULT '', title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', event_date TEXT, source_url TEXT, contributor_name TEXT NOT NULL DEFAULT 'Anonim', account_id TEXT REFERENCES v8_accounts(account_id), visitor_hash TEXT NOT NULL, review_status TEXT NOT NULL DEFAULT 'pending' CHECK(review_status IN ('pending','approved','rejected','needs_information')), reviewer_note TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TEXT)",
  "CREATE INDEX IF NOT EXISTS idx_v8_contributions_queue ON v8_contributions(review_status,created_at)",
  "CREATE TABLE IF NOT EXISTS v8_profile_media (media_id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES v8_accounts(account_id), asset_role TEXT NOT NULL CHECK(asset_role IN ('avatar','cover')), source_url TEXT NOT NULL, public_url TEXT NOT NULL, storage_key TEXT NOT NULL DEFAULT '', rights_status TEXT NOT NULL DEFAULT 'unverified' CHECK(rights_status IN ('unverified','approved','rejected')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, archive_status TEXT NOT NULL DEFAULT 'pending' CHECK(archive_status IN ('pending','archived','skipped','failed')), updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(account_id,asset_role,source_url))",
  "CREATE INDEX IF NOT EXISTS idx_v8_profile_media_archive ON v8_profile_media(archive_status,created_at)",
  "CREATE TABLE IF NOT EXISTS v8_media_archive_jobs (asset_id TEXT PRIMARY KEY, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, asset_role TEXT NOT NULL, eligible_after TEXT NOT NULL, archive_status TEXT NOT NULL DEFAULT 'pending' CHECK(archive_status IN ('pending','archived','skipped','failed')), last_error TEXT, archived_at TEXT, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE INDEX IF NOT EXISTS idx_v8_archive_queue ON v8_media_archive_jobs(archive_status,eligible_after)",
  "CREATE TABLE IF NOT EXISTS v8_permission_requests (request_id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES v8_accounts(account_id), entity_type TEXT NOT NULL CHECK(entity_type IN ('film','organization','person','festival')), entity_id TEXT NOT NULL, permission_level TEXT NOT NULL DEFAULT 'edit' CHECK(permission_level IN ('view','edit','manage')), requester_note TEXT NOT NULL DEFAULT '', request_status TEXT NOT NULL DEFAULT 'pending' CHECK(request_status IN ('pending','approved','rejected','withdrawn','needs_information')), reviewer_note TEXT NOT NULL DEFAULT '', reviewed_by TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TEXT)",
  "CREATE INDEX IF NOT EXISTS idx_v8_permission_requests_account ON v8_permission_requests(account_id,created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_v8_permission_requests_queue ON v8_permission_requests(request_status,created_at)",
  "CREATE UNIQUE INDEX IF NOT EXISTS idx_v8_permission_requests_pending_unique ON v8_permission_requests(account_id,entity_type,entity_id) WHERE request_status='pending'",
  "CREATE TABLE IF NOT EXISTS v8_organization_profile_links (organization_id TEXT NOT NULL REFERENCES organizations(organization_id), provider TEXT NOT NULL CHECK(provider IN ('website','instagram','x','facebook','letterboxd','imdb','linkedin')), url TEXT NOT NULL, display_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(organization_id,provider))",
  "CREATE TABLE IF NOT EXISTS v8_organization_profile_posts (post_id TEXT PRIMARY KEY, organization_id TEXT NOT NULL REFERENCES organizations(organization_id), created_by_user_id TEXT NOT NULL REFERENCES v8_accounts(account_id), body TEXT NOT NULL DEFAULT '', media_json TEXT NOT NULL DEFAULT '[]', visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','draft','hidden')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
  "CREATE INDEX IF NOT EXISTS idx_v8_org_profile_posts_public ON v8_organization_profile_posts(organization_id,visibility,created_at DESC)",
  "CREATE TABLE IF NOT EXISTS v8_organization_memberships (membership_id TEXT PRIMARY KEY, organization_id TEXT NOT NULL REFERENCES organizations(organization_id), user_id TEXT NOT NULL REFERENCES v8_accounts(account_id), member_role TEXT NOT NULL CHECK(member_role IN ('owner','admin','editor','member')), membership_status TEXT NOT NULL DEFAULT 'pending' CHECK(membership_status IN ('pending','active','rejected','removed')), granted_by_user_id TEXT REFERENCES v8_accounts(account_id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(organization_id,user_id))",
  "CREATE INDEX IF NOT EXISTS idx_v8_org_memberships_user_status ON v8_organization_memberships(user_id,membership_status)",
  "CREATE INDEX IF NOT EXISTS idx_v8_org_memberships_org_status ON v8_organization_memberships(organization_id,membership_status)",
  "CREATE TABLE IF NOT EXISTS v8_content_edit_permissions (permission_id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES v8_accounts(account_id), entity_type TEXT NOT NULL CHECK(entity_type IN ('film','organization','person','festival')), entity_id TEXT NOT NULL, permission_level TEXT NOT NULL DEFAULT 'edit' CHECK(permission_level IN ('view','edit','manage')), is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)), expires_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id,entity_type,entity_id))",
  "CREATE INDEX IF NOT EXISTS idx_v8_content_edit_permissions_user ON v8_content_edit_permissions(user_id,entity_type,entity_id,is_active,expires_at)"
];
let v8Ready = false;
async function ensureV8(db) {
  if (v8Ready) return;
  const placeholders=V8_REQUIRED_TABLES.map(()=>"?").join(",");
  const rows=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ("+placeholders+")")
    .bind(...V8_REQUIRED_TABLES).all();
  const present=new Set((rows.results||[]).map(row=>row.name));
  const missing=V8_REQUIRED_TABLES.filter(name=>!present.has(name));
  if(missing.length) throw new Error("Skema akun belum siap. Terapkan migrasi 0008 dan 0009 setelah backup dan uji staging. Tabel belum tersedia: "+missing.join(", "));
  v8Ready = true;
}
let filmCreditSchemaReady = false;
async function ensureFilmCreditSchema(db) {
  if (filmCreditSchemaReady) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS v8_film_credit_requests (credit_request_id TEXT PRIMARY KEY, film_id TEXT NOT NULL REFERENCES films(film_id), account_id TEXT NOT NULL REFERENCES v8_accounts(account_id), role_key TEXT NOT NULL, role_label TEXT NOT NULL, contributor_note TEXT NOT NULL DEFAULT '', source_url TEXT NOT NULL DEFAULT '', request_status TEXT NOT NULL DEFAULT 'pending' CHECK(request_status IN ('pending','approved','rejected','needs_information')), reviewer_note TEXT NOT NULL DEFAULT '', reviewed_by TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TEXT)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_v8_film_credit_queue ON v8_film_credit_requests(request_status,created_at)").run();
  await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_v8_film_credit_pending_unique ON v8_film_credit_requests(film_id,account_id,role_key) WHERE request_status='pending'").run();
  filmCreditSchemaReady = true;
}
const FILM_CREDIT_ROLES = Object.freeze({
  animation_director: "Sutradara Animasi",
  animator_2d: "Animator 2D",
  animator_3d: "Animator 3D",
  storyboard_artist: "Storyboard Artist",
  character_designer: "Desainer Karakter",
  background_artist: "Background Artist",
  layout_artist: "Layout Artist",
  modeler_3d: "3D Modeler",
  rigger: "Rigger",
  compositor: "Compositor",
  editor: "Editor",
  voice_actor: "Pengisi Suara",
  sound_designer: "Sound Designer",
  music_composer: "Komposer Musik",
  producer: "Produser",
  writer: "Penulis Naskah",
  other: "Lainnya"
});
const V8_ARGON2_PARAMS = Object.freeze({ memorySize: 19456, iterations: 3, parallelism: 1, hashLength: 32 });
const V8_CREDENTIAL_PREFIX = "$animadia-argon2id-hmac-sha256$v=2$";

function v8EncodeBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function v8DecodeBase64Url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9+/_-]+$/.test(value)) return null;
  try {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch { return null; }
}
function v8EqualSecret(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}
function v8ParseCredentialHash(value) {
  if (typeof value !== "string") return null;
  let match = value.match(/^\$animadia-argon2id-hmac-sha256\$v=(1|2)\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9_-]+)\$([A-Za-z0-9_-]+)$/);
  if (match) {
    const [, versionRaw, m, t, p, salt, verifier] = match;
    if (Number(m) !== V8_ARGON2_PARAMS.memorySize || Number(t) !== V8_ARGON2_PARAMS.iterations || Number(p) !== V8_ARGON2_PARAMS.parallelism) return null;
    const saltLength = v8DecodeBase64Url(salt)?.length || 0;
    if (saltLength < 8 || saltLength > 64 || v8DecodeBase64Url(verifier)?.length !== 32) return null;
    const version = Number(versionRaw);
    return { kind: version === 1 ? "peppered-v1" : "peppered-v2", version, salt, verifier, ...V8_ARGON2_PARAMS };
  }
  match = value.match(/^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/);
  if (!match) return null;
  const [, m, t, p, saltRaw, digestRaw] = match;
  if (Number(m) !== V8_ARGON2_PARAMS.memorySize || Number(t) !== V8_ARGON2_PARAMS.iterations || Number(p) !== V8_ARGON2_PARAMS.parallelism) return null;
  const saltBytes = v8DecodeBase64Url(saltRaw), digestBytes = v8DecodeBase64Url(digestRaw);
  if (saltBytes?.length < 8 || saltBytes?.length > 64 || digestBytes?.length !== 32) return null;
  return { kind: "legacy", salt: v8EncodeBase64Url(saltBytes), digest: v8EncodeBase64Url(digestBytes), ...V8_ARGON2_PARAMS };
}
async function v8PasswordVerifier(env, salt, proof, version = 2) {
  const secretName = version === 1 ? "ADMIN_API_KEY" : "ACCOUNT_PASSWORD_PEPPER";
  const pepper = String(env[secretName] || "");
  if (pepper.length < 32) throw new Error("Secret " + secretName + " belum tersedia atau terlalu pendek.");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pepper), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const domain = version === 1 ? "Animadia/account-password/v1\\0" : "Animadia/account-password/v2\\0";
  const message = new TextEncoder().encode(domain + salt + "\\0" + proof);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  return v8EncodeBase64Url(signature);
}
function v8FormatCredentialHash(salt, verifier) {
  const p = V8_ARGON2_PARAMS;
  return V8_CREDENTIAL_PREFIX + "m=" + p.memorySize + ",t=" + p.iterations + ",p=" + p.parallelism + "$" + salt + "$" + verifier;
}
const V8_COOKIE = "__Host-animasipar_session";
const V8_LINKS = new Set(["website","instagram","x","facebook","letterboxd","imdb","linkedin"]);
const V8_TYPES = new Set(["consumer","creator","studio","community"]);
const v8Json = (data,status,origin,cookie) => {
  const h = corsHeaders(origin);
  if (cookie) h.append("Set-Cookie",cookie);
  return new Response(JSON.stringify(data),{status,headers:h});
};
const v8Cookie = token => V8_COOKIE+"="+(token||"")+"; Path=/; Max-Age="+(token?2592000:0)+"; HttpOnly; Secure; SameSite=None; Partitioned";
const v8Random = () => {
  const bytes = new Uint8Array(32); crypto.getRandomValues(bytes);
  return [...bytes].map(x=>x.toString(16).padStart(2,"0")).join("");
};
async function v8Hash(value) {
  const d = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(value||"")));
  return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function v8CsrfToken(sessionToken) {
  // Derive a stable CSRF token from the HttpOnly 256-bit session secret.
  // This keeps separate tabs in sync without exposing the session cookie to JavaScript.
  return v8Hash("Animadia/session-csrf/v1\\0"+sessionToken);
}
function v8CookieValue(request,name) {
  const raw=request.headers.get("Cookie")||"";
  for(const part of raw.split(";")){const p=part.trim();if(p.startsWith(name+"="))return p.slice(name.length+1);}
  return "";
}
function v8DeviceId(request,body) {
  return String(request.headers.get("X-Device-ID")||body?.device_id||"").trim();
}
function v8Slug(value) {
  const base=String(value||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,30);
  return base.length>=3?base:"user-"+(base||"baru");
}
async function v8RecordProvenanceIfAvailable(db,{entityType,entityId,eventType="source_added",sourceUrl=null,sourceTitle="",evidenceSummary="",actorAccountId=null}) {
  const allowedEntities=new Set(["film","person","organization","festival","documentation"]);
  if(!allowedEntities.has(entityType)||!entityId||!sourceUrl||!validHttps(sourceUrl)) return false;
  const table=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='archive_provenance_events'").first();
  if(!table) return false;
  await db.prepare("INSERT INTO archive_provenance_events(provenance_event_id,entity_type,entity_id,event_type,source_type,source_url,source_title,evidence_summary,actor_account_id,verification_status,visibility) VALUES(?,?,?,?,?,?,?,?,?,'unreviewed','internal')")
    .bind("prov_"+crypto.randomUUID().replace(/-/g,""),entityType,String(entityId),eventType,"community_submission",sourceUrl,String(sourceTitle||"").slice(0,300),String(evidenceSummary||"").slice(0,4000),actorAccountId||null).run();
  return true;
}

function v8CleanText(value,max=1000) {
  return String(value??"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g," ").trim().slice(0,max);
}
function v8SafeUrl(value) {
  try { const u=new URL(String(value||"")); return u.protocol==="https:" && u.hostname.length>0 && String(value).length<=2048 ? u.toString() : ""; }
  catch { return ""; }
}
async function v8ArchiveIdentity(db,fullName) {
  const specs=[
    {table:"people",type:"person",ids:["person_id","people_id","id"],names:["full_name","person_name","display_name","name"]},
    {table:"organizations",type:"organization",ids:["organization_id","id"],names:["organization_name","name","display_name"]}
  ];
  // A name only identifies an archive record when exactly one person or organization carries it.
  // Ambiguous names and lookup errors bind nothing; a wrong claim could verify someone else's record.
  const candidates=[];
  for(const spec of specs){
    try{
      const columns=(await db.prepare("PRAGMA table_info("+spec.table+")").all()).results||[];
      const names=new Set(columns.map(x=>x.name));
      const id=spec.ids.find(x=>names.has(x)), name=spec.names.find(x=>names.has(x));
      if(!id||!name) continue;
      const rows=(await db.prepare("SELECT "+id+" AS entity_id,"+name+" AS entity_name FROM "+spec.table+" WHERE lower(trim("+name+"))=lower(trim(?)) LIMIT 2").bind(fullName).all()).results||[];
      for(const row of rows){
        if(row?.entity_id) candidates.push({entity_type:spec.type,entity_id:String(row.entity_id),name:String(row.entity_name||fullName)});
      }
    }catch{ return null; }
  }
  return candidates.length===1?candidates[0]:null;
}
async function v8PublicAccount(db,accountId) {
  return await db.prepare("SELECT a.account_id,a.account_type,a.full_name,a.username,a.display_name,a.account_status,a.verification_status,COALESCE(p.avatar_url,a.avatar_url) AS avatar_url,p.cover_url,p.biography,p.location,p.website FROM v8_accounts a LEFT JOIN v8_profiles p ON p.account_id=a.account_id WHERE a.account_id=?")
    .bind(accountId).first();
}
async function v8IssueSession(db,accountId,deviceId) {
  if(deviceId.length<16||deviceId.length>160) throw new Error("Perangkat tidak dikenali. Muat ulang halaman dan coba kembali.");
  const deviceHash=await v8Hash(deviceId);
  await db.prepare("DELETE FROM v8_device_accounts WHERE device_hash=? AND expires_at<=CURRENT_TIMESTAMP").bind(deviceHash).run();
  const existing=await db.prepare("SELECT display_order FROM v8_device_accounts WHERE device_hash=? AND account_id=?").bind(deviceHash,accountId).first();
  const slotRows=await db.prepare("SELECT display_order FROM v8_device_accounts WHERE device_hash=? AND expires_at>CURRENT_TIMESTAMP").bind(deviceHash).all();
  const taken=new Set((slotRows.results||[]).map(row=>Number(row.display_order)));
  if(!existing && taken.size>=5) throw new Error("Batas lima akun pada perangkat ini sudah tercapai.");
  const order=existing?.display_order || [1,2,3,4,5].find(slot=>!taken.has(slot));
  await db.prepare("INSERT INTO v8_device_accounts(device_hash,account_id,display_order,last_authenticated_at,expires_at) VALUES(?,?,?,CURRENT_TIMESTAMP,datetime('now','+90 days')) ON CONFLICT(device_hash,account_id) DO UPDATE SET last_authenticated_at=CURRENT_TIMESTAMP,expires_at=datetime('now','+90 days')")
    .bind(deviceHash,accountId,order).run();
  const token=v8Random(), csrf=await v8CsrfToken(token);
  await db.prepare("INSERT INTO v8_sessions(session_id,account_id,token_hash,device_hash,csrf_hash,expires_at,last_used_at) VALUES(?,?,?,?,?,datetime('now','+30 days'),CURRENT_TIMESTAMP)")
    .bind("sess_"+crypto.randomUUID().replace(/-/g,""),accountId,await v8Hash(token),deviceHash,await v8Hash(csrf)).run();
  return {token,csrf,deviceHash};
}
async function v8Session(request,db,requireCsrf=false) {
  const token=v8CookieValue(request,V8_COOKIE), deviceId=v8DeviceId(request);
  if(!token||deviceId.length<16) return null;
  const tokenHash=await v8Hash(token), deviceHash=await v8Hash(deviceId);
  const row=await db.prepare("SELECT s.session_id,s.account_id,s.device_hash,s.csrf_hash,a.account_type,a.full_name,a.username,a.display_name,a.account_status,a.verification_status,COALESCE(p.avatar_url,a.avatar_url) AS avatar_url,p.cover_url,p.biography,p.location,p.website FROM v8_sessions s JOIN v8_accounts a ON a.account_id=s.account_id LEFT JOIN v8_profiles p ON p.account_id=a.account_id WHERE s.token_hash=? AND s.device_hash=? AND s.revoked_at IS NULL AND s.expires_at>CURRENT_TIMESTAMP AND a.account_status='active'")
    .bind(tokenHash,deviceHash).first();
  if(!row) return null;
  if(requireCsrf){
    const supplied=request.headers.get("X-CSRF-Token")||"";
    const suppliedHash=supplied?await v8Hash(supplied):"";
    const stableToken=await v8CsrfToken(token);
    // Accept the stored random token for sessions created before this change,
    // and the stable token for all tabs and newly issued sessions.
    if(!supplied || (suppliedHash!==row.csrf_hash && !v8EqualSecret(supplied,stableToken))) return null;
  }
  await db.prepare("UPDATE v8_sessions SET last_used_at=CURRENT_TIMESTAMP WHERE session_id=?").bind(row.session_id).run();
  return {session:row,deviceHash};
}
async function v8OptionalSession(request,db) {
  // Public submissions may be anonymous, but a browser session must prove CSRF
  // before it can be attached to a comment or contribution.
  const auth=await v8Session(request,db,true);
  if(auth) return {auth,csrfInvalid:false};
  if(!v8CookieValue(request,V8_COOKIE)) return {auth:null,csrfInvalid:false};
  const existingSession=await v8Session(request,db,false);
  return {auth:null,csrfInvalid:!!existingSession};
}
async function v8DeviceAccounts(db,deviceHash) {
  const r=await db.prepare("SELECT a.account_id,a.account_type,a.full_name,a.username,a.display_name,a.verification_status,COALESCE(p.avatar_url,a.avatar_url) AS avatar_url,d.display_order FROM v8_device_accounts d JOIN v8_accounts a ON a.account_id=d.account_id LEFT JOIN v8_profiles p ON p.account_id=a.account_id WHERE d.device_hash=? AND d.expires_at>CURRENT_TIMESTAMP AND a.account_status='active' ORDER BY d.display_order LIMIT 5")
    .bind(deviceHash).all();
  return r.results||[];
}
async function v8UniqueUsername(db,requested,fullName) {
  const base=v8Slug(requested||fullName);
  let candidate=base, n=2;
  while(await db.prepare("SELECT account_id FROM v8_accounts WHERE username=? LIMIT 1").bind(candidate).first()){
    if(requested) throw new Error("Username sudah digunakan. Pilih username lain.");
    candidate=(base.slice(0,26)+"-"+n++).slice(0,30);
  }
  return candidate;
}
async function v8FindLoginAccount(db,identifier) {
  const select="SELECT a.account_id,a.account_status,a.account_type,a.full_name,a.username,a.display_name,a.verification_status,c.password_hash FROM v8_accounts a JOIN v8_account_credentials c ON c.account_id=a.account_id";
  // Prefer the canonical username, then the stored full name.
  const exact=await db.prepare(select+" WHERE lower(a.username)=lower(?) OR lower(a.full_name)=lower(?) ORDER BY CASE WHEN lower(a.username)=lower(?) THEN 0 ELSE 1 END LIMIT 1")
    .bind(identifier,identifier,identifier).first();
  if(exact) return exact;
  // A display name is an alias only when it identifies exactly one active account.
  // This avoids choosing another user's credentials when display names collide.
  const aliases=await db.prepare(select+" WHERE lower(a.display_name)=lower(?) AND a.account_status='active' LIMIT 2")
    .bind(identifier).all();
  return aliases.results?.length===1 ? aliases.results[0] : null;
}
async function v8LoginLockSeconds(db,identifierHash) {
  // Once the 15-minute window expires, start a fresh failure window.
  // Use SQLite's UTC clock so expiry and reset are decided by the same
  // clock that created locked_until, avoiding a stale failed_attempts >= 5.
  await db.prepare("UPDATE v8_login_attempts SET failed_attempts=0,locked_until=NULL,updated_at=CURRENT_TIMESTAMP WHERE identifier_hash=? AND locked_until IS NOT NULL AND locked_until<=CURRENT_TIMESTAMP")
    .bind(identifierHash).run();
  const attempts=await db.prepare("SELECT locked_until FROM v8_login_attempts WHERE identifier_hash=?").bind(identifierHash).first();
  if(!attempts?.locked_until) return 0;
  const lockedUntil=new Date(attempts.locked_until+"Z").getTime();
  if(!Number.isFinite(lockedUntil)) return 0;
  return Math.max(0,Math.ceil((lockedUntil-Date.now())/1000));
}
function v8LoginLockedPayload(retryAfterSeconds) {
  return {ok:false,code:"login_locked",error:"Terlalu banyak percobaan login gagal. Login untuk identitas ini ditahan sementara demi keamanan.",retry_after_seconds:retryAfterSeconds};
}
async function v8LoginFailure(db,identifierHash) {
  await db.prepare("INSERT INTO v8_login_attempts(identifier_hash,failed_attempts,locked_until,updated_at) VALUES(?,1,NULL,CURRENT_TIMESTAMP) ON CONFLICT(identifier_hash) DO UPDATE SET failed_attempts=failed_attempts+1,locked_until=CASE WHEN failed_attempts+1>=5 THEN datetime('now','+15 minutes') ELSE locked_until END,updated_at=CURRENT_TIMESTAMP")
    .bind(identifierHash).run();
  return await v8LoginLockSeconds(db,identifierHash);
}
async function v8ProfilePayload(db,username) {
  const key=String(username||"").replace(/^@/,"").toLowerCase();
  const profile=await db.prepare("SELECT a.account_id,a.account_type,a.full_name,a.username,a.display_name,a.verification_status,p.biography,p.location,p.website,p.avatar_url,p.cover_url,p.profile_layout_json FROM v8_accounts a JOIN v8_profiles p ON p.account_id=a.account_id WHERE lower(a.username)=? AND a.account_status='active'")
    .bind(key).first();
  if(!profile) return null;
  const [links,posts]=await Promise.all([
    db.prepare("SELECT provider,url,display_order FROM v8_profile_links WHERE account_id=? ORDER BY display_order,provider").bind(profile.account_id).all(),
    db.prepare("SELECT post_id,body,media_json,created_at FROM v8_profile_posts WHERE account_id=? AND visibility='public' ORDER BY created_at DESC LIMIT 50").bind(profile.account_id).all()
  ]);
  const {account_id,...publicProfile}=profile;
  let profileLayout={};try{profileLayout=JSON.parse(profile.profile_layout_json||"{}");}catch{}
  publicProfile.profile_layout=profileLayout;
  delete publicProfile.profile_layout_json;
  return {profile:publicProfile,links:links.results||[],posts:(posts.results||[]).map(p=>({...p,media:JSON.parse(p.media_json||"[]"),media_json:undefined}))};
}
async function v8OrganizationProfilePayload(db,username,accountId=null) {
  const key=String(username||"").replace(/^@/,"").toLowerCase();
  const profile=await db.prepare("SELECT pp.public_profile_id,pp.display_name,pp.profile_type,pp.slug,pp.bio_public,pp.verification_status,o.organization_id,o.organization_name,o.organization_group,o.organization_type,o.foundation_year,o.address,o.city_or_base,o.official_website,o.verification_status AS organization_verification_status,(SELECT m.public_url FROM media_assets m WHERE m.asset_id=o.logo_asset_id AND m.archived_at IS NULL LIMIT 1) AS avatar_url FROM public_profiles pp JOIN organizations o ON o.organization_id=pp.linked_organization_id WHERE lower(pp.slug)=? AND pp.profile_visibility='public' AND o.archived_at IS NULL LIMIT 1")
    .bind(key).first();
  if(!profile) return null;
  await ensureArchiveFilmMetadata(db);
  const [links,posts,manager,relatedFilms]=await Promise.all([
    db.prepare("SELECT provider,url,display_order FROM v8_organization_profile_links WHERE organization_id=? ORDER BY display_order,provider").bind(profile.organization_id).all(),
    db.prepare("SELECT post_id,body,media_json,created_at FROM v8_organization_profile_posts WHERE organization_id=? AND visibility='public' ORDER BY created_at DESC LIMIT 50").bind(profile.organization_id).all(),
    accountId
      ? db.prepare("SELECT 1 AS allowed FROM v8_organization_memberships WHERE organization_id=? AND user_id=? AND membership_status='active' AND member_role IN ('owner','admin','editor') LIMIT 1").bind(profile.organization_id,accountId).first()
      : Promise.resolve(null),
    db.prepare("SELECT f.film_id,f.title,f.release_year,f.production_category FROM films f LEFT JOIN film_archive_metadata am ON am.film_id=f.film_id WHERE f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified' AND (lower(trim(f.legacy_studio_text))=lower(trim(?)) OR am.studio_organization_id=?) ORDER BY COALESCE(f.release_year,9999),f.title LIMIT 100").bind(profile.organization_name,profile.organization_id).all()
  ]);
  const accountPermission=accountId&&!manager
    ? await db.prepare("SELECT 1 AS allowed FROM v8_content_edit_permissions WHERE user_id=? AND entity_type='organization' AND entity_id=? AND is_active=1 AND permission_level IN ('edit','manage') AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP) LIMIT 1").bind(accountId,profile.organization_id).first()
    : null;
  const accountType=profile.organization_group==="education"?"community":profile.organization_group;
  const category=profile.organization_group==="studio"?"Studio / Rumah Produksi":profile.organization_group==="community"?"Komunitas":"Instansi / Pendidikan";
  return {
    profile:{
      username:profile.slug,full_name:profile.organization_name,display_name:profile.display_name||profile.organization_name,
      account_type:accountType,category_label:category,
      verification_status:profile.organization_verification_status||profile.verification_status||"unverified",
      biography:profile.bio_public||"",location:profile.city_or_base||"",website:profile.official_website||"",
      avatar_url:profile.avatar_url||null,cover_url:null,is_organization_profile:true,
      organization_id:profile.organization_id,organization_type:profile.organization_type||"",
      foundation_year:profile.foundation_year||"",address:profile.address||"",
      can_manage:!!(manager||accountPermission),
      profile_layout:{sections:{about:true,links:true,posts:true},customSections:[]}
    },
    links:links.results||[],
    posts:(posts.results||[]).map(p=>{
      let media=[];try{media=JSON.parse(p.media_json||"[]");}catch{}
      return {...p,media,media_json:undefined};
    }),
    related_films:relatedFilms.results||[]
  };
}
async function v8ArchivePlaceholder(db,username) {
  const key=String(username||"").replace(/^@/,"").toLowerCase();
  const specs=[
    {table:"people",type:"creator",claimType:"person",ids:["person_id","people_id","id"],names:["full_name","person_name","display_name","name"]},
    {table:"organizations",type:"studio",claimType:"organization",ids:["organization_id","id"],names:["organization_name","name","display_name"]}
  ];
  for(const spec of specs){
    try{
      const cols=(await db.prepare("PRAGMA table_info("+spec.table+")").all()).results||[];
      const colNames=new Set(cols.map(x=>x.name));
      const id=spec.ids.find(x=>colNames.has(x)), name=spec.names.find(x=>colNames.has(x));
      const group=colNames.has("organization_group")?"organization_group":null;
      const orgType=colNames.has("organization_type")?"organization_type":null;
      if(!id||!name) continue;
      const rows=await db.prepare("SELECT "+id+" AS entity_id,"+name+" AS entity_name"+(group?", "+group+" AS entity_group":"")+(orgType?", "+orgType+" AS org_type":"")+" FROM "+spec.table+" ORDER BY "+name+" LIMIT 5000").all();
      const row=(rows.results||[]).find(x=>v8Slug(x.entity_name)===key);
      if(!row) continue;
      let type=spec.type, categoryLabel="";
      if(spec.table==="organizations"){
        if(row.entity_group==="studio"){type="studio";categoryLabel="Studio / Rumah Produksi";}
        else if(row.entity_group==="community"){type="community";categoryLabel="Komunitas";}
        else if(row.entity_group==="education"){type="community";categoryLabel="Instansi / Pendidikan";}
        else continue;
      }
      let relatedFilms=[];
      if(spec.table==="organizations"&&row.entity_group==="studio"){
        await ensureArchiveFilmMetadata(db);
        const related=await db.prepare("SELECT f.film_id,f.title,f.release_year,f.production_category FROM films f LEFT JOIN film_archive_metadata am ON am.film_id=f.film_id WHERE f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified' AND (lower(trim(f.legacy_studio_text))=lower(trim(?)) OR am.studio_organization_id=?) ORDER BY COALESCE(f.release_year,9999),f.title LIMIT 100").bind(String(row.entity_name),String(row.entity_id)).all();
        relatedFilms=related.results||[];
      }
      const accepted=await db.prepare("SELECT a.username FROM v8_identity_claim_requests c JOIN v8_accounts a ON a.account_id=c.account_id WHERE c.entity_type=? AND c.entity_id=? AND c.request_status='approved' AND a.account_status='active' ORDER BY c.reviewed_at DESC LIMIT 1").bind(spec.claimType,String(row.entity_id)).first();
      if(accepted?.username){
        const claimed=await v8ProfilePayload(db,accepted.username);
        if(claimed)return {...claimed,profile:{...claimed.profile,archive_username:key,is_claimed_archive:true}};
      }
      return {profile:{username:key,full_name:String(row.entity_name),display_name:String(row.entity_name),account_type:type,category_label:categoryLabel||"",organization_type:row.org_type||"",verification_status:"unclaimed",biography:"",location:"",website:"",avatar_url:null,cover_url:null,is_placeholder:true},links:[],posts:[],related_films:relatedFilms};
    }catch{}
  }
  try{
    await ensureArchiveFilmMetadata(db);
    const rows=await db.prepare("SELECT DISTINCT f.legacy_studio_text AS entity_name,am.studio_profile_slug FROM films f LEFT JOIN film_archive_metadata am ON am.film_id=f.film_id WHERE f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified' AND f.legacy_studio_text IS NOT NULL AND trim(f.legacy_studio_text)<>'' AND trim(f.legacy_studio_text)<>'—' ORDER BY f.legacy_studio_text LIMIT 5000").all();
    const studio=(rows.results||[]).find(row=>v8Slug(row.entity_name)===key||String(row.studio_profile_slug||"")===key);
    if(studio){
      const related=await db.prepare("SELECT film_id,title,release_year,production_category FROM films WHERE archived_at IS NULL AND publication_status='published' AND verification_status='verified' AND lower(trim(legacy_studio_text))=lower(trim(?)) ORDER BY COALESCE(release_year,9999),title LIMIT 100").bind(studio.entity_name).all();
      return {
        profile:{username:key,full_name:String(studio.entity_name),display_name:String(studio.entity_name),account_type:"studio",category_label:"Studio / Rumah Produksi",organization_type:"Studio",verification_status:"unclaimed",biography:"Studio ini tercatat melalui kredit produksi pada film-film dalam arsip AnimaSipar.",location:"",website:"",avatar_url:null,cover_url:null,is_placeholder:true,is_archive_studio:true},
        links:[],posts:[],related_films:related.results||[]
      };
    }
  }catch{}
  return null;
}
async function v8ReviewIdentityClaim(db,accountId,claimId,status,reviewerNote) {
  const claim=await db.prepare("SELECT claim_id,entity_type,entity_id FROM v8_identity_claim_requests WHERE claim_id=? AND account_id=? AND request_status='pending'").bind(claimId,accountId).first();
  if(!claim) return {ok:false,status:404,error:"Klaim tidak ditemukan, bukan milik akun ini, atau sudah diproses."};
  if(status==="verified") {
    // Claim approval is conditional in SQL so two reviewers cannot approve
    // competing accounts for the same archive identity.
    const approved=await db.prepare("UPDATE v8_identity_claim_requests SET request_status='approved',reviewed_by='admin_api',reviewer_note=?,reviewed_at=CURRENT_TIMESTAMP WHERE claim_id=? AND account_id=? AND request_status='pending' AND NOT EXISTS (SELECT 1 FROM v8_identity_claim_requests other WHERE other.entity_type=? AND other.entity_id=? AND other.request_status='approved' AND other.account_id<>?)")
      .bind(reviewerNote,claimId,accountId,claim.entity_type,claim.entity_id,accountId).run();
    if(!approved.meta?.changes) return {ok:false,status:409,error:"Identitas arsip ini sudah diklaim akun lain atau klaim telah diproses. Periksa antrean klaim sebelum mencoba lagi."};
    const statements=[
      db.prepare("UPDATE v8_accounts SET verification_status='verified',updated_at=CURRENT_TIMESTAMP WHERE account_id=?").bind(accountId)
    ];
    if(claim.entity_type==="organization") {
      statements.push(
        db.prepare("UPDATE organizations SET verification_status='verified',updated_at=CURRENT_TIMESTAMP WHERE organization_id=?").bind(claim.entity_id),
        db.prepare("INSERT INTO v8_organization_memberships(membership_id,organization_id,user_id,member_role,membership_status) VALUES(?,?,?,'owner','active') ON CONFLICT(organization_id,user_id) DO UPDATE SET member_role='owner',membership_status='active',updated_at=CURRENT_TIMESTAMP").bind("mbr_"+crypto.randomUUID().replace(/-/g,""),claim.entity_id,accountId)
      );
    } else if(claim.entity_type==="person") {
      statements.push(
        db.prepare("UPDATE people SET verification_status='verified',updated_at=CURRENT_TIMESTAMP WHERE person_id=?").bind(claim.entity_id),
        db.prepare("UPDATE public_profiles SET verification_status='verified',updated_at=CURRENT_TIMESTAMP WHERE linked_person_id=?").bind(claim.entity_id)
      );
    }
    await db.batch(statements);
    return {ok:true,claim_id:claimId,request_status:"approved"};
  }
  const claimStatus=status==="rejected"?"rejected":"pending";
  const updated=await db.prepare("UPDATE v8_identity_claim_requests SET request_status=?,reviewed_by='admin_api',reviewer_note=?,reviewed_at=CURRENT_TIMESTAMP WHERE claim_id=? AND account_id=? AND request_status='pending'")
    .bind(claimStatus,reviewerNote,claimId,accountId).run();
  if(!updated.meta?.changes) return {ok:false,status:409,error:"Klaim sudah diproses. Muat ulang antrean review."};
  await db.prepare("UPDATE v8_accounts SET verification_status=?,updated_at=CURRENT_TIMESTAMP WHERE account_id=?")
    .bind(status==="rejected"?"rejected":"pending",accountId).run();
  return {ok:true,claim_id:claimId,request_status:claimStatus};
}
async function v8ReviewPermissionRequest(db,requestId,status,reviewerNote) {
  if(!["approved","rejected","needs_information"].includes(status)) {
    return {ok:false,status:400,error:"Status izin tidak valid."};
  }
  const note=String(reviewerNote||"").slice(0,1000);
  if(status!=="approved") {
    const updated=await db.prepare("UPDATE v8_permission_requests SET request_status=?,reviewer_note=?,reviewed_by='admin_api',reviewed_at=CURRENT_TIMESTAMP WHERE request_id=? AND request_status='pending'")
      .bind(status,note,requestId).run();
    if(!updated.meta?.changes) return {ok:false,status:404,error:"Permintaan izin tidak ditemukan atau sudah diproses."};
    return {ok:true,request_id:requestId,request_status:status};
  }
  // D1 batch is transactional: claim the pending request and grant its ACL
  // in one unit, so concurrent approve/reject reviews cannot split the result.
  const results=await db.batch([
    db.prepare("UPDATE v8_permission_requests SET request_status='approved',reviewer_note=?,reviewed_by='admin_api',reviewed_at=CURRENT_TIMESTAMP WHERE request_id=? AND request_status='pending'")
      .bind(note,requestId),
    db.prepare("UPDATE v8_content_edit_permissions SET permission_level=(SELECT r.permission_level FROM v8_permission_requests r WHERE r.request_id=? AND r.request_status='approved'),is_active=1,expires_at=NULL,updated_at=CURRENT_TIMESTAMP WHERE user_id=(SELECT r.account_id FROM v8_permission_requests r WHERE r.request_id=? AND r.request_status='approved') AND entity_type=(SELECT r.entity_type FROM v8_permission_requests r WHERE r.request_id=? AND r.request_status='approved') AND entity_id=(SELECT r.entity_id FROM v8_permission_requests r WHERE r.request_id=? AND r.request_status='approved') AND EXISTS(SELECT 1 FROM v8_permission_requests r WHERE r.request_id=? AND r.request_status='approved')")
      .bind(requestId,requestId,requestId,requestId,requestId),
    db.prepare("INSERT INTO v8_content_edit_permissions(permission_id,user_id,entity_type,entity_id,permission_level,is_active) SELECT 'acl_'||lower(hex(randomblob(16))),r.account_id,r.entity_type,r.entity_id,r.permission_level,1 FROM v8_permission_requests r WHERE r.request_id=? AND r.request_status='approved' AND NOT EXISTS(SELECT 1 FROM v8_content_edit_permissions p WHERE p.user_id=r.account_id AND p.entity_type=r.entity_type AND p.entity_id=r.entity_id)")
      .bind(requestId)
  ]);
  if(!results?.[0]?.meta?.changes) return {ok:false,status:404,error:"Permintaan izin tidak ditemukan atau sudah diproses."};
  return {ok:true,request_id:requestId,request_status:"approved"};
}
async function handleV8(request,env,db,url,origin) {
  const p=url.pathname, method=request.method;
  const isV8=p.startsWith("/api/v1/auth/")||p==="/api/v1/profile"||p==="/api/v1/profile-search"||p.startsWith("/api/v1/profiles/")||
    p.startsWith("/api/v1/profile/posts")||p==="/api/v1/comments"||p==="/api/v1/comment-reactions"||p==="/api/v1/contributions"||
    p==="/api/v1/account/access"||p==="/api/v1/organization-memberships"||p.startsWith("/api/v1/organization-memberships/")||p==="/api/v1/permission-requests"||
    p==="/api/v1/film-credit-requests"||/^\/api\/v1\/films\/[^/]+\/credits$/.test(p);
  if(!isV8) return null;
  try { await ensureV8(db); } catch(error) { return json({error:"Layanan akun belum siap. Migrasi database belum diterapkan.",code:"account_schema_not_ready"},503,origin); }
  const body=["POST","PATCH","PUT"].includes(method)?((await request.json().catch(()=>null))||{}):{};
  if(p==="/api/v1/profile-search"&&method==="GET"){
    const q=String(url.searchParams.get("q")||"").trim().replace(/^@/,"").toLowerCase().slice(0,80);
    if(q.length<2) return json({ok:true,results:[]},200,origin);
    const like="%"+q.replace(/[%_]/g,"")+"%";
    const accountType=String(url.searchParams.get("account_type")||"").trim();
    const typeClause=["creator","studio","community","consumer"].includes(accountType)?" AND a.account_type=?":"";
    const binds=[like,like,like];
    if(typeClause) binds.push(accountType);
    binds.push(q,q,q,q+"%",q+"%",q+"%");
    const rows=await db.prepare(`SELECT a.username,a.display_name,a.account_type,a.verification_status,
      COALESCE(p.avatar_url,a.avatar_url) AS avatar_url
      FROM v8_accounts a LEFT JOIN v8_profiles p ON p.account_id=a.account_id
      WHERE a.account_status='active'
      AND (lower(a.username) LIKE ? OR lower(a.display_name) LIKE ? OR lower(a.full_name) LIKE ?)${typeClause}
      ORDER BY CASE WHEN lower(a.username)=? OR lower(a.display_name)=? OR lower(a.full_name)=? THEN 0 WHEN lower(a.username) LIKE ? OR lower(a.display_name) LIKE ? OR lower(a.full_name) LIKE ? THEN 1 ELSE 2 END,
      lower(a.display_name),lower(a.username) LIMIT 8`).bind(...binds).all();
    const results=[...(rows.results||[])];
    if(accountType==="creator"){
      try{
        const columns=new Set(((await db.prepare("PRAGMA table_info(people)").all()).results||[]).map(row=>row.name));
        const idColumn=["person_id","people_id","id"].find(name=>columns.has(name));
        const nameColumn=["full_name","person_name","display_name","name"].find(name=>columns.has(name));
        if(idColumn&&nameColumn){
          const archiveRows=await db.prepare("SELECT "+idColumn+" AS person_id,"+nameColumn+" AS display_name FROM people WHERE lower("+nameColumn+") LIKE ? ORDER BY CASE WHEN lower("+nameColumn+")=lower(?) THEN 0 WHEN lower("+nameColumn+") LIKE lower(?) THEN 1 ELSE 2 END,"+nameColumn+" LIMIT 20").bind(like,q,q+"%").all();
          const seen=new Set(results.map(row=>String(row.display_name||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()));
          for(const person of archiveRows.results||[]){
            const name=String(person.display_name||"").trim(),normalized=name.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
            if(!name||seen.has(normalized)) continue;
            seen.add(normalized);
            results.push({username:v8Slug(name),display_name:name,account_type:"creator",verification_status:"unclaimed",avatar_url:null,person_id:String(person.person_id),is_archive_identity:true});
            if(results.length>=12) break;
          }
        }
      }catch{}
    }
    return json({ok:true,results:results.slice(0,12)},200,origin);
  }
  if(p==="/api/v1/auth/name-check"&&method==="POST"){
    const fullName=v8CleanText(body.full_name,120);
    if(fullName.length<2) return json({error:"Nama lengkap belum valid."},400,origin);
    const account=await db.prepare("SELECT account_id,username,verification_status FROM v8_accounts WHERE lower(full_name)=lower(?) LIMIT 1").bind(fullName).first();
    const archive=await v8ArchiveIdentity(db,fullName);
    return json({ok:true,already_registered:!!account,already_verified:account?.verification_status==="verified",
      archive_match:!!archive,requires_claim_consent:!!archive,username:account?.username||v8Slug(body.username||fullName)},200,origin);
  }
  if(p==="/api/v1/auth/challenge"&&method==="POST"){
    const identifier=v8CleanText(body.identifier,120).replace(/^@/,"");
    if(identifier.length<2) return json({ok:false,code:"login_failed",error:"Nama akun atau password tidak cocok."},401,origin);
    const retryAfterSeconds=await v8LoginLockSeconds(db,await v8Hash(identifier.toLowerCase()));
    if(retryAfterSeconds>0) return json(v8LoginLockedPayload(retryAfterSeconds),429,origin);
    const row=await v8FindLoginAccount(db,identifier);
    if(!row||row.account_status!=="active") return json({ok:false,code:"login_failed",error:"Nama akun atau password tidak cocok."},401,origin);
    let credential=v8ParseCredentialHash(row.password_hash);
    if(!credential) return json({ok:false,code:"credential_upgrade_required",error:"Format kredensial akun belum didukung. Hubungi Admin untuk pemulihan akun."},409,origin);
    if(credential.kind==="legacy"){
      let upgraded;
      try{
        const verifier=await v8PasswordVerifier(env,credential.salt,credential.digest);
        upgraded=v8FormatCredentialHash(credential.salt,verifier);
      }catch(error){
        return json({ok:false,code:"password_security_not_ready",error:"Konfigurasi keamanan akun belum siap."},503,origin);
      }
      await db.prepare("UPDATE v8_account_credentials SET password_hash=?,updated_at=CURRENT_TIMESTAMP WHERE account_id=? AND password_hash=?")
        .bind(upgraded,row.account_id,row.password_hash).run();
      credential=v8ParseCredentialHash(upgraded);
    }
    return json({ok:true,kdf:"argon2id",salt:credential.salt,memory_size:credential.memorySize,iterations:credential.iterations,parallelism:credential.parallelism,hash_length:credential.hashLength},200,origin);
  }
  if(p==="/api/v1/auth/signup"&&method==="POST"){
    const fullName=v8CleanText(body.full_name,120), role=String(body.account_type||"");
    const nickname=v8CleanText(body.username,40);
    // The legal/real full name is the initial display name. The optional nickname is only the @username handle.
    const displayName=fullName;
    const passwordSaltBytes=v8DecodeBase64Url(String(body.password_salt||""));
    const passwordProofBytes=v8DecodeBase64Url(String(body.password_proof||""));
    const deviceId=v8DeviceId(request,body);
    if(fullName.length<2) return json({error:"Nama lengkap minimal dua karakter."},400,origin);
    if(!V8_TYPES.has(role)) return json({error:"Jenis akun tidak valid."},400,origin);
    if(passwordSaltBytes?.length!==16||passwordProofBytes?.length!==32) return json({error:"Data keamanan password tidak valid. Muat ulang halaman dan coba kembali."},400,origin);
    const existing=await db.prepare("SELECT account_id,username,verification_status FROM v8_accounts WHERE lower(full_name)=lower(?) OR lower(username)=lower(?) LIMIT 1").bind(fullName,nickname.replace(/^@/,"").toLowerCase()).first();
    if(existing?.verification_status==="verified") return json({ok:false,code:"already_verified",message:"Akun telah terverifikasi, silahkan Login.",username:existing.username},409,origin);
    if(existing) return json({ok:false,code:"account_exists",message:"Akun dengan nama atau username tersebut sudah ada. Silakan Login atau hubungi admin.",username:existing.username},409,origin);
    const archive=await v8ArchiveIdentity(db,fullName);
    if(archive && body.existing_identity_consent!==true) return json({ok:false,code:"existing_identity_requires_consent",message:"Nama ini sudah tercatat pada arsip. Centang persetujuan untuk meminta izin klaim profil.",archive_match:true},409,origin);
    if(deviceId.length<16) return json({error:"Pengenal perangkat tidak tersedia. Muat ulang halaman."},400,origin);
    const deviceHash=await v8Hash(deviceId);
    const n=await db.prepare("SELECT COUNT(*) AS n FROM v8_device_accounts WHERE device_hash=? AND expires_at>CURRENT_TIMESTAMP").bind(deviceHash).first();
    if(Number(n?.n||0)>=5) return json({error:"Batas lima akun pada perangkat ini sudah tercapai."},409,origin);
    let username;
    try{username=await v8UniqueUsername(db,nickname,fullName);}catch(e){return json({error:e.message},409,origin);}
    const passwordSalt=v8EncodeBase64Url(passwordSaltBytes);
    const passwordProof=v8EncodeBase64Url(passwordProofBytes);
    let passwordHash;
    try{
      passwordHash=v8FormatCredentialHash(passwordSalt,await v8PasswordVerifier(env,passwordSalt,passwordProof));
    }catch(error){
      return json({error:"Konfigurasi keamanan akun belum siap.",code:"password_security_not_ready"},503,origin);
    }
    const accountId="usr_"+crypto.randomUUID().replace(/-/g,"");
    const verification=archive?"pending":"unverified";
    // Keep the legacy app_users identifier aligned with this account ID.
    // New account ACL relations use dedicated additive v8 tables.
    await db.batch([
      db.prepare("INSERT INTO app_users(user_id,display_name,account_type) VALUES(?,?,?)").bind(accountId,displayName,role),
      db.prepare("INSERT INTO v8_accounts(account_id,account_type,full_name,username,display_name,account_status,verification_status) VALUES(?,?,?,?,?,'active',?)").bind(accountId,role,fullName,username,displayName,verification),
      db.prepare("INSERT INTO v8_account_credentials(account_id,password_hash,hash_algorithm) VALUES(?,?,'argon2id')").bind(accountId,passwordHash),
      db.prepare("INSERT INTO v8_profiles(account_id,username,display_name) VALUES(?,?,?)").bind(accountId,username,displayName)
    ]);
    if(archive){
      await db.prepare("INSERT INTO v8_identity_claim_requests(claim_id,account_id,entity_type,entity_id,requested_name,request_status) VALUES(?,?,?,?,?,'pending')")
        .bind("claim_"+crypto.randomUUID().replace(/-/g,""),accountId,archive.entity_type,archive.entity_id,fullName).run();
    }
    let issued;
    try{issued=await v8IssueSession(db,accountId,deviceId);}catch(e){return json({error:e.message},409,origin);}
    return v8Json({ok:true,user:await v8PublicAccount(db,accountId),csrf_token:issued.csrf,device_accounts:await v8DeviceAccounts(db,issued.deviceHash),
      claim_pending:!!archive,message:archive?"Akun dibuat. Klaim nama arsip menunggu persetujuan admin.":"Akun berhasil dibuat."},201,origin,v8Cookie(issued.token));
  }
  if(p==="/api/v1/auth/login"&&method==="POST"){
    const identifier=v8CleanText(body.identifier,120).replace(/^@/,"");
    const passwordSalt=String(body.password_salt||"");
    const passwordProofBytes=v8DecodeBase64Url(String(body.password_proof||""));
    const passwordProof=passwordProofBytes?.length===32?v8EncodeBase64Url(passwordProofBytes):"";
    const deviceId=v8DeviceId(request,body);
    if(identifier.length<2||!passwordSalt||!passwordProof) return json({error:"Nama lengkap/username dan password wajib diisi."},400,origin);
    const identifierHash=await v8Hash(identifier.toLowerCase());
    const retryAfterSeconds=await v8LoginLockSeconds(db,identifierHash);
    if(retryAfterSeconds>0) return json(v8LoginLockedPayload(retryAfterSeconds),429,origin);
    const row=await v8FindLoginAccount(db,identifier);
    let valid=false;
    const credential=row?.password_hash?v8ParseCredentialHash(row.password_hash):null;
    if(row&&(credential?.kind==="peppered-v1"||credential?.kind==="peppered-v2")&&v8EqualSecret(passwordSalt,credential.salt)){
      const secretName=credential.version===1?"ADMIN_API_KEY":"ACCOUNT_PASSWORD_PEPPER";
      const pepper=String(env[secretName]||"");
      // A missing/short Worker secret is an infrastructure failure, not a wrong password.
      // Do not increment account lockout counters for a server-side configuration issue.
      if(pepper.length<32) return json({ok:false,code:"password_security_not_ready",error:"Layanan verifikasi password sedang bermasalah. Password Anda tidak dianggap salah. Silakan coba kembali setelah Admin memperbaiki konfigurasi keamanan."},503,origin);
      try{
        const computed=await v8PasswordVerifier(env,passwordSalt,passwordProof,credential.version);
        valid=v8EqualSecret(computed,credential.verifier);
      }catch(error){
        console.error("Account password verifier unavailable:",{credential_version:credential.version});
        return json({ok:false,code:"password_security_not_ready",error:"Layanan verifikasi password sedang tidak tersedia. Percobaan ini tidak mengurangi jatah login."},503,origin);
      }
    }
    if(!valid||row.account_status!=="active"){
      const retryAfterSeconds=await v8LoginFailure(db,identifierHash);
      if(retryAfterSeconds>0) return json(v8LoginLockedPayload(retryAfterSeconds),429,origin);
      return json({ok:false,code:"login_failed",error:"Nama akun atau password tidak cocok."},401,origin);
    }
    // Move any v1 credential to the dedicated account pepper after a successful login.
    if(credential?.kind==="peppered-v1"){
      try{
        const upgraded=v8FormatCredentialHash(passwordSalt,await v8PasswordVerifier(env,passwordSalt,passwordProof,2));
        await db.prepare("UPDATE v8_account_credentials SET password_hash=?,updated_at=CURRENT_TIMESTAMP WHERE account_id=? AND password_hash=?")
          .bind(upgraded,row.account_id,row.password_hash).run();
      }catch(error){
        console.warn("Legacy account password verifier remains on v1 until ACCOUNT_PASSWORD_PEPPER is configured.");
      }
    }
    await db.prepare("DELETE FROM v8_login_attempts WHERE identifier_hash=?").bind(identifierHash).run();
    let issued;
    try{issued=await v8IssueSession(db,row.account_id,deviceId);}catch(e){return json({error:e.message},409,origin);}
    return v8Json({ok:true,user:await v8PublicAccount(db,row.account_id),csrf_token:issued.csrf,device_accounts:await v8DeviceAccounts(db,issued.deviceHash)},200,origin,v8Cookie(issued.token));
  }
  if(p==="/api/v1/auth/session"&&method==="GET"){
    const auth=await v8Session(request,db,false);
    if(!auth) return v8Json({ok:true,user:null,device_accounts:[]},200,origin,v8Cookie(""));
    const csrf=await v8CsrfToken(v8CookieValue(request,V8_COOKIE));
    await db.prepare("UPDATE v8_sessions SET last_used_at=CURRENT_TIMESTAMP WHERE session_id=?").bind(auth.session.session_id).run();
    return json({ok:true,user:await v8PublicAccount(db,auth.session.account_id),device_accounts:await v8DeviceAccounts(db,auth.deviceHash),csrf_token:csrf},200,origin);
  }
  if(p==="/api/v1/auth/device-accounts"&&method==="GET"){
    const auth=await v8Session(request,db,false);
    if(!auth) return json({error:"Login diperlukan."},401,origin);
    return json({ok:true,results:await v8DeviceAccounts(db,auth.deviceHash)},200,origin);
  }
  if(p==="/api/v1/auth/switch"&&method==="POST"){
    const auth=await v8Session(request,db,true);
    if(!auth) return json({error:"Sesi atau token keamanan tidak valid. Login kembali."},401,origin);
    const target=String(body.account_id||"");
    const trusted=await db.prepare("SELECT account_id FROM v8_device_accounts WHERE device_hash=? AND account_id=? AND expires_at>CURRENT_TIMESTAMP").bind(auth.deviceHash,target).first();
    if(!trusted) return json({error:"Akun belum terhubung ke perangkat ini. Login kembali untuk menambahkannya."},403,origin);
    await db.prepare("UPDATE v8_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE session_id=?").bind(auth.session.session_id).run();
    const issued=await v8IssueSession(db,target,v8DeviceId(request,body));
    return v8Json({ok:true,user:await v8PublicAccount(db,target),csrf_token:issued.csrf,device_accounts:await v8DeviceAccounts(db,issued.deviceHash)},200,origin,v8Cookie(issued.token));
  }
  if(p==="/api/v1/auth/logout"&&method==="POST"){
    const auth=await v8Session(request,db,true);
    if(auth) await db.prepare("UPDATE v8_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE session_id=?").bind(auth.session.session_id).run();
    return v8Json({ok:true},200,origin,v8Cookie(""));
  }
  if(p==="/api/v1/account/access"&&method==="GET"){
    const auth=await v8Session(request,db,false);
    if(!auth) return json({error:"Login diperlukan atau sesi keamanan kedaluwarsa."},401,origin);
    const userId=auth.session.account_id;
    const [memberships,managed,permissions,requests]=await Promise.all([
      db.prepare("SELECT m.membership_id,m.organization_id,o.organization_name,o.organization_group,m.member_role,m.membership_status,m.created_at FROM v8_organization_memberships m JOIN organizations o ON o.organization_id=m.organization_id WHERE m.user_id=? ORDER BY m.created_at DESC").bind(userId).all(),
      db.prepare("SELECT m.membership_id,m.organization_id,o.organization_name,m.user_id,u.display_name,a.username,a.account_type,m.member_role,m.membership_status,m.created_at FROM v8_organization_memberships m JOIN v8_organization_memberships own ON own.organization_id=m.organization_id AND own.user_id=? AND own.membership_status='active' AND own.member_role IN ('owner','admin') JOIN organizations o ON o.organization_id=m.organization_id LEFT JOIN app_users u ON u.user_id=m.user_id LEFT JOIN v8_accounts a ON a.account_id=m.user_id WHERE m.membership_status='pending' ORDER BY m.created_at ASC LIMIT 200").bind(userId).all(),
      db.prepare("SELECT permission_id,entity_type,entity_id,permission_level,expires_at,created_at FROM v8_content_edit_permissions WHERE user_id=? AND is_active=1 AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP) ORDER BY created_at DESC LIMIT 200").bind(userId).all(),
      db.prepare("SELECT request_id,entity_type,entity_id,permission_level,requester_note,request_status,reviewer_note,created_at,reviewed_at FROM v8_permission_requests WHERE account_id=? ORDER BY created_at DESC LIMIT 100").bind(userId).all()
    ]);
    return json({ok:true,memberships:memberships.results||[],managed_memberships:managed.results||[],permissions:permissions.results||[],permission_requests:requests.results||[]},200,origin);
  }
  if(p==="/api/v1/organization-memberships"&&method==="POST"){
    const auth=await v8Session(request,db,true);
    if(!auth) return json({error:"Login diperlukan atau sesi keamanan kedaluwarsa."},401,origin);
    if(auth.session.verification_status!=="verified") return json({error:"Akun harus terverifikasi sebelum mengajukan keanggotaan organisasi."},403,origin);
    const organizationId=v8CleanText(body.organization_id,180);
    if(!organizationId) return json({error:"ID organisasi tidak tersedia."},400,origin);
    const org=await db.prepare("SELECT organization_id FROM organizations WHERE organization_id=? AND archived_at IS NULL").bind(organizationId).first();
    if(!org) return json({error:"Organisasi tidak ditemukan atau tidak aktif."},404,origin);
    const existing=await db.prepare("SELECT membership_id,membership_status FROM v8_organization_memberships WHERE organization_id=? AND user_id=?").bind(organizationId,auth.session.account_id).first();
    if(existing?.membership_status==="active") return json({ok:true,already_member:true,membership_id:existing.membership_id,message:"Akun ini sudah menjadi anggota organisasi."},200,origin);
    if(existing?.membership_status==="pending") return json({ok:true,pending:true,membership_id:existing.membership_id,message:"Permintaan bergabung sudah menunggu persetujuan pengelola organisasi."},200,origin);
    const membershipId=existing?.membership_id||"mbr_"+crypto.randomUUID().replace(/-/g,"");
    if(existing){
      await db.prepare("UPDATE v8_organization_memberships SET member_role='member',membership_status='pending',updated_at=CURRENT_TIMESTAMP WHERE membership_id=?").bind(membershipId).run();
    }else{
      await db.prepare("INSERT INTO v8_organization_memberships(membership_id,organization_id,user_id,member_role,membership_status) VALUES(?,?,?,'member','pending')").bind(membershipId,organizationId,auth.session.account_id).run();
    }
    return json({ok:true,membership_id:membershipId,membership_status:"pending",message:"Permintaan bergabung dikirim dan menunggu persetujuan pengelola organisasi."},201,origin);
  }
  if(p.startsWith("/api/v1/organization-memberships/")&&method==="PATCH"){
    const auth=await v8Session(request,db,true);
    if(!auth) return json({error:"Login diperlukan atau sesi keamanan kedaluwarsa."},401,origin);
    if(auth.session.verification_status!=="verified") return json({error:"Akun harus terverifikasi."},403,origin);
    const id=decodeURIComponent(p.slice("/api/v1/organization-memberships/".length));
    const member=await db.prepare("SELECT membership_id,organization_id FROM v8_organization_memberships WHERE membership_id=? AND membership_status='pending'").bind(id).first();
    if(!member) return json({error:"Permintaan anggota tidak ditemukan."},404,origin);
    const manager=await db.prepare("SELECT membership_id FROM v8_organization_memberships WHERE organization_id=? AND user_id=? AND membership_status='active' AND member_role IN ('owner','admin')").bind(member.organization_id,auth.session.account_id).first();
    if(!manager) return json({error:"Hanya pemilik atau admin organisasi yang dapat memproses anggota."},403,origin);
    const nextStatus=String(body.membership_status||"");
    const role=String(body.member_role||"member");
    if(!["active","rejected"].includes(nextStatus)||!["member","editor"].includes(role)) return json({error:"Status atau peran anggota tidak valid."},400,origin);
    await db.prepare("UPDATE v8_organization_memberships SET membership_status=?,member_role=?,granted_by_user_id=?,updated_at=CURRENT_TIMESTAMP WHERE membership_id=?").bind(nextStatus,nextStatus==="active"?role:"member",auth.session.account_id,id).run();
    return json({ok:true,membership_id:id,membership_status:nextStatus,member_role:nextStatus==="active"?role:"member"},200,origin);
  }
  if(p==="/api/v1/permission-requests"&&method==="POST"){
    const auth=await v8Session(request,db,true);
    if(!auth) return json({error:"Login diperlukan atau sesi keamanan kedaluwarsa."},401,origin);
    if(auth.session.verification_status!=="verified") return json({error:"Akun harus terverifikasi sebelum meminta izin edit."},403,origin);
    const entityType=String(body.entity_type||"film");
    const entityId=v8CleanText(body.entity_id,180);
    const permissionLevel=String(body.permission_level||"edit");
    const note=v8CleanText(body.requester_note,1000);
    if(!["film","organization","person","festival"].includes(entityType)||!["view","edit","manage"].includes(permissionLevel)) return json({error:"Jenis entitas atau tingkat izin tidak valid."},400,origin);
    let resolvedId=entityId;
    if(entityType==="film"&&!resolvedId&&body.film_title){
      const title=v8CleanText(body.film_title,180);
      const rows=await db.prepare("SELECT film_id FROM films WHERE lower(trim(title))=lower(trim(?)) AND archived_at IS NULL LIMIT 2").bind(title).all();
      if((rows.results||[]).length!==1) return json({error:rows.results?.length?"Judul film tidak unik. Pilih entri film yang memiliki ID.":"Film tidak ditemukan."},rows.results?.length?409:404,origin);
      resolvedId=String(rows.results[0].film_id);
    }
    if(!resolvedId) return json({error:"Entitas yang diminta belum memiliki ID."},400,origin);
    const targetTable={film:"films",organization:"organizations",person:"people",festival:"festival_events"}[entityType];
    const targetColumn={film:"film_id",organization:"organization_id",person:"person_id",festival:"event_id"}[entityType];
    const archiveFilter=entityType==="person"?"":" AND archived_at IS NULL";
    const target=await db.prepare("SELECT "+targetColumn+" AS id FROM "+targetTable+" WHERE "+targetColumn+"=?"+archiveFilter).bind(resolvedId).first();
    if(!target) return json({error:"Data arsip tidak ditemukan."},404,origin);
    const permission=await db.prepare("SELECT permission_id FROM v8_content_edit_permissions WHERE user_id=? AND entity_type=? AND entity_id=? AND is_active=1 AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP) LIMIT 1").bind(auth.session.account_id,entityType,resolvedId).first();
    if(permission) return json({ok:true,already_granted:true,message:"Akun ini sudah memiliki izin aktif untuk entri tersebut."},200,origin);
    const pending=await db.prepare("SELECT request_id FROM v8_permission_requests WHERE account_id=? AND entity_type=? AND entity_id=? AND request_status='pending'").bind(auth.session.account_id,entityType,resolvedId).first();
    if(pending) return json({ok:true,pending:true,request_id:pending.request_id,message:"Permintaan izin untuk entri ini sudah menunggu review."},200,origin);
    const requestId="aclreq_"+crypto.randomUUID().replace(/-/g,"");
    await db.prepare("INSERT INTO v8_permission_requests(request_id,account_id,entity_type,entity_id,permission_level,requester_note) VALUES(?,?,?,?,?,?)").bind(requestId,auth.session.account_id,entityType,resolvedId,permissionLevel,note).run();
    return json({ok:true,request_id:requestId,request_status:"pending",message:"Permintaan izin edit dikirim dan menunggu pemeriksaan admin."},201,origin);
  }
  const orgProfileMatch=p.match(/^\/api\/v1\/organizations\/([^/]+)\/profile$/);
  if(orgProfileMatch&&method==="PATCH"){
    const auth=await v8Session(request,db,true);
    if(!auth) return json({error:"Login diperlukan atau sesi keamanan kedaluwarsa."},401,origin);
    if(auth.session.verification_status!=="verified") return json({error:"Akun harus terverifikasi sebelum mengelola profil organisasi."},403,origin);
    const organizationId=decodeURIComponent(orgProfileMatch[1]);
    const organization=await db.prepare("SELECT organization_id FROM organizations WHERE organization_id=? AND archived_at IS NULL").bind(organizationId).first();
    if(!organization) return json({error:"Organisasi tidak ditemukan."},404,origin);
    const manager=await db.prepare("SELECT membership_id FROM v8_organization_memberships WHERE organization_id=? AND user_id=? AND membership_status='active' AND member_role IN ('owner','admin','editor') LIMIT 1").bind(organizationId,auth.session.account_id).first();
    const permission=manager?null:await db.prepare("SELECT permission_id FROM v8_content_edit_permissions WHERE user_id=? AND entity_type='organization' AND entity_id=? AND is_active=1 AND permission_level IN ('edit','manage') AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP) LIMIT 1").bind(auth.session.account_id,organizationId).first();
    if(!manager&&!permission) return json({error:"Hanya pemilik/admin organisasi atau pemegang izin edit yang dapat mengubah profil ini."},403,origin);
    const name=v8CleanText(body.display_name,180),type=v8CleanText(body.organization_type,100);
    const city=v8CleanText(body.location,180),address=v8CleanText(body.address,250);
    const website=body.website?v8SafeUrl(body.website):"";
    const biography=v8CleanText(body.biography,3000);
    const foundationYear=body.foundation_year?Number(body.foundation_year):null;
    if(!name) return json({error:"Nama organisasi wajib diisi."},400,origin);
    if(body.website&&!website) return json({error:"Website resmi harus menggunakan URL HTTPS."},400,origin);
    if(foundationYear!==null&&(!Number.isInteger(foundationYear)||foundationYear<1900||foundationYear>new Date().getFullYear())) return json({error:"Tahun berdiri tidak valid."},400,origin);
    const profile=await db.prepare("SELECT public_profile_id FROM public_profiles WHERE linked_organization_id=? LIMIT 1").bind(organizationId).first();
    if(!profile) return json({error:"Profil publik organisasi belum dibuat atau belum terhubung."},409,origin);
    const statements=[
      db.prepare("UPDATE organizations SET organization_name=?,organization_type=?,foundation_year=?,address=?,city_or_base=?,official_website=?,notes=?,updated_at=CURRENT_TIMESTAMP WHERE organization_id=?")
        .bind(name,type||"Organisasi animasi",foundationYear,address||null,city||null,website||null,biography,organizationId),
      db.prepare("UPDATE public_profiles SET display_name=?,bio_public=?,updated_at=CURRENT_TIMESTAMP WHERE public_profile_id=?")
        .bind(name,biography,profile.public_profile_id)
    ];
    if(Array.isArray(body.links)){
      if(body.links.length>7) return json({error:"Maksimal tujuh tautan profil."},400,origin);
      statements.push(db.prepare("DELETE FROM v8_organization_profile_links WHERE organization_id=?").bind(organizationId));
      for(let index=0;index<body.links.length;index++){
        const item=body.links[index]||{},provider=String(item.provider||"").toLowerCase(),url=v8SafeUrl(item.url);
        if(V8_LINKS.has(provider)&&url) statements.push(db.prepare("INSERT INTO v8_organization_profile_links(organization_id,provider,url,display_order) VALUES(?,?,?,?)").bind(organizationId,provider,url,index));
      }
    }
    await db.batch(statements);
    return json({ok:true,organization_id:organizationId},200,origin);
  }
  if(p==="/api/v1/profile"&&method==="PATCH"){
    const auth=await v8Session(request,db,true);
    if(!auth) return json({error:"Login diperlukan atau sesi keamanan kedaluwarsa."},401,origin);
    const id=auth.session.account_id;
    const displayName=v8CleanText(body.display_name,120)||auth.session.display_name;
    const bio=v8CleanText(body.biography,2000), location=v8CleanText(body.location,160);
    const website=body.website?v8SafeUrl(body.website):"";
    const avatar=body.avatar_url?v8SafeUrl(body.avatar_url):"";
    const cover=body.cover_url?v8SafeUrl(body.cover_url):"";
    if(body.website&&!website) return json({error:"Tautan website harus HTTPS."},400,origin);
    if(body.avatar_url&&!avatar) return json({error:"URL foto profil harus HTTPS."},400,origin);
    if(body.cover_url&&!cover) return json({error:"URL cover harus HTTPS."},400,origin);
    const layoutInput=body.profile_layout&&typeof body.profile_layout==="object"?body.profile_layout:{};
    const sectionsInput=layoutInput.sections&&typeof layoutInput.sections==="object"?layoutInput.sections:{};
    const profileLayout={
      sections:{
        about:sectionsInput.about!==false,
        links:sectionsInput.links!==false,
        posts:sectionsInput.posts!==false
      },
      customSections:Array.isArray(layoutInput.customSections)?layoutInput.customSections.slice(0,12).map((item,index)=>({
        id:v8CleanText(item?.id,60)||"section-"+(index+1),
        title:v8CleanText(item?.title,80),
        body:v8CleanText(item?.body,5000),
        display_order:index+1,
        visible:item?.visible!==false
      })).filter(item=>item.title&&item.body):[]
    };
    await db.prepare("UPDATE v8_profiles SET display_name=?,biography=?,location=?,website=?,avatar_url=?,cover_url=?,profile_layout_json=?,updated_at=CURRENT_TIMESTAMP WHERE account_id=?")
      .bind(displayName,bio,location,website,avatar,cover,JSON.stringify(profileLayout),id).run();
    await db.prepare("UPDATE v8_accounts SET display_name=?,avatar_url=?,updated_at=CURRENT_TIMESTAMP WHERE account_id=?").bind(displayName,avatar||null,id).run();
    for (const [assetRole,sourceUrl] of [["avatar",avatar],["cover",cover]]) {
      await db.prepare("UPDATE v8_profile_media SET archive_status='skipped',updated_at=CURRENT_TIMESTAMP WHERE account_id=? AND asset_role=? AND source_url<>? AND archive_status='pending'")
        .bind(id,assetRole,sourceUrl).run();
      if (sourceUrl) {
        await db.prepare("INSERT INTO v8_profile_media(media_id,account_id,asset_role,source_url,public_url,rights_status,archive_status,created_at) VALUES(?,?,?,?,?,'unverified','pending',CURRENT_TIMESTAMP) ON CONFLICT(account_id,asset_role,source_url) DO UPDATE SET public_url=excluded.public_url,rights_status='unverified',archive_status='pending',created_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP")
          .bind("pmedia_"+crypto.randomUUID().replace(/-/g,""),id,assetRole,sourceUrl,sourceUrl).run();
      }
    }
    if(Array.isArray(body.links)){
      if(body.links.length>7) return json({error:"Maksimal tujuh tautan profil."},400,origin);
      await db.prepare("DELETE FROM v8_profile_links WHERE account_id=?").bind(id).run();
      for(let i=0;i<body.links.length;i++){
        const item=body.links[i]||{}, provider=String(item.provider||"").toLowerCase(), link=v8SafeUrl(item.url);
        if(V8_LINKS.has(provider)&&link) await db.prepare("INSERT INTO v8_profile_links(account_id,provider,url,display_order) VALUES(?,?,?,?)").bind(id,provider,link,i).run();
      }
    }
    return json({ok:true,profile:await v8PublicAccount(db,id)},200,origin);
  }
  if(p==="/api/v1/profile/posts"&&method==="POST"){
    const auth=await v8Session(request,db,true);
    if(!auth) return json({error:"Login diperlukan atau sesi keamanan kedaluwarsa."},401,origin);
    const text=v8CleanText(body.body,4000);
    const media=Array.isArray(body.media)?body.media.slice(0,8).map(x=>({url:v8SafeUrl(x?.url),alt:v8CleanText(x?.alt,300)})).filter(x=>x.url):[];
    if(!text&&!media.length) return json({error:"Isi postingan atau lampirkan tautan media."},400,origin);
    const organizationId=v8CleanText(body.organization_id,180);
    if(organizationId){
      if(auth.session.verification_status!=="verified") return json({error:"Akun harus terverifikasi untuk menerbitkan postingan organisasi."},403,origin);
      const manager=await db.prepare("SELECT membership_id FROM v8_organization_memberships WHERE organization_id=? AND user_id=? AND membership_status='active' AND member_role IN ('owner','admin','editor') LIMIT 1").bind(organizationId,auth.session.account_id).first();
      const permission=manager?null:await db.prepare("SELECT permission_id FROM v8_content_edit_permissions WHERE user_id=? AND entity_type='organization' AND entity_id=? AND is_active=1 AND permission_level IN ('edit','manage') AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP) LIMIT 1").bind(auth.session.account_id,organizationId).first();
      if(!manager&&!permission) return json({error:"Akun ini belum memiliki izin untuk menerbitkan postingan organisasi."},403,origin);
      const postId="orgpost_"+crypto.randomUUID().replace(/-/g,"");
      await db.prepare("INSERT INTO v8_organization_profile_posts(post_id,organization_id,created_by_user_id,body,media_json) VALUES(?,?,?,?,?)").bind(postId,organizationId,auth.session.account_id,text,JSON.stringify(media)).run();
      return json({ok:true,post:{post_id:postId,body:text,media,created_at:new Date().toISOString()}},201,origin);
    }
    const postId="post_"+crypto.randomUUID().replace(/-/g,"");
    await db.prepare("INSERT INTO v8_profile_posts(post_id,account_id,body,media_json) VALUES(?,?,?,?)").bind(postId,auth.session.account_id,text,JSON.stringify(media)).run();
    return json({ok:true,post:{post_id:postId,body:text,media,created_at:new Date().toISOString()}},201,origin);
  }
  if(p.startsWith("/api/v1/profiles/")&&method==="GET"){
    const username=decodeURIComponent(p.slice("/api/v1/profiles/".length));
    const auth=await v8Session(request,db,false);
    const data=await v8ProfilePayload(db,username) ||
      await v8OrganizationProfilePayload(db,username,auth?.session?.account_id||null) ||
      await v8ArchivePlaceholder(db,username);
    return data?json({ok:true,...data},200,origin):json({error:"Profil tidak ditemukan."},404,origin);
  }
  if(p==="/api/v1/comment-reactions"&&method==="GET"){
    const filmId=v8CleanText(url.searchParams.get("film_id"),120);
    if(!filmId) return json({error:"film_id wajib diisi."},400,origin);
    const vh=await visitorHash(env,url.searchParams.get("vid")||"");
    const auth=await v8Session(request,db,false);
    const actorKey=auth?"account:"+auth.session.account_id:(vh?"visitor:"+vh:"");
    const rows=await db.prepare("SELECT r.comment_id, COALESCE(SUM(CASE WHEN r.reaction_type='like' THEN 1 ELSE 0 END),0) AS like_count, COALESCE(SUM(CASE WHEN r.reaction_type='dislike' THEN 1 ELSE 0 END),0) AS dislike_count, MAX(CASE WHEN r.actor_key=? THEN r.reaction_type END) AS my_reaction FROM v8_comment_reactions r JOIN v8_comments c ON c.comment_id=r.comment_id JOIN films f ON f.film_id=c.film_id WHERE c.film_id=? AND c.moderation_status='published' AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified' GROUP BY r.comment_id").bind(actorKey,filmId).all();
    return json({ok:true,results:rows.results||[]},200,origin);
  }
  if(p==="/api/v1/comment-reactions"&&method==="POST"){
    const commentId=v8CleanText(body.comment_id,100), reaction=String(body.reaction_type||"");
    const vh=await visitorHash(env,body.vid);
    if(!commentId||!vh||!["like","dislike"].includes(reaction)) return json({error:"Komentar, pengenal pengunjung, atau jenis reaksi tidak valid."},400,origin);
    const auth=await v8Session(request,db,true);
    if(!auth){
      const sessionWithoutCsrf=await v8Session(request,db,false);
      if(sessionWithoutCsrf) return json({error:"Token keamanan tidak valid. Muat ulang halaman sebelum memberi reaksi."},403,origin);
    }
    const actorKey=auth?"account:"+auth.session.account_id:"visitor:"+vh;
    const comment=await db.prepare("SELECT c.comment_id FROM v8_comments c JOIN films f ON f.film_id=c.film_id WHERE c.comment_id=? AND c.moderation_status='published' AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified'").bind(commentId).first();
    if(!comment) return json({error:"Komentar tidak ditemukan atau belum dipublikasikan."},404,origin);
    const existing=await db.prepare("SELECT reaction_type FROM v8_comment_reactions WHERE comment_id=? AND actor_key=?").bind(commentId,actorKey).first();
    if(existing?.reaction_type===reaction){
      await db.prepare("DELETE FROM v8_comment_reactions WHERE comment_id=? AND actor_key=?").bind(commentId,actorKey).run();
    }else{
      await db.prepare("INSERT INTO v8_comment_reactions(reaction_id,comment_id,actor_key,account_id,visitor_hash,reaction_type) VALUES(?,?,?,?,?,?) ON CONFLICT(comment_id,actor_key) DO UPDATE SET reaction_type=excluded.reaction_type,account_id=excluded.account_id,visitor_hash=excluded.visitor_hash,updated_at=CURRENT_TIMESTAMP").bind("react_"+crypto.randomUUID().replace(/-/g,""),commentId,actorKey,auth?.session.account_id||null,vh,reaction).run();
    }
    const summary=await db.prepare("SELECT COALESCE(SUM(CASE WHEN reaction_type='like' THEN 1 ELSE 0 END),0) AS like_count, COALESCE(SUM(CASE WHEN reaction_type='dislike' THEN 1 ELSE 0 END),0) AS dislike_count, MAX(CASE WHEN actor_key=? THEN reaction_type END) AS my_reaction FROM v8_comment_reactions WHERE comment_id=?").bind(actorKey,commentId).first();
    return json({ok:true,comment_id:commentId,summary},200,origin);
  }
  if(p==="/api/v1/comments"&&method==="GET"){
    const filmId=v8CleanText(url.searchParams.get("film_id"),120);
    if(!filmId) return json({error:"film_id wajib diisi."},400,origin);
    const rows=await db.prepare("SELECT c.comment_id,c.film_id,c.parent_id,c.display_name,c.body,c.created_at,c.account_id,a.username,a.verification_status FROM v8_comments c JOIN films f ON f.film_id=c.film_id LEFT JOIN v8_accounts a ON a.account_id=c.account_id WHERE c.film_id=? AND c.moderation_status='published' AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified' ORDER BY c.created_at ASC LIMIT 250")
      .bind(filmId).all();
    return json({ok:true,results:rows.results||[]},200,origin);
  }
  if(p==="/api/v1/comments"&&method==="POST"){
    const filmId=v8CleanText(body.film_id,120), commentBody=v8CleanText(body.body,2000);
    const vh=await visitorHash(env,body.vid);
    if(!filmId||commentBody.length<1||!vh) return json({error:"Film, komentar, dan pengenal pengunjung wajib valid."},400,origin);
    if(!await getPublicFilmRecord(db,filmId)) return json({error:"Film tidak ditemukan atau belum dipublikasikan."},404,origin);
    const recent=await db.prepare("SELECT comment_id FROM v8_comments WHERE visitor_hash=? AND created_at>datetime('now','-20 seconds') LIMIT 1").bind(vh).first();
    if(recent) return json({error:"Tunggu sebentar sebelum mengirim komentar lagi."},429,origin);
    const optionalAuth=await v8OptionalSession(request,db);
    if(optionalAuth.csrfInvalid) return json({error:"Token keamanan tidak valid. Muat ulang halaman sebelum mengirim komentar."},403,origin);
    const auth=optionalAuth.auth;
    const name=auth?v8CleanText(auth.session.display_name,120):v8CleanText(body.display_name,120)||"Anonim";
    const parent=body.parent_id?v8CleanText(body.parent_id,100):null;
    if(parent){
      const found=await db.prepare("SELECT comment_id FROM v8_comments WHERE comment_id=? AND film_id=? AND moderation_status='published'").bind(parent,filmId).first();
      if(!found) return json({error:"Komentar induk tidak ditemukan."},404,origin);
    }
    const id="cmt_"+crypto.randomUUID().replace(/-/g,"");
    const moderationStatus=auth?.session?.verification_status==="verified"?"published":"pending";
    await db.prepare("INSERT INTO v8_comments(comment_id,film_id,parent_id,account_id,visitor_hash,display_name,body,moderation_status) VALUES(?,?,?,?,?,?,?,?)")
      .bind(id,filmId,parent,auth?.session.account_id||null,vh,name,commentBody,moderationStatus).run();
    return json({ok:true,comment:{comment_id:id,film_id:filmId,parent_id:parent,display_name:name,body:commentBody,moderation_status:moderationStatus,created_at:new Date().toISOString()}},201,origin);
  }
  const publicCreditsMatch=p.match(new RegExp("^/api/v1/films/([^/]+)/credits$"));
  if(publicCreditsMatch&&method==="GET"){
    await ensureFilmCreditSchema(db);
    const filmId=decodeURIComponent(publicCreditsMatch[1]);
    const film=await db.prepare("SELECT film_id FROM films WHERE film_id=? AND archived_at IS NULL AND publication_status='published' AND verification_status='verified'").bind(filmId).first();
    if(!film) return json({error:"Film tidak ditemukan atau belum dipublikasikan."},404,origin);
    const rows=await db.prepare("SELECT r.credit_request_id,r.role_key,r.role_label,r.contributor_note,r.source_url,r.created_at,a.username,a.display_name,COALESCE(p.avatar_url,a.avatar_url) AS avatar_url FROM v8_film_credit_requests r JOIN v8_accounts a ON a.account_id=r.account_id LEFT JOIN v8_profiles p ON p.account_id=a.account_id WHERE r.film_id=? AND r.request_status='approved' AND a.account_status='active' ORDER BY r.created_at ASC LIMIT 100").bind(filmId).all();
    return json({ok:true,results:rows.results||[]},200,origin);
  }
  if(p==="/api/v1/film-credit-requests"&&method==="POST"){
    const auth=await v8Session(request,db,true);
    if(!auth) return json({error:"Login diperlukan untuk mengusulkan kredit."},401,origin);
    if(auth.session.account_type!=="creator") return json({error:"Fitur Tambahkan Kredit tersedia untuk akun Kreator."},403,origin);
    await ensureFilmCreditSchema(db);
    const filmId=v8CleanText(body.film_id,180);
    const roleKey=String(body.role_key||"");
    const roleLabel=roleKey==="other"?v8CleanText(body.custom_role,100):FILM_CREDIT_ROLES[roleKey];
    const note=v8CleanText(body.contributor_note,1200);
    const source=body.source_url?v8SafeUrl(body.source_url):"";
    if(!filmId||!FILM_CREDIT_ROLES[roleKey]||!roleLabel) return json({error:"Film dan jenis kontribusi wajib dipilih."},400,origin);
    if(body.source_url&&!source) return json({error:"Tautan bukti harus menggunakan HTTPS."},400,origin);
    const film=await db.prepare("SELECT film_id,title FROM films WHERE film_id=? AND archived_at IS NULL AND publication_status='published' AND verification_status='verified'").bind(filmId).first();
    if(!film) return json({error:"Film tidak ditemukan atau belum dipublikasikan."},404,origin);
    const duplicate=await db.prepare("SELECT credit_request_id,request_status FROM v8_film_credit_requests WHERE film_id=? AND account_id=? AND role_key=? AND request_status IN ('pending','approved') LIMIT 1").bind(filmId,auth.session.account_id,roleKey).first();
    if(duplicate?.request_status==="approved") return json({error:"Kredit dengan peran tersebut sudah tercatat pada film ini."},409,origin);
    if(duplicate?.request_status==="pending") return json({error:"Usulan kredit dengan peran tersebut sudah menunggu review Admin."},409,origin);
    const id="crd_"+crypto.randomUUID().replace(/-/g,"");
    await db.prepare("INSERT INTO v8_film_credit_requests(credit_request_id,film_id,account_id,role_key,role_label,contributor_note,source_url) VALUES(?,?,?,?,?,?,?)").bind(id,filmId,auth.session.account_id,roleKey,roleLabel,note,source).run();
    return json({ok:true,credit_request_id:id,request_status:"pending",message:"Usulan kredit dikirim dan menunggu persetujuan Admin. Kredit belum ditampilkan pada arsip."},201,origin);
  }
  if(p==="/api/v1/contributions"&&method==="GET"){
    const entityType=v8CleanText(url.searchParams.get("entity_type"),40);
    const entityId=v8CleanText(url.searchParams.get("entity_id"),180);
    if(!entityType||!entityId) return json({error:"Jenis dan ID entitas wajib diisi."},400,origin);
    const rows=await db.prepare("SELECT contribution_id,CASE WHEN contribution_type='other' AND section_key='documentation' THEN 'documentation_submission' ELSE contribution_type END AS contribution_type,section_key,title,body,event_date,source_url,contributor_name,created_at FROM v8_contributions WHERE entity_type=? AND entity_id=? AND review_status='approved' ORDER BY created_at DESC LIMIT 100").bind(entityType,entityId).all();
    return json({ok:true,results:rows.results||[]},200,origin);
  }
  if(p==="/api/v1/contributions"&&method==="POST"){
    const type=String(body.contribution_type||"other");
    const allowed=new Set(["data_report","profile_correction","festival_info","festival_schedule","festival_update","film_information","documentation_submission","organization_application","other"]);
    const title=v8CleanText(body.title,180);
    let detail=v8CleanText(body.body,5000);
    const date=v8CleanText(body.event_date,32);
    let sectionKey=v8CleanText(body.section_key,60);
    let source=body.source_url?v8SafeUrl(body.source_url):"";
    let contributionEntityType=v8CleanText(body.entity_type,50);
    let contributionEntityId=v8CleanText(body.entity_id,120);
    const vh=await visitorHash(env,body.vid);
    if(!allowed.has(type)||title.length<2||!vh) return json({error:"Jenis kontribusi, judul, atau pengenal pengunjung tidak valid."},400,origin);
    if(body.source_url&&!source) return json({error:"URL sumber harus HTTPS."},400,origin);
    if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({error:"Tanggal harus memakai format YYYY-MM-DD."},400,origin);
    const optionalAuth=await v8OptionalSession(request,db);
    if(optionalAuth.csrfInvalid) return json({error:"Token keamanan tidak valid. Muat ulang halaman sebelum mengirim kontribusi."},403,origin);
    const auth=optionalAuth.auth;
    if(type==="documentation_submission"){
      if(contributionEntityType!=="film") return json({error:"Dokumentasi harus terkait dengan satu film."},400,origin);
      const requestedFilm=contributionEntityId?await db.prepare("SELECT film_id,title FROM films WHERE film_id=? AND archived_at IS NULL").bind(contributionEntityId).first():null;
      let film=requestedFilm;
      if(!film){
        const relatedTitle=v8CleanText(body.related_film_title,240);
        if(relatedTitle){
          const matches=await db.prepare("SELECT film_id,title FROM films WHERE lower(trim(title))=lower(trim(?)) AND archived_at IS NULL AND publication_status='published' AND verification_status='verified' LIMIT 2").bind(relatedTitle).all();
          if((matches.results||[]).length===1) film=matches.results[0];
          else if((matches.results||[]).length>1) return json({error:"Ada lebih dari satu film dengan judul tersebut. Pilih film yang sudah terhubung ke arsip."},409,origin);
        }
      }
      if(!film) return json({error:"Film belum terhubung dengan arsip database. Dokumentasi belum dapat dikirim."},404,origin);
      contributionEntityId=film.film_id;
      sectionKey="documentation";
    }
    if(type!=="documentation_submission"&&sectionKey==="documentation") return json({error:"Bagian dokumentasi hanya dapat digunakan oleh usulan dokumentasi."},400,origin);
    if(type==="organization_application"){
      if(!auth || !["studio","community"].includes(auth.session.account_type)) return json({error:"Pengajuan profil organisasi hanya tersedia untuk akun Studio dan Komunitas."},403,origin);
      if(auth.session.verification_status!=="verified") return json({error:"Akun harus terverifikasi sebelum mengajukan profil organisasi."},403,origin);
      const group=auth.session.account_type==="studio"?"studio":"community";
      const organizationType=v8CleanText(body.organization_type,100)|| (group==="studio"?"Studio animasi":"Komunitas animasi");
      const cityOrBase=v8CleanText(body.city_or_base,180);
      const address=v8CleanText(body.address,250);
      const officialWebsite=body.official_website?v8SafeUrl(body.official_website):"";
      const foundationYear=body.foundation_year?Number(body.foundation_year):null;
      if(body.official_website&&!officialWebsite) return json({error:"Website resmi harus menggunakan URL HTTPS."},400,origin);
      if(foundationYear!==null&&(!Number.isInteger(foundationYear)||foundationYear<1900||foundationYear>new Date().getFullYear())) return json({error:"Tahun berdiri tidak valid."},400,origin);
      const duplicate=await db.prepare("SELECT organization_id FROM organizations WHERE lower(trim(organization_name))=lower(trim(?)) AND organization_group=? AND archived_at IS NULL LIMIT 1").bind(title,group).first();
      if(duplicate) return json({error:"Organisasi dengan nama tersebut sudah ada. Gunakan fitur klaim profil organisasi."},409,origin);
      const details={organization_type:organizationType,foundation_year:foundationYear,address,city_or_base:cityOrBase,official_website:officialWebsite,notes:v8CleanText(body.organization_notes,3000)};
      detail=JSON.stringify(details);
      sectionKey=group;
      source=officialWebsite;
      contributionEntityType="organization";
      contributionEntityId="";
    }
    if(type==="film_information"){
      if(!auth || !["studio","community"].includes(auth.session.account_type)) return json({error:"Fitur Tambah Judul hanya tersedia untuk akun Studio dan Komunitas."},403,origin);
      if(auth.session.verification_status!=="verified") return json({error:"Akun Studio/Komunitas harus terverifikasi sebelum mengirim judul."},403,origin);
      const membership=await db.prepare("SELECT organization_id FROM v8_organization_memberships WHERE user_id=? AND membership_status='active' AND member_role IN ('owner','admin','editor') LIMIT 1").bind(auth.session.account_id).first();
      if(!membership) return json({error:"Akun Studio/Komunitas harus memiliki organisasi terverifikasi atau keanggotaan editor yang disetujui."},403,origin);
      const entityId=v8CleanText(body.entity_id,180);
      if(entityId){
        const direct=await db.prepare("SELECT permission_id FROM v8_content_edit_permissions WHERE user_id=? AND entity_type='film' AND entity_id=? AND is_active=1 AND (expires_at IS NULL OR expires_at>CURRENT_TIMESTAMP) LIMIT 1").bind(auth.session.account_id,entityId).first();
        const orgAccess=await db.prepare("SELECT 1 AS allowed FROM v8_organization_memberships om JOIN film_organizations fo ON fo.organization_id=om.organization_id WHERE om.user_id=? AND om.membership_status='active' AND om.member_role IN ('owner','admin','editor') AND fo.film_id=? LIMIT 1").bind(auth.session.account_id,entityId).first();
        if(!direct&&!orgAccess) return json({error:"Akun ini belum memiliki izin edit untuk film tersebut. Ajukan izin melalui detail film."},403,origin);
      }
    }
    const name=auth?v8CleanText(auth.session.display_name,120):v8CleanText(body.contributor_name,120)||"Anonim";
    const id="con_"+crypto.randomUUID().replace(/-/g,"");
    // v8_contributions has a constrained legacy enum. Keep the public documentation_submission contract via a reserved section marker.
    const storedType=type==="documentation_submission"?"other":type;
    await db.prepare("INSERT INTO v8_contributions(contribution_id,contribution_type,entity_type,entity_id,section_key,title,body,event_date,source_url,contributor_name,account_id,visitor_hash,review_status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'pending')")
      .bind(id,storedType,contributionEntityType,contributionEntityId,sectionKey,title,detail,date||null,source||null,name,auth?.session.account_id||null,vh).run();
    return json({ok:true,contribution_id:id,review_status:"pending",message:"Usulan berhasil dikirim dan menunggu pemeriksaan admin."},201,origin);
  }
  return null;
}


function archiveSourceUrl(value) {
  try {
    const u=new URL(String(value||""));
    const host=u.hostname.toLowerCase();
    if(u.protocol!=="https:" || u.username || u.password || (u.port && u.port!=="443")) return null;
    if(!host || host==="localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".onion")) return null;
    if(/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(":")) return null;
    if(/(^|\.)((youtube\.com)|(youtu\.be)|(youtube-nocookie\.com)|(vimeo\.com)|(player\.vimeo\.com))$/.test(host)) return null;
    u.hash="";
    return u;
  } catch { return null; }
}
async function putApprovedDirectMedia(env, sourceUrl, key, metadata={}) {
  if(!env.MEDIA) return {ok:false,reason:"r2_binding_missing"};
  let current=archiveSourceUrl(sourceUrl);
  if(!current) return {ok:false,reason:"source_not_a_public_direct_https_media_url"};
  let response=null;
  for(let hop=0;hop<=3;hop++){
    response=await fetch(current.toString(),{
      method:"GET",
      redirect:"manual",
      headers:{Accept:"image/jpeg,image/png,image/webp,video/mp4"}
    });
    if([301,302,303,307,308].includes(response.status)){
      const location=response.headers.get("Location");
      try{await response.body?.cancel();}catch{}
      if(!location || hop===3) return {ok:false,reason:"redirect_limit"};
      const next=archiveSourceUrl(new URL(location,current).toString());
      if(!next) return {ok:false,reason:"unsafe_redirect"};
      current=next;
      continue;
    }
    break;
  }
  if(!response || !response.ok || !response.body) return {ok:false,reason:"source_fetch_failed"};
  const mime=(response.headers.get("Content-Type")||"").split(";")[0].trim().toLowerCase();
  const extMap={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","video/mp4":"mp4"};
  const ext=extMap[mime];
  if(!ext){try{await response.body.cancel();}catch{}return {ok:false,reason:"unsupported_or_non_direct_mime"};}
  const maxBytes=mime==="video/mp4"?80*1024*1024:20*1024*1024;
  const length=Number(response.headers.get("Content-Length")||0);
  if(length>maxBytes){try{await response.body.cancel();}catch{}return {ok:false,reason:"file_too_large"};}
  const reader=response.body.getReader();
  let total=0;
  const limitedStream=new ReadableStream({
    async pull(controller){
      try{
        const part=await reader.read();
        if(part.done){controller.close();return;}
        total+=part.value.byteLength;
        if(total>maxBytes){await reader.cancel();controller.error(new Error("archive_file_limit_exceeded"));return;}
        controller.enqueue(part.value);
      }catch(error){controller.error(error);}
    },
    async cancel(reason){try{await reader.cancel(reason);}catch{}}
  });
  try{
    const finalKey=key+"."+ext;
    await env.MEDIA.put(finalKey,limitedStream,{
      httpMetadata:{contentType:mime,cacheControl:"public, max-age=31536000, immutable"},
      customMetadata:{sourceUrl:current.toString(),archivedAt:new Date().toISOString(),...metadata}
    });
    return {ok:true,key:finalKey,mime,extension:ext,size:length||total,finalUrl:current.toString()};
  }catch(error){
    return {ok:false,reason:String(error?.message||"r2_put_failed").slice(0,180)};
  }
}
async function archiveEligibleMedia(env,db) {
  if(!env.MEDIA) return {enabled:false,reason:"R2 binding MEDIA belum tersedia.",archived:0,skipped:0,failed:0};
  await ensureV8(db);
  const eligible=await db.prepare("SELECT asset_id,entity_type,entity_id,asset_role,source_url,public_url,created_at FROM media_assets WHERE archived_at IS NULL AND storage_key LIKE 'external:%' AND approval_status='approved' AND license_status IN ('permission_granted','licensed','public_domain') AND ((entity_type='film' AND created_at<=datetime('now','-5 months')) OR (entity_type='organization' AND asset_role='logo' AND created_at<=datetime('now','-3 months'))) ORDER BY created_at ASC LIMIT 20").all();
  let archived=0,skipped=0,failed=0;
  for(const asset of eligible.results||[]){
    const age=asset.entity_type==="organization"?3:5;
    const eligibleRow=await db.prepare("SELECT datetime(?,'+'||?||' months') AS eligible_after").bind(asset.created_at,age).first();
    const eligibleAfter=eligibleRow?.eligible_after||asset.created_at;
    await db.prepare("INSERT INTO v8_media_archive_jobs(asset_id,entity_type,entity_id,asset_role,eligible_after,archive_status) VALUES(?,?,?,?,?,'pending') ON CONFLICT(asset_id) DO UPDATE SET eligible_after=excluded.eligible_after,updated_at=CURRENT_TIMESTAMP").bind(asset.asset_id,asset.entity_type,asset.entity_id,asset.asset_role,eligibleAfter).run();
    const source=asset.source_url||asset.public_url;
    const safe=archiveSourceUrl(source);
    if(!safe){skipped++;await db.prepare("UPDATE v8_media_archive_jobs SET archive_status='skipped',last_error='external video or unsafe/non-direct URL',updated_at=CURRENT_TIMESTAMP WHERE asset_id=?").bind(asset.asset_id).run();continue;}
    const key="archives/"+asset.entity_type+"/"+String(asset.entity_id).replace(/[^a-zA-Z0-9_-]/g,"_")+"/"+asset.asset_role+"/"+asset.asset_id;
    let saved;try{saved=await putApprovedDirectMedia(env,safe.toString(),key,{assetId:asset.asset_id,entityType:asset.entity_type,entityId:asset.entity_id,assetRole:asset.asset_role});}catch(error){saved={ok:false,reason:String(error?.message||"external_fetch_failed").slice(0,180)};}
    if(!saved.ok){
      if(saved.reason==="unsupported_or_non_direct_mime"||saved.reason==="source_not_a_public_direct_https_media_url"||saved.reason==="unsafe_redirect"||saved.reason==="redirect_limit"){
        skipped++;await db.prepare("UPDATE v8_media_archive_jobs SET archive_status='skipped',last_error=?,updated_at=CURRENT_TIMESTAMP WHERE asset_id=?").bind(saved.reason,asset.asset_id).run();
      }else{
        failed++;await db.prepare("UPDATE v8_media_archive_jobs SET archive_status='failed',last_error=?,updated_at=CURRENT_TIMESTAMP WHERE asset_id=?").bind(saved.reason,asset.asset_id).run();
      }
      continue;
    }
    const publicUrl=API_ORIGIN+"/media/"+saved.key.split("/").map(encodeURIComponent).join("/");
    await db.batch([
      db.prepare("UPDATE media_assets SET storage_key=?,public_url=?,mime_type=?,file_size_bytes=?,updated_at=CURRENT_TIMESTAMP WHERE asset_id=?").bind(saved.key,publicUrl,saved.mime,saved.size,asset.asset_id),
      db.prepare("UPDATE v8_media_archive_jobs SET archive_status='archived',archived_at=CURRENT_TIMESTAMP,last_error=NULL,updated_at=CURRENT_TIMESTAMP WHERE asset_id=?").bind(asset.asset_id)
    ]);
    archived++;
  }
  const profiles=await db.prepare("SELECT media_id,account_id,asset_role,source_url,created_at FROM v8_profile_media WHERE archive_status='pending' AND rights_status='approved' AND created_at<=datetime('now','-30 days') ORDER BY created_at ASC LIMIT 20").all();
  for(const media of profiles.results||[]){
    const safe=archiveSourceUrl(media.source_url);
    if(!safe){skipped++;await db.prepare("UPDATE v8_profile_media SET archive_status='skipped',updated_at=CURRENT_TIMESTAMP WHERE media_id=?").bind(media.media_id).run();continue;}
    const key="archives/profiles/"+media.account_id+"/"+media.asset_role+"/"+media.media_id;
    let saved;try{saved=await putApprovedDirectMedia(env,safe.toString(),key,{mediaId:media.media_id,accountId:media.account_id,assetRole:media.asset_role});}catch(error){saved={ok:false,reason:String(error?.message||"external_fetch_failed").slice(0,180)};}
    if(!saved.ok){
      if(saved.reason==="unsupported_or_non_direct_mime"||saved.reason==="source_not_a_public_direct_https_media_url"||saved.reason==="unsafe_redirect"||saved.reason==="redirect_limit"){
        skipped++;await db.prepare("UPDATE v8_profile_media SET archive_status='skipped',updated_at=CURRENT_TIMESTAMP WHERE media_id=?").bind(media.media_id).run();
      }else{
        failed++;await db.prepare("UPDATE v8_profile_media SET archive_status='failed',updated_at=CURRENT_TIMESTAMP WHERE media_id=?").bind(media.media_id).run();
      }
      continue;
    }
    const publicUrl=API_ORIGIN+"/media/"+saved.key.split("/").map(encodeURIComponent).join("/");
    await db.prepare("UPDATE v8_profile_media SET storage_key=?,public_url=?,archive_status='archived',updated_at=CURRENT_TIMESTAMP WHERE media_id=?")
      .bind(saved.key,publicUrl,media.media_id).run();
    const column=media.asset_role==="avatar"?"avatar_url":"cover_url";
    await db.prepare("UPDATE v8_profiles SET "+column+"=?,updated_at=CURRENT_TIMESTAMP WHERE account_id=?").bind(publicUrl,media.account_id).run();
    if(media.asset_role==="avatar") await db.prepare("UPDATE v8_accounts SET avatar_url=?,updated_at=CURRENT_TIMESTAMP WHERE account_id=?").bind(publicUrl,media.account_id).run();
    archived++;
  }
  return {enabled:true,archived,skipped,failed};
}


// Backup poster otomatis berjalan hanya setelah dua konfigurasi opt-in dipasang
// pada Worker. Persetujuan publik tidak pernah diasumsikan dari approval_status.
async function publishStagedPosters(env, db) {
  const request = new Request("https://internal.animasipar/api/v1/admin/poster-migration/publish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rights_acknowledged: true })
  });
  const response = await handlePosterMigrationPublish(request, env, db, "");
  const result = await response.json();
  if (!response.ok || result.ok !== true) {
    throw new Error(result.error || "Poster publish scheduled gagal.");
  }
  return result;
}

async function runScheduledPosterGithubBackup(env, db) {
  if (String(env.POSTER_AUTO_ARCHIVE_ENABLED || "").toLowerCase() !== "true" ||
      String(env.POSTER_AUTO_ARCHIVE_RIGHTS_ACKNOWLEDGED || "").toLowerCase() !== "true") {
    return { enabled: false, reason: "explicit_opt_in_required" };
  }
  if (String(env.GITHUB_TOKEN || "").trim().length < 20) {
    return { enabled: false, reason: "github_token_missing" };
  }

  let attempted = 0;
  let staged = 0;
  let published = 0;
  let skipped = 0;
  let cursor = null;
  // Maksimal 5 halaman / 250 kandidat per jadwal. Hanya 2 file diproses
  // per hari agar unduhan eksternal dan operasi GitHub tetap terkendali.
  for (let pageNo = 0; pageNo < 5 && staged === 0; pageNo++) {
    const scanUrl = new URL("https://internal.animasipar/api/v1/admin/poster-migration/scan?limit=50");
    if (cursor?.created_at && cursor?.asset_id) {
      scanUrl.searchParams.set("after_created_at", cursor.created_at);
      scanUrl.searchParams.set("after_asset_id", cursor.asset_id);
    }
    const scanResponse = await handlePosterMigrationScan(env, db, scanUrl, "");
    const scan = await scanResponse.json();
    if (!scanResponse.ok || scan.ok !== true) {
      throw new Error(scan.error || "Poster scan scheduled gagal.");
    }
    // Poster yang tertinggal di branch staging (publish atau update D1 gagal pada
    // jadwal sebelumnya) tidak muncul lagi di hasil scan, jadi terbitkan dulu.
    if (pageNo === 0 && Number(scan.staged_count || 0) > 0) {
      const result = await publishStagedPosters(env, db);
      return { enabled: true, resumed: true, published: Number(result.published_count || 0),
        skipped: Number(result.skipped_count || 0), remaining_staged: Number(result.remaining_staged_count || 0) };
    }
    const candidates = (scan.results || []).filter(item => item.can_download).slice(0, 2);
    if (candidates.length) {
      attempted += candidates.length;
      const stageRequest = new Request("https://internal.animasipar/api/v1/admin/poster-migration/stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_ids: candidates.map(item => item.asset_id),
          rights_acknowledged: true
        })
      });
      const stageResponse = await handlePosterMigrationStage(stageRequest, env, db, "");
      const stageResult = await stageResponse.json();
      if (!stageResponse.ok || stageResult.ok !== true) {
        throw new Error(stageResult.error || "Poster staging scheduled gagal.");
      }
      staged = Number(stageResult.staged_count || 0);
      skipped += (stageResult.results || []).filter(item => ["failed", "skipped"].includes(item.status)).length;
      if (staged > 0) {
        const publishResult = await publishStagedPosters(env, db);
        published = Number(publishResult.published_count || 0);
        skipped += Number(publishResult.skipped_count || 0);
        return { enabled: true, attempted, staged, published, skipped, remaining_staged: Number(publishResult.remaining_staged_count || 0) };
      }
    } else {
      skipped += (scan.results || []).length;
    }
    if (!scan.has_more || !scan.next_cursor) break;
    cursor = scan.next_cursor;
  }
  return { enabled: true, attempted, staged, published, skipped, message: "Tidak ada poster baru yang berhasil diproses pada jadwal ini." };
}


const ADMIN_COLLAB_COLORS=["#2563eb","#9333ea","#0d9488","#d97706","#db2777","#4f46e5","#0891b2","#65a30d"];

export class AdminCollaborationHub {
  constructor(state,env){this.state=state;this.env=env;}
  roster(){return this.state.getWebSockets().map(socket=>{const item=socket.deserializeAttachment()||{};return {sid:String(item.sid||""),name:String(item.name||"Admin"),color:String(item.color||"#64748b"),page:String(item.page||"Dashboard")};});}
  async fetch(request){
    if(request.headers.get("Upgrade")!=="websocket")return new Response("WebSocket upgrade required.",{status:426});
    const parts=(new URL(request.url).searchParams.get("ticket")||"").split(".");
    if(parts.length!==2)return new Response("Invalid collaboration ticket.",{status:401});
    try{
      const secret=String(this.env.ADMIN_API_KEY||"");if(!secret)return new Response("Collaboration authentication unavailable.",{status:503});
      const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
      const sigText=parts[1].replace(/-/g,"+").replace(/_/g,"/");
      const sig=Uint8Array.from(atob(sigText+"=".repeat((4-sigText.length%4)%4)),c=>c.charCodeAt(0));
      if(!await crypto.subtle.verify("HMAC",key,sig,new TextEncoder().encode(parts[0])))return new Response("Invalid collaboration ticket.",{status:401});
      const data=JSON.parse(atob(parts[0]));if(!data.sid||!data.color||Number(data.exp)<Date.now())return new Response("Expired collaboration ticket.",{status:401});
      const pair=new globalThis.WebSocketPair(),client=pair[0],server=pair[1];this.state.acceptWebSocket(server);
      server.serializeAttachment({sid:String(data.sid),color:String(data.color),name:String(data.name||"Admin"),page:"Dashboard",room:"",field:""});
      server.send(JSON.stringify({type:"ready",active_count:this.state.getWebSockets().length}));
      server.send(JSON.stringify({type:"workspace-snapshot",active_count:this.state.getWebSockets().length,admins:this.roster()}));
      this.broadcastPresence();this.broadcast({type:"admin-update",sid:String(data.sid),name:String(data.name||"Admin"),color:String(data.color),page:"Dashboard"},null,server);
      return new Response(null,{status:101,webSocket:client});
    }catch(error){console.error("Admin collaboration websocket rejected:",String(error?.message||error).slice(0,140));return new Response("Unable to establish collaboration session.",{status:401});}
  }
  broadcast(message,room=null,except=null){const payload=JSON.stringify(message);for(const socket of this.state.getWebSockets()){if(socket===except)continue;const state=socket.deserializeAttachment()||{};if(room!==null&&state.room!==room)continue;try{socket.send(payload);}catch{}}}
  broadcastPresence(){this.broadcast({type:"presence",active_count:this.state.getWebSockets().length});}
  webSocketMessage(socket,message){
    let data;try{data=JSON.parse(String(message));}catch{return;}const state=socket.deserializeAttachment()||{};
    if(data.type==="profile"){
      const name=String(data.name||"").replace(/[\\u0000-\\u001f\\u007f]/g,"").trim().slice(0,24);if(name.length<2)return;
      const next={...state,name};socket.serializeAttachment(next);this.broadcast({type:"admin-update",sid:next.sid,name:next.name,color:next.color,page:next.page||"Dashboard"});return;
    }
    if(data.type==="navigate"){
      const page=String(data.page||"Dashboard").replace(/[\\u0000-\\u001f\\u007f]/g,"").trim().slice(0,100)||"Dashboard";
      const next={...state,page};socket.serializeAttachment(next);this.broadcast({type:"admin-update",sid:next.sid,name:next.name||"Admin",color:next.color||"#64748b",page});return;
    }
    if(data.type==="watch"){
      if(state.room&&state.field)this.broadcast({type:"field-clear",sid:state.sid,room:state.room},state.room,socket);
      const room=String(data.room||"").slice(0,220);socket.serializeAttachment({...state,room,field:""});
      const fields=[];if(room)for(const peer of this.state.getWebSockets()){if(peer===socket)continue;const item=peer.deserializeAttachment()||{};if(item.room===room&&item.field)fields.push({sid:item.sid,color:item.color,field:item.field});}
      socket.send(JSON.stringify({type:"snapshot",room,fields}));return;
    }
    if(data.type==="focus"||data.type==="blur"){
      if(!state.room)return;const field=data.type==="focus"?String(data.field||"").slice(0,100):"";
      if(field&&!/^[A-Za-z0-9_.:-]+$/.test(field))return;
      socket.serializeAttachment({...state,field});this.broadcast({type:field?"field":"field-clear",sid:state.sid,color:state.color,room:state.room,field},state.room,socket);
    }
  }
  webSocketClose(socket){const state=socket.deserializeAttachment()||{};if(state.room&&state.field)this.broadcast({type:"field-clear",sid:state.sid,room:state.room},state.room,socket);this.broadcast({type:"admin-left",sid:state.sid,active_count:Math.max(0,this.state.getWebSockets().length-1)});this.broadcastPresence();}
  webSocketError(socket){this.webSocketClose(socket);}
}
export default {
  async scheduled(event, env, ctx) {
    const db = env.DB || env.ID; if (!db) return;
    ctx.waitUntil((async () => {
      // Setiap langkah berdiri sendiri: satu langkah gagal (mis. kuota D1) tidak
      // boleh membatalkan backup poster pada jadwal yang sama.
      const step = async (name, task) => {
        try { await task(); } catch (error) {
          console.error("AnimaSipar scheduled " + name + " failed:", String(error?.message || error).slice(0, 220));
        }
      };
      await step("ratings", () => recomputeRatings(db));
      try { await ensureV8(db); } catch(error) {
        console.warn("AnimaSipar account/archive migrations are not applied; archive job skipped safely.");
        return;
      }
      // Riwayat kunjungan film dipertahankan sebagai arsip popularitas kumulatif.
      // Data pencarian bersifat operasional dan tetap dibersihkan secara berkala.
      await step("search cleanup", () => db.prepare("DELETE FROM v7_search_events WHERE searched_at < datetime('now','-3 days')").run());
      await step("media archive", () => archiveEligibleMedia(env,db));
      try {
        const posterBackup = await runScheduledPosterGithubBackup(env, db);
        if (posterBackup.enabled) {
          console.log("AnimaSipar scheduled GitHub poster backup:", JSON.stringify(posterBackup));
        } else if (posterBackup.reason !== "explicit_opt_in_required") {
          console.warn("AnimaSipar scheduled GitHub poster backup skipped:", posterBackup.reason);
        }
      } catch (error) {
        console.error("AnimaSipar scheduled GitHub poster backup failed:", String(error?.message || error).slice(0, 220));
      }
    })());
  },
  async fetch(request, env) {
    return withPublicReadCache(request, new URL(request.url), () => handleRequest(request, env));
  }
};

async function handleRequest(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers:corsHeaders(origin)});
    const db = env.DB || env.ID;
    if(url.pathname==="/api/v1/admin/collaboration-ticket"&&request.method==="POST"){
      if(!authorized(request,env))return json({ok:false,error:"Unauthorized."},401,origin);
      if(!env.ADMIN_COLLABORATION)return json({ok:false,error:"Layanan kolaborasi belum dikonfigurasi."},503,origin);
      try{
        const sid=crypto.randomUUID(),color=ADMIN_COLLAB_COLORS[Math.floor(Math.random()*ADMIN_COLLAB_COLORS.length)],name="Admin-"+String(Math.floor(10000+Math.random()*90000));
        const payload=btoa(JSON.stringify({sid,color,name,exp:Date.now()+60000}));
        const signingKey=await crypto.subtle.importKey("raw",new TextEncoder().encode(String(env.ADMIN_API_KEY||"")),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
        const signature=new Uint8Array(await crypto.subtle.sign("HMAC",signingKey,new TextEncoder().encode(payload)));
        const signatureText=btoa(String.fromCharCode(...signature)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
        return json({ok:true,ticket:payload+"."+signatureText,sid,name,color},200,origin);
      }catch(error){console.error("Admin collaboration ticket failed:",String(error?.message||error).slice(0,160));return json({ok:false,error:"Tiket koneksi kolaborasi tidak dapat dibuat."},503,origin);}
    }
    if(url.pathname==="/api/v1/admin/collaboration"&&request.method==="GET"){
      if(!env.ADMIN_COLLABORATION)return json({ok:false,error:"Layanan kolaborasi belum dikonfigurasi."},503,origin);
      const id=env.ADMIN_COLLABORATION.idFromName("animasipar-admin-workspace");
      return env.ADMIN_COLLABORATION.get(id).fetch(request);
    }
    if (url.pathname === "/" || url.pathname === "/health") {
      return json({
        ok:true,
        service:"AnimaSipar API",
        status:"healthy",
        database_binding:db?"available":"not_configured",
        environment:db?"bound":"preview_without_database",
        version:"system-v1.0.0"
      },200,origin);
    }
    if(url.pathname==="/api/v1/system/knowledge-proxy-status"&&request.method==="GET"){
      // Public, read-only status only: never return credentials, documents, or admin metadata.
      return await diagnoseSiparalokaKnowledgeAdmin(env,origin);
    }
    if (!db) return json({ error:"D1 binding is not configured for this Worker environment. Configure a separate staging D1 binding for preview; production D1 is intentionally not inherited.", code:"d1_binding_missing" },503,origin);
    try {
      if (url.pathname.startsWith("/media/") && request.method === "GET") {
        if (!env.MEDIA) return new Response("Media storage is not configured.",{status:503,headers:{"Cache-Control":"no-store"}});
        const key=decodeURIComponent(url.pathname.slice("/media/".length));
        if(!key||key.includes("..")||key.startsWith("/")||key.includes("\\")) return new Response("Invalid media key.",{status:400});
        const object=await env.MEDIA.get(key);
        if(!object) return new Response("Media not found.",{status:404,headers:{"Cache-Control":"public, max-age=60"}});
        const headers=new Headers({
          "Content-Type":object.httpMetadata?.contentType||"application/octet-stream",
          "Cache-Control":object.httpMetadata?.cacheControl||"public, max-age=31536000, immutable",
          "X-Content-Type-Options":"nosniff",
          "Cross-Origin-Resource-Policy":"cross-origin"
        });
        return new Response(object.body,{status:200,headers});
      }
      if (url.pathname === "/api/v1/system/status" && request.method === "GET") {
        // Public status is intentionally coarse. Schema names and missing-column
        // diagnostics are available only through the authenticated Admin API.
        return json({ok:true,system:"AnimaSipar - Sistem v1",api_version:"system-v1.0.0",database:"connected",status:"available"},200,origin);
      }
      if (url.pathname === "/api/v1/db-check" && request.method === "GET") {
        if (!authorized(request,env)) return json({error:"Unauthorized."},401,origin);
        const r=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
        return json({ok:true,database:"connected",table_count:r.results.length,tables:r.results.map(x=>x.name)},200,origin);
      }
      if (url.pathname === "/api/v1/home-curation" && request.method === "GET") {
        return json({ok:true,...(await readHomeCuration(db))},200,origin);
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
      if(url.pathname==="/api/v1/profile/media"&&request.method==="POST") return uploadProfileMedia(request,env,db,origin);
      const v7 = await handleV7(request,env,db,url,origin); if (v7) return v7;
      const v8 = await handleV8(request,env,db,url,origin); if (v8) return v8;
      if (url.pathname.startsWith("/api/v1/admin/")) return await handleAdmin(request,env,db,url,origin);
      const filmContentMatch=url.pathname.match(/^\/api\/v1\/films\/([^/]+)\/content$/);
      if(filmContentMatch&&request.method==="GET"){
        const filmId=decodeURIComponent(filmContentMatch[1]);
        try{await ensureDocumentationMetadata(db);}catch(error){return json({error:"Fitur dokumentasi/video belum siap. "+error.message,code:"documentation_schema_not_ready"},503,origin);}
        const film=await getPublicFilmRecord(db,filmId);
        if(!film) return json({error:"Film tidak ditemukan atau belum dipublikasikan."},404,origin);
        const [documents,videos]=await Promise.all([
          db.prepare("SELECT documentation_id,title,summary,body_markdown,documentation_type,source_url,source_title,author_credit,rights_status,license_name,permission_note,published_at,created_at FROM documentation_entries WHERE film_id=? AND publication_status='published' AND verification_status='verified' AND rights_status IN ('permission_granted','licensed','public_domain') ORDER BY published_at DESC,created_at DESC LIMIT 100").bind(filmId).all(),
          db.prepare("SELECT video_id,video_role,provider,source_url,embed_url,external_video_id,title,description,language,duration_seconds,source_title,creator_credit,rights_status,license_name,permission_note,display_order,is_primary FROM film_video_embeds WHERE film_id=? AND is_active=1 AND archived_at IS NULL AND verification_status='verified' AND rights_status IN ('permission_granted','licensed','public_domain') ORDER BY is_primary DESC,display_order,created_at DESC LIMIT 100").bind(filmId).all()
        ]);
        const documentRows=[];
        for(const doc of (documents.results||[])){
          const media=await db.prepare("SELECT documentation_media_id,provider,source_url,embed_url,media_type,alt_text,creator_credit,rights_status,license_name,permission_note,caption,display_order FROM documentation_media WHERE documentation_id=? AND rights_status IN ('permission_granted','licensed','public_domain') ORDER BY display_order,created_at").bind(doc.documentation_id).all();
          documentRows.push({...doc,media:media.results||[]});
        }
        return json({ok:true,film_id:filmId,documents:documentRows,videos:videos.results||[]},200,origin);
      }
      if (request.method !== "GET") return json({error:"Method not allowed"},405,origin);
      if (url.pathname === "/api/v1/films") return cachePublicResponse(json(await listPublicFilms(db,url),200,origin),origin,120);
      const filmMatch=url.pathname.match(/^\/api\/v1\/films\/([^/]+)$/);
      if(filmMatch){
        await ensureArchiveFilmMetadata(db);
        let film=await db.prepare(`SELECT f.*,am.studio_social_handle,am.creator_social_handle,am.poster_reference_notes,am.trailer_reference_notes,
          am.creator_profile_username,am.creator_person_id,am.studio_organization_id,am.studio_profile_slug,
              COALESCE(
      (SELECT m.public_url FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL AND m.approval_status='approved' LIMIT 1),
      (SELECT m.public_url FROM film_media_assignments a JOIN media_assets m ON m.asset_id=a.asset_id
        WHERE a.film_id=f.film_id AND a.media_role='poster' AND a.is_active=1 AND a.archived_at IS NULL
          AND m.archived_at IS NULL AND m.approval_status='approved'
        ORDER BY a.is_primary DESC,a.display_order ASC,a.created_at DESC LIMIT 1)
    ) AS poster_url,
              COALESCE(
      (SELECT m.alt_text FROM media_assets m WHERE m.asset_id=f.poster_asset_id AND m.archived_at IS NULL AND m.approval_status='approved' LIMIT 1),
      (SELECT COALESCE(a.alt_text_override,m.alt_text) FROM film_media_assignments a JOIN media_assets m ON m.asset_id=a.asset_id
        WHERE a.film_id=f.film_id AND a.media_role='poster' AND a.is_active=1 AND a.archived_at IS NULL
          AND m.archived_at IS NULL AND m.approval_status='approved'
        ORDER BY a.is_primary DESC,a.display_order ASC,a.created_at DESC LIMIT 1)
    ) AS poster_alt_text,
          (SELECT s.source_url FROM sources s WHERE s.entity_type='film' AND s.entity_id=f.film_id ORDER BY s.created_at DESC LIMIT 1) AS poster_source_url,
          (SELECT s.source_title FROM sources s WHERE s.entity_type='film' AND s.entity_id=f.film_id ORDER BY s.created_at DESC LIMIT 1) AS poster_source_title
          FROM films f LEFT JOIN film_archive_metadata am ON am.film_id=f.film_id
          WHERE f.film_id=? AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified'`).bind(decodeURIComponent(filmMatch[1])).first();
        if(film) film=(await attachV7FilmBanners(db,[film]))[0];
        return film?json({ok:true,film},200,origin):json({error:"Film not found"},404,origin);
      }
      if(url.pathname==="/api/v1/organizations"){
        await ensureArchiveOrganizationMetadata(db);
        const group=(url.searchParams.get("group")||"").trim(),q=(url.searchParams.get("q")||"").trim().slice(0,100),limit=Math.min(Math.max(Number(url.searchParams.get("limit")||100),1),200);
        const where=["o.archived_at IS NULL"],binds=[];
        if(["studio","education","community"].includes(group)){where.push("o.organization_group=?");binds.push(group);}
        const aliases=await organizationAliases(db);
        if(q){
          const p=`%${q}%`,needle=q.toLocaleLowerCase("id-ID");
          const aliasIds=aliases.filter(a=>a.alias_name.toLocaleLowerCase("id-ID").includes(needle)).map(a=>a.organization_id);
          where.push("(o.organization_name LIKE ? OR o.notes LIKE ? OR o.city_or_base LIKE ?"+(aliasIds.length?" OR o.organization_id IN (SELECT value FROM json_each(?))":"")+")");
          binds.push(p,p,p,...(aliasIds.length?[JSON.stringify(aliasIds)]:[]));
        }
        const r=await db.prepare(`SELECT o.organization_id,o.organization_name,o.organization_group,o.organization_type,o.foundation_year,o.address,o.city_or_base,o.official_website,o.logo_asset_id,o.verification_status,am.social_account_text AS archive_social_account,
          (SELECT public_url FROM media_assets m WHERE m.asset_id=o.logo_asset_id AND m.archived_at IS NULL AND m.approval_status='approved' LIMIT 1) AS logo_url,
          (SELECT alt_text FROM media_assets m WHERE m.asset_id=o.logo_asset_id AND m.archived_at IS NULL AND m.approval_status='approved' LIMIT 1) AS logo_alt_text
          FROM organizations o LEFT JOIN organization_archive_metadata am ON am.organization_id=o.organization_id
          WHERE ${where.join(" AND ")} ORDER BY o.organization_name LIMIT ?`).bind(...binds,limit).all();
        const results=await attachSources(db,"organization",r.results||[],"organization_id","logo_source_url","logo_source_title");
        const slugRows=await db.prepare("SELECT linked_organization_id,slug FROM public_profiles WHERE profile_visibility='public' AND linked_organization_id IN (SELECT value FROM json_each(?))")
          .bind(JSON.stringify(results.map(row=>row.organization_id))).all();
        const slugs=new Map();
        for(const row of slugRows.results||[])if(!slugs.has(row.linked_organization_id))slugs.set(row.linked_organization_id,row.slug);
        for(const row of results)row.profile_slug=slugs.get(row.organization_id)??null;
        const linkedIds=results.map(row=>row.organization_id).filter(Boolean);
        if(linkedIds.length){
          const placeholders=linkedIds.map(()=>"?").join(",");
          const socialRows=await db.prepare(`SELECT organization_id,provider,url,verification_status,evidence_notes
            FROM organization_social_links WHERE organization_id IN (${placeholders}) AND verification_status IN ('verified','partially_verified')
            ORDER BY CASE provider WHEN 'website' THEN 0 WHEN 'youtube' THEN 1 WHEN 'instagram' THEN 2 WHEN 'facebook' THEN 3 ELSE 4 END`).bind(...linkedIds).all();
          const byOrganization=new Map();
          for(const link of socialRows.results||[]){
            if(!byOrganization.has(link.organization_id))byOrganization.set(link.organization_id,[]);
            byOrganization.get(link.organization_id).push(link);
          }
          for(const row of results)row.social_links=byOrganization.get(row.organization_id)||[];
        }
        if(group==="studio"&&q){
          const studioLike="%"+q.replace(/[%_]/g,"")+"%";
          const filmStudios=await db.prepare("SELECT DISTINCT trim(legacy_studio_text) AS organization_name FROM films WHERE archived_at IS NULL AND publication_status='published' AND verification_status='verified' AND legacy_studio_text IS NOT NULL AND trim(legacy_studio_text)<>'' AND trim(legacy_studio_text)<>'—' AND lower(legacy_studio_text) LIKE lower(?) ORDER BY trim(legacy_studio_text) LIMIT 30").bind(studioLike).all();
          const seen=new Set([...results.map(row=>orgNameKey(row.organization_name)),...aliases.map(a=>orgNameKey(a.alias_name))]);
          for(const row of filmStudios.results||[]){
            const name=String(row.organization_name||"").trim(),normalized=orgNameKey(name);
            if(!name||seen.has(normalized))continue;
            seen.add(normalized);
            results.push({organization_id:null,organization_name:name,organization_group:"studio",organization_type:"Studio dari kredit film",foundation_year:null,address:null,city_or_base:"Belum tercatat",official_website:null,logo_asset_id:null,verification_status:"unclaimed",archive_social_account:null,logo_url:null,logo_alt_text:null,logo_source_url:null,logo_source_title:null,profile_slug:v8Slug(name),is_archive_studio:true});
            if(results.length>=limit)break;
          }
        }
        // Archived names are returned only as suppression keys so the browser can
        // remove matching legacy seed rows from its merged directory.
        const archivedRows=await db.prepare("SELECT organization_name FROM organizations WHERE archived_at IS NOT NULL AND organization_name IS NOT NULL AND trim(organization_name)<>'' ORDER BY organization_name LIMIT 1000").all();
        let suppressedNames=[...new Set((archivedRows.results||[]).map(row=>String(row.organization_name||'').trim()).filter(Boolean))];
        let publicAliases=aliases;
        if(suppressedNames.length||aliases.length){
          const active=(await db.prepare("SELECT organization_id,organization_name FROM organizations WHERE archived_at IS NULL").all()).results||[];
          // Arsip duplikat tidak boleh ikut menyembunyikan organisasi aktif yang namanya sama.
          const activeNames=new Set(active.map(row=>String(row.organization_name||'').trim().toLocaleLowerCase('id')));
          suppressedNames=suppressedNames.filter(name=>!activeNames.has(name.toLocaleLowerCase('id')));
          // Alias tidak boleh membajak nama resmi organisasi aktif lain.
          const owners=new Map(active.map(row=>[orgNameKey(row.organization_name),row.organization_id]));
          publicAliases=aliases.filter(a=>(owners.get(orgNameKey(a.alias_name))??a.organization_id)===a.organization_id);
        }
        return cachePublicResponse(json({ok:true,count:results.length,results:results.slice(0,limit),suppressed_names:suppressedNames,aliases:publicAliases.map(a=>({alias_name:a.alias_name,organization_id:a.organization_id,organization_name:a.organization_name,organization_group:a.organization_group})),complete:true},200,origin),origin,60);
      }

      if(url.pathname==="/api/v1/ips"){
        await ensureIpArchiveSchema(db);
        const q=String(url.searchParams.get("q")||"").trim().slice(0,100),stage=String(url.searchParams.get("stage")||"").trim(),category=String(url.searchParams.get("category")||"").trim(),status=String(url.searchParams.get("status")||"").trim();
        const limit=Math.min(Math.max(Number(url.searchParams.get("limit")||100),1),200),offset=Math.max(0,Math.min(Number(url.searchParams.get("offset")||0)||0,10000)),where=["i.archived_at IS NULL","i.publication_status='published'","i.verification_status='verified'"],binds=[];
        if(q){where.push("(i.ip_name LIKE ? OR i.ip_name_alt LIKE ? OR i.ip_slug LIKE ? OR i.ip_stage LIKE ? OR i.ip_type LIKE ? OR i.ip_category LIKE ? OR i.status LIKE ? OR i.creator_name LIKE ? OR i.owner_organization_name LIKE ?)");const term="%"+q.replace(/[%_]/g,"")+"%";binds.push(term,term,term,term,term,term,term,term,term);}
        if(stage){where.push("i.ip_stage=?");binds.push(stage);}
        if(category){where.push("i.ip_category=?");binds.push(category);}
        if(status){where.push("i.status=?");binds.push(status);}
        const sort=String(url.searchParams.get("sort")||"name"),order=sort==="year"?"i.first_release_year IS NULL,i.first_release_year DESC,i.ip_name COLLATE NOCASE":"i.ip_name COLLATE NOCASE";
        const rows=await db.prepare("SELECT i.*,COALESCE(o.organization_name,i.owner_organization_name) AS owner_organization_name,COALESCE(i.owner_profile_slug,pp.slug) AS resolved_owner_profile_slug FROM ip_registry i LEFT JOIN organizations o ON o.organization_id=i.owner_organization_id AND o.archived_at IS NULL LEFT JOIN public_profiles pp ON pp.linked_organization_id=o.organization_id AND pp.profile_visibility='public' WHERE "+where.join(" AND ")+" ORDER BY "+order+" LIMIT ? OFFSET ?").bind(...binds,limit,offset).all();
        const results=(rows.results||[]).map(({rights_notes,...row})=>row);
        return cachePublicResponse(json({ok:true,count:results.length,offset,limit,results,complete:results.length<limit},200,origin),origin,300);
      }
      const publicIpMatch=url.pathname.match(/^\/api\/v1\/ips\/([^/]+)$/);
      if(publicIpMatch&&request.method==="GET"){
        await ensureIpArchiveSchema(db);
        const slug=decodeURIComponent(publicIpMatch[1]);
        const row=await db.prepare("SELECT i.*,COALESCE(o.organization_name,i.owner_organization_name) AS owner_organization_name,COALESCE(i.owner_profile_slug,pp.slug) AS resolved_owner_profile_slug FROM ip_registry i LEFT JOIN organizations o ON o.organization_id=i.owner_organization_id AND o.archived_at IS NULL LEFT JOIN public_profiles pp ON pp.linked_organization_id=o.organization_id AND pp.profile_visibility='public' WHERE i.ip_slug=? AND i.archived_at IS NULL AND i.publication_status='published' AND i.verification_status='verified' LIMIT 1").bind(slug).first();
        if(row) delete row.rights_notes;
        return row?json({ok:true,ip:row},200,origin):json({error:"IP tidak ditemukan atau belum dipublikasikan."},404,origin);
      }
      if(url.pathname==="/api/v1/events"){
        const status=url.searchParams.get("status")||"",limit=Math.min(Math.max(Number(url.searchParams.get("limit")||100),1),200),valid=["upcoming","ongoing","completed","cancelled","needs_review"];
        const sql=`SELECT e.*,(SELECT public_url FROM media_assets m WHERE m.asset_id=e.poster_asset_id AND m.archived_at IS NULL AND m.approval_status='approved' LIMIT 1) AS poster_url FROM festival_events e WHERE e.archived_at IS NULL`;
        const r=valid.includes(status)?await db.prepare(sql+" AND e.status=? ORDER BY e.start_date IS NULL,e.start_date LIMIT ?").bind(status,limit).all():await db.prepare(sql+" ORDER BY e.start_date IS NULL,e.start_date LIMIT ?").bind(limit).all();
        const events=await attachSources(db,"event",r.results||[],"event_id","poster_source_url","poster_source_title");
        return cachePublicResponse(json({ok:true,count:events.length,results:events},200,origin),origin,600);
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
          JOIN films f ON f.film_id=a.film_id AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified'
          WHERE a.film_id=? AND a.is_active=1 AND a.archived_at IS NULL AND m.archived_at IS NULL AND m.approval_status='approved'
          ORDER BY a.media_role,a.display_order,a.is_primary DESC`).bind(filmId).all();
        return json({ok:true,film_id:filmId,count:rows.results.length,results:rows.results},200,origin);
      }
      const videoMatch = url.pathname.match(/^\/api\/v1\/films\/([^/]+)\/videos$/);
      if (videoMatch) {
        const blocked = await requireV6(db, origin); if (blocked) return blocked;
        const filmId = decodeURIComponent(videoMatch[1]);
        const rows = await db.prepare(`SELECT video_id,provider,video_role,source_url,embed_url,external_video_id,
          thumbnail_url,title,description,language,duration_seconds,rights_status,is_primary,display_order,source_id
          FROM film_video_embeds v JOIN films f ON f.film_id=v.film_id AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified' WHERE v.film_id=? AND v.is_active=1 AND v.archived_at IS NULL
          AND v.verification_status='verified' AND rights_status IN ('permission_granted','licensed','public_domain') ORDER BY is_primary DESC,display_order,created_at DESC`).bind(filmId).all();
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
          FROM external_film_ratings r JOIN films f ON f.film_id=r.film_id AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified' WHERE r.film_id=? ORDER BY r.provider`).bind(filmId).all();
        const enriched=[];
        for(const row of (rows.results||[])){
          const history=await db.prepare("SELECT snapshot_id,average_rating,rating_scale_max,normalized_rating_5,vote_count,captured_at,collection_note FROM external_film_rating_snapshots WHERE source_rating_id=? ORDER BY captured_at DESC LIMIT 5").bind(row.source_rating_id).all();
          enriched.push({...row,history:history.results||[]});
        }
        return json({ok:true,film_id:filmId,count:enriched.length,results:enriched},200,origin);
      }
      const docsMatch = url.pathname.match(/^\/api\/v1\/films\/([^/]+)\/documentation$/);
      if (docsMatch) {
        const blocked = await requireV6(db, origin); if (blocked) return blocked;
        try { await ensureDocumentationMetadata(db); }
        catch (error) { return json({error:"Fitur dokumentasi belum siap. "+error.message,code:"documentation_schema_not_ready"},503,origin); }
        const filmId = decodeURIComponent(docsMatch[1]);
        const rows = await db.prepare(`SELECT documentation_id,title,summary,body_markdown,documentation_type,
          source_url,source_title,author_credit,rights_status,license_name,permission_note,verification_status,published_at,created_at
          FROM documentation_entries
          WHERE film_id=? AND publication_status='published' AND verification_status='verified'
          AND rights_status IN ('permission_granted','licensed','public_domain')
          AND EXISTS (SELECT 1 FROM films f WHERE f.film_id=documentation_entries.film_id AND f.archived_at IS NULL AND f.publication_status='published' AND f.verification_status='verified')
          ORDER BY published_at DESC,created_at DESC LIMIT 100`).bind(filmId).all();
        return json({ok:true,film_id:filmId,count:rows.results.length,results:rows.results},200,origin);
      }
      if (url.pathname === "/api/v1/popular") {
        const blocked = await requireV6(db, origin); if (blocked) return blocked;
        const limit = Math.min(Math.max(Number(url.searchParams.get("limit")||12),1),50);
        const rows = await db.prepare(`SELECT f.film_id,f.title,f.release_year,SUM(w.view_count) AS view_count
          FROM film_popularity_windows w JOIN films f ON f.film_id=w.film_id
          WHERE w.window_end>=datetime('now','-14 days') AND f.archived_at IS NULL
          AND f.verification_status='verified' AND f.publication_status='published'
          GROUP BY f.film_id,f.title,f.release_year HAVING SUM(w.unique_viewers)>=10 ORDER BY view_count DESC LIMIT ?`).bind(limit).all();
        return json({ok:true,window_days:14,count:rows.results.length,results:rows.results},200,origin);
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
      const errorMessage=String(error?.message||error);
      const dailyReadLimit=/Your account has exceeded D1's free tier daily row read limit/i.test(errorMessage);
      const authenticatedAdminRequest=url.pathname.startsWith("/api/v1/admin/")&&authorized(request,env);
      const payload={error:dailyReadLimit?"Kuota baca harian D1 paket gratis telah habis. Data tidak terhapus; pembacaan kembali tersedia setelah reset harian pukul 00.00 UTC (07.00 WIB).":"Internal server error"};
      if(dailyReadLimit) payload.code="d1_daily_row_read_limit";
      else if(authenticatedAdminRequest) payload.detail=errorMessage.slice(0,500);
      return json(payload,dailyReadLimit?503:500,origin);
    }
}
