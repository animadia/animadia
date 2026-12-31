(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const PAGE_SIZE = 30;
  const state = {
    rows: [],
    total: 0,
    offset: 0,
    query: "",
    status: "draft",
    domain: "",
    timer: null,
    editing: null,
    reviewing: null,
    saving: false
  };

  const DOMAIN_LABELS = {
    history:"Sejarah",
    works_and_ip:"Karya & IP",
    people_and_credits:"Tokoh & kredit",
    studios_and_organizations:"Studio & organisasi",
    education_and_workforce:"Pendidikan & tenaga kerja",
    industry_and_economy:"Industri & ekonomi",
    issues_and_policy:"Isu & kebijakan",
    audience_and_popularity:"Penonton & popularitas",
    festivals_and_awards:"Festival & penghargaan",
    production_and_technology:"Produksi & teknologi",
    interviews_and_quotes:"Wawancara & kutipan",
    culture_and_community:"Budaya & komunitas",
    glossary_and_reference:"Glosarium & referensi",
    research_and_reports:"Riset & laporan"
  };
  const TYPE_LABELS = {
    historical_article:"Artikel sejarah",timeline_entry:"Kronologi",news_article:"Berita",
    industry_report:"Laporan industri",academic_research:"Penelitian akademik",
    interview:"Wawancara",quote:"Kutipan",opinion:"Opini",issue_brief:"Ringkasan isu",
    case_study:"Studi kasus",technical_guide:"Panduan teknis",event_announcement:"Pengumuman acara",
    award_result:"Hasil penghargaan",popularity_snapshot:"Snapshot popularitas",
    glossary_entry:"Glosarium",oral_history:"Sejarah lisan",official_statement:"Pernyataan resmi",other:"Lainnya"
  };
  const STATUS_LABELS = {
    needs_review:"Perlu ditinjau",unverified:"Belum diverifikasi",verified:"Terverifikasi",
    disputed:"Diperdebatkan",rejected:"Ditolak",draft:"Draft",published:"Terbit",archived:"Diarsipkan"
  };
  const ACTION_LABELS = {
    verify:"Verifikasi dokumen",publish:"Terbitkan dokumen",archive:"Arsipkan dokumen",
    send_back:"Kembalikan ke review",reject:"Tolak dokumen",dispute:"Tandai diperdebatkan"
  };

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    })[char]);
  }
  function setNotice(message, type) {
    const node=$("kcNotice");
    node.textContent=message;
    node.dataset.state=type||"";
  }
  function makeId(prefix) {
    const value=globalThis.crypto?.randomUUID?.() || (
      Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,12)
    );
    return prefix+value;
  }
  function formatDate(value) {
    if(!value)return "Tanggal tidak tersedia";
    const date=new Date(value);
    if(Number.isNaN(date.getTime()))return String(value);
    return date.toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"});
  }
  function chip(status) {
    const label=STATUS_LABELS[status]||status||"Tidak diketahui";
    return '<span class="kc-chip status-'+escapeHtml(status||"unknown")+'">'+escapeHtml(label)+'</span>';
  }
  function sourceLink(row) {
    const url=String(row.source_url||"");
    try{if(new URL(url).protocol!=="https:")return "";}catch{return "";}
    return '<a class="kc-source-link" href="'+escapeHtml(url)+'" target="_blank" rel="noopener noreferrer">'+
      escapeHtml(row.source_title||row.source_publisher||"Buka sumber")+' ↗</a>';
  }
  function button(action,id,label,variant) {
    return '<button type="button" class="btn '+(variant||"secondary")+'" data-kc-action="'+escapeHtml(action)+
      '" data-kc-id="'+escapeHtml(id)+'">'+escapeHtml(label)+'</button>';
  }
  function renderCard(row) {
    const actions=[];
    if(row.publication_status==="draft") {
      actions.push(button("edit",row.document_id,"Edit draft"));
      if(row.verification_status==="verified")actions.push(button("publish",row.document_id,"Terbitkan",""));
      else if(["needs_review","unverified"].includes(row.verification_status))actions.push(button("verify",row.document_id,"Verifikasi"));
      else actions.push(button("send_back",row.document_id,"Kirim ke review"));
      actions.push(button("dispute",row.document_id,"Tandai diperdebatkan"));
      actions.push(button("reject",row.document_id,"Tolak"));
    } else if(row.publication_status==="published") {
      actions.push(button("archive",row.document_id,"Arsipkan"));
      actions.push(button("send_back",row.document_id,"Tarik ke review"));
    }
    const summary=String(row.summary||"");
    const clipped=summary.length>420?summary.slice(0,420)+"…":summary;
    return '<article class="kc-card">'+
      '<div class="kc-card-head"><div><h3>'+escapeHtml(row.title||"Tanpa judul")+'</h3>'+
      '<div class="kc-meta"><span class="kc-chip">'+escapeHtml(DOMAIN_LABELS[row.primary_domain]||row.primary_domain||"Domain belum diatur")+'</span>'+
      '<span class="kc-chip">'+escapeHtml(TYPE_LABELS[row.document_type]||row.document_type||"Tipe lain")+'</span>'+
      chip(row.verification_status)+chip(row.publication_status)+'</div></div></div>'+
      '<p>'+escapeHtml(clipped)+'</p>'+
      '<div class="kc-meta"><span class="kc-chip">ID '+escapeHtml(row.document_id)+'</span>'+
      '<span class="kc-chip">Versi '+escapeHtml(row.version||1)+'</span>'+
      '<span class="kc-chip">Diperbarui '+escapeHtml(formatDate(row.updated_at))+'</span></div>'+
      (sourceLink(row)?'<div>'+sourceLink(row)+'</div>':"")+
      (actions.length?'<div class="kc-card-actions">'+actions.join("")+'</div>':"")+
      '</article>';
  }
  function render() {
    $("kcTotal").textContent=Number(state.total).toLocaleString("id-ID");
    $("kcTotalNote").textContent=state.status?("Filter: "+($("kcStatus").selectedOptions[0]?.textContent||state.status)):"Seluruh status";
    $("kcList").innerHTML=state.rows.length?state.rows.map(renderCard).join(""):'<div class="empty">Tidak ada dokumen yang cocok. Kamu bisa menambahkan pengetahuan baru.</div>';
    const page=Math.floor(state.offset/PAGE_SIZE)+1;
    const pages=Math.max(1,Math.ceil(state.total/PAGE_SIZE));
    $("kcPageLabel").textContent="Halaman "+page+" dari "+pages;
    $("kcPrev").disabled=state.offset<=0;
    $("kcNext").disabled=state.offset+PAGE_SIZE>=state.total;
  }
  async function loadStats() {
    const [all,drafts,published]=await Promise.all([
      request("/api/v1/admin/knowledge/documents?limit=1"),
      request("/api/v1/admin/knowledge/documents?status=draft&limit=1"),
      request("/api/v1/admin/knowledge/documents?status=published&limit=1")
    ]);
    $("kcTotal").textContent=Number(all.total||0).toLocaleString("id-ID");
    $("kcTotalNote").textContent="Seluruh dokumen tersimpan";
    $("kcDrafts").textContent=Number(drafts.total||0).toLocaleString("id-ID");
    $("kcPublished").textContent=Number(published.total||0).toLocaleString("id-ID");
  }
  async function load() {
    $("kcList").innerHTML='<div class="empty">Memuat Knowledge Base…</div>';
    try {
      const diagnostic=await request("/api/v1/system/knowledge-proxy-status");
      if(diagnostic.ok!==true)throw new Error(diagnostic.error||"Pemeriksaan koneksi Knowledge Center gagal.");
      const params=new URLSearchParams({limit:String(PAGE_SIZE),offset:String(state.offset)});
      if(state.status)params.set("status",state.status);
      if(state.query)params.set("q",state.query);
      if(state.domain)params.set("domain",state.domain);
      const [listResult]=await Promise.all([
        request("/api/v1/admin/knowledge/documents?"+params.toString()),
        loadStats()
      ]);
      state.rows=listResult.results||[];
      state.total=Number(listResult.total||0);
      render();
      setNotice((diagnostic.message||"Koneksi Knowledge Center berhasil.")+" Dokumen baru dan hasil impor selalu masuk sebagai draft. Verifikasi dan publikasi dilakukan melalui dua tindakan terpisah.","");
    } catch(error) {
      state.rows=[];
      state.total=0;
      $("kcList").innerHTML='<div class="empty">'+escapeHtml(error?.message||"Gagal memuat Knowledge Base.")+'</div>';
      setNotice(error?.message||"Tidak dapat memuat Knowledge Base.", "error");
      $("kcTotal").textContent="—";$("kcDrafts").textContent="—";$("kcPublished").textContent="—";
    }
  }

  async function importGithubResearch() {
    const button=$("kcGithubImport");
    if(!button||button.disabled)return;
    const originalLabel=button.textContent;
    button.disabled=true;
    button.textContent="Menyiapkan impor…";
    const totals={sources:0,topics:0,documents:0,claims:0,quotes:0,metrics:0,social_observations:0,rows_inserted:0};
    let completed=0;
    let totalBatches=0;
    try {
      setNotice("Mengambil daftar batch riset dari GitHub…","");
      const listing=await request("/api/v1/admin/knowledge/import-github/batches");
      const batches=Array.isArray(listing.batches)?listing.batches:[];
      totalBatches=batches.length;
      if(!totalBatches)throw new Error("Tidak ada batch riset yang ditemukan di GitHub.");
      for(let index=0;index<batches.length;index++){
        const batch=batches[index];
        button.textContent="Impor "+(index+1)+"/"+totalBatches;
        setNotice("Mengimpor "+batch.batch_id+" ("+(index+1)+" dari "+totalBatches+")…","");
        const result=await request("/api/v1/admin/knowledge/import-github",{
          method:"POST",
          body:JSON.stringify({batch_id:batch.batch_id})
        });
        const report=result.report||{};
        const counts=report.counts||{};
        for(const key of Object.keys(totals)){
          totals[key]+=Number(key==="rows_inserted"?report.rows_inserted:counts[key]||0);
        }
        completed++;
      }
      await load();
      setNotice(
        "Impor selesai: "+completed+" batch. "+totals.sources+" sumber, "+totals.documents+" dokumen, "+
        totals.claims+" klaim, "+totals.quotes+" kutipan, "+totals.metrics+" metrik, dan "+
        totals.social_observations+" observasi publik. Semua dokumen dan klaim tetap draft/perlu ditinjau; belum digunakan sebagai fakta publik AI.",
        "ok"
      );
    } catch(error) {
      await load();
      setNotice(
        "Impor berhenti setelah "+completed+" dari "+(totalBatches||"—")+" batch. "+
        (error?.message||"Terjadi kesalahan saat impor.")+
        " Batch yang sudah selesai aman; jalankan ulang untuk melanjutkan tanpa menggandakan data.",
        "error"
      );
    } finally {
      button.disabled=false;
      button.textContent=originalLabel;
    }
  }

  function showEditor(row) {
    state.editing=row||null;
    $("kcEditorForm").reset();
    $("kcEditorTitle").textContent=row?"Edit draft pengetahuan":"Tambah pengetahuan";
    $("kcEditorSave").textContent=row?"Simpan perubahan draft":"Simpan sebagai draft";
    $("kcDocTitle").value=row?.title||"";
    $("kcDocType").value=row?.document_type||"historical_article";
    $("kcDocDomain").value=row?.primary_domain||"history";
    $("kcLanguage").value=row?.language||"id";
    $("kcSummary").value=row?.summary||"";
    $("kcContent").value=row?.curated_content||"";
    document.querySelectorAll(".kc-source-field").forEach((field)=>field.classList.toggle("hidden",!!row));
    ["kcSourceTitle","kcPublisher","kcSourceUrl"].forEach((id)=>$(id).required=!row);
    $("kcEditorBackdrop").classList.remove("hidden");
    $("kcDocTitle").focus();
  }
  function closeEditor() {
    $("kcEditorBackdrop").classList.add("hidden");
    state.editing=null;
  }
  function showReview(action,id) {
    state.reviewing={action,id};
    $("kcReviewTitle").textContent=ACTION_LABELS[action]||"Tinjau dokumen";
    $("kcReviewHint").textContent="Periksa sumber dan bukti terlebih dahulu. Tindakan ini dicatat dalam audit log.";
    $("kcReason").value="";
    $("kcReviewBackdrop").classList.remove("hidden");
    $("kcReason").focus();
  }
  function closeReview() {
    $("kcReviewBackdrop").classList.add("hidden");
    state.reviewing=null;
  }
  async function saveDocument(event) {
    event.preventDefault();
    if(state.saving)return;
    state.saving=true;
    $("kcEditorSave").disabled=true;
    try {
      const title=$("kcDocTitle").value.trim();
      const summary=$("kcSummary").value.trim();
      const curated_content=$("kcContent").value;
      const document_type=$("kcDocType").value;
      const primary_domain=$("kcDocDomain").value;
      const language=$("kcLanguage").value;
      if(!title||!summary)throw new Error("Judul dan ringkasan wajib diisi.");
      if(state.editing) {
        const body={title,summary,curated_content,document_type,primary_domain,language};
        await request("/api/v1/admin/knowledge/documents/"+encodeURIComponent(state.editing.document_id),{
          method:"PATCH",body:JSON.stringify(body)
        });
        setNotice("Draft berhasil diperbarui dan versi dokumen dinaikkan.","ok");
      } else {
        const sourceUrl=$("kcSourceUrl").value.trim();
        let parsed;
        try {parsed=new URL(sourceUrl);}catch{throw new Error("URL sumber tidak valid.");}
        if(parsed.protocol!=="https:")throw new Error("URL sumber harus menggunakan HTTPS.");
        const sourceId=makeId("KBS-");
        const documentId=makeId("KBD-");
        const topicId=makeId("KBT-");
        const topicSlug="topic-"+topicId.slice(4).toLowerCase();
        const rights=$("kcRights").value;
        const allowedUsage=rights==="metadata_only"?["metadata","internal_review"]:
          rights==="short_quote_allowed"?["metadata","summary","short_quote","internal_review"]:
          rights==="licensed_copy"?["metadata","summary","short_quote","internal_review"]:
          rights==="restricted"?["metadata","internal_review"]:["metadata","summary","internal_review"];
        const contentRights=rights==="short_quote_allowed"?"short_quotes_permitted":
          rights==="licensed_copy"?"licensed_copy":
          rights==="restricted"?"restricted":"metadata_and_summary_only";
        const now=new Date().toISOString();
        const source={
          source_id:sourceId,canonical_url:sourceUrl,title:$("kcSourceTitle").value.trim(),
          publisher:$("kcPublisher").value.trim(),source_type:$("kcSourceType").value,
          publisher_domain:parsed.hostname,author:null,language,
          published_at:null,event_date:null,discovered_at:now,last_checked_at:now,
          access_status:"public",rights_status:rights,allowed_usage:allowedUsage,
          content_fingerprint:null,notes:null,is_example:false
        };
        const document={
          document_id:documentId,title,document_type,primary_domain,language,
          topics:[topicSlug],summary,canonical_source_id:sourceId,source_ids:[sourceId],
          related_entities:[],published_at:null,event_date:null,collected_at:now,
          last_checked_at:now,next_check_at:null,content_rights:contentRights,
          version:1,notes:null,verification_status:"needs_review",
          publication_status:"draft",is_example:false,curated_content
        };
        const topic={
          topic_id:topicId,slug:topicSlug,label:DOMAIN_LABELS[primary_domain]||primary_domain,
          description:"Topik untuk dokumen Knowledge Base: "+title,domain:primary_domain,parent_slug:null,is_example:false
        };
        const result=await request("/api/v1/admin/knowledge/import",{
          method:"POST",body:JSON.stringify({sources:[source],topics:[topic],documents:[document]})
        });
        setNotice("Dokumen tersimpan sebagai draft. ID dokumen: "+(result.created_ids?.documents?.[0]||documentId)+".","ok");
      }
      closeEditor();
      state.offset=0;
      await load();
    } catch(error) {
      setNotice(error?.message||"Gagal menyimpan dokumen.","error");
    } finally {
      state.saving=false;
      $("kcEditorSave").disabled=false;
    }
  }
  async function saveReview(event) {
    event.preventDefault();
    if(!state.reviewing)return;
    const {action,id}=state.reviewing;
    const reviewer=$("kcReviewer").value.trim();
    const reason=$("kcReason").value.trim();
    if(!reviewer||!reason){setNotice("Nama reviewer dan alasan wajib diisi.","error");return;}
    $("kcReviewSave").disabled=true;
    try {
      await request("/api/v1/admin/knowledge/documents/"+encodeURIComponent(id)+"/review",{
        method:"POST",body:JSON.stringify({action,reviewer,reason})
      });
      closeReview();
      setNotice("Keputusan berhasil disimpan: "+(ACTION_LABELS[action]||action)+".","ok");
      await load();
    } catch(error) {
      setNotice(error?.message||"Keputusan review gagal disimpan.","error");
    } finally {$("kcReviewSave").disabled=false;}
  }

  $("kcAdd").addEventListener("click",()=>showEditor(null));
  $("kcGithubImport").addEventListener("click",importGithubResearch);
  $("kcRefresh").addEventListener("click",()=>load());
  $("kcPrev").addEventListener("click",()=>{state.offset=Math.max(0,state.offset-PAGE_SIZE);load();});
  $("kcNext").addEventListener("click",()=>{if(state.offset+PAGE_SIZE<state.total){state.offset+=PAGE_SIZE;load();}});
  $("kcStatus").addEventListener("change",()=>{state.status=$("kcStatus").value;state.offset=0;load();});
  $("kcDomain").addEventListener("change",()=>{state.domain=$("kcDomain").value;state.offset=0;load();});
  $("kcSearch").addEventListener("input",()=>{
    state.query=$("kcSearch").value.trim();
    state.offset=0;
    clearTimeout(state.timer);
    state.timer=setTimeout(load,300);
  });
  $("kcEditorForm").addEventListener("submit",saveDocument);
  $("kcEditorClose").addEventListener("click",closeEditor);
  $("kcEditorCancel").addEventListener("click",closeEditor);
  $("kcReviewForm").addEventListener("submit",saveReview);
  $("kcReviewClose").addEventListener("click",closeReview);
  $("kcReviewCancel").addEventListener("click",closeReview);
  $("kcEditorBackdrop").addEventListener("click",(event)=>{if(event.target===$("kcEditorBackdrop"))closeEditor();});
  $("kcReviewBackdrop").addEventListener("click",(event)=>{if(event.target===$("kcReviewBackdrop"))closeReview();});
  $("kcList").addEventListener("click",(event)=>{
    const button=event.target.closest("button[data-kc-action]");
    if(!button)return;
    const row=state.rows.find(item=>item.document_id===button.dataset.kcId);
    if(!row)return;
    const action=button.dataset.kcAction;
    if(action==="edit"){showEditor(row);return;}
    showReview(action,row.document_id);
  });
  document.addEventListener("keydown",(event)=>{
    if(event.key==="Escape"){closeEditor();closeReview();}
  });
  window.loadKnowledgeCenter=load;
})();