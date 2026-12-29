/* Pemetaan aset logo (window.ANIMASIPAR_LOGOS) ke organisasi.
   organization_id didahulukan; nama persis hanya dipakai bila registri belum punya ID. */
(function (root) {
  const key = value => String(value || '').toLocaleLowerCase('id-ID').replace(/[^\p{L}\p{N}]+/gu, '');
  const entries = () => root.ANIMASIPAR_LOGOS || [];
  function match(organizationId, name) {
    const id = String(organizationId || '');
    const byId = id && entries().filter(e => e.organization_id === id);
    if (byId && byId.length) return byId.find(e => e.status === 'approved') || byId[0];
    const wanted = key(name);
    if (!wanted) return null;
    const byName = entries().filter(e => !(e.organization_id && id) && [e.name, ...(e.aliases || [])].some(n => key(n) === wanted));
    return byName.find(e => e.status === 'approved') || byName[0] || null;
  }
  const url = entry => '/assets/Logo/' + encodeURIComponent(entry.file) + '?v=' + entry.sha256.slice(0, 8);
  // Hanya logo berstatus approved yang dipasang; logo lama disimpan sebagai cadangan.
  function apply(list) {
    for (const org of list) {
      if (org.logoAsset) continue;
      const entry = match(org.organizationId, org.name);
      if (!entry || entry.status !== 'approved') continue;
      org.logoFallbackUrl = org.logoUrl || '';
      org.logoUrl = url(entry);
      org.logoAsset = entry.file;
      org.logoAltText = 'Logo ' + org.name;
    }
    return list;
  }
  // Dipanggil dari onError: true bila logo lama sedang dicoba.
  function fallback(img, fallbackUrl) {
    if (!fallbackUrl || img.getAttribute('src') === fallbackUrl) return false;
    img.setAttribute('src', fallbackUrl);
    return true;
  }
  root.AnimaLogos = { key, match, url, apply, fallback };
})(typeof window === 'undefined' ? globalThis : window);
