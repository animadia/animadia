// Pemetaan logo: hanya approved yang dipasang, ID didahulukan, logo lama jadi cadangan.
// Logika diuji dengan data contoh, sehingga tidak bergantung pada isi folder logo.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const window = {};
vm.createContext(window);
window.window = window;
for (const file of ['website/logo-registry.js', 'website/org-logos.js', 'website/admin-logos.js']) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), window, { filename: file });
}
const { AnimaLogos: logos, AnimaLogoAudit: audit } = window;

// Registri asli: setiap logo yang dipasang harus ada filenya.
for (const e of window.ANIMASIPAR_LOGOS.filter(e => e.status === 'approved')) {
  assert.ok(fs.existsSync('website/assets/Logo/' + e.file), 'file logo hilang: ' + e.file);
  assert.ok(!/perlu cek/i.test(e.note), e.file);
}

const entry = (name, status) => ({ name, status, file: name.toLowerCase().replace(/ /g, '-') + '.png', sha256: 'a'.repeat(64), organization_id: '', note: '' });
const entries = window.ANIMASIPAR_LOGOS = [entry('Studio Contoh', 'approved'), entry('Studio Ragu', 'needs_check')];

const list = logos.apply([
  { name: 'Studio Contoh', logoUrl: 'https://old.example/a.png' },
  { name: 'Studio Ragu', logoUrl: 'https://old.example/b.png' },
  { name: 'Studio Contoh Lain', logoUrl: '' }
]);
assert.match(list[0].logoUrl, /studio-contoh\.png\?v=/);
assert.equal(list[0].logoFallbackUrl, 'https://old.example/a.png');
assert.equal(list[1].logoUrl, 'https://old.example/b.png', 'kandidat belum terverifikasi tidak dipasang');
assert.equal(list[2].logoUrl, '', 'nama mirip tidak dicocokkan');

const attrs = { src: list[0].logoUrl };
const img = { getAttribute: k => attrs[k], setAttribute: (k, v) => { attrs[k] = v; } };
assert.equal(logos.fallback(img, list[0].logoFallbackUrl), true);
assert.equal(logos.fallback(img, list[0].logoFallbackUrl), false);

entries[0].organization_id = 'org-1';
assert.equal(logos.match('org-1', 'Nama Baru').name, 'Studio Contoh');
assert.equal(logos.match('org-2', 'Studio Contoh'), null, 'ID lain tidak boleh mengambil logo lewat nama');

const rows = audit.report(entries, [{ organization_id: 'org-1', organization_name: 'X' }, { organization_id: 'org-9', organization_name: '=BAHAYA' }], logos.match);
assert.equal(rows.filter(r => r.category === 'linked').length, 1);
assert.ok(rows.some(r => r.category === 'unlinked' && r.organization_id === 'org-9'));
assert.ok(audit.csv(rows).includes('"\'=BAHAYA"'));
console.log('logo assets: passed');
