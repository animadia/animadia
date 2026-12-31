/* Gabung studio/organisasi ganda di Admin. Saran hanya usulan; tidak ada penggabungan otomatis. */
(function (root) {
  "use strict";
  const ABBREVIATIONS = { yk: "yogyakarta", jogja: "yogyakarta", jogjakarta: "yogyakarta", yogya: "yogyakarta", jkt: "jakarta", bdg: "bandung", sby: "surabaya", univ: "universitas", smkn: "smk negeri", sman: "sma negeri" };
  const FILLER = new Set(["studio", "studios", "animation", "animasi", "production", "productions", "pictures", "creative", "the", "dan", "and", "cv", "pt"]);
  // Kata umum: dua nama yang hanya berbagi kata-kata ini belum tentu sama.
  const GENERIC = new Set(["universitas", "institut", "politeknik", "sekolah", "tinggi", "smk", "sma", "negeri", "seni", "indonesia", "komunitas", "media", "digital"]);

  function words(name) {
    const all = String(name ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("id-ID")
      .replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean)
      .flatMap(word => (ABBREVIATIONS[word] || word).split(" "));
    const meaningful = all.filter(word => !FILLER.has(word));
    return meaningful.length ? meaningful : all;
  }

  function similarity(a, b) {
    const left = words(a), right = words(b);
    if (!left.length || !right.length) return "";
    const same = [...left].sort().join(" ") === [...right].sort().join(" ");
    if (same || left.join("") === right.join("")) return "nama sama";
    const [small, big] = left.length <= right.length ? [left, right] : [right, left];
    const distinct = small.some(word => !GENERIC.has(word));
    if (distinct && (small.length >= 2 || small[0].length >= 5) && small.every(word => big.includes(word))) return "nama mirip";
    if (small.length === 1 && small[0].length >= 3 && big.length >= 3 && big.map(word => word[0]).join("") === small[0]) return "singkatan";
    return "";
  }

  // Urutan yang disarankan sebagai ID utama: punya akun, terverifikasi, paling banyak film, nama paling lengkap.
  const rank = org => (org.has_account ? 1e6 : 0) + (org.verification_status === "verified" ? 1e4 : 0) + (org.films || 0) + Math.min(String(org.organization_name || "").length, 999) / 1000;

  function suggest(organizations) {
    const active = organizations.filter(org => !org.archived_at);
    const pairs = [];
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const reason = similarity(active[i].organization_name, active[j].organization_name);
        if (!reason) continue;
        const [keep, merge] = rank(active[j]) > rank(active[i]) ? [active[j], active[i]] : [active[i], active[j]];
        pairs.push({ keep, merge, reason });
      }
    }
    return pairs.sort((a, b) => (a.reason === "nama sama" ? 0 : 1) - (b.reason === "nama sama" ? 0 : 1) || a.keep.organization_name.localeCompare(b.keep.organization_name));
  }

  function suggestAliases(unlinked, organizations) {
    const active = organizations.filter(org => !org.archived_at);
    return unlinked.map(item => {
      const matches = active.filter(org => similarity(item.name, org.organization_name)).sort((a, b) => rank(b) - rank(a));
      return matches.length ? { name: item.name, films: item.films, ips: item.ips, organization: matches[0] } : null;
    }).filter(Boolean);
  }

  root.AnimaMerge = { similarity, suggest, suggestAliases };
  if (typeof document === "undefined") return;

  const ENDPOINT = "/api/v1/admin/organization-merge";
  const uses = item => [item.films ? item.films + " film" : "", item.ips ? item.ips + " IP" : ""].filter(Boolean).join(" · ");
  const button = document.createElement("button");
  button.className = "btn secondary"; button.id = "orgMergeBtn"; button.type = "button"; button.textContent = "Gabung studio ganda";
  document.getElementById("exportBtn").before(button);
  const dialog = document.createElement("dialog");
  dialog.id = "orgMergeDialog";
  dialog.style.cssText = "width:min(900px,94vw);max-height:90vh;padding:20px;border-radius:14px;border:1px solid var(--line);background:var(--panel);color:var(--ink);overflow:auto;overflow-wrap:anywhere";
  document.body.append(dialog);

  let data = null;
  const esc = value => escapeHtml(value);
  const post = body => request(ENDPOINT, { method: "POST", body: JSON.stringify(body) });
  const label = org => org.organization_name + " · " + org.organization_id;
  const GROUP_LABELS = { studio: "studio", education: "kampus/sekolah", community: "komunitas" };
  const describe = org => [GROUP_LABELS[org.organization_group] || org.organization_group, org.verification_status === "verified" ? "terverifikasi" : "belum diverifikasi", (org.films || 0) + " film", org.has_account ? "punya akun" : ""].filter(Boolean).join(" · ");
  const pick = text => {
    const value = String(text || "").trim();
    const active = data.organizations.filter(org => !org.archived_at);
    const all = data.organizations;
    const exact = all.find(org => label(org) === value);
    if (exact) return exact;
    const named = active.filter(org => org.organization_name.toLocaleLowerCase("id") === value.toLocaleLowerCase("id"));
    return named.length === 1 ? named[0] : null;
  };
  const field = (id, title, list) => '<div class="field" style="margin:8px 0"><label for="' + id + '">' + title + '</label><input id="' + id + '" list="' + list + '" autocomplete="off" placeholder="Ketik untuk mencari…"></div>';
  const row = (text, detail, action) => '<li style="display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid var(--line)"><span><b>' + text + '</b><div class="note">' + detail + '</div></span>' + (action || "") + "</li>";
  const list = (items, empty) => '<ul style="list-style:none;padding:0;margin:6px 0">' + (items.join("") || '<li class="note">' + empty + "</li>") + "</ul>";

  function render(message) {
    if (!data.ready) {
      dialog.innerHTML = "<h3>Gabung studio ganda</h3><p>" + esc(data.error) + '</p><button type="button" class="btn secondary" data-close>Tutup</button>';
      dialog.querySelector("[data-close]").onclick = () => dialog.close();
      return;
    }
    const pairs = suggest(data.organizations).slice(0, 60);
    const aliasIdeas = suggestAliases(data.unlinked, data.organizations).slice(0, 60);
    dialog.innerHTML = '<h3 style="margin-top:0">Gabung studio ganda</h3>' +
      '<p class="note">Nama yang digabung tetap dikenali sebagai nama lain, jadi film dan pencarian lama tetap mengarah ke ID utama. Penggabungan bisa dibatalkan di Riwayat.</p>' +
      (message ? '<p role="status"><b>' + esc(message) + "</b></p>" : "") +
      '<button type="button" class="btn secondary" data-close>Tutup</button>' +
      '<datalist id="mergeOrgList">' + data.organizations.map(org => '<option value="' + esc(label(org)) + '">' + esc(describe(org) + (org.archived_at ? " · diarsipkan" : "")) + "</option>").join("") + "</datalist>" +
      '<datalist id="mergeNameList">' + data.unlinked.map(item => '<option value="' + esc(item.name) + '">' + esc(uses(item)) + "</option>").join("") + "</datalist>" +
      "<h4>Gabungkan dua nama</h4>" +
      field("mergeKeep", "ID utama (dipertahankan)", "mergeOrgList") + field("mergeFrom", "Digabungkan ke ID utama", "mergeOrgList") +
      '<button type="button" class="btn secondary" data-swap>Tukar</button> <button type="button" class="btn" data-preview>Lihat pratinjau</button><div data-result></div>' +
      "<h4>Mungkin sama (" + pairs.length + ")</h4>" +
      list(pairs.map((pair, i) => row(esc(pair.merge.organization_name) + " → " + esc(pair.keep.organization_name),
        esc(pair.reason + " · " + describe(pair.merge) + " → " + describe(pair.keep)), '<button type="button" class="btn secondary" data-pair="' + i + '">Periksa</button>')), "Tidak ada nama yang mirip.") +
      "<h4>Nama lain (alias)</h4>" +
      '<p class="note">Untuk nama studio di data film atau IP yang belum punya halaman sendiri. Ada ' + data.unlinked.length + " nama seperti itu.</p>" +
      field("aliasName", "Nama lain", "mergeNameList") + field("aliasOrg", "Milik organisasi", "mergeOrgList") +
      '<button type="button" class="btn" data-alias>Simpan alias</button>' +
      (aliasIdeas.length ? "<p class=\"note\">Saran:</p>" + list(aliasIdeas.map((idea, i) => row(esc(idea.name) + " → " + esc(idea.organization.organization_name),
        esc(uses(idea)), '<button type="button" class="btn secondary" data-idea="' + i + '">Jadikan alias</button>')), "") : "") +
      list(data.aliases.map(alias => row(esc(alias.alias_name), "→ " + esc(alias.organization_name) + (alias.merge_id ? " · dari penggabungan" : ""),
        alias.merge_id ? "" : '<button type="button" class="btn secondary" data-unalias="' + esc(alias.alias_name) + '">Hapus</button>')), "Belum ada alias.") +
      "<h4>Riwayat gabung</h4>" +
      list(data.merges.map(merge => row(esc(merge.merged_name) + " → " + esc(merge.kept_name), esc(merge.created_at + (merge.undone_at ? " · dibatalkan " + merge.undone_at : "")),
        merge.undone_at ? "" : '<button type="button" class="btn secondary" data-undo="' + esc(merge.merge_id) + '">Batalkan</button>')), "Belum pernah menggabung.");

    const find = selector => dialog.querySelector(selector);
    const all = selector => dialog.querySelectorAll(selector);
    find("[data-close]").onclick = () => dialog.close();
    find("[data-swap]").onclick = () => { const keep = find("#mergeKeep"), from = find("#mergeFrom"); [keep.value, from.value] = [from.value, keep.value]; find("[data-result]").innerHTML = ""; };
    all("#mergeKeep, #mergeFrom").forEach(input => input.oninput = () => { find("[data-result]").innerHTML = ""; });
    find("[data-preview]").onclick = preview;
    all("[data-pair]").forEach(node => node.onclick = () => {
      const pair = pairs[node.dataset.pair];
      find("#mergeKeep").value = label(pair.keep); find("#mergeFrom").value = label(pair.merge);
      find("#mergeKeep").scrollIntoView({ block: "center" });
      preview();
    });
    find("[data-alias]").onclick = () => {
      const org = pick(find("#aliasOrg").value), name = find("#aliasName").value.trim();
      if (!name || !org) return render("Isi nama lain dan pilih organisasi dari daftar.");
      act({ action: "alias_add", alias_name: name, organization_id: org.organization_id }, "Alias disimpan.");
    };
    all("[data-idea]").forEach(node => node.onclick = () => {
      const idea = aliasIdeas[node.dataset.idea];
      if (confirm('Catat "' + idea.name + '" sebagai nama lain dari "' + idea.organization.organization_name + '"?')) {
        act({ action: "alias_add", alias_name: idea.name, organization_id: idea.organization.organization_id }, "Alias disimpan.");
      }
    });
    all("[data-unalias]").forEach(node => node.onclick = () => {
      if (confirm('Hapus alias "' + node.dataset.unalias + '"?')) act({ action: "alias_remove", alias_name: node.dataset.unalias }, "Alias dihapus.");
    });
    all("[data-undo]").forEach(node => node.onclick = () => {
      if (confirm("Batalkan penggabungan ini? Data yang dipindah dikembalikan ke ID semula.")) act({ action: "undo", merge_id: node.dataset.undo }, "Penggabungan dibatalkan.");
    });
  }

  async function preview() {
    const box = dialog.querySelector("[data-result]");
    const keep = pick(dialog.querySelector("#mergeKeep").value), from = pick(dialog.querySelector("#mergeFrom").value);
    if (!keep || !from) { box.innerHTML = "<p><b>Pilih kedua organisasi dari daftar.</b></p>"; return; }
    box.innerHTML = '<p class="note">Menghitung…</p>';
    try {
      const plan = await post({ action: "preview", keep_id: keep.organization_id, merge_id: from.organization_id });
      const c = plan.changes;
      const lines = [
        c.films ? c.films + " tautan film dipindah" : "",
        c.ips ? c.ips + " IP pindah pemilik" : "",
        c.named_films ? c.named_films + " film dengan nama studio itu akan mengarah ke ID utama" : "",
        c.sources ? c.sources + " sumber" : "", c.media ? c.media + " media" : "",
        c.social_links.length ? "media sosial: " + c.social_links.join(", ") : "",
        c.contributions ? c.contributions + " usulan tertunda" : "",
        c.public_profile ? "profil publik ikut pindah" : "",
        c.filled_fields.length ? "kolom kosong yang diisi: " + c.filled_fields.join(", ") : ""].filter(Boolean);
      if (!lines.length) lines.push("Tidak ada data yang perlu dipindah; nama lama menjadi nama lain.");
      box.innerHTML = '<div style="border:1px solid var(--line);border-radius:12px;padding:12px;margin-top:10px">' +
        "<p><b>" + esc(plan.merged.organization_name) + "</b> akan diarsipkan dan menjadi nama lain dari <b>" + esc(plan.keep.organization_name) + "</b> (" + esc(plan.keep.organization_id) + ").</p>" +
        "<ul>" + lines.map(line => "<li>" + esc(line) + "</li>").join("") + "</ul>" +
        (plan.blockers.length
          ? "<p><b>Belum bisa digabung:</b> masih ada " + esc(plan.blockers.map(b => b.count + " " + b.label).join(", ")) + ". Jadikan organisasi ini ID utama (tombol Tukar), atau selesaikan dulu akunnya.</p>"
          : '<button type="button" class="btn" data-merge>Gabungkan</button>') + "</div>";
      const apply = box.querySelector("[data-merge]");
      if (apply) apply.onclick = () => {
        if (!confirm('Gabungkan "' + plan.merged.organization_name + '" ke "' + plan.keep.organization_name + '"?')) return;
        apply.disabled = true;
        act({ action: "merge", keep_id: plan.keep.organization_id, merge_id: plan.merged.organization_id, confirm: true }, "Sudah digabung.");
      };
    } catch (error) { box.innerHTML = "<p><b>" + esc(error.message) + "</b></p>"; }
  }

  async function load(message) {
    try { data = await request(ENDPOINT); }
    catch (error) { data = { ready: false, error: error.message }; }
    render(message || "");
  }
  async function act(body, done) {
    try { await post(body); }
    catch (error) { return render(error.message); }
    await load(done);
    if (typeof loadRows === "function") { if (typeof adminPageCache !== "undefined") adminPageCache.clear(); loadRows(); }
  }
  button.onclick = () => { dialog.innerHTML = "<p>Memuat…</p>"; dialog.showModal(); load(); };
})(typeof window !== "undefined" ? window : globalThis);
