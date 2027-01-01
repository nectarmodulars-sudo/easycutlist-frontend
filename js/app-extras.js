// ══ RESULT CLIENT NAME (customer name box in results) ══
let _resultClientName = '';

// Unit display helpers (dimensions stored in mm; convert for display only).
function _xu(){ return (window.UNITS?UNITS.get():'mm'); }
function _xd(mm){ return (window.UNITS?UNITS.fromMMNum(mm):Math.round(mm)); }
function _xsuf(){ return ({mm:'mm',cm:'cm',m:'m',in:'in',generic:''})[_xu()]||''; }

function onResultClientInput(val){
  _resultClientName = val.trim();
  const dropdown = document.getElementById('result-client-dropdown');
  if(!dropdown) return;
  if(!val.trim() || !clients.length){ dropdown.style.display='none'; return; }
  const q = val.toLowerCase();
  const matches = clients.filter(c =>
    c.name.toLowerCase().includes(q) || (c.biz||'').toLowerCase().includes(q)
  ).slice(0, 6);
  if(!matches.length){ dropdown.style.display='none'; return; }
  // Position dropdown under the input
  const inputEl = document.getElementById('result-client-name');
  const rect = inputEl ? inputEl.getBoundingClientRect() : null;
  if(rect){
    dropdown.style.position = 'fixed';
    dropdown.style.left = rect.left + 'px';
    dropdown.style.top  = (rect.bottom + 4) + 'px';
    dropdown.style.width = Math.max(260, rect.width) + 'px';
  }
  dropdown.style.display = 'block';
  dropdown.innerHTML = matches.map(c => `
    <div onclick="selectResultClient('${esc(c.name)}')"
      style="padding:8px 12px;cursor:pointer;font-size:12px;border-bottom:1px solid var(--sl-border);display:flex;align-items:center;gap:8px"
      onmouseover="this.style.background='var(--sl-bg2)'" onmouseout="this.style.background=''">
      <div style="width:28px;height:28px;border-radius:50%;background:var(--sl-blue);color:#fff;display:grid;place-items:center;font-weight:900;font-size:11px;flex-shrink:0">${c.name.charAt(0).toUpperCase()}</div>
      <div>
        <div style="font-weight:700;color:var(--sl-text)">${esc(c.name)}</div>
        ${c.biz?`<div style="font-size:10px;color:var(--sl-text3)">${esc(c.biz)}</div>`:''}
      </div>
    </div>`).join('');
}

function selectResultClient(name){
  _resultClientName = name;
  const input = document.getElementById('result-client-name');
  if(input) input.value = name;
  const dropdown = document.getElementById('result-client-dropdown');
  if(dropdown) dropdown.style.display = 'none';
}

// Close dropdown when clicking outside
document.addEventListener('click', e => {
  const dropdown = document.getElementById('result-client-dropdown');
  const input    = document.getElementById('result-client-name');
  if(dropdown && input && !dropdown.contains(e.target) && e.target !== input){
    dropdown.style.display = 'none';
  }
});

// ══ EXPORT ORDER (laminate purchase order) ══
function openExportOrder(){
  if(!_lastSheets.length){ alert('Run optimizer first'); return; }
  document.getElementById('export-order-modal').style.display = 'flex';
  // Pre-fill customer from result-client-name box
  const clientEl = document.getElementById('result-client-name');
  const eoClient = document.getElementById('eo-client');
  if(eoClient && clientEl) eoClient.value = clientEl.value || _resultClientName || '';
  // Pre-fill company from profile
  const eoBiz = document.getElementById('eo-biz');
  if(eoBiz) eoBiz.value = profile.biz || '';
  renderOrderPreview();
}

/* Edge band per material, split by band thickness (13 Dec).
   A panel with edge band set (L R T B) counts only its banded edges, each under its own
   thickness: L and R run along the panel's H, T and B along its W. A panel with no band set
   counts all 4 edges, as before, under '' (thickness not set).
   Returns { material: { mm: total, thk: { '0.8': mm, '2': mm, '': mm } } }. */
function ebSplit(sheets){
  const out = {};
  for(const s of sheets){
    const mat = s.material;
    if(!out[mat]) out[mat] = { mm:0, thk:{} };
    const o = out[mat], rows = (typeof panelRows!=='undefined' ? panelRows : []).filter(pr => pr.material === mat);
    const add = (k, mm) => { if(mm > 0){ o.thk[k] = (o.thk[k]||0) + mm; o.mm += mm; } };
    for(const p of s.placed){
      const m = rows[p.piece.colorIdx] || null, b = m && m.band;
      if(b && (+b.l || +b.r || +b.t || +b.b)){
        const W = +m.l || p.pw, H = +m.w || p.ph;            // entered sizes (l = width, w = height)
        [['l',H],['r',H],['t',W],['b',W]].forEach(([e,len]) => { const t = +b[e] || 0; if(t > 0) add(String(t), len); });
      } else add('', 2*(p.pw + p.ph));
    }
  }
  return out;
}
function ebThkKeys(o){ return Object.keys(o.thk).sort((a,b) => (a===''?1e9:+a) - (b===''?1e9:+b)); }
function calcEdgeBanding(sheets){
  // Returns [{material, metres, orderMetres}] — +10% for wastage; one row per band thickness when set
  const rows = [];
  Object.entries(ebSplit(sheets)).forEach(([mat,o]) => {
    const ks = ebThkKeys(o);
    ks.forEach(k => {
      const mm = o.thk[k];
      rows.push({
        material:    k === '' ? (ks.length > 1 ? mat + ' · thickness not set' : mat) : mat + ' · ' + k + ' mm',
        metres:      +(mm/1000).toFixed(2),
        orderMetres: +(mm/1000*1.10).toFixed(2), // +10% wastage
      });
    });
  });
  return rows;
}

// ══ LABEL EXPORT ══
function openLabelExport(){
  if(!_lastSheets||!_lastSheets.length){alert('Run the optimizer first.');return;}
  // Populate material filter
  const sel=document.getElementById('lbl-matfilter');
  const mats=[...new Set(_lastSheets.map(s=>s.material))];
  sel.innerHTML='<option value="all">All materials</option>'+mats.map(m=>`<option value="${esc(m)}">${esc(m)}</option>`).join('');
  // Pre-fill customer name from result box or profile
  const custEl=document.getElementById('lbl-customer-name');
  if(custEl) custEl.value = _resultClientName || profile.biz || '';
  // Font size slider live update
  const slider=document.getElementById('lbl-fontsize');
  const valEl=document.getElementById('lbl-fontsize-val');
  slider.oninput=()=>valEl.textContent=slider.value+'px';
  // Sticker text size sliders — live value display
  ['panel-srno-font','panel-remark-font','panel-dim-font','panel-badge-font'].forEach(id=>{
    const s=document.getElementById(id), v=document.getElementById(id+'-val');
    if(s&&v){ v.textContent=s.value+'px'; s.oninput=()=>v.textContent=s.value+'px'; }
  });
  // Company name + layout (remembered)
  const coEl=document.getElementById('lbl-company-name');
  if(coEl && !coEl.value){ let v=''; try{ v=localStorage.getItem('ecl_lbl_company')||''; }catch(e){} coEl.value = v || profile.biz || ''; }
  const lay=document.getElementById('lbl-layout');
  if(lay){ try{ lay.value = localStorage.getItem('ecl_lbl_layout')==='detailed' ? 'detailed' : 'compact'; }catch(e){} }
  // Auto-fit checkbox (remembered)
  const af=document.getElementById('lbl-autofit');
  if(af){ try{ af.checked = localStorage.getItem('ecl_lbl_autofit')==='1'; }catch(e){} _lblAutofitToggle(); }
  // QR to locate the part in the 3D: only for panels exported from the Cutlist Builder
  const qr=document.getElementById('lbl-qr');
  if(qr){ const n=panelRows.filter(r=>r.loc).length; let off=false; try{ off=localStorage.getItem('ecl_lbl_qr')==='0'; }catch(e){}
    qr.disabled=!n; qr.checked=!!n&&!off; const h=document.getElementById('lbl-qr-note'); if(h) h.textContent=n?'Carpenter scans it: the 3D opens with this part in blue. Best on 24L or bigger.':'Needs Cutlist Builder: use Export Optimizer there, then optimize.'; }
  // Drill mark: which face to drill and the panel's machine file (Cutlist Builder with Drilling on)
  const dm=document.getElementById('lbl-drill');
  if(dm){ const n=panelRows.some(r=>r.drill); dm.closest('label').style.display=n?'flex':'none'; let off=false; try{ off=localStorage.getItem('ecl_lbl_drill')==='0'; }catch(e){} dm.checked=n&&!off; }
  document.getElementById('label-modal').style.display='flex';
}
// Auto-fit ON → font sliders disabled (text shrinks itself). OFF → sliders active.
function _lblAutofitToggle(){
  const on=!!document.getElementById('lbl-autofit')?.checked;
  try{ localStorage.setItem('ecl_lbl_autofit', on?'1':'0'); }catch(e){}
  document.querySelectorAll('#label-modal .lbl-font-ctl').forEach(r=>{
    r.style.opacity = on ? '.45' : '';
    r.title = on ? 'Turn off Auto-fit to adjust manually' : '';
    r.querySelectorAll('input').forEach(i=>i.disabled=on);
  });
}
function closeLabelExport(){document.getElementById('label-modal').style.display='none';}
// Detailed layout needs a big sticker: move off the small sheets (12L and up hold it all).
function _lblLayoutChange(){
  const lay=document.getElementById('lbl-layout')?.value||'compact';
  try{ localStorage.setItem('ecl_lbl_layout', lay); }catch(e){}
  const fmt=document.getElementById('lbl-format');
  if(lay==='detailed' && fmt && ['08LA','21L','24L','30L','48L'].includes(fmt.value)) fmt.value='08L';
}

// ══ NovaJet MPL label sheet geometry (official TechNova spec, A4 210×297mm) ══
// top/side = margin to first label edge; vPitch/hPitch = label + gap (centre-to-centre pitch)
const NOVAJET_FORMATS = {
  '06L':  { name:'06L',  w:99,   h:93,   top:4.0,  side:4.0,  vPitch:97.0, hPitch:103.0, across:2, down:3  },
  '08L':  { name:'08L',  w:100,  h:72,   top:4.5,  side:3.5,  vPitch:72.0, hPitch:103.0, across:2, down:4  },
  '08LA': { name:'08LA', w:90,   h:55,   top:16.0, side:7.0,  vPitch:70.0, hPitch:106.0, across:2, down:4  },
  '12L':  { name:'12L',  w:100,  h:44,   top:9.0,  side:4.0,  vPitch:47.0, hPitch:102.0, across:2, down:6  },
  '21L':  { name:'21L',  w:63.5, h:38,   top:15.5, side:7.0,  vPitch:38.0, hPitch:66.0,  across:3, down:7  },
  '24L':  { name:'24L',  w:64,   h:34,   top:12.5, side:6.0,  vPitch:34.0, hPitch:67.0,  across:3, down:8  },
  '30L':  { name:'30L',  w:67,   h:27.5, top:4.0,  side:4.0,  vPitch:29.0, hPitch:68.0,  across:3, down:10 },
  '48L':  { name:'48L',  w:48,   h:24,   top:5.0,  side:4.5,  vPitch:24.0, hPitch:51.0,  across:4, down:12 }
};

async function doExportLabels(){
  const showQR   = !!document.getElementById('lbl-qr')?.checked && !document.getElementById('lbl-qr')?.disabled && !!window.ECLLocate && typeof qrcode==='function';
  const dmEl = document.getElementById('lbl-drill'), showDrill = !!dmEl && dmEl.checked && panelRows.some(r=>r.drill);
  if(dmEl && panelRows.some(r=>r.drill)){ try{ localStorage.setItem('ecl_lbl_drill', dmEl.checked?'1':'0'); }catch(e){} }
  try{ const q=document.getElementById('lbl-qr'); if(q&&!q.disabled) localStorage.setItem('ecl_lbl_qr', q.checked?'1':'0'); }catch(e){}
  const fmtKey   = document.getElementById('lbl-format')?.value || '08LA';
  const F        = NOVAJET_FORMATS[fmtKey] || NOVAJET_FORMATS['08LA'];
  const perPage  = F.across * F.down;
  const offX     = parseFloat(document.getElementById('lbl-offx')?.value) || 0;
  const offY     = parseFloat(document.getElementById('lbl-offy')?.value) || 0;
  const guides   = document.getElementById('lbl-guides')?.checked;
  const autofit  = !!document.getElementById('lbl-autofit')?.checked || showQR;      // with a QR the text has less room: it shrinks only if it does not fit
  const fs       = +document.getElementById('lbl-fontsize').value;
  // Per-field sizes (fall back to sensible ratios of the base font)
  const gv = (id, def) => { const el = document.getElementById(id); const v = el ? +el.value : NaN; return isNaN(v) ? def : v; };
  const fsSr     = gv('panel-srno-font',   Math.round(fs*1.8));
  const fsRemark = gv('panel-remark-font', Math.round(fs*1.1));
  const fsDim    = gv('panel-dim-font',    Math.round(fs*1.5));
  const fsMat    = gv('panel-badge-font',  Math.round(fs*1.1));
  const showSrNo    = document.getElementById('lbl-srno').checked;
  const showComponent = document.getElementById('lbl-component')?.checked !== false;
  const showSize    = document.getElementById('lbl-size').checked;
  const showRemark  = document.getElementById('lbl-remark').checked;
  const showMat     = document.getElementById('lbl-material').checked;
  const showSheet   = document.getElementById('lbl-sheet').checked;
  const showCust    = document.getElementById('lbl-customer').checked;
  const matFilter   = document.getElementById('lbl-matfilter').value;
  const customer = (document.getElementById('lbl-customer-name')?.value.trim()) || _resultClientName || '';
  const detailed    = (document.getElementById('lbl-layout')?.value||'compact')==='detailed';
  const showCompany = document.getElementById('lbl-company')?.checked !== false;
  const showRoom    = document.getElementById('lbl-room')?.checked !== false;
  const showItem    = document.getElementById('lbl-item')?.checked !== false;
  const showUnit    = !!document.getElementById('lbl-unit')?.checked;
  const company  = (document.getElementById('lbl-company-name')?.value.trim()) || '';
  try{ if(company) localStorage.setItem('ecl_lbl_company', company); }catch(e){}

  // Build a global panel counter for Sr.No
  let globalIdx = 0;
  const stickers=[];

  _lastSheets.forEach(sheet=>{
    if(matFilter!=='all'&&sheet.material!==matFilter)return;
    const matSheets=_lastSheets.filter(s=>s.material===sheet.material);
    const matSheetIdx=matSheets.indexOf(sheet)+1;

    sheet.placed.forEach(p=>{
      globalIdx++;
      // colorIdx is assigned sequentially per unique panel row in the material group
      // Use it directly to find the panel row within this material
      const matPanels = panelRows.filter(pr => pr.material === sheet.material);
      const panelMatch = matPanels[p.piece.colorIdx] || null;
      // Global Sr.No = index in full panelRows array
      const globalPanelIdx = panelMatch ? panelRows.indexOf(panelMatch) : -1;
      const baseSr = globalPanelIdx >= 0 ? globalPanelIdx + 1 : p.piece.colorIdx + 1;
      // Qty > 1 → every piece numbered: 8-1, 8-2, 8-3 …
      const multi = (panelMatch && +panelMatch.qty > 1) || p.piece.instance > 1;
      const srDisplay = multi ? `${baseSr}-${p.piece.instance||1}` : `${baseSr}`;

      // Show original W×H from panel input, converted to the selected unit.
      const dispW = _xd(panelMatch ? panelMatch.l : p.pw);
      const dispH = _xd(panelMatch ? panelMatch.w : p.ph);
      const remark = panelMatch ? (panelMatch.remark || panelMatch.label || '') : (p.piece.label || '');
      const component = panelMatch ? (panelMatch.component || '') : '';

      stickers.push({
        srNo:     srDisplay,
        component,
        size:     `${dispW} × ${dispH}`,
        remark,
        material: sheet.material,
        sheet:    `Sheet ${matSheetIdx} of ${matSheets.length}`,
        customer,
        room:     panelMatch ? (panelMatch.room || '') : '',
        item:     panelMatch ? (panelMatch.item || '') : '',
        unit:     panelMatch ? (panelMatch.unit || '') : '',
        loc:      panelMatch && panelMatch.loc ? panelMatch.loc : '',
        drill:    showDrill && panelMatch && panelMatch.drill ? panelMatch.drill.find(d=>d.p.indexOf(p.piece.instance||1)>=0) || null : null,
        piece:    p.piece.instance || 1,
      });
    });
  });

  if(!stickers.length){alert('No panels to export.');return;}

  // the window opens now (a browser blocks it after waiting); the items the QRs point to must be on the server first
  const win=window.open('','_blank');
  if(!win){alert('Allow pop-ups for this site to print the stickers.');return;}
  if(showQR){
    win.document.write('<p style="font:15px Arial;padding:24px">Preparing QR codes…</p>');
    const bad = await ECLLocate.flush([...new Set(stickers.filter(s=>s.loc).map(s=>s.loc.split('.')[0]))]);
    if(Object.keys(bad).length){
      stickers.forEach(s=>{ if(s.loc && bad[s.loc.split('.')[0]]) s.loc=''; });
      alert('These stickers print without a QR: the 3D could not be saved ('+Object.values(bad)[0]+'). Check the internet and try again to get the QR.');
    }
    win.document.open();
  }

  // Sort: material alphabetically, then Sr.No numerically
  stickers.sort((a,b)=>{
    if(a.material < b.material) return -1;
    if(a.material > b.material) return 1;
    // Parse Sr.No: "42-2" → base=42, inst=2; "42" → base=42, inst=0
    const parse = s => { const p=s.split('-'); return [+p[0]||0, +p[1]||0]; };
    const [ab,ai] = parse(a.srNo);
    const [bb,bi] = parse(b.srNo);
    return ab!==bb ? ab-bb : ai-bi;
  });
  closeLabelExport();

  // Sliders set the exact px size — no auto-scaling, so what you set is what prints.
  // (Text is clipped by the label box if too large; reduce sliders or uncheck fields.)
  const f = n => Math.max(4, +(+n).toFixed(1));
  const padMm = F.h >= 44 ? 3 : (F.h >= 30 ? 2 : 1.2);

  // QR beside the text: as big as the sticker allows (15 mm is the least a phone reads well)
  const qrMm = Math.max(15, Math.min(F.h - 2*padMm - (F.h>=34?4:0), F.h>=60 ? 26 : F.h>=40 ? 22 : 19));
  const withQR = (s, inner, centre) => {
    if(!showQR || !s.loc) return inner;
    const u = ECLLocate.url(s.loc, s.piece);
    return `<div style="display:flex;gap:1.5mm;height:100%;align-items:stretch"><div data-col="1" style="flex:1;min-width:0;display:flex;flex-direction:column;overflow:hidden;${centre?'justify-content:center;':''}">${inner}</div>` +
      `<div style="flex:none;width:${qrMm}mm;display:flex;flex-direction:column;justify-content:center"><a href="${esc(u)}" target="_blank">${ECLLocate.svg(u, qrMm)}</a>${F.h>=34?'<div style="font:700 2.2mm Arial;color:#000;text-align:center;margin-top:0.6mm;white-space:nowrap">Scan to locate</div>':''}</div></div>`;
  };

  // drill mark: black box = the face to drill, beside it the panel's machine file
  const drillLine = s => s.drill ? `<div data-pri="2" style="display:flex;align-items:center;gap:1.2mm;margin-top:0.8mm;white-space:nowrap;overflow:hidden"><span style="font-size:${f(fsRemark*0.85)}px;font-weight:900;background:#000;color:#fff;padding:0.3mm 1.4mm;border-radius:0.8mm;-webkit-print-color-adjust:exact;print-color-adjust:exact">DRILL ${s.drill.f==='AB'?'A + B':'A'}</span><span style="font-size:${f(fsRemark*0.85)}px;font-weight:700;color:#000">CNC ${esc(s.drill.c)}</span></div>` : '';

  let pages='';
  for(let i=0;i<stickers.length;i+=perPage){
    const batch=stickers.slice(i,i+perPage);

    const cells = batch.map((s, idx) => {
      const col = idx % F.across;
      const row = Math.floor(idx / F.across);
      const x = (F.side + col * F.hPitch + offX).toFixed(2);
      const y = (F.top  + row * F.vPitch + offY).toFixed(2);
      const box = `position:absolute;left:${x}mm;top:${y}mm;width:${F.w}mm;height:${F.h}mm;` +
                  `box-sizing:border-box;padding:${padMm}mm;overflow:hidden;` +
                  `display:flex;flex-direction:column;` +
                  // Tall labels (06L/08L) otherwise leave a big empty middle — centre the block.
                  (F.h >= 60 ? 'justify-content:center;' : '') +
                  (guides ? 'outline:0.2mm dashed #bbb;' : '');
      if(!s) return `<div style="${box}"></div>`;

      if(detailed){
        // Detailed (customer) layout. data-pri = order Auto-fit hides lines in when shrinking is not enough (highest first).
        const one = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
        let h='';
        if(showCompany&&company) h+=`<div data-pri="6" style="font-size:${f(fs)}px;font-weight:700;color:#000;letter-spacing:.02em;${one}padding-bottom:0.8mm;margin-bottom:1mm;border-bottom:0.25mm solid #999">${esc(company.toUpperCase())} — PANEL LABEL</div>`;
        if(showSrNo||showMat){
          h+=`<div style="display:flex;justify-content:space-between;align-items:center;gap:2mm">`;
          h+= showSrNo&&s.srNo ? `<div style="font-size:${f(fsSr)}px;font-weight:900;color:#000;line-height:1.1;white-space:nowrap">#${esc(s.srNo)}</div>` : `<div></div>`;
          h+= showMat ? `<div style="font-size:${f(fsMat)}px;font-weight:700;color:#000;background:#eee;border-radius:3mm;padding:0.3mm 2mm;max-width:55%;${one}">${esc(s.material)}</div>` : '';
          h+=`</div>`;
        }
        const ri=[showRoom&&s.room, showItem&&s.item].filter(Boolean).join(' — ');
        // big stickers: room — item may wrap to 2 lines; small ones stay on 1 line with …
        const riWrap = F.h >= 60 ? 'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;' : one;
        if(ri) h+=`<div data-pri="3" ${F.h>=60?'data-clamp="1" ':''}style="font-size:${f(fs*1.05)}px;font-weight:800;color:#000;text-transform:uppercase;line-height:1.2;margin-top:0.6mm;${riWrap}">${esc(ri)}</div>`;
        if(showUnit&&s.unit) h+=`<div data-pri="7" style="font-size:${f(fs*0.85)}px;color:#444;line-height:1.2;${one}">Unit: ${esc(s.unit)}</div>`;
        if(showSize) h+=`<div style="font-size:${f(fsDim)}px;font-weight:700;color:#000;line-height:1.2;margin-top:0.8mm">${esc(s.size)} <span style="font-size:${f(fsDim*0.7)}px;font-weight:600">${_xsuf()}</span></div>`;
        if(showComponent&&s.component) h+=`<div data-pri="1" style="font-size:${f(fsRemark)}px;color:#000;line-height:1.25;${one}">${esc(s.component)}</div>`;
        h+=drillLine(s);
        if(showRemark&&s.remark) h+=`<div data-pri="5" style="font-size:${f(fsRemark*0.85)}px;color:#333;line-height:1.25;${one}">${esc(s.remark)}</div>`;
        const fl = showCust&&customer ? `Project: ${esc(customer)}` : '', fr = showSheet ? esc(s.sheet) : '';
        if(fl||fr) h+=`<div data-pri="4" style="margin-top:auto;padding-top:0.8mm;border-top:0.2mm solid #bbb;display:flex;justify-content:space-between;gap:2mm;font-size:${f(fs*0.85)}px;color:#000;line-height:1.15;white-space:nowrap"><span style="overflow:hidden;text-overflow:ellipsis">${fl}</span><span>${fr}</span></div>`;
        const dbox = box.replace('justify-content:center;','');
        return `<div class="lbl" style="${dbox}">${withQR(s,h,false)}</div>`;
      }

      let html='';
      // Row 1: Sr.No (large, left) + Material (right)
      html+=`<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:2mm">`;
      html+= showSrNo&&s.srNo ? `<div style="font-size:${f(fsSr)}px;font-weight:900;color:#000;font-family:Arial;line-height:1.1;white-space:nowrap">#${esc(s.srNo)}</div>` : `<div></div>`;
      html+= showMat ? `<div style="font-size:${f(fsMat)}px;font-weight:900;color:#000;font-family:Arial;text-align:right;max-width:55%;line-height:1.1;word-break:break-word">${esc(s.material)}</div>` : '';
      html+=`</div>`;

      // Row 2: Size (W × H)
      if(showSize) html+=`<div style="font-size:${f(fsDim)}px;font-weight:700;color:#000;font-family:monospace;line-height:1.2;margin-top:1mm">${esc(s.size)} <span style="font-size:${f(fsDim*0.6)}px;font-weight:400;color:#444">${_xsuf()}</span></div>`;

      // Row 2b: Component
      if(showComponent&&s.component) html+=`<div style="font-size:${f(fsRemark)}px;font-weight:900;color:#000;line-height:1.2;margin-top:0.8mm;overflow:hidden">${esc(s.component)}</div>`;

      html+=drillLine(s);

      // Row 3: Remark
      if(showRemark&&s.remark) html+=`<div style="font-size:${f(fsRemark)}px;font-weight:700;color:#000;line-height:1.2;margin-top:0.8mm;overflow:hidden">${esc(s.remark)}</div>`;

      // Bottom: Sheet + Customer
      if(showSheet || (showCust&&customer)){
        html+=`<div style="${F.h>=60?'margin-top:2mm;':'margin-top:auto;'}padding-top:0.8mm;border-top:0.2mm solid #999;display:flex;justify-content:space-between;align-items:flex-end;gap:2mm">`;
        html+= showSheet ? `<div style="font-size:${f(fs*0.9)}px;color:#000;font-weight:700;line-height:1.1">${esc(s.sheet)}</div>` : `<div></div>`;
        html+= showCust&&customer ? `<div style="font-size:${f(fs*0.9)}px;color:#000;font-weight:700;text-align:right;line-height:1.1;overflow:hidden">${esc(customer)}</div>` : '';
        html+=`</div>`;
      }

      return `<div class="lbl" style="${box}">${withQR(s,html,F.h>=60)}</div>`;
    }).join('');

    pages+=`<div class="sheet" style="position:relative;width:210mm;height:297mm;page-break-after:always;overflow:hidden">${cells}</div>`;
  }

  win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8">
  <title>Panel Labels — ${F.name} — EasyCutList</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:Arial,sans-serif;background:#e9e9e9}
    .sheet{background:#fff;margin:0 auto 10mm;box-shadow:0 0 6px rgba(0,0,0,.2)}
    @media print{
      @page{size:A4 portrait;margin:0}
      html,body{margin:0!important;padding:0!important;background:#fff}
      .sheet{margin:0!important;box-shadow:none!important}
      .no-print{display:none!important}
    }
    .no-print{display:flex;gap:10px;padding:12px 16px;background:#f5f5f5;border-bottom:1px solid #ddd;align-items:center;flex-wrap:wrap}
  </style></head><body>
  <div class="no-print">
    <strong style="font-size:14px">Panel Labels — ${stickers.length} stickers · NovaJet ${F.name} (${F.w}×${F.h}mm)</strong>
    <button onclick="window.print()" style="background:#007A5A;color:#fff;border:none;border-radius:4px;padding:7px 18px;font-weight:700;cursor:pointer;font-size:13px">🖨 Print</button>
    <span style="font-size:11px;color:#c00;font-weight:700">Important: set Margins = None and Scale = 100% (turn OFF "Fit to page"), uncheck Headers &amp; Footers.</span>
    <span style="font-size:11px;color:#666">Tip: print on plain paper first and hold it against a label sheet to check alignment.</span>
  </div>
  ${pages}${autofit?`
  <script>
  (function(){
    // Auto-fit: shrink every font in a sticker until nothing overflows (min 35% of slider size).
    // Measured by where the lines stand, not by scrollHeight: Arial Black (the big number) is taller than its line
    // and always looked "too big", so every sticker shrank to the minimum (23 Dec). The QR is not text: left out.
    function over(b){
      var c=b.querySelector('[data-col]')||b, cs=getComputedStyle(c), r=c.getBoundingClientRect();
      var room=r.height-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom), top=1e9, bot=-1e9, k=c.children;
      for(var i=0;i<k.length;i++){ k[i].style.flexShrink='0'; var q=k[i].getBoundingClientRect(); if(!q.height) continue; top=Math.min(top,q.top); bot=Math.max(bot,q.bottom); }
      if(bot-top>room+1) return true;
      var els=c.querySelectorAll('*');
      for(i=0;i<els.length;i++){var e=els[i]; if(e.dataset.clamp) continue;
        if(e.clientWidth && e.scrollWidth>e.clientWidth+1 && getComputedStyle(e).textOverflow!=='ellipsis') return true;}
      return false;
    }
    function shrink(b,els,min){
      els.forEach(function(e){ e.style.fontSize=e.dataset.fs+'px'; });
      for(var k=1; k>=min && over(b); k-=0.05){
        els.forEach(function(e){ e.style.fontSize=(e.dataset.fs*k).toFixed(2)+'px'; });
      }
    }
    function fit(){
      document.querySelectorAll('.lbl').forEach(function(b){
        var els=[].slice.call(b.querySelectorAll('[style*="font-size"]'));
        els.forEach(function(e){ if(!e.dataset.fs) e.dataset.fs=parseFloat(e.style.fontSize);
          if(e.dataset.pri){ if(e.dataset.disp==null) e.dataset.disp=e.style.display||''; e.style.display=e.dataset.disp; } });
        // Detailed stickers: keep text readable (≥70%) and hide the least important lines instead.
        var drop=[].slice.call(b.querySelectorAll('[data-pri]')).sort(function(x,y){ return y.dataset.pri-x.dataset.pri; });
        if(drop.length){
          shrink(b,els,0.7);
          while(over(b) && drop.length){ drop.shift().style.display='none'; shrink(b,els,0.7); }
          if(over(b)) shrink(b,els,0.35);
        } else shrink(b,els,0.35);
      });
    }
    if(document.fonts&&document.fonts.ready) document.fonts.ready.then(fit); else fit();
    window.addEventListener('load',fit);
    window.addEventListener('beforeprint',fit);
  })();
  </script>`:''}</body></html>`);
  win.document.close();
}

// ══ INNER LAMINATE ══
if(!window._innerLam) window._innerLam={};

function setInnerLam(mat, side, checked){
  // side: 0=none, 1=one side, 2=two sides (radio — mutually exclusive)
  window._innerLam[mat] = +side;
  updateInnerLamTotal();
}

function updateInnerLamTotal(){
  if(!_lastSheets||!_lastSheets.length) return;
  const matMap={};
  for(const s of _lastSheets){
    if(!matMap[s.material]) matMap[s.material]=0;
    matMap[s.material]++;
  }
  let total=0;
  for(const [mat,sheets] of Object.entries(matMap)){
    const sides = window._innerLam?.[mat] ?? 1; // default 1 side
    total += sheets * sides;
  }
  const el=document.getElementById('il-total-cell');
  if(el) el.textContent = total > 0 ? total : '—';
  // per-material qty + highlight the picked option
  document.querySelectorAll('.mat-tbl td[data-ilmat]').forEach(td=>{
    const m=td.getAttribute('data-ilmat'), v=window._innerLam?.[m];
    const side = v===0||v===2 ? v : 1;
    td.textContent = (+td.dataset.sheets * side) || '—';
  });
}

function closeExportOrder(){
  document.getElementById('export-order-modal').style.display = 'none';
}

function renderOrderPreview(){
  const el = document.getElementById('eo-preview');
  if(!el) return;
  const matMap = {};
  for(const s of _lastSheets){
    if(!matMap[s.material]) matMap[s.material] = { sheets:0, size:`${_xd(s.L)} × ${_xd(s.W)}` };
    matMap[s.material].sheets++;
  }
  const MAT_COLORS=['#1264A3','#007A5A','#E8912D','#E01E5A','#611F69','#0F7173','#895129','#1F6B75'];
  const ebData = calcEdgeBanding(_lastSheets);
  el.innerHTML = Object.entries(matMap).map(([mat,d],i)=>`
    <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--sl-border)">
      <div style="width:10px;height:10px;border-radius:2px;flex-shrink:0;background:${MAT_COLORS[i%MAT_COLORS.length]}"></div>
      <div style="flex:1;font-weight:700;color:var(--sl-text)">${esc(mat)}</div>
      <div style="font-family:var(--mono);font-size:11px;color:var(--sl-text2)">${d.size} ${_xsuf()}</div>
      <div style="font-family:var(--mono);font-weight:900;font-size:14px;color:var(--sl-blue)">${d.sheets} sheet${d.sheets!==1?'s':''}</div>
    </div>`).join('')
  + (() => {
    const ilData = calcInnerLaminate(_lastSheets);
    const ilTotal = ilData.reduce((a,r)=>a+r.innerLamSheets,0);
    if(!ilTotal) return '';
    return `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--sl-border);background:#fdf3e7;border-radius:4px;margin-top:2px">
      <div style="width:10px;height:10px;border-radius:2px;flex-shrink:0;background:#7c4a00"></div>
      <div style="flex:1;font-weight:700;color:#7c4a00">Inner Laminate</div>
      <div style="font-family:var(--mono);font-size:11px;color:var(--sl-text2)">—</div>
      <div style="font-family:var(--mono);font-weight:900;font-size:14px;color:#7c4a00">${ilTotal} sheets</div>
    </div>`;
  })()
  + (ebData.length ? `
    <div style="margin-top:12px;padding-top:10px;border-top:2px solid var(--sl-border)">
      <div style="font-size:10px;font-weight:700;color:var(--sl-text3);text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px">Edge Banding Required</div>
      ${ebData.map(e=>`
        <div style="display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--sl-border)">
          <div style="flex:1;font-size:12px;color:var(--sl-text)">${esc(e.material)}</div>
          <div style="font-family:var(--mono);font-size:11px;color:var(--sl-text2)">${e.metres} mtr exact</div>
          <div style="font-family:var(--mono);font-weight:900;font-size:13px;color:var(--sl-green)">${e.orderMetres} mtr</div>
        </div>`).join('')}
      <div style="font-size:10px;color:var(--sl-text3);margin-top:6px">Order quantity includes +10% for joins &amp; waste</div>
    </div>` : '');
}

function calcInnerLaminate(sheets){
  const matMap={};
  for(const s of sheets){
    if(!matMap[s.material]) matMap[s.material]={sheets:0,size:`${_xd(s.L)} × ${_xd(s.W)}`};
    matMap[s.material].sheets++;
  }
  return Object.entries(matMap).map(([mat,d])=>{
    const sides = window._innerLam?.[mat] ?? 1; // default 1 side
    const innerLamSheets = d.sheets * sides;
    return{material:mat,sheets:d.sheets,size:d.size,sides,innerLamSheets};
  }).filter(r=>r.innerLamSheets>0);
}

function doExportOrderPDF(){
  const clientName = document.getElementById('eo-client')?.value.trim() || _resultClientName || '';
  const bizName    = document.getElementById('eo-biz')?.value.trim() || profile.biz || '';
  const matMap = {};
  for(const s of _lastSheets){
    if(!matMap[s.material]) matMap[s.material] = { sheets:0, size:`${_xd(s.L)} × ${_xd(s.W)}` };
    matMap[s.material].sheets++;
  }
  const date = new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
  const MAT_COLORS=['#1264A3','#007A5A','#E8912D','#E01E5A','#611F69','#0F7173','#895129','#1F6B75'];

  const rows = Object.entries(matMap).map(([mat,d],i)=>`
    <tr>
      <td style="padding:10px 14px;border-bottom:1px solid #eee">
        <div style="display:flex;align-items:center;gap:8px">
          <div style="width:10px;height:10px;border-radius:2px;background:${MAT_COLORS[i%MAT_COLORS.length]};-webkit-print-color-adjust:exact;print-color-adjust:exact;flex-shrink:0"></div>
          <strong>${esc(mat)}</strong>
        </div>
      </td>
      <td style="padding:10px 14px;border-bottom:1px solid #eee;font-family:monospace;color:#555">${d.size} ${_xsuf()}</td>
      <td style="padding:10px 14px;border-bottom:1px solid #eee;font-weight:900;font-size:18px;color:#1264A3;font-family:monospace">${d.sheets}</td>
    </tr>`).join('');

  const ebData = calcEdgeBanding(_lastSheets);
  const ilData = calcInnerLaminate(_lastSheets);
  const ilTotal = ilData.reduce((a,r)=>a+r.innerLamSheets,0);
  const ebRows = ebData.map(e=>`
    <tr>
      <td style="padding:8px 14px;border-bottom:1px solid #eee">${esc(e.material)}</td>
      <td style="padding:8px 14px;border-bottom:1px solid #eee;font-family:monospace;color:#555">${e.metres} mtr</td>
      <td style="padding:8px 14px;border-bottom:1px solid #eee;font-weight:900;font-size:16px;color:#007A5A;font-family:monospace">${e.orderMetres} mtr</td>
    </tr>`).join('');

  const win = window.open('','_blank','width=800,height:600');
  win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8">
    <title>Laminate Order</title>
    <style>
      @media print{@page{margin:12mm 10mm}body{margin:0}}
      body{font-family:Arial,sans-serif;font-size:13px;color:#1D1C1D;max-width:700px;margin:24px auto;padding:0 16px}
      h1{font-size:22px;font-weight:900;margin:0 0 2px;color:#1D1C1D}
      table{width:100%;border-collapse:collapse;margin-top:16px}
      th{background:#3F0E40;color:#fff;text-align:left;padding:10px 14px;font-size:11px;letter-spacing:.5px;text-transform:uppercase;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .no-print{display:flex;gap:8px;margin-top:20px}
      @media print{.no-print{display:none}} .no-screen{display:none} @media print{.no-screen{display:block!important}}
      button{padding:8px 18px;border:none;border-radius:5px;cursor:pointer;font-weight:700;font-size:13px}
      .ecl-brand{display:flex;align-items:center;gap:8px;margin-bottom:4px}
      .ecl-brand-logo{background:#ECB22E;border-radius:5px;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;font-size:13px;flex-shrink:0}
      .ecl-brand-name{font-size:13px;font-weight:900;color:#3F0E40}
      .ecl-footer{margin-top:32px;padding-top:10px;border-top:1px solid #eee;font-size:10px;color:#aaa;text-align:center}
      @media print{.ecl-footer{position:fixed;bottom:6mm;left:0;right:0;text-align:center}}
    </style>
  </head><body>
    <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:16px;padding-bottom:12px;border-bottom:2px solid #3F0E40">
      <div>
        <div class="ecl-brand">
          <div class="ecl-brand-logo">✂</div>
          <span class="ecl-brand-name">EasyCutList</span>
          <span style="font-size:11px;color:#aaa">easycutlist.com</span>
        </div>
        ${bizName?`<div style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">${esc(bizName)}</div>`:''}
        <h1>Laminate Purchase Order</h1>
        ${clientName?`<div style="font-size:13px;color:#555;margin-top:4px">Customer: <strong>${esc(clientName)}</strong></div>`:''}
      </div>
      <div style="text-align:right;font-size:11px;color:#888">
        <div>${date}</div>
      </div>
    </div>
    <table>
      <thead><tr><th>Material</th><th>Sheet Size</th><th>Qty (Sheets)</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr style="background:#f8f8f8">
          <td colspan="2" style="padding:10px 14px;font-weight:900;text-align:right">TOTAL SHEETS:</td>
          <td style="padding:10px 14px;font-weight:900;font-size:20px;color:#1264A3;font-family:monospace">${_lastSheets.length}</td>
        </tr>
        ${ilTotal>0?`<tr style="background:#fdf3e7">
          <td colspan="2" style="padding:10px 14px;font-weight:700;color:#7c4a00">Inner Laminate</td>
          <td style="padding:10px 14px;font-weight:900;font-size:18px;color:#7c4a00;font-family:monospace">${ilTotal}</td>
        </tr>`:''}
      </tfoot>
    </table>
    ${ebRows?`
    <h2 style="font-size:16px;font-weight:900;margin:24px 0 6px">Edge Banding Required</h2>
    <table width="100%" style="border-collapse:collapse;margin-top:4px">
      <thead><tr>
        <th style="background:#1a7a4a;color:#fff;text-align:left;padding:8px 14px;font-size:11px;letter-spacing:.5px;text-transform:uppercase;-webkit-print-color-adjust:exact;print-color-adjust:exact">Material</th>
        <th style="background:#1a7a4a;color:#fff;text-align:left;padding:8px 14px;font-size:11px;-webkit-print-color-adjust:exact;print-color-adjust:exact">Exact (mtr)</th>
        <th style="background:#1a7a4a;color:#fff;text-align:left;padding:8px 14px;font-size:11px;-webkit-print-color-adjust:exact;print-color-adjust:exact">Order Qty (+10%)</th>
      </tr></thead>
      <tbody>${ebRows}</tbody>
    </table>
    <p style="font-size:10px;color:#888;margin-top:6px">+10% added for joins and waste</p>`:''}
    <div class="ecl-footer" style="display:flex;align-items:center;justify-content:center;gap:8px"><img src="data:image/png;base64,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" style="width:18px;height:18px;border-radius:3px"> <strong style="color:#3F0E40">EasyCutList</strong> &nbsp;·&nbsp; easycutlist.com &nbsp;·&nbsp; Cut smarter. Waste less.</div>
    <div class="no-print">
      <button onclick="window.print()" style="background:#3F0E40;color:#fff">🖨 Print / Save PDF</button>
      <button onclick="window.close()" style="background:#f1f1f1;color:#333">Close</button>
    </div>
  </body></html>`);
  win.document.close();
  closeExportOrder();
}

function doExportOrderExcel(){
  const clientName = document.getElementById('eo-client')?.value.trim() || _resultClientName || '';
  const bizName    = document.getElementById('eo-biz')?.value.trim() || profile.biz || '';
  const date = new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
  const matMap = {};
  for(const s of _lastSheets){
    if(!matMap[s.material]) matMap[s.material] = { sheets:0, size:`${_xd(s.L)} × ${_xd(s.W)}` };
    matMap[s.material].sheets++;
  }
  const ebData = calcEdgeBanding(_lastSheets);
  const ilData = calcInnerLaminate(_lastSheets);
  const ilTotal2 = ilData.reduce((a,r)=>a+r.innerLamSheets,0);
  let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office">
  <head><meta charset="UTF-8">
  <style>
    th{background:#3F0E40;color:white;padding:8px 12px;font-size:12px}
    td{padding:7px 12px;border:1px solid #ddd}
    .total{font-weight:900;background:#f0f5ff}
    .eb-th{background:#1a7a4a;color:white;padding:8px 12px;font-size:12px}
    .eb-order{font-weight:900;color:#007A5A}
  </style></head><body>
  <p style="font-family:Arial;font-size:16px;font-weight:900;color:#3F0E40;margin-bottom:2px">✂ EasyCutList — Laminate Purchase Order</p>
  <p style="font-family:Arial;font-size:10px;color:#aaa">easycutlist.com &nbsp;·&nbsp; Generated: ${date}</p>
  ${bizName?`<p style="font-family:Arial;color:#555">Company: <strong>${esc(bizName)}</strong></p>`:''}
  ${clientName?`<p style="font-family:Arial;color:#555">Customer: <strong>${esc(clientName)}</strong></p>`:''}
  <p style="font-family:Arial;color:#888;font-size:11px"></p>
  <table border="1" style="font-family:Arial;border-collapse:collapse">
    <tr><th>Material</th><th>Sheet Size</th><th>Qty (Sheets)</th></tr>
    ${Object.entries(matMap).map(([mat,d])=>`<tr><td>${esc(mat)}</td><td>${d.size} ${_xsuf()}</td><td style="font-weight:900;font-size:16px;color:#1264A3">${d.sheets}</td></tr>`).join('')}
    <tr class="total"><td colspan="2" style="text-align:right;font-weight:900">TOTAL SHEETS:</td><td style="font-weight:900;font-size:18px;color:#1264A3">${_lastSheets.length}</td></tr>
    ${ilTotal2>0?`<tr style="background:#fdf3e7"><td colspan="2" style="font-weight:700;color:#7c4a00">Inner Laminate</td><td style="font-weight:900;color:#7c4a00">${ilTotal2}</td></tr>`:''}
  </table>
  ${ebData.length?`
  <br><h3 style="font-family:Arial">Edge Banding Required</h3>
  <table border="1" style="font-family:Arial;border-collapse:collapse">
    <tr><th class="eb-th">Material</th><th class="eb-th">Exact (mtr)</th><th class="eb-th">Order Qty +10% (mtr)</th></tr>
    ${ebData.map(e=>`<tr><td>${esc(e.material)}</td><td>${e.metres}</td><td class="eb-order">${e.orderMetres}</td></tr>`).join('')}
  </table>
  <p style="font-family:Arial;font-size:10px;color:#888">+10% added for joins and waste</p>`:''}
  <p style="font-family:Arial;font-size:10px;color:#aaa;margin-top:16px;border-top:1px solid #eee;padding-top:8px">✂ EasyCutList &nbsp;·&nbsp; easycutlist.com &nbsp;·&nbsp; Cut smarter. Waste less.</p>
  </body></html>`;
  const blob = new Blob([html], {type:'application/vnd.ms-excel;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `laminate-order${clientName?'-'+clientName.replace(/\s+/g,'-'):''}${bizName?'-'+bizName.replace(/\s+/g,'-'):''}.xls`;
  a.click();
  URL.revokeObjectURL(a.href);
  closeExportOrder();
}

// ══ INIT — Apply profile defaults ══
(function initApp(){
  if(profile.kerf) document.getElementById('kerf').value=profile.kerf;

  // ── Resizable sidebar ──
  const handle=document.getElementById('resize-handle');
  let dragging=false,startX=0,startW=0;
  const MIN_W=200,MAX_W=760;
  handle.addEventListener('mousedown',e=>{
    dragging=true;startX=e.clientX;
    startW=parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sidebar-w')||'520');
    handle.classList.add('dragging');
    document.body.style.cursor='col-resize';
    document.body.style.userSelect='none';
    e.preventDefault();
  });
  document.addEventListener('mousemove',e=>{
    if(!dragging)return;
    const newW=Math.min(MAX_W,Math.max(MIN_W,startW+e.clientX-startX));
    document.documentElement.style.setProperty('--sidebar-w',newW+'px');
    localStorage.setItem('ecl_sidebar_w2',newW);
  });
  document.addEventListener('mouseup',()=>{
    if(!dragging)return;
    dragging=false;handle.classList.remove('dragging');
    document.body.style.cursor='';document.body.style.userSelect='';
  });
  const savedW=localStorage.getItem('ecl_sidebar_w2');  // new key: old saved widths (≤280) were too narrow for the grid
  if(savedW) document.documentElement.style.setProperty('--sidebar-w',savedW+'px');

  // ── Keep API warm + fetch plan/flags ──
  function pingAPI(){ fetch(API_URL+'/',{method:'GET',cache:'no-cache'}).catch(()=>{}); }
  pingAPI();
  refreshAuthUI().then(() => { reloadProjects(); fetchPlanAndFlags(); updateUpgradeBtn(); });
  setInterval(pingAPI,10*60*1000);

  // ── Edge banding module ──
  if (typeof EBand !== 'undefined') {
    EBand.init({
      getPanels: () => panelRows,
      onSaved:   () => { /* re-run optimize to reflect deduction + bands */ if (_lastSheets && _lastSheets.length) { try { calculate(); } catch(e){} } },
    });
  }
})();
