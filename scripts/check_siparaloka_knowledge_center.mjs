import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root=process.cwd();
const read=(file)=>fs.readFileSync(path.join(root,file),"utf8");
const api=read("api/animasipar-api-worker-system-v1.js");
const admin=read("website/admin.html");
const ui=read("website/admin-knowledge.js");
const config=JSON.parse(read("api/wrangler.jsonc"));

const proxyStart=api.indexOf("async function proxySiparalokaKnowledgeAdmin");
const adminStart=api.indexOf("async function handleAdmin(request, env, db, url, origin)");
assert.ok(api.includes("async function diagnoseSiparalokaKnowledgeAdmin"),"API must expose an authenticated Knowledge Center connection diagnostic");
assert.ok(api.includes('url.pathname==="/api/v1/system/knowledge-proxy-status"'),"public diagnostic must be a fixed read-only status route");
assert.ok(ui.includes('request("/api/v1/system/knowledge-proxy-status")'),"Knowledge Center UI must verify its proxy connection before loading records");
assert.ok(proxyStart>=0,"API proxy helper must exist");
assert.ok(adminStart>proxyStart,"API proxy helper must be declared before handleAdmin");
const proxyEnd=api.indexOf("\nasync function handleAdmin",proxyStart);
const proxy=api.slice(proxyStart,proxyEnd);

assert.ok(proxy.includes("env.SIPARALOKA_KB_ADMIN_TOKEN"),"proxy must read its server-side secret");
assert.ok(proxy.includes('"Authorization":"Bearer "+token'),"proxy must use the server-side token upstream");
assert.ok(proxy.includes('url.pathname+url.search'),"proxy must preserve the Admin endpoint path and query");
assert.ok(proxy.includes('["GET","POST","PATCH"]'),"proxy must limit upstream methods");
assert.ok(proxy.includes("750000"),"proxy must cap request size");
assert.ok(!proxy.includes('request.headers.get("Authorization")'),"proxy must not forward the browser's Admin credential");
assert.ok(api.slice(adminStart,adminStart+1100).includes('startsWith("/api/v1/admin/knowledge")'),"knowledge routes must be protected by existing Admin authorization before proxying");

assert.ok(config.vars.SIPARALOKA_KB_API_BASE==="https://siparaloka-ai.augies270.workers.dev","AnimaSipar must use the configured Siparaloka Worker endpoint");
assert.ok(Array.isArray(config.services)&&config.services.some(service=>service.binding==="SIPARALOKA_KB"&&service.service==="siparaloka-ai"),"AnimaSipar API must use a Cloudflare Service Binding to Siparaloka");
assert.ok(proxy.includes("service.fetch(upstreamRequest)"),"Knowledge Center proxy must use the internal Siparaloka Service Binding");

assert.ok(admin.includes('data-kind="knowledge"'),"Admin sidebar must expose Knowledge Center");
assert.ok(admin.includes('id="kcGithubImport"'),"Knowledge Center must expose the GitHub batch import action");
assert.ok(ui.includes('request("/api/v1/admin/knowledge/import-github/batches")'),"GitHub importer must list canonical research batches");
assert.ok(ui.includes('request("/api/v1/admin/knowledge/import-github",{'),"GitHub importer must call the draft-only batch import endpoint with a batch ID payload");
assert.ok(ui.includes('jalankan ulang untuk melanjutkan tanpa menggandakan data'),"GitHub importer must explain safe retry after partial imports");
assert.ok(admin.includes('id="knowledgePanel"'),"Knowledge Center panel markup must exist");
assert.ok(admin.includes('/admin-knowledge.js?v=3'),"Admin must load the Knowledge Center UI");
assert.ok(ui.includes('request("/api/v1/admin/knowledge/import"'),"Knowledge Center UI must use the AnimaSipar Admin proxy");
assert.ok(ui.includes('Simpan sebagai draft'),"UI must present new knowledge as a draft workflow");
assert.ok(!ui.includes('publication_status:"published"'),"Browser must not directly publish imported documents");
assert.ok(ui.includes('window.loadKnowledgeCenter=load'),"Admin tab handler must be able to load the module");
assert.ok(!/SIPARALOKA_KB_ADMIN_TOKEN|KB_ADMIN_TOKEN|Bearer\\s/.test(ui),"No Siparaloka Admin token may appear in public browser JavaScript");
assert.ok(ui.includes('method:"PATCH"'),"Knowledge Center UI must edit drafts through the proxy");
assert.ok(ui.includes('"/review"'),"Knowledge Center UI must use the review API");

console.log("PASS: Knowledge Center UI uses the authenticated AnimaSipar proxy; Siparaloka token stays server-side.");
