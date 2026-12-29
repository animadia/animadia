/* Audit logo di Admin (hanya membaca): registri GitHub dibandingkan dengan organisasi di D1. */
(function (root) {
  const LABELS = {
    linked: 'Sudah terhubung', no_org: 'ID organisasi tidak ditemukan', verify: 'Perlu verifikasi',
    no_file: 'File tidak ditemukan', alternate: 'Alternatif tidak dipakai', unlinked: 'Organisasi belum terhubung'
  };
  function report(entries, orgs, match, missingFiles = new Set()) {
    const rows = [], used = new Set(), matched = new Map();
    for (const org of orgs) {
      const entry = match(org.organization_id, org.organization_name);
      if (entry) matched.set(entry, [...(matched.get(entry) || []), org]);
      if (entry && entry.status === 'approved') used.add(org);
    }
    const row = (category, entry, org) => ({
      category, organization_id: org?.organization_id || entry?.organization_id || '',
      organization_name: org?.organization_name || entry?.name || '',
      logo_asset_id: org?.logo_asset_id || '', logo_url: org?.logo_url || '',
      file: entry?.file || '', note: entry?.note || ''
    });
    for (const entry of entries) {
      const owners = matched.get(entry) || [];
      if (entry.status === 'alternate') rows.push(row('alternate', entry, owners[0]));
      else if (entry.status === 'missing' || missingFiles.has(entry.file)) rows.push(row('no_file', entry, owners[0]));
      else if (entry.status !== 'approved') rows.push(row('verify', entry, owners[0]));
      else if (!owners.length) rows.push(row('no_org', entry));
      else for (const org of owners) rows.push(row('linked', entry, org));
    }
    for (const org of orgs) if (!used.has(org)) rows.push(row('unlinked', null, org));
    return rows;
  }
  // Awalan kutip mencegah sel dibaca sebagai rumus di spreadsheet.
  const csv = rows => '\uFEFF' + [['category', 'organization_id', 'organization_name', 'logo_asset_id', 'logo_url', 'file', 'note'], ...rows.map(r => [LABELS[r.category], r.organization_id, r.organization_name, r.logo_asset_id, r.logo_url, r.file, r.note])]
    .map(line => line.map(v => { const s = String(v ?? ''); return '"' + (/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; }).join(',')).join('\r\n');
  root.AnimaLogoAudit = { report, csv, LABELS };
  if (typeof document === 'undefined') return;

  const button = document.createElement('button');
  button.className = 'btn secondary hidden'; button.id = 'logoAuditBtn'; button.type = 'button'; button.textContent = 'Audit logo';
  document.getElementById('exportBtn').before(button);
  const dialog = document.createElement('dialog');
  dialog.id = 'logoAuditDialog';
  dialog.style.cssText = 'width:min(1100px,94vw);max-height:88vh;padding:20px;border-radius:14px;border:1px solid rgba(128,128,128,.35);overflow:auto';
  document.body.append(dialog);
  document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => button.classList.toggle('hidden', tab.dataset.kind !== 'organizations')));

  button.onclick = async () => {
    dialog.innerHTML = '<p>Memeriksa registri dan database…</p>';
    dialog.showModal();
    try {
      const entries = root.ANIMASIPAR_LOGOS || [];
      const [data, checks] = await Promise.all([
        request('/api/v1/admin/organizations?all=1'),
        Promise.all(entries.filter(e => e.file).map(async e => {
          const response = await fetch(root.AnimaLogos.url(e), { method: 'HEAD' }).catch(() => null);
          return response?.ok && String(response.headers.get('content-type')).startsWith('image/') ? null : e.file;
        }))
      ]);
      const rows = report(entries, unwrap(data), root.AnimaLogos.match, new Set(checks.filter(Boolean)));
      const counts = Object.keys(LABELS).map(k => [k, rows.filter(r => r.category === k).length]);
      dialog.innerHTML = '<h3>Audit logo</h3><p class="note">Hanya membaca. Status verifikasi organisasi dan logo_url di database tidak diubah.</p><p>' +
        counts.map(([k, n]) => escapeHtml(LABELS[k]) + ': <b>' + n + '</b>').join(' · ') +
        '</p><p><button type="button" class="btn secondary" data-download>Unduh CSV</button> <button type="button" class="btn secondary" data-close>Tutup</button></p>' +
        counts.filter(([, n]) => n).map(([k, n]) => '<details' + (k === 'linked' ? ' open' : '') + '><summary>' + escapeHtml(LABELS[k]) + ' (' + n + ')</summary><ul>' +
          rows.filter(r => r.category === k).map(r => '<li style="margin:6px 0">' +
            (r.file && k !== 'no_file' ? '<img src="' + escapeHtml('/assets/Logo/' + encodeURIComponent(r.file)) + '" alt="Logo ' + escapeHtml(r.organization_name) + '" loading="lazy" style="width:36px;height:36px;object-fit:contain;background:#e9e4e1;border-radius:6px;vertical-align:middle;margin-right:8px">' : '') +
            '<b>' + escapeHtml(r.organization_name) + '</b> <span class="note">' + escapeHtml([r.organization_id, r.file, r.note].filter(Boolean).join(' · ')) + '</span></li>').join('') + '</ul></details>').join('');
      dialog.querySelector('[data-close]').onclick = () => dialog.close();
      dialog.querySelector('[data-download]').onclick = () => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv' }));
        link.download = 'audit-logo-animasipar.csv'; link.click(); URL.revokeObjectURL(link.href);
      };
    } catch (error) {
      dialog.innerHTML = '<p>Audit logo gagal: ' + escapeHtml(error.message) + '</p><button type="button" class="btn secondary" data-close>Tutup</button>';
      dialog.querySelector('[data-close]').onclick = () => dialog.close();
    }
  };
})(typeof window === 'undefined' ? globalThis : window);
