/* LayoutKaro · Studio · menus
   Toolbar menus (Rooms ▾, Units ▾, Objects ▾) and the settings gear (units, snap, grid, show/hide).
   Uses: data/presets, studio-pointer (startPlace)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
function openStMenu(which, anchor){
  const m = $('stMenu'); if (!m) return;
  if (!m.hidden && m.dataset.which === which){ closeStMenu(); return; }
  m.dataset.which = which; let h = '';
  if (which === 'rooms') h = `<input class="st-in st-search" placeholder="Search rooms…" data-msearch aria-label="Search rooms"><div class="st-mgrid">${ROOM_GROUPS.map(([g, l]) => `<div class="st-mg"><h5>${g}</h5>${l.map(([k, n]) => `<button type="button" data-mroom="${k}">${n}</button>`).join('')}</div>`).join('')}</div>`;
  else if (which === 'units') h = `<div class="row" style="gap:8px;margin-bottom:8px"><input class="st-in st-search" placeholder="Search units…" data-msearch aria-label="Search units" style="flex:1"><button type="button" class="btn sm gold" data-miimport>＋ Import 3D model</button></div><div class="st-mgrid">${UNIT_PRESETS.map(([g, l], gi) => `<div class="st-mg"><h5>${g}</h5>${l.map((u, i) => `<button type="button" data-munit="${gi}:${i}"><span class="sw" style="background:${lam(u.lam||'MRK-4401').c}"></span>${esc(u.name)}<small>${u.W}×${u.D}</small></button>`).join('')}</div>`).join('')}</div>`;
  else if (which === 'objects') h = `<div class="st-mgrid"><div class="st-mg"><h5>Doors</h5>${DOOR_TYPES.map(t => `<button type="button" data-mop="${t}">${OP_TYPES[t]}<small>${ftin(OP_DEF[t].w)}</small></button>`).join('')}</div>
    <div class="st-mg"><h5>Windows</h5>${WIN_TYPES.map(t => `<button type="button" data-mop="${t}">${OP_TYPES[t]}<small>${ftin(OP_DEF[t].w)}</small></button>`).join('')}</div>
    <div class="st-mg"><h5>Loose furniture · not quoted</h5>${LOOSE_PRESETS.map((l, i) => `<button type="button" data-mloose="${i}">${esc(l.name)}<small>${ftin(l.w)}×${ftin(l.d)}</small></button>`).join('')}</div></div>`;
  else if (which === 'gear') h = `<div class="st-gear">
    <label class="st-check"><input type="checkbox" data-ug="furn" ${UNIT.furn?'checked':''}> Show furniture</label>
    <label class="st-check"><input type="checkbox" data-ug="labels" ${UNIT.labels?'checked':''}> Show room labels</label>
    <label class="st-check"><input type="checkbox" data-ug="dims" ${UNIT.dims?'checked':''}> Show room sizes</label>
    <h5>Units</h5><div class="seg st-seg">${[['ftin','ft-in'],['mm','mm'],['both','Both']].map(([k,l]) => `<button data-um="${k}" aria-pressed="${UNIT.mode===k}">${l}</button>`).join('')}</div>
    <h5>Wall snap angle</h5><div class="seg st-seg">${[[90,'90°'],[45,'45°'],[15,'15°'],[0,'Off']].map(([k,l]) => `<button data-usnap="${k}" aria-pressed="${UNIT.snap===k}">${l}</button>`).join('')}</div>
    <h5>Grid snap</h5><div class="seg st-seg">${[[1,'1"'],[3,'3"'],[6,'6"'],[12,'1\'']].map(([k,l]) => `<button data-ugrid="${k}" aria-pressed="${UNIT.grid===k}">${l}</button>`).join('')}</div>
    <p class="st-muted">Shortcuts: S select · D draw wall · M move view · R rotate · Del remove · Ctrl+Z / Ctrl+Y</p></div>`;
  m.innerHTML = h; m.hidden = false; m.className = 'st-menu ' + (which === 'gear' ? 'gearm' : 'tbm');
  document.querySelectorAll('[data-menu]').forEach(b => b.setAttribute('aria-expanded', String(b.dataset.menu === which)));
  const s = m.querySelector('[data-msearch]'); if (s) s.focus();
}
function closeStMenu(){ const m = $('stMenu'); if (m) m.hidden = true; document.querySelectorAll('[data-menu]').forEach(b => b.setAttribute('aria-expanded', 'false')); }
LK.on('click', '[data-menu]', (e, el) => { if (ST.is3d && el.dataset.menu !== 'gear') set3d(false); openStMenu(el.dataset.menu); }, 'studio menus');
LK.on('keydown', '[data-msearch]', (e, el) => { if (e.key !== 'Escape') return false; closeStMenu(); el.blur(); }, 'studio menus');
LK.on('input', '[data-msearch]', (e, el) => { const q = el.value.trim().toLowerCase(); $('stMenu').querySelectorAll('.st-mg button').forEach(b => b.hidden = q && !b.textContent.toLowerCase().includes(q)); }, 'studio menus');
LK.on('click', '[data-mroom]', (e, el) => { ST.roomType = el.dataset.mroom; closeStMenu(); setTool('room'); }, 'studio menus');
LK.on('click', '[data-munit]', (e, el) => { const [g, i] = el.dataset.munit.split(':').map(Number); closeStMenu(); startPlace({unit: clone(UNIT_PRESETS[g][1][i])}); }, 'studio menus');
LK.on('click', '[data-mloose]', (e, el) => { closeStMenu(); startPlace({loose: clone(LOOSE_PRESETS[+el.dataset.mloose])}); }, 'studio menus');
LK.on('click', '[data-mop]', (e, el) => { const t = el.dataset.mop, d = OP_DEF[t]; closeStMenu(); startPlace({op:{type:t, w:d.w, h:d.h, sill:d.sill||0}}); }, 'studio menus');
LK.on('change', '[data-ug]', (e, el) => { UNIT[el.dataset.ug] = el.checked; saveUnits(); renderCanvas(); }, 'studio menus');
LK.on('click', '[data-um]', (e, el) => { UNIT.mode = el.dataset.um; saveUnits(); openStMenu('gear'); openStMenu('gear'); renderCanvas(); renderStPanel(); renderStLeft(); }, 'studio menus');
LK.on('click', '[data-usnap]', (e, el) => { UNIT.snap = +el.dataset.usnap; saveUnits(); openStMenu('gear'); openStMenu('gear'); }, 'studio menus');
LK.on('click', '[data-ugrid]', (e, el) => { UNIT.grid = +el.dataset.ugrid; saveUnits(); openStMenu('gear'); openStMenu('gear'); }, 'studio menus');
document.addEventListener('pointerdown', e => { const m = $('stMenu'); if (m && !m.hidden && !e.target.closest('#stMenu,[data-menu]')) closeStMenu(); });
function saveUnits(){ try { localStorage.setItem('layoutkaro_units', JSON.stringify(UNIT)); } catch (e) {} }
try { Object.assign(UNIT, JSON.parse(localStorage.getItem('layoutkaro_units') || '{}')); } catch (e) {}

LK.hook('menus.close', closeStMenu);
