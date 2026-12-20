/* AnimaSipar date picker: the ISO date input remains the form's source of truth. */
(() => {
  'use strict';
  if (window.__ANIMASIPAR_DATE_PICKER__) return;
  window.__ANIMASIPAR_DATE_PICKER__ = true;
  const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const weekdays=['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
  const pad=n=>String(n).padStart(2,'0');
  const toISO=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const fromISO=value=>{const m=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?new Date(+m[1],+m[2]-1,+m[3]):null;};
  const dateLabel=d=>d?d.getDate()+' '+months[d.getMonth()]+' '+d.getFullYear():'Pilih tanggal';
  const style=document.createElement('style');
  style.textContent=[
    '.ani-date-control{position:relative;width:100%;min-width:0}',
    '.ani-date-native{position:absolute!important;inset:auto auto 0 0!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important;clip-path:inset(50%)!important}',
    '.ani-date-trigger{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:42px;padding:10px 13px;border:1px solid var(--line,#ded9d6);border-radius:10px;background:var(--panel,#fff);color:var(--ink,#241d1d);font:inherit;text-align:left;cursor:pointer;transition:border-color .16s,box-shadow .16s}',
    '.ani-date-trigger:hover,.ani-date-trigger[aria-expanded=true]{border-color:#4388db;box-shadow:0 0 0 3px #4388db18}',
    '.ani-date-trigger .ani-date-value{font-size:13px;font-weight:650}',
    '.ani-date-trigger .ani-date-icon{display:grid;place-items:center;width:25px;height:25px;border-radius:7px;background:#edf4fd;color:#2769bd;font-size:15px}',
    '.ani-date-popover{position:fixed;z-index:100050;width:min(340px,calc(100vw - 28px));max-height:calc(100dvh - 24px);overflow-y:auto;overscroll-behavior:contain;padding:14px;border:1px solid #e5e9ef;border-radius:13px;background:#fff;color:#252c36;box-shadow:0 16px 42px #182b421f;font-family:Inter,system-ui,sans-serif}',
    '.ani-date-popover[hidden]{display:none}',
    '.ani-date-head{display:grid;grid-template-columns:36px 1fr 36px;align-items:center;gap:6px;margin-bottom:11px}',
    '.ani-date-head strong{text-align:center;font-size:14px;font-weight:750}',
    '.ani-date-nav{display:grid;place-items:center;width:34px;height:34px;border:1px solid #e8edf3;border-radius:8px;background:#fff;color:#536173;font-size:19px;cursor:pointer}',
    '.ani-date-nav:hover{background:#edf4fd;color:#256abf;border-color:#d3e4f8}',
    '.ani-date-week,.ani-date-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}',
    '.ani-date-week{margin-bottom:5px}',
    '.ani-date-week span{text-align:center;color:#8b96a4;font-size:10px;font-weight:700;padding:4px 0}',
    '.ani-date-day{display:grid;place-items:center;aspect-ratio:1;border:0;border-radius:8px;background:transparent;color:#2d3745;font-size:12px;cursor:pointer}',
    '.ani-date-day:hover{background:#edf4fd;color:#246cc2}',
    '.ani-date-day.is-outside{color:#b7bec8}',
    '.ani-date-day.is-today{outline:1px solid #83afe4;outline-offset:-1px}',
    '.ani-date-day.is-selected{background:#2878d0;color:#fff;font-weight:800;box-shadow:0 3px 8px #2878d044}',
    '.ani-date-foot{display:flex;justify-content:space-between;gap:10px;margin-top:10px;padding-top:10px;border-top:1px solid #eef0f4}',
    '.ani-date-foot button{border:0;background:transparent;color:#2b72c7;font-size:11px;font-weight:700;cursor:pointer;padding:5px 2px}',
    '.ani-date-foot button:last-child{color:#7a8491}',
    '@media(max-width:480px){.ani-date-popover{width:min(320px,calc(100vw - 28px))}}'
  ].join('');
  document.head.appendChild(style);
  function enhance(input){
    if(!input||input.dataset.aniDateEnhanced==='1'||input.type!=='date')return;
    input.dataset.aniDateEnhanced='1';
    const doc=input.ownerDocument,wrap=doc.createElement('div');
    wrap.className='ani-date-control';
    input.parentNode.insertBefore(wrap,input);
    wrap.appendChild(input);
    input.classList.add('ani-date-native');
    const trigger=doc.createElement('button');
    trigger.type='button';trigger.className='ani-date-trigger';
    trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
    trigger.innerHTML='<span class="ani-date-value"></span><span class="ani-date-icon" aria-hidden="true">▦</span>';
    const valueLabel=trigger.querySelector('.ani-date-value');
    const pop=doc.createElement('div');pop.className='ani-date-popover';pop.hidden=true;pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Pilih tanggal');
    wrap.appendChild(trigger);
    const selected=()=>fromISO(input.value);
    let viewDate=selected()||new Date();
    viewDate=new Date(viewDate.getFullYear(),viewDate.getMonth(),1);
    let outsideHandler=null,repositionHandler=null;
    const close=()=>{
      if(pop.hidden)return;
      pop.hidden=true;
      trigger.setAttribute('aria-expanded','false');
      if(outsideHandler){doc.removeEventListener('pointerdown',outsideHandler,true);outsideHandler=null;}
      if(repositionHandler){
        const viewport=doc.defaultView.visualViewport;
        doc.defaultView.removeEventListener('resize',repositionHandler);
        doc.defaultView.removeEventListener('scroll',repositionHandler,true);
        if(viewport){viewport.removeEventListener('resize',repositionHandler);viewport.removeEventListener('scroll',repositionHandler);}
        repositionHandler=null;
      }
      if(pop.parentNode===doc.body)wrap.appendChild(pop);
    };
    const positionPopover=()=>{
      const win=doc.defaultView;
      const viewport=win.visualViewport;
      const viewLeft=viewport?viewport.offsetLeft:0;
      const viewTop=viewport?viewport.offsetTop:0;
      const viewWidth=viewport?viewport.width:win.innerWidth;
      const viewHeight=viewport?viewport.height:win.innerHeight;
      const rect=trigger.getBoundingClientRect();
      const gutter=10;
      const width=Math.max(0,Math.min(340,viewWidth-gutter*2));
      const maxHeight=Math.max(120,viewHeight-gutter*2);
      pop.style.position='fixed';
      pop.style.boxSizing='border-box';
      pop.style.width=width+'px';
      pop.style.maxHeight=maxHeight+'px';
      pop.style.overflowY='auto';
      pop.style.overscrollBehavior='contain';
      const height=Math.min(pop.scrollHeight||360,maxHeight);
      const below=viewTop+viewHeight-rect.bottom;
      const above=rect.top-viewTop;
      const placeAbove=below<height+8&&above>below;
      const top=placeAbove
        ? Math.max(viewTop+gutter,rect.top-height-8)
        : Math.min(rect.bottom+8,viewTop+viewHeight-height-gutter);
      const left=Math.max(viewLeft+gutter,Math.min(rect.left,viewLeft+viewWidth-width-gutter));
      pop.style.top=top+'px';
      pop.style.left=left+'px';
    };
    const updateLabel=()=>{const d=selected();valueLabel.textContent=dateLabel(d);trigger.setAttribute('aria-label',d?'Tanggal '+dateLabel(d):'Pilih tanggal');};
    const setValue=d=>{input.value=toISO(d);input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));updateLabel();close();};
    function render(){
      pop.innerHTML='';
      const head=doc.createElement('div');head.className='ani-date-head';
      const prev=doc.createElement('button');prev.type='button';prev.className='ani-date-nav';prev.textContent='‹';prev.setAttribute('aria-label','Bulan sebelumnya');
      const title=doc.createElement('strong');title.textContent=months[viewDate.getMonth()]+' '+viewDate.getFullYear();
      const next=doc.createElement('button');next.type='button';next.className='ani-date-nav';next.textContent='›';next.setAttribute('aria-label','Bulan berikutnya');
      prev.addEventListener('click',()=>{viewDate=new Date(viewDate.getFullYear(),viewDate.getMonth()-1,1);render();});
      next.addEventListener('click',()=>{viewDate=new Date(viewDate.getFullYear(),viewDate.getMonth()+1,1);render();});
      head.append(prev,title,next);pop.appendChild(head);
      const week=doc.createElement('div');week.className='ani-date-week';
      weekdays.forEach(w=>{const span=doc.createElement('span');span.textContent=w;week.appendChild(span);});
      pop.appendChild(week);
      const grid=doc.createElement('div');grid.className='ani-date-grid';
      const first=new Date(viewDate.getFullYear(),viewDate.getMonth(),1),offset=(first.getDay()+6)%7;
      const active=selected(),today=new Date();
      for(let i=0;i<42;i++){
        const day=new Date(viewDate.getFullYear(),viewDate.getMonth(),i-offset+1);
        const button=doc.createElement('button');button.type='button';button.className='ani-date-day';button.textContent=String(day.getDate());
        if(day.getMonth()!==viewDate.getMonth())button.classList.add('is-outside');
        if(toISO(day)===toISO(today))button.classList.add('is-today');
        if(active&&toISO(day)===toISO(active))button.classList.add('is-selected');
        button.setAttribute('aria-label',dateLabel(day));
        if(active&&toISO(day)===toISO(active))button.setAttribute('aria-pressed','true');
        button.addEventListener('click',()=>setValue(day));grid.appendChild(button);
      }
      pop.appendChild(grid);
      const foot=doc.createElement('div');foot.className='ani-date-foot';
      const todayButton=doc.createElement('button');todayButton.type='button';todayButton.textContent='Hari ini';todayButton.addEventListener('click',()=>setValue(new Date()));
      const clearButton=doc.createElement('button');clearButton.type='button';clearButton.textContent='Hapus tanggal';
      clearButton.addEventListener('click',()=>{input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));updateLabel();close();});
      foot.append(todayButton,clearButton);pop.appendChild(foot);
    }
    trigger.addEventListener('click',()=>{
      if(!pop.hidden){close();return;}
      const d=selected()||new Date();viewDate=new Date(d.getFullYear(),d.getMonth(),1);render();
      doc.body.appendChild(pop);
      pop.hidden=false;
      trigger.setAttribute('aria-expanded','true');
      positionPopover();
      outsideHandler=event=>{if(!wrap.contains(event.target)&&!pop.contains(event.target))close();};
      repositionHandler=()=>{if(!pop.hidden)positionPopover();};
      doc.addEventListener('pointerdown',outsideHandler,true);
      doc.defaultView.addEventListener('resize',repositionHandler);
      doc.defaultView.addEventListener('scroll',repositionHandler,true);
      const viewport=doc.defaultView.visualViewport;
      if(viewport){viewport.addEventListener('resize',repositionHandler);viewport.addEventListener('scroll',repositionHandler);}
    });
    input.addEventListener('change',updateLabel);input.addEventListener('input',updateLabel);
    doc.addEventListener('keydown',event=>{if(event.key==='Escape'&&!pop.hidden){close();trigger.focus();}});
    updateLabel();
  }
  function scan(root=document){
    root.querySelectorAll?.('input[type="date"]').forEach(enhance);
    if(root.matches?.('input[type="date"]'))enhance(root);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>scan(),{once:true});else scan();
  const observer=new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1)scan(node);});
  observer.observe(document.documentElement,{childList:true,subtree:true});
})();
