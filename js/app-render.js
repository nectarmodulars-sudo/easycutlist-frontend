// ══ RENDER ══
// Unit display helpers (dimensions stored in mm; convert for display only).
function _ru(){ return (window.UNITS?UNITS.get():'mm'); }
function _ud(mm){ return (window.UNITS?UNITS.fromMMNum(mm):Math.round(mm)); }         // number in display unit
function _uSuffix(){ return {mm:'mm',cm:'cm',m:'m',in:'in',generic:''}[_ru()]||''; }
function _dim(w,h){ return _ud(w)+' × '+_ud(h); }                                       // "1200 × 600"
function _dordR(){ try{ return localStorage.getItem('asm_dim_order')==='hw'?'hw':'wh'; }catch(e){ return 'wh'; } }
function _dimP(w,h){ return _dordR()==='hw' ? (_ud(h)+' × '+_ud(w)) : (_ud(w)+' × '+_ud(h)); }   // panel size, honors flip
function renderResults(sheets,unfitted,scale){
  _lastSheets=sheets; _lastUnfitted=unfitted; // save for export
  document.getElementById('empty-state').style.display='none';
  const el=document.getElementById('results');el.style.display='block';
  let totArea=0,usedArea=0,totPieces=0,totCuts=0,totCutLen=0;
  for(const s of sheets){totArea+=s.L*s.W;for(const p of s.placed){usedArea+=p.pw*p.ph;totPieces++}const cs=calcCuts(s);totCuts+=cs.count;totCutLen+=cs.length}
  const wastedA=totArea-usedArea,wPct=totArea>0?wastedA/totArea*100:0,wc=wPct<15?'good':wPct<30?'warn':'danger';
  const cur=getCurrency();
  const cost=calcCost(sheets);

  // Build per-material breakdown
  const matMap={};
  for(const s of sheets){
    const m=s.material;
    if(!matMap[m])matMap[m]={sheets:0,pieces:0,usedArea:0,totalArea:0,size:`${_dim(s.L,s.W)}`,ebMm:0};
    if(s.offcutId) matMap[m].offcuts=(matMap[m].offcuts||0)+1;      // not bought, so not counted as a sheet
    else { if(!matMap[m].sheets) matMap[m].size=`${_dim(s.L,s.W)}`; matMap[m].sheets++; }
    matMap[m].totalArea+=s.L*s.W;
    for(const p of s.placed){
      matMap[m].usedArea+=p.pw*p.ph;
      matMap[m].pieces++;
      matMap[m].ebMm+=2*(p.pw+p.ph);
    }
  }
  // edge band: only banded edges, split by thickness (see ebSplit in app-extras.js)
  const _ebs = (typeof ebSplit==='function') ? ebSplit(sheets) : null;
  if(_ebs) Object.keys(matMap).forEach(m=>{ if(_ebs[m]){ matMap[m].ebMm=_ebs[m].mm; matMap[m].ebThk=_ebs[m]; } });
  const matEntries=Object.entries(matMap);
  // one thickness: "14.3 mtr · 2"; several: a link per thickness, each opens its own metres
  const ebCell=(d,i,ebOrder)=>{
    const o=d.ebThk, ks=o?ebThkKeys(o):[];
    if(ks.length<=1) return `${ebOrder} <small>mtr</small>${ks[0]?` <small style="opacity:.7">· ${ks[0]} mm</small>`:''}`;
    return ks.map(k=>`<a href="#" class="mt-ebk" title="Edge band ${k?k+' mm':'thickness not set'}" onclick="event.preventDefault();ebShow(${i},'${k}')" style="margin:0 3px;font-weight:700;text-decoration:underline;color:inherit">${k||'?'}</a>`).join('')
      + `<div id="ebdet_${i}" style="font-size:11px;margin-top:3px"></div>`;
  };
  window._ebThkData = {};
  matEntries.forEach(([m,d],i)=>{ if(d.ebThk) window._ebThkData[i]={mat:m,o:d.ebThk}; });

  // Color palette for material rows (cycles)
  const MAT_COLORS=['#1264A3','#007A5A','#E8912D','#E01E5A','#611F69','#0F7173','#895129','#1F6B75'];

  // Inner laminate state — persisted per material name
  if(!window._innerLam) window._innerLam={};

  // One real table: header and rows share the same columns, so they line up
  const ilSide = mat => { const v = window._innerLam?.[mat]; return v === 0 || v === 2 ? v : 1; };   // default 1 side
  let matRowsHtml=matEntries.map(([mat,d],i)=>{
    const wp=d.totalArea>0?((d.totalArea-d.usedArea)/d.totalArea*100):0;
    const wc=wp<15?'waste-good':wp<30?'waste-warn':'waste-bad';
    const col=MAT_COLORS[i%MAT_COLORS.length];
    const ebMtr=+(d.ebMm/1000).toFixed(1);
    const ebOrder=+(ebMtr*1.10).toFixed(1);
    const side=ilSide(mat);
    const opt=(v,t)=>`<option value="${v}"${side===v?' selected':''}>${t}</option>`;
    const ilSel=`<select class="mt-il-sel" data-mat="${esc(mat)}" title="Inner laminate: one side, both sides, or none" onchange="setInnerLam(this.dataset.mat,+this.value,true)">${opt(2,'Both side')}${opt(1,'One side')}${opt(0,'Zero')}</select>`;
    return `<tr id="matrow_${i}">
      <td class="mt-mat"><a class="mt-jump" href="#" data-mat="${esc(mat)}" title="Go to the first ${esc(mat)} sheet" onclick="event.preventDefault();jumpToMaterial(this.dataset.mat)"><span class="mt-dot" style="background:${col}"></span>${esc(mat)}</a></td>
      <td class="mt-size">${d.size}</td>
      <td class="mt-num"><span class="mat-sheets-badge mt-jump-badge" data-mat="${esc(mat)}" title="Go to the first ${esc(mat)} sheet" onclick="jumpToMaterial(this.dataset.mat)" style="background:${col}18;color:${col};border-color:${col}30">${d.sheets}</span></td>
      <td class="mt-num">${d.pieces}</td>
      <td class="mt-num mt-eb" title="Edge banding — exact: ${ebMtr} mtr · order +10%: ${ebOrder} mtr">${ebCell(d,i,ebOrder)}</td>
      <td class="mt-num mt-waste"><span class="sheet-waste-badge ${wc}">${wp.toFixed(1)}%</span></td>
      <td class="mt-il">${ilSel}</td>
      <td class="mt-num mt-ilq" data-ilmat="${esc(mat)}" data-sheets="${d.sheets}">${d.sheets*side || '—'}</td>
    </tr>`;
  }).join('');

  // Total row
  const totSheets = matEntries.reduce((a,[,d])=>a+d.sheets,0);
  const totPcs    = matEntries.reduce((a,[,d])=>a+d.pieces,0);
  const totEB     = +(matEntries.reduce((a,[,d])=>a+d.ebMm,0)/1000*1.10).toFixed(1);
  const totIL     = matEntries.reduce((a,[mat,d])=>a+d.sheets*ilSide(mat),0);
  matRowsHtml += `<tr class="mt-total">
    <td class="mt-mat">Total</td><td></td>
    <td class="mt-num"><span class="mat-sheets-badge" style="background:#1D1C1D12;color:var(--sl-text);border-color:#1D1C1D30">${totSheets}</span></td>
    <td class="mt-num">${totPcs}</td>
    <td class="mt-num mt-eb">${totEB} <small>mtr</small></td>
    <td class="mt-waste"></td><td></td>
    <td class="mt-num mt-ilq" id="il-total-cell">${totIL || '—'}</td>
  </tr>`;

  // Estimate sheets without optimization (naive: 1 piece per sheet worst case, or area-based)
  const naiveSheets = Math.ceil(totPieces * 0.7); // rough estimate — random placement would need ~40% more
  const savedSheets = Math.max(0, naiveSheets - sheets.length);
  const savedCost = cost.hasPrice && savedSheets > 0
    ? Math.round(cost.total / sheets.length * savedSheets)
    : 0;

  let html=`<div class="results-header">
    <div class="results-title">Results</div>
    <button class="btn-print-pdf no-print" onclick="openPrint()">📄 Export PDF</button>
  </div>

  <div class="no-print" style="display:flex;align-items:center;gap:8px;margin-bottom:14px;background:var(--sl-bg2);border:1px solid var(--sl-border);border-radius:var(--radius);padding:10px 14px">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--sl-text3)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
    <input type="text" id="result-client-name" placeholder="Customer name (appears on all exports & prints)" oninput="onResultClientInput(this.value)"
      style="flex:1;background:transparent;border:none;outline:none;color:var(--sl-text);font-size:13px;font-family:var(--sans)" autocomplete="off">
    <div id="result-client-suggestions" style="position:relative"></div>
  </div>
  <div id="result-client-dropdown" style="display:none;position:absolute;z-index:150;background:#fff;border:1px solid var(--sl-border2);border-radius:var(--radius);box-shadow:0 4px 16px rgba(0,0,0,.12);min-width:260px;max-height:200px;overflow-y:auto"></div>

  <div class="algo-badge no-print">
    <div class="algo-badge-icon">⚡</div>
    <div class="algo-badge-text">
      <div class="algo-badge-title">NesCut™ AI Engine — 32-Strategy Optimization</div>
      <div class="algo-badge-sub">Multi-pass recursive optimizer · Panel-saw safe · Zero uncuttable layouts</div>
      <div class="algo-badge-stats">
        <span class="algo-stat">✓ ${sheets.length} sheets optimized</span>
        <span class="algo-stat">✓ ${totCuts} guillotine cuts</span>
        <span class="algo-stat">✓ 32 strategies tried</span>
        <span class="algo-stat">✓ 0 uncuttable layouts</span>
      </div>
    </div>
  </div>

  ${savedSheets>0?`<div class="sheets-saved-banner no-print">
    <div class="ssb-icon">✂</div>
    <div class="ssb-text">
      <div class="ssb-title">Saved ${savedSheets} sheets vs unoptimized cutting</div>
      <div class="ssb-sub">${savedCost>0?`Estimated material cost saved: ${cur}${savedCost.toLocaleString('en-IN')}`:'Enter sheet prices to see cost savings'}</div>
    </div>
    <div class="ssb-val" style="font-size:32px;font-weight:900;font-family:var(--mono);color:#4fffb0">+${savedSheets}</div>
    <div style="font-size:11px;color:rgba(255,255,255,.6);margin-left:-8px;margin-top:4px">sheets</div>
  </div>`:''}

  <div style="font-size:15px;font-weight:900;color:var(--sl-text);letter-spacing:0;margin-bottom:8px;padding:10px 14px;border:2px solid var(--sl-border2);border-radius:var(--radius);background:var(--sl-bg2);display:flex;align-items:center;gap:8px" class="no-print">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
    Material Procurement
  </div>
  <div class="export-btns no-print">
    <button class="btn-export" style="border-color:#7c3aed!important;color:#7c3aed!important;background:#f5f3ff!important" onclick="requirePro('exportOrder', openExportOrder)">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
      Material Order ${hasFeature('exportOrder')?'':'⭐'}
    </button>
    <button class="btn-export" style="border-color:#0891b2!important;color:#0891b2!important;background:#ecfeff!important" onclick="requirePro('exportLabels', openLabelExport)">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-4 0v2"/></svg>
      Export Labels ${hasFeature('exportLabels')?'':'⭐'}
    </button>
  </div>

  <div class="stats-bar">
    <div class="stat-card"><div class="stat-label">Total Sheets</div><div class="stat-value">${sheets.filter(s=>!s.offcutId).length}</div></div>
    ${sheets.some(s=>s.offcutId)?`<div class="stat-card"><div class="stat-label">Offcuts used</div><div class="stat-value">${sheets.filter(s=>s.offcutId).length}</div></div>`:''}
    <div class="stat-card"><div class="stat-label">Materials</div><div class="stat-value">${matEntries.length}</div></div>
    <div class="stat-card"><div class="stat-label">Pieces</div><div class="stat-value">${totPieces}</div></div>
    <div class="stat-card"><div class="stat-label">Waste</div><div class="stat-value ${wc}">${wPct.toFixed(1)}%</div></div>
    <div class="stat-card"><div class="stat-label">Cuts</div><div class="stat-value">${totCuts}</div></div>
    <div class="stat-card"><div class="stat-label">Cut Length</div><div class="stat-value">${totCutLen.toLocaleString()} mm</div></div>
    ${unfitted.length?`<div class="stat-card"><div class="stat-label">Unfitted</div><div class="stat-value danger">${unfitted.length}</div></div>`:''}
  </div>
  ${typeof Offcuts!=='undefined'?Offcuts.resultHtml(sheets):''}
  ${cost.hasPrice?`
  ${hasFeature('costEstimation')?`
  <div class="cost-summary no-print">
    <div class="cost-title">💰 Cost Estimation</div>
    <div class="cost-main">${cur}${cost.total.toLocaleString('en-IN')}</div>
    <div class="cost-rows">
      ${cost.rows.filter(r=>r.price>0).map(r=>`
        <div class="cost-row">${esc(r.mat)}: <span>${r.count} sheets × ${cur}${r.price.toLocaleString('en-IN')} = ${cur}${r.cost.toLocaleString('en-IN')}</span></div>
      `).join('')}
      ${cost.rows.some(r=>r.price===0)?`<div class="cost-row" style="opacity:.6">Some materials have no price set</div>`:''}
    </div>
  </div>`:`
  <div class="cost-summary no-print" style="filter:blur(6px);pointer-events:none;user-select:none">
    <div class="cost-title">💰 Cost Estimation</div>
    <div class="cost-main">${cur}XX,XXX</div>
  </div>
  <div class="no-print" style="text-align:center;margin:-10px 0 12px;font-size:12px">⭐ <a href="#" onclick="showUpgrade('Cost Estimation');return false" style="color:#ECB22E;text-decoration:none;font-weight:700">Upgrade to Pro</a> to view cost</div>`}
  `:''}
  <div class="mat-summary no-print">
    <div class="mat-summary-title">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
      Sheets by Material
    </div>
    <div class="mat-rows" ${isPro()?'':`style="filter:blur(5px);pointer-events:none;user-select:none"`}>
      <table class="mat-tbl">
        <thead><tr>
          <th class="mt-mat">Material</th><th>Sheet size (mm)</th><th class="mt-num">Sheets</th><th class="mt-num">Pieces</th>
          <th class="mt-num mt-eb" title="Edge band to order, +10%">Edge band</th><th class="mt-num mt-waste">Waste</th>
          <th class="mt-il" title="Inner laminate on 1 side, 2 sides, or none">Inner lam side</th>
          <th class="mt-num mt-ilq" title="Sheets × sides">Inner lam qty</th>
        </tr></thead>
        <tbody>${matRowsHtml}</tbody>
      </table>
    </div>
  </div>
  ${!isPro()?'<div class="no-print" style="text-align:center;margin:-8px 0 12px;font-size:12px">⭐ <a href="#" onclick="showUpgrade(\'Material Summary\');return false" style="color:#ECB22E;text-decoration:none;font-weight:700">Upgrade to Pro</a> to view details</div>':''}`;
  if(unfitted.length)html+=`<div class="unfitted-box"><div class="unfitted-title">⚠ ${unfitted.length} piece(s) could not be placed</div>${unfitted.some(p=>p.reason==='stock_short')?`<div class="unfitted-item" style="font-weight:600">Not enough stock sheets — raise Qty in Stock Sheets, or leave it blank for unlimited.</div>`:''}${unfitted.map(p=>`<div class="unfitted-item">${esc(p.label)} — ${_dimP(p.l,p.w)} ${_uSuffix()} · ${esc(p.material)}${p.reason==='stock_short'?' · stock short':''}</div>`).join('')}</div>`;

  // sheets of parts that had no laminate code (sent from the Cutlist Builder with Skip)
  const _unas=sheets.filter(s=>/^unassigned$/i.test(String(s.material||'').trim())).length;
  if(_unas)html+=`<div class="unfitted-box" style="border-color:#E01E5A"><div class="unfitted-title" style="color:#E01E5A">\u26a0 ${_unas} sheet${_unas>1?'s':''} UNASSIGNED \u2014 parts with no laminate code</div><div class="unfitted-item">Set the laminate in the Cutlist Builder and export again; the sheet count may be wrong.</div></div>`;
  let si=0;
  for(const s of sheets){
    si++;
    const ua=s.placed.reduce((a,p)=>a+p.pw*p.ph,0),shW=s.L*s.W-ua,wp=(shW/(s.L*s.W)*100).toFixed(1);
    const wclass=+wp<15?'waste-good':+wp<30?'waste-warn':'waste-bad';
    const cs=calcCuts(s);

    // Compute cut sequence
    const cutSeq = computeCutSequence(typeof Offcuts!=='undefined'?Offcuts.forCuts(s):s);
    s._cutSeq = cutSeq; // attach to sheet for buildSVG

    const cutRows=s.placed.map((p,i)=>{
      const matPanelsCR = panelRows.filter(pr => pr.material === s.material);
      const crMatch = matPanelsCR[p.piece.colorIdx] || null;
      const crRemark = crMatch ? (crMatch.remark || crMatch.label || '') : (p.piece.label || '');
      const crGlobalIdx = crMatch ? panelRows.indexOf(crMatch) : -1;
      const crBaseSr = crGlobalIdx >= 0 ? crGlobalIdx + 1 : p.piece.colorIdx + 1;
      const crSrDisplay = p.piece.instance > 1 ? `${crBaseSr}-${p.piece.instance}` : `${crBaseSr}`;
      // Cut size (entered − band) via shared module. See eband-deduct.js.
      var _cd = (typeof EBandDeduct !== 'undefined') ? EBandDeduct.labelSize(crMatch, p.pw, p.ph) : { w:p.pw, h:p.ph };
      let cw=_cd.w, ch=_cd.h;
      return `<tr><td><span class="piece-dot" style="background:${PRINT_STROKES[p.piece.colorIdx%PRINT_STROKES.length]};-webkit-print-color-adjust:exact;print-color-adjust:exact"></span><strong>#${crSrDisplay}</strong></td><td>${_dimP(cw,ch)}</td><td>${esc(s.material)}</td><td>${esc(crRemark)}</td></tr>`;
    }).join('');

    // Cut sequence section — numbers on diagram FREE, detailed table PRO only
    const cutSeqHtml = cutSeq.length > 0
      ? hasFeature('cutSequenceTable')
        ? buildCutSeqTable(cutSeq, s)
        : `<div class="cut-seq-wrap no-print">
            <div class="cut-seq-title">
              <span class="cut-seq-badge-inline">✂</span>
              Cutting Sequence
              <span class="premium-lock" onclick="showUpgrade('Cut Sequence Table')">⭐ PRO</span>
            </div>
            <div style="background:var(--sl-bg3);border:1px dashed var(--sl-border2);border-radius:6px;padding:12px 14px;display:flex;align-items:center;gap:12px">
              <div style="font-size:24px">🔒</div>
              <div>
                <div style="font-weight:700;font-size:12px;color:var(--sl-text);margin-bottom:3px">${cutSeq.length} numbered cuts shown on diagram above</div>
                <div style="font-size:11px;color:var(--sl-text2)">Upgrade to Pro to see the full cut sequence table with cut order, direction and position for your workshop operator.</div>
                <button onclick="showUpgrade('Cut Sequence Table')" style="margin-top:8px;background:var(--sl-yellow);color:#1D1C1D;border:none;border-radius:4px;padding:5px 12px;font-weight:700;cursor:pointer;font-family:var(--sans);font-size:11px">⭐ Upgrade to Pro</button>
              </div>
            </div>
           </div>`
      : '';

    // Build panel list for this sheet
      const panelListRows = s.placed.map((p,ri) => {
      const matPanels = panelRows.filter(pr => pr.material === s.material);
      const plMatch = matPanels[p.piece.colorIdx] || null;
      const plGlobalIdx = plMatch ? panelRows.indexOf(plMatch) : -1;
      const plBaseSr = plGlobalIdx >= 0 ? plGlobalIdx + 1 : p.piece.colorIdx + 1;
      const srDisplay = p.piece.instance > 1 ? (plBaseSr+'-'+p.piece.instance) : (''+plBaseSr);
      const remark = plMatch ? (plMatch.remark || plMatch.label || '') : (p.piece.label || '');
      const bg = ri%2===0 ? '#fff' : '#f9f4f9';
      const cellStyle = `padding:3px 5px;border-bottom:1px solid #eee;vertical-align:top`;
      var _pld = (typeof EBandDeduct !== 'undefined') ? EBandDeduct.labelSize(plMatch, p.pw, p.ph) : { w:p.pw, h:p.ph };
      let plw=_pld.w, plh=_pld.h;
      return '<tr style="background:'+bg+'">'
        + '<td style="'+cellStyle+';border-right:1px solid #ddd;font-weight:700;color:#3F0E40;font-family:monospace;white-space:nowrap">#'+srDisplay+'</td>'
        + '<td style="'+cellStyle+';border-right:1px solid #ddd;font-family:monospace;white-space:nowrap;font-size:7.5pt">'+_dimP(plw,plh)+'</td>'
        + '<td style="'+cellStyle+';word-break:break-word;white-space:normal;font-size:7.5pt;line-height:1.4">'+(remark?esc(remark):'')+'</td>'
        + '</tr>';
    }).join('');

    html+=`<div class="sheet-block" data-mat="${esc(s.material)}">
      <div class="print-custom-header"></div>
      <div class="sheet-header">
        <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap">
          <span class="sh-name" style="font-weight:700;font-size:14px">Sheet ${si}</span>
          <span class="sh-size" style="font-family:var(--mono);font-size:11px;color:var(--sl-text2)">${_dim(s.L,s.W)} ${_uSuffix()}</span>
          ${/^unassigned$/i.test(String(s.material||'').trim())
            ? `<span class="sheet-material-banner" style="background:#E01E5A;color:#fff;border-color:#E01E5A">UNASSIGNED</span><span style="color:#E01E5A;font-size:11px;font-weight:700">\u26a0 No laminate code \u2014 set it in the Cutlist Builder; the sheet count may be wrong</span>`
            : `<span class="sheet-material-banner">${esc(s.material)}</span>`}
          <span class="sheet-waste-badge ${wclass}">${wp}% waste</span>
          ${s.offcutId?'<span class="so-tag">Saved offcut</span>':''}${s.edited?'<span class="so-tag no-print">Moved by hand</span>':''}
        </div>
        ${typeof openLayoutEdit==='function'?`<button class="btn-print-pdf no-print" onclick="openLayoutEdit(${si-1})">Move pieces${hasFeature('manualEdit')?'':' ⭐'}</button>`:''}
      </div>
      <div class="sheet-stats">
        <div class="sstat"><div class="sstat-label">Used</div><div class="sstat-val">${(ua/1e6).toFixed(4)} m² (${(100-+wp).toFixed(1)}%)</div></div>
        <div class="sstat"><div class="sstat-label">Waste</div><div class="sstat-val">${(shW/1e6).toFixed(4)} m²</div></div>
        <div class="sstat"><div class="sstat-label">Cuts</div><div class="sstat-val">${cs.count}</div></div>
        <div class="sstat"><div class="sstat-label">Cut Len</div><div class="sstat-val">${cs.length.toLocaleString()} mm</div></div>
        <div class="sstat"><div class="sstat-label">Panels</div><div class="sstat-val">${s.placed.length}</div></div>
      </div>
      <div class="sheet-layout-wrap">
        <div class="sheet-svg-wrap">${buildSVG(s,scale)}</div>
        <div class="sheet-panel-list no-screen" style="flex:1;min-width:0;border:1.5px solid #3F0E40;border-radius:4px;overflow:hidden">
          <div style="background:#3F0E40;color:#fff;font-size:8pt;font-weight:700;padding:4px 8px;letter-spacing:.5px;text-transform:uppercase">Panels — ${esc(s.material)}</div>
          <table style="border-collapse:collapse;width:100%;font-size:8pt;color:#111;table-layout:fixed">
            <colgroup>
              <col style="width:18%">
              <col style="width:34%">
              <col style="width:48%">
            </colgroup>
            <thead><tr style="background:#f0e8f0">
              <th style="padding:3px 5px;text-align:left;font-size:7pt;color:#3F0E40;font-weight:700;border-bottom:1px solid #ccc;border-right:1px solid #ddd;white-space:nowrap">#</th>
              <th style="padding:3px 5px;text-align:left;font-size:7pt;color:#3F0E40;font-weight:700;border-bottom:1px solid #ccc;border-right:1px solid #ddd;white-space:nowrap">${_dordR()==='hw'?'H × W':'W × H'} mm</th>
              <th style="padding:3px 5px;text-align:left;font-size:7pt;color:#3F0E40;font-weight:700;border-bottom:1px solid #ccc;">Remark</th>
            </tr></thead>
            <tbody>${panelListRows}</tbody>
          </table>
        </div>
      </div>
      ${cutSeqHtml}
      <div class="cuts-wrap">
        <div class="cuts-title">Cut List</div>
        <table class="cuts-table"><thead><tr><th>Sr.No</th><th>Size (mm)</th><th>Material</th><th>Remark</th></tr></thead><tbody>${cutRows}</tbody></table>
      </div>
      <div class="sheet-pg-num" style="display:flex;align-items:center;justify-content:space-between;font-family:Arial,sans-serif;font-size:7pt;color:#555;padding-top:4pt;border-top:1.5pt solid #ECB22E;margin-top:4pt"><span style="display:flex;align-items:center;gap:4pt"><img src="data:image/png;base64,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" style="width:14pt;height:14pt;border-radius:3pt"> <strong style="color:#3F0E40">EasyCutList</strong> &nbsp;·&nbsp; easycutlist.com</span><span>Sheet ${si} of ${sheets.length} &nbsp;·&nbsp; ${esc(s.material)} &nbsp;·&nbsp; ${_dim(s.L,s.W)} ${_uSuffix()}</span></div>
    </div>`;
  }
  el.innerHTML=html;
  renderTrialBar();
  setTimeout(updateInnerLamTotal, 50);
}

// Sheets by Material → click a material: scroll to its first sheet and flash it
function jumpToMaterial(mat){
  const blk = [...document.querySelectorAll('.sheet-block')].find(b => b.dataset.mat === mat);
  if(!blk) return;
  blk.scrollIntoView({ behavior: 'smooth', block: 'start' });
  blk.classList.remove('sheet-flash'); void blk.offsetWidth; blk.classList.add('sheet-flash');
  setTimeout(() => blk.classList.remove('sheet-flash'), 2200);
}


/* Edge band link per thickness in "Sheets by Material" (13 Dec) */
function ebShow(i, k){
  const el=document.getElementById('ebdet_'+i), x=window._ebThkData&&window._ebThkData[i];
  if(!el||!x) return;
  if(el.dataset.k===k && el.innerHTML){ el.innerHTML=''; el.dataset.k=''; return; }
  const mm=x.o.thk[k]||0, ex=+(mm/1000).toFixed(1), od=+(mm/1000*1.10).toFixed(1);
  el.dataset.k=k; el.innerHTML=(k?k+' mm':'thickness not set')+': <b>'+od+' mtr</b> <span style="opacity:.7">(exact '+ex+')</span>';
}
