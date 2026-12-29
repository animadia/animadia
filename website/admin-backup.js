/* Log backup aset dan backup satu per satu (tidak ada tombol massal). */
(function () {
  const STATUS = { success: 'Berhasil', failed: 'Gagal', skipped: 'Dilewati', pending: 'Menunggu' };
  const button = document.createElement('button');
  button.className = 'btn secondary'; button.id = 'assetBackupBtn'; button.type = 'button'; button.textContent = 'Backup aset';
  document.getElementById('exportBtn').before(button);
  const dialog = document.createElement('dialog');
  dialog.id = 'assetBackupDialog';
  dialog.style.cssText = 'width:min(1100px,94vw);max-height:88vh;padding:20px;border-radius:14px;border:1px solid rgba(128,128,128,.35);overflow:auto;overflow-wrap:anywhere';
  document.body.append(dialog);

  const action = (id, label) => '<button type="button" class="btn secondary" data-backup="' + escapeHtml(id) + '">' + label + '</button>';
  const item = (title, detail, extra) => '<li style="margin:10px 0"><b>' + escapeHtml(title) + '</b><div class="note">' + escapeHtml(detail) + '</div>' + (extra || '') + '</li>';

  async function show(message = '') {
    let data;
    try { data = await request('/api/v1/admin/asset-backups'); }
    catch (error) { data = { ready: false, error: error.message }; }
    dialog.innerHTML = '<h3>Backup aset</h3><p class="note">Satu file per klik, hanya untuk media yang sudah disetujui dan status haknya jelas. Salinan masuk ke branch GitHub terpisah dan tidak terbit di website.</p>' +
      (message ? '<p role="status"><b>' + escapeHtml(message) + '</b></p>' : '') +
      '<button type="button" class="btn secondary" data-close>Tutup</button>' +
      (data.ready === false ? '<p>' + escapeHtml(data.error) + '</p>' :
        '<h4>Siap dicadangkan (' + data.candidates.length + ')</h4><ul>' +
        (data.candidates.map(c => item(c.asset_role + ' · ' + c.entity_type + ' ' + c.entity_id, c.asset_id + ' · ' + c.license_status, action(c.asset_id, 'Cadangkan'))).join('') || '<li>Belum ada media yang memenuhi syarat.</li>') +
        '</ul><h4>Log</h4><ul>' +
        (data.results.map(r => item((STATUS[r.status] || r.status) + ' · ' + r.asset_role + ' · ' + r.entity_type + ' ' + r.entity_id,
          [r.updated_at, r.file_name, r.mime_type, r.file_size_bytes ? r.file_size_bytes + ' byte' : '', r.sha256 ? 'sha256 ' + r.sha256 : '', r.source_url, r.reason, 'percobaan ' + r.attempts].filter(Boolean).join(' · '),
          r.status === 'success' ? '' : action(r.asset_id, 'Coba lagi'))).join('') || '<li>Belum ada catatan.</li>') + '</ul>');
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    dialog.querySelectorAll('[data-backup]').forEach(node => node.onclick = async () => {
      if (!confirm('Cadangkan satu file ini? Pastikan hak penggunaannya memang mengizinkan penyimpanan salinan.')) return;
      node.disabled = true;
      try {
        const result = await request('/api/v1/admin/asset-backups', { method: 'POST', body: JSON.stringify({ asset_id: node.dataset.backup, rights_acknowledged: true }) });
        await show(result.already_backed_up ? 'Sudah tercadang; tidak digandakan.' : 'Backup berhasil.');
      } catch (error) { await show('Backup tidak berhasil: ' + error.message); }
    });
  }
  button.onclick = () => { dialog.innerHTML = '<p>Memuat log…</p>'; dialog.showModal(); show(); };
})();
