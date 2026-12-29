// Pemetaan logo: hanya approved yang dipasang, ID didahulukan, logo lama jadi cadangan.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const window = {};
vm.createContext(window);
window.window = window;
for (const file of ['website/assets/Logo/logos.js', 'website/org-logos.js', 'website/admin-logos.js']) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), window, { filename: file });
}
const { AnimaLogos: logos, AnimaLogoAudit: audit, ANIMASIPAR_LOGOS: entries } = window;

for (const e of entries.filter(e => e.status === 'approved')) assert.ok(fs.existsSync('website/assets/Logo/' + e.file), e.file);
assert.equal(entries.filter(e => e.status === 'approved' && /perlu cek/i.test(e.note)).length, 0);

const list = logos.apply([
  { name: 'Little Giantz', logoUrl: 'https://old.example/lg.png' },
  { name: 'Ampu Films', logoUrl: 'https://old.example/ampu.png' },
  { name: 'Little Giantz Lain', logoUrl: '' }
]);
assert.match(list[0].logoUrl, /little-giantz_logogram\.png\?v=/);
assert.equal(list[0].logoFallbackUrl, 'https://old.example/lg.png');
assert.equal(list[1].logoUrl, 'https://old.example/ampu.png', 'kandidat belum terverifikasi tidak dipasang');
assert.equal(list[2].logoUrl, '', 'nama mirip tidak dicocokkan');

const attrs = { src: list[0].logoUrl };
const img = { getAttribute: k => attrs[k], setAttribute: (k, v) => { attrs[k] = v; } };
assert.equal(logos.fallback(img, list[0].logoFallbackUrl), true);
assert.equal(logos.fallback(img, list[0].logoFallbackUrl), false);

entries.find(e => e.name === 'Little Giantz').organization_id = 'org-1';
assert.equal(logos.match('org-1', 'Nama Baru').name, 'Little Giantz');
assert.equal(logos.match('org-2', 'Little Giantz'), null, 'ID lain tidak boleh mengambil logo lewat nama');

const rows = audit.report(entries, [{ organization_id: 'org-1', organization_name: 'X' }, { organization_id: 'org-9', organization_name: '=BAHAYA' }], logos.match);
assert.equal(rows.filter(r => r.category === 'linked').length, 1);
assert.ok(rows.some(r => r.category === 'unlinked' && r.organization_id === 'org-9'));
assert.ok(audit.csv(rows).includes('"\'=BAHAYA"'));
console.log('logo assets: passed');
