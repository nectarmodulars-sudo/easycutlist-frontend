// ══ UNITS (shared setting with ASM via localStorage 'ecl_unit') ══
// All stored panel/stock dimensions stay in mm. Convert only at entry + display.

// ── One-time migration: bump old default sheet size 1210×2430 → 1220×2440.
// Runs once per browser. Only rewrites profiles still on the OLD default;
// users who set a custom size are left untouched.
(function migrateDefaultSheet(){
  try {
    if (localStorage.getItem('ecl_sheetdef_v2')) return;
    const raw = localStorage.getItem('ecl_profile');
    if (raw) {
      const p = JSON.parse(raw);
      const w = +p.defaultSheetW, h = +p.defaultSheetH;
      if ((!w && !h) || (w === 1210 && h === 2430)) {
        p.defaultSheetW = 1220; p.defaultSheetH = 2440;
        localStorage.setItem('ecl_profile', JSON.stringify(p));
        if (typeof profile !== 'undefined' && profile) { profile.defaultSheetW = 1220; profile.defaultSheetH = 2440; }
      }
    }
    localStorage.setItem('ecl_sheetdef_v2', '1');
  } catch (e) { /* ignore */ }
})();

function optUnit(){ return (window.UNITS ? UNITS.get() : 'mm'); }
function d2mm(v){ return window.UNITS ? UNITS.toMM(v) : (+v||0); }        // display -> mm
function mm2d(v){ return window.UNITS ? UNITS.fromMMNum(v) : v; }         // mm -> display number
function populateOptUnits(){
  const sel=document.getElementById('opt-units-select');
  if(sel && window.UNITS) sel.innerHTML=UNITS.optionsHTML(UNITS.get());
}
function setOptUnit(u){
  if(window.UNITS) UNITS.set(u);
  renderPanels(); renderStock();
  // re-render results if present
  if(typeof _lastSheets!=='undefined' && _lastSheets && _lastSheets.length && typeof renderResults==='function'){
    const scale=+document.getElementById('scale')?.value||1;
    renderResults(_lastSheets,_lastUnfitted||[],scale);
  }
}
// keep dropdown in sync if ASM changes the unit
// ── W×H / H×W display order (shared with ASM via localStorage 'asm_dim_order') ──
function optDimOrder(){ try{ return localStorage.getItem('asm_dim_order')==='hw'?'hw':'wh'; }catch(e){ return 'wh'; } }
function setOptDimHeaders(){
  var w=document.getElementById('ph-w'), h=document.getElementById('ph-h');
  if(w&&h){ var hw=optDimOrder()==='hw'; w.textContent=hw?'H':'W'; h.textContent=hw?'W':'H'; }
  var v=document.getElementById('opt-dimord-val'); if(v) v.textContent=optDimOrder()==='hw'?'H×W':'W×H';
}
function toggleOptDimOrder(){
  var n=optDimOrder()==='hw'?'wh':'hw';
  try{ localStorage.setItem('asm_dim_order',n); }catch(e){}
  setOptDimHeaders();
  if(typeof renderPanels==='function') renderPanels();
  if(typeof _lastSheets!=='undefined' && _lastSheets && _lastSheets.length && typeof renderResults==='function'){
    var sc=+document.getElementById('scale')?.value||1;
    renderResults(_lastSheets,_lastUnfitted||[],sc);
  }
}
if(typeof window!=='undefined'){
  window.addEventListener('ecl-unit-change',()=>{ populateOptUnits(); if(typeof renderPanels==='function'){renderPanels();renderStock();} });
  document.addEventListener('DOMContentLoaded',()=>{ populateOptUnits(); setOptDimHeaders(); });
}

// ══ CLEAR ══
function clearPanels(){if(panelRows.length&&!confirm('Clear all panels?'))return;panelRows=[];renderPanels()}
function clearStock(){if(stockRows.length&&!confirm('Clear all stock sheets?'))return;stockRows=[];renderStock()}
// For ASM "Export to Optimizer → Replace": no confirm (ASM already asked),
// clears panels and hides the old result so it is not mistaken for the new one.
// Stock sheets are kept — the user may have set their own sizes/quantities.
function panelCount(){return panelRows.length}
function replacePanelsQuiet(){
  panelRows=[];renderPanels();
  const r=document.getElementById('results'),e=document.getElementById('empty-state');
  if(r)r.style.display='none';if(e)e.style.display='flex';
}

// ══ PANELS ══
// info (optional) = {room, item, unit}: where the panel belongs — printed on Detailed stickers.
// Many panels at once (export from Cutlist Builder, paste, CSV): add them all, then draw the table
// once. addPanel used to redraw the whole table after every row — big projects froze the browser.
let _panelBatch=0;
function batchPanels(fn){
  _panelBatch++;
  try{ return fn(); }
  finally{ if(--_panelBatch===0){ renderPanels(); autoPopulateStock(); } }
}
function addPanel(remark='',l=600,w=400,qty=1,material='Plywood',canRotate=true,srNo=null,component='',band=null,info=null){
  const sr = srNo !== null ? srNo : (panelRows.length + 1);
  const row = {id:uid(),srNo:sr,component,remark,l,w,qty,material,canRotate};
  if(band && (band.l||band.r||band.t||band.b)) row.band = {l:+band.l||0,r:+band.r||0,t:+band.t||0,b:+band.b||0};
  if(info){ ['room','item','unit'].forEach(k=>{ const v=String(info[k]||'').trim(); if(v) row[k]=v; }); if(info.loc) row.loc=String(info.loc); if(Array.isArray(info.drill)) row.drill=info.drill; }     // loc: where the part is in the 3D (QR on the sticker, asm-locate.js)
  panelRows.push(row);
  if(_panelBatch) return;
  renderPanels();
  autoPopulateStock();
}
function removePanel(id){
  panelRows=panelRows.filter(r=>r.id!==id);
  // Re-assign Sr. No. sequentially after deletion
  panelRows.forEach((r,i)=>r.srNo=i+1);
  renderPanels();
  autoPopulateStock();
}
function updatePanel(id,f,v){
  const r=panelRows.find(r=>r.id===id);
  if(r){
    if(f==='l'||f==='w') r[f]=d2mm(v);        // display -> mm
    else if(f==='qty') r[f]=+v;
    else r[f]=v;
  }
  if(f==='qty') panelTotals();
  if(f==='material') autoPopulateStock();
}

// ── Auto-populate stock sheets from panel materials ──
function autoPopulateStock(){
  // Get all unique materials from panels
  const mats = [...new Set(panelRows.map(p=>p.material).filter(Boolean))];
  if(!mats.length) return;

  const defW = +(profile.defaultSheetW||1220);
  const defH = +(profile.defaultSheetH||2440);

  // Add stock for any material not already covered
  let added = false;
  for(const mat of mats){
    const already = stockRows.some(s=>s.material===mat);
    if(!already){
      const price = priceBook[mat]||0;
      stockRows.push({
        id: uid(),
        label: '',
        l: defW,
        w: defH,
        qty: '',            // blank = unlimited
        material: mat,
        price,
      });
      added = true;
    }
  }
  if(added) renderStock();
}
function toggleRot(id){const r=panelRows.find(r=>r.id===id);if(r){r.canRotate=!r.canRotate;renderPanels()}}
function renderPanels(){
  bindXlGrid('panels-tbody', addPanel, pastePanels);
  document.getElementById('panels-tbody').innerHTML=panelRows.map((r,i)=>`<tr>
    <td class="rn">${i+1}</td>
    <td><input type="text" value="${esc(r.component||'')}" placeholder="Component" oninput="updatePanel(${r.id},'component',this.value)"></td>
    <td><input type="number" value="${mm2d(optDimOrder()==='hw'?r.w:r.l)}" min="1" oninput="updatePanel(${r.id},'${optDimOrder()==='hw'?'w':'l'}',this.value)"></td>
    <td><input type="number" value="${mm2d(optDimOrder()==='hw'?r.l:r.w)}" min="1" oninput="updatePanel(${r.id},'${optDimOrder()==='hw'?'l':'w'}',this.value)"></td>
    <td><input type="number" value="${r.qty}" min="1" max="999" oninput="updatePanel(${r.id},'qty',this.value)"></td>
    <td>${matSel(r.material,`updatePanel(${r.id},'material',this.value)`,'matlist_p'+r.id)}</td>
    <td><input type="text" value="${esc(r.remark||'')}" placeholder="Remark" oninput="updatePanel(${r.id},'remark',this.value)"></td>
    <td class="pc-ri"><input type="text" value="${esc(r.room||'')}" placeholder="Room" oninput="updatePanel(${r.id},'room',this.value)"></td>
    <td class="pc-ri"><input type="text" value="${esc(r.item||'')}" placeholder="Item" oninput="updatePanel(${r.id},'item',this.value)"></td>
    <td><button class="del-btn" aria-label="Delete row" onclick="removePanel(${r.id})">&#215;</button></td>
  </tr>`).join('')+`<tr class="xl-add"><td class="rn">+</td><td colspan="7"><button type="button" class="xl-add-btn" onclick="xlAddRow('panels-tbody',addPanel)">Click to add a row — or paste rows from Excel (Ctrl+V)</button></td><td class="pc-ri"></td><td class="pc-ri"></td></tr>`;
  panelTotals();
  // Room / Item columns: shown when switched on, or automatically once any row has them
  if(panelRows.some(r=>r.room||r.item)) _riShow(true, true);
}
/* ── Room / Item columns (for Detailed stickers) ── */
function _riOn(){ try{ return localStorage.getItem('ecl_panels_ri')==='1'; }catch(e){ return false; } }
function _riShow(on, auto){
  if(on===undefined) on=!_riOn();
  if(!auto){ try{ localStorage.setItem('ecl_panels_ri', on?'1':'0'); }catch(e){} }
  else if(!on) return;
  const t=document.getElementById('panels-tbody'); const tbl=t&&t.closest('table');
  if(tbl) tbl.classList.toggle('show-ri', !!on);
  const b=document.getElementById('ri-toggle'); if(b) b.setAttribute('aria-pressed', on?'true':'false');
}
(function(){
  const st=document.createElement('style');
  st.textContent='table.input-table .pc-ri{display:none}table.input-table.show-ri .pc-ri{display:table-cell}'+
    'table.input-table.show-ri th.pc-ri,table.input-table.show-ri td.pc-ri{min-width:84px}'+
    '.sidebar-table-wrap:has(table.show-ri){overflow-x:auto}#ri-toggle[aria-pressed="true"]{border-color:var(--sl-accent,#ECB22E);color:var(--sl-accent,#ECB22E)}';
  document.head.appendChild(st);
  const go=()=>_riShow(_riOn(), true);
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',go); else go();
})();
function panelTotals(){
  const el=document.getElementById('panels-total'); if(!el) return;
  const pcs=panelRows.reduce((t,r)=>t+(+r.qty||0),0);
  el.innerHTML=panelRows.length?`Total: <b>${pcs} pcs</b> in ${panelRows.length} row${panelRows.length>1?'s':''}`:'';
}

/* ── Excel-style grid behaviour (panels + stock) ──
   Enter / ↓ moves to the same column in the next row (a new row is added
   after the last one), ↑ moves up. Pasting several cells copied from Excel
   adds one row per line. Bound once per tbody, survives re-renders. */
function xlAddRow(tbodyId, addFn, col){
  addFn();
  const rows=document.querySelectorAll('#'+tbodyId+' tr:not(.xl-add)');
  const last=rows[rows.length-1]; if(!last) return;
  const cell=last.cells[col==null?1:col]||last.cells[1];
  const inp=cell&&cell.querySelector('input'); if(inp){inp.focus();inp.select&&inp.select();}
}
function bindXlGrid(tbodyId, addFn, pasteFn){
  const tb=document.getElementById(tbodyId); if(!tb||tb._xl) return; tb._xl=1;
  tb.addEventListener('keydown',e=>{
    const inp=e.target; if(inp.tagName!=='INPUT') return;
    const down=e.key==='Enter'||(e.key==='ArrowDown'&&!inp.list), up=e.key==='ArrowUp'&&!inp.list;
    if(!down&&!up) return;
    const td=inp.closest('td'), tr=inp.closest('tr'); if(!td||!tr) return;
    e.preventDefault();
    if(inp.list) inp.dispatchEvent(new Event('change'));   // material box saves on change
    const col=td.cellIndex;
    let next=up?tr.previousElementSibling:tr.nextElementSibling;
    if(next&&next.classList.contains('xl-add')) next=null;
    if(!next){ if(down) xlAddRow(tbodyId,addFn,col); return; }
    const t=next.cells[col]&&next.cells[col].querySelector('input');
    if(t){t.focus();t.select&&t.select();}
  });
  tb.addEventListener('paste',e=>{
    const txt=(e.clipboardData||window.clipboardData).getData('text');
    if(!txt||(txt.indexOf('\t')<0&&txt.trim().indexOf('\n')<0)) return;   // single value: normal paste
    e.preventDefault();
    const lines=txt.replace(/\r/g,'').split('\n').filter(l=>l.trim());
    const n=pasteFn(lines.map(l=>l.split('\t').map(c=>c.trim())));
    if(typeof showToast==='function') showToast(n+' row'+(n===1?'':'s')+' pasted','success');
  });
}
const _num=v=>{const x=parseFloat(String(v).replace(/,/g,''));return isFinite(x)?x:NaN;};
// Rows from Excel: Component, W, H, Qty, Material, Remark — or W, H, Qty, Material, Remark
// when the first cell is a number. A header row (W not a number) is skipped.
function pastePanels(rows){
  let n=0; const hw=optDimOrder()==='hw';
  batchPanels(()=>rows.forEach(c=>{
    let comp='', i=0;
    if(isNaN(_num(c[0]))){comp=c[0]||'';i=1;}
    const a=_num(c[i]), b=_num(c[i+1]); if(isNaN(a)||isNaN(b)) return;
    const qty=Math.max(1,Math.round(_num(c[i+2]))||1);
    const l=d2mm(hw?b:a), w=d2mm(hw?a:b);
    addPanel(c[i+4]||'', l, w, qty, c[i+3]||'Plywood', true, null, comp, null, {room:c[i+5]||'', item:c[i+6]||''});
    n++;
  }));
  return n;
}
// Rows from Excel: Label, W, H, Qty, Material, Price — or W, H, Qty, Material, Price
function pasteStock(rows){
  let n=0;
  rows.forEach(c=>{
    let label='', i=0;
    if(isNaN(_num(c[0]))){label=c[0]||'';i=1;}
    const a=_num(c[i]), b=_num(c[i+1]); if(isNaN(a)||isNaN(b)) return;
    const q=_num(c[i+2]);
    addStock(label, d2mm(a), d2mm(b), isNaN(q)||q<=0?'':Math.round(q), c[i+3]||'Plywood', _num(c[i+4])||0);
    n++;
  });
  return n;
}

// ══ STOCK ══
function addStock(label='',l=1220,w=2440,qty='',material='Plywood',price=0,grainLocked=false){
  const def = profile.defaultSheetW ? parseInt(profile.defaultSheetW) : 1220;
  const defH = profile.defaultSheetH ? parseInt(profile.defaultSheetH) : 2440;
  // Auto-fill price from price book if not provided
  const autoPrice = price || priceBook[material] || 0;
  stockRows.push({id:uid(),label,l:l||def,w:w||defH,qty,material,price:autoPrice,grainLocked});
  renderStock();
}
function removeStock(id){stockRows=stockRows.filter(r=>r.id!==id);renderStock()}
function updateStock(id,f,v){const r=stockRows.find(r=>r.id===id);if(r){if(f==='l'||f==='w')r[f]=d2mm(v);else if(f==='qty')r[f]=(v===''?'':+v);else if(f==='price')r[f]=+v;else r[f]=v;}}
function toggleGrain(id){const r=stockRows.find(r=>r.id===id);if(r){r.grainLocked=!r.grainLocked;renderStock()}}
function renderStock(){
  bindXlGrid('stock-tbody', addStock, pasteStock);
  document.getElementById('stock-tbody').innerHTML=stockRows.map(r=>`<tr>
    <td><input type="text" value="${esc(r.label)}" oninput="updateStock(${r.id},'label',this.value)"></td>
    <td><input type="number" value="${mm2d(r.l)}" min="1" oninput="updateStock(${r.id},'l',this.value)"></td>
    <td><input type="number" value="${mm2d(r.w)}" min="1" oninput="updateStock(${r.id},'w',this.value)"></td>
    <td><input type="number" value="${r.qty>0?r.qty:''}" min="1" max="999" placeholder="∞" title="Sheets in stock. Blank = unlimited" oninput="updateStock(${r.id},'qty',this.value)"></td>
    <td>${matSel(r.material,`updateStock(${r.id},'material',this.value)`,'matlist_s'+r.id)}</td>
    <td><input type="number" value="${r.price||0}" min="0" step="50" placeholder="0" oninput="updateStock(${r.id},'price',this.value)" title="Price per sheet"></td>
    <td style="text-align:center"><button class="rot-btn" title="${r.grainLocked?'Grain locked — click to allow rotation':'Free rotation — click to lock grain'}" style="color:${r.grainLocked?'#ff8ab0':'rgba(255,255,255,.4)'};font-size:13px" onclick="toggleGrain(${r.id})">${r.grainLocked?'🔒':'↻'}</button></td>
    <td><button class="del-btn" aria-label="Delete sheet" onclick="removeStock(${r.id})">&#215;</button></td>
  </tr>`).join('')+`<tr class="xl-add"><td colspan="8"><button type="button" class="xl-add-btn" onclick="xlAddRow('stock-tbody',addStock,0)">Click to add a sheet — or paste rows from Excel (Ctrl+V)</button></td></tr>`;
}

// ══ CSV — Panels format: Sr.No, Component, W, H, QTY, Material, Remark, L, R, T, B ══
const CSV_SAMPLES={
  panels:`Sr. No.,Component,W,H,QTY,Material,Remark,L,R,T,B\n1,Top,1980,350,1,9172 SH,1980 GROVE,2,2,2,0\n2,Bottom,280,330,2,9172 SH,280 GROVE,2,2,0,0\n3,Shelf,394,287,4,9172 SH,394 GROVE,0,0,2,2\n4,Side,540,2370,2,SDL 1020 SHG,,2,2,2,2\n5,Back,130,470,3,SDL 1020 SHG,,0,0,0,0\n`,
  stock:`W,H,QTY,Material,Label,Price\n1210,2430,100,DW,,1800\n1210,2430,100,MDF,,1200\n1210,2430,100,SDL 1020 SHG,,2100\n1210,2430,100,SDL 1020 SHG 18MM BOARD,,2500\n`
};
const CSV_HINTS={
  panels:`Tab, comma or Excel file. Header row detected automatically.\nColumns: Sr. No.  Component  W  H  QTY  Material  Remark  L  R  T  B  Room  Item\n\nSr. No. is optional — auto-assigned if blank.\nComponent, Remark, Room, Item are optional — printed on stickers.\nL R T B = edge-band thickness (mm) per side. Optional; loads into the EBand modal.\n\nExample:\n1\tTop\t1980\t350\t1\t9172 SH\t1980 GROVE\t2\t2\t2\t0`,
  stock:`Tab or comma separated. First row (header) is skipped automatically.\nColumns: W  H  QTY  Material  Label  Price\n\nExample:\n1210\t2430\t100\tDW\t\t1800\n1210\t2430\t100\tMDF\t\t1200`
};
function openCSV(t){csvTarget=t;document.getElementById('csv-modal-title').textContent=t==='panels'?'Import Panels':'Import Stock Sheets';document.getElementById('csv-hint').textContent=CSV_HINTS[t];document.getElementById('csv-textarea').value='';document.getElementById('csv-file-input').value='';document.getElementById('csv-file-input').accept='.csv,.xlsx,.xls,.txt';document.getElementById('csv-modal').style.display='flex'}
function closeCSV(){document.getElementById('csv-modal').style.display='none'}
function loadCSVFile(e){
  const f=e.target.files[0];if(!f)return;
  const isXlsx=f.name.match(/\.(xlsx|xls)$/i);
  if(isXlsx){
    const doRead=()=>{
      const r=new FileReader();
      r.onload=ev=>{
        const wb=XLSX.read(ev.target.result,{type:'array'});
        const ws=wb.Sheets[wb.SheetNames[0]];
        document.getElementById('csv-textarea').value=XLSX.utils.sheet_to_csv(ws);
      };
      r.readAsArrayBuffer(f);
    };
    if(typeof XLSX==='undefined'){
      const s=document.createElement('script');
      s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      s.onload=doRead;
      document.head.appendChild(s);
    } else { doRead(); }
  } else {
    const r=new FileReader();
    r.onload=ev=>document.getElementById('csv-textarea').value=ev.target.result;
    r.readAsText(f);
  }
}
function parseLine(line){const delim=line.includes('\t')?'\t':',';const res=[];let cur='',inQ=false;for(const c of line){if(c==='"'){inQ=!inQ}else if(c===delim&&!inQ){res.push(cur.trim());cur=''}else{cur+=c}}res.push(cur.trim());return res}

function isHeaderRow(cols){
  // A row is a header if the first two columns are NOT parseable as positive numbers
  return isNaN(parseFloat(cols[0]))||isNaN(parseFloat(cols[1]))||parseFloat(cols[0])<=0||parseFloat(cols[1])<=0;
}

// Build a column-index map from a header row. Returns null if the row
// doesn't look like a header (i.e. no recognisable column names).
function mapHeader(cols){
  const norm = s => String(s||'').trim().toLowerCase().replace(/[\s._()]/g,'');
  const map = {};
  cols.forEach((c,i)=>{
    const k = norm(c);
    if(k==='srno'||k==='sr'||k==='serial'||k==='no'||k==='sno') map.srNo=i;
    else if(k==='component'||k==='comp'||k==='part') map.component=i;
    else if(k==='w'||k==='width') map.w=i;
    else if(k==='h'||k==='height') map.h=i;
    else if(k==='qty'||k==='quantity'||k==='q') map.qty=i;
    else if(k==='material'||k==='mat'||k==='board') map.material=i;
    else if(k==='remark'||k==='remarks'||k==='label'||k==='note') map.remark=i;
    else if(k==='room'||k==='roomname') map.room=i;
    else if(k==='item'||k==='itemname'||k==='furniture') map.item=i;
    else if(k==='unit'||k==='unitname'||k==='unittype') map.unit=i;
    // Edge-band columns. Accept "l","leband","ledgeband", etc. — leading letter wins.
    else if(k==='l'||k==='leband'||k==='ledgeband'||k==='left') map.l=i;
    else if(k==='r'||k==='reband'||k==='redgeband'||k==='right') map.r=i;
    else if(k==='t'||k==='teband'||k==='tedgeband'||k==='top') map.t=i;
    else if(k==='b'||k==='beband'||k==='bedgeband'||k==='bottom') map.b=i;
  });
  // Valid header must at least locate W and H.
  return (map.w!=null && map.h!=null) ? map : null;
}

function applyCSV(){
  const raw=document.getElementById('csv-textarea').value.trim();if(!raw){closeCSV();return}
  let imported=0,errors=0,autoSr=0;
  const lines=raw.split('\n');
  const errCheck=document.getElementById('error-check-toggle')?.checked!==false;
  const hardErrors=[];const warnings=[];

  // Try to read a header from the first non-empty line (panels only).
  let hdr=null, startLine=0;
  if(csvTarget==='panels'){
    for(let i=0;i<lines.length;i++){
      const t=lines[i].trim(); if(!t) continue;
      hdr=mapHeader(parseLine(t));
      startLine=i+ (hdr?1:0);
      break;
    }
  }

  _panelBatch++;      // draw the panel table once, after the loop
  try{
  for(let i=startLine;i<lines.length;i++){
    const t=lines[i].trim();if(!t)continue;
    const cols=parseLine(t);

    if(csvTarget!=='panels'){
      // Stock: W,H,QTY,Material,Label,Price
      if(isHeaderRow(cols))continue;
      const W=parseFloat(cols[0]),H=parseFloat(cols[1]);
      const qty=parseInt(cols[2])>0?parseInt(cols[2]):'',mat=(cols[3]||'Plywood').trim()||'Plywood';
      const lbl=(cols[4]||'').trim(),price=parseFloat(cols[5])||0;
      if(W>0&&H>0){addStock(lbl,d2mm(W),d2mm(H),qty,mat,price);imported++;}else errors++;
      continue;
    }

    // ── PANELS ──
    let srNo,component='',remark='',W,H,qty,mat,band={l:0,r:0,t:0,b:0},info=null;

    if(hdr){
      // Header-mapped columns (robust to new order + Component + LRTB).
      const g = k => hdr[k]!=null ? (cols[hdr[k]]||'').trim() : '';
      srNo      = g('srNo') || null;
      component = g('component');
      W         = parseFloat(g('w'));
      H         = parseFloat(g('h'));
      qty       = Math.max(1, parseInt(g('qty'))||1);
      mat       = g('material')||'Plywood';
      remark    = g('remark');
      band = { l:parseFloat(g('l'))||0, r:parseFloat(g('r'))||0, t:parseFloat(g('t'))||0, b:parseFloat(g('b'))||0 };
      info = { room:g('room'), item:g('item'), unit:g('unit') };
    } else {
      // No header — fall back to legacy positional detection.
      if(isHeaderRow(cols))continue;
      const col0n=parseFloat(cols[0]), col1n=parseFloat(cols[1]), col2n=parseFloat(cols[2]);
      const col0isSerial = Number.isInteger(col0n) && col0n>0 && col0n<10000;
      const isNewFormat = col0isSerial && !isNaN(col1n) && col1n>0 && !isNaN(col2n) && col2n>0;
      if(isNewFormat){
        // Legacy new: Sr.No, W, H, QTY, Material, Remark
        srNo=cols[0]?cols[0].trim():null;
        W=col1n;H=col2n;qty=Math.max(1,parseInt(cols[3])||1);
        mat=(cols[4]||'Plywood').trim()||'Plywood';remark=(cols[5]||'').trim();
      } else {
        // Legacy old: W, H, QTY, Material, Remark
        W=col0n;H=col1n;qty=Math.max(1,parseInt(cols[2])||1);
        mat=(cols[3]||'Plywood').trim()||'Plywood';remark=(cols[4]||'').trim();srNo=null;
      }
    }
    if(!mat) mat='Plywood';

    if(errCheck){
      const rowNum=i+1;
      if(!W||!H||W<=0||H<=0){hardErrors.push(`Row ${rowNum} — Size is 0 or missing`);errors++;continue;}
      if(isNaN(W)||isNaN(H)){hardErrors.push(`Row ${rowNum} — Non-numeric size`);errors++;continue;}
      if(optUnit()==='mm' && W<100&&H<100) warnings.push(`Row ${rowNum} — Size ${W}×${H} looks like inches, not mm`);
      if(optUnit()==='mm' && (W<50||H<50)) warnings.push(`Row ${rowNum} — Very small panel (${W}×${H}mm) — typo?`);
      if(qty>50) warnings.push(`Row ${rowNum} — Qty ${qty} is unusually high`);
    }

    if(W>0&&H>0){
      const finalSr=srNo||(++autoSr);
      addPanel(remark,d2mm(W),d2mm(H),qty,mat,true,finalSr,component,band,info);
      imported++;
    } else errors++;
  }
  } finally { if(--_panelBatch===0 && imported) renderPanels(); }

  closeCSV();
  if(csvTarget==='panels') autoPopulateStock();

  if(hardErrors.length||warnings.length){
    const msg=[];
    if(hardErrors.length) msg.push(`🔴 ${hardErrors.length} error(s):\n${hardErrors.slice(0,5).join('\n')}`);
    if(warnings.length) msg.push(`🟡 ${warnings.length} warning(s):\n${warnings.slice(0,5).join('\n')}`);
    if(imported) msg.push(`✓ ${imported} rows imported`);
    alert(msg.join('\n\n'));
  } else if(errors) {
    alert(`Imported ${imported}. ${errors} rows skipped (invalid data).`);
  }
}

function downloadSampleCSV(){
  if(csvTarget==='panels' && typeof XLSX !== 'undefined'){
    // Download as Excel for panels
    const data=[
      ['Sr. No.','Component','W','H','QTY','Material','Remark','L','R','T','B'],
      [1,'Top',1980,350,1,'9172 SH','1980 GROVE',2,2,2,0],
      [2,'Bottom',280,330,2,'9172 SH','280 GROVE',2,2,0,0],
      [3,'Shelf',394,287,4,'9172 SH','394 GROVE',0,0,2,2],
      [4,'Side',540,2370,2,'SDL 1020 SHG','',2,2,2,2],
      [5,'Back',130,470,3,'SDL 1020 SHG','',0,0,0,0],
    ];
    const ws=XLSX.utils.aoa_to_sheet(data);
    const wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,'Panels',ws);
    XLSX.writeFile(wb,'sample_panels.xlsx');
  } else {
    const data=CSV_SAMPLES[csvTarget];
    const fname=csvTarget==='panels'?'sample_panels.csv':'sample_stock.csv';
    const blob=new Blob([data],{type:'text/csv'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fname;a.click();
    URL.revokeObjectURL(a.href);
  }
}