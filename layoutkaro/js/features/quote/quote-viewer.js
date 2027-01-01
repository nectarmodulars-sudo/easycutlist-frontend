/* LayoutKaro · Quote · side viewer
   One unit on the right of the screen: 3D, 2D front / inside, its place on the plan, and in the 3D house.
   Uses: three/house3d (buildHouseInto), studio-render (renderCanvas), drawings/item-elevation
   Hooks: listens quote.table, quote.changed, quote.shown, models.loaded
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---- side viewer: one unit in 3D or as 2D drawings, on the right of the same screen ----
const QV = {id:null, tab:'3d', R:null};
function qViewOpen(id, tab){
  const it = byId(id); if (!it) return;
  QV.id = id; QV.tab = tab || QV.tab; if ((QV.tab === 'plan' || QV.tab === 'house') && (it.offPlan || !(PLAN().rooms || []).length)) QV.tab = '3d';
  let d = $('qview');
  if (!d){ d = document.createElement('aside'); d.id = 'qview'; d.className = 'qview'; document.querySelector('[data-screen="quote"]').appendChild(d); }
  d.hidden = false; document.body.classList.add('qv-open');
  d.innerHTML = `<div class="qv-h"><div><b>${esc(it.name)}</b><span>${esc(it.room)} · ${esc(sizeText(it))}</span></div>
      <button type="button" class="qib" data-qvnav="-1" title="Previous unit">‹</button><button type="button" class="qib" data-qvnav="1" title="Next unit">›</button><button type="button" class="qib" id="qvClose" title="Close (Esc)">✕</button></div>
    <div class="qv-tabs">${[['3d','3D'],['front','2D front'],['int','2D inside'],...(it.offPlan || !(PLAN().rooms || []).length ? [] : [['plan','In plan'],['house','In 3D house']])].map(([k,l]) => `<button type="button" data-qvtab="${k}" aria-pressed="${QV.tab===k}">${l}</button>`).join('')}<span class="sp"></span><button type="button" class="qv-ed" data-edit="${it.id}">Open in editor ✎</button></div>
    <div class="qv-body" id="qvBody"></div>`;
  qViewDraw();
  document.querySelectorAll('#qt tr.qsel').forEach(r => r.classList.remove('qsel'));
  const b = document.querySelector(`#qt [data-qview^="${id}:"]`); if (b) b.closest('tr').classList.add('qsel');
}
function qViewDraw(){
  const it = byId(QV.id), body = $('qvBody'); if (!it || !body) return;
  if (QV.tab === '3d'){
    if (!has3D){ body.innerHTML = '<p class="st-muted" style="padding:20px">3D could not load in this browser.</p>'; return; }
    if (!QV.el3d){ QV.el3d = document.createElement('div'); QV.el3d.className = 'qv-3d'; }
    body.innerHTML = ''; body.append(QV.el3d); body.insertAdjacentHTML('beforeend', '<p class="qv-tip">Drag to turn · scroll to zoom · right-drag to pan</p>');
    if (!QV.R) QV.R = makeView(QV.el3d, '#1A1A1D');
    const R = QV.R;
    if (R.floor) R.scene.remove(R.floor);
    R.floor = new THREE.Mesh(new THREE.PlaneGeometry(600,600), real ? mats().wood : mats().floor2); R.floor.rotation.x = -Math.PI/2; R.floor.receiveShadow = true; R.scene.add(R.floor);
    if (R.item) R.scene.remove(R.item);
    const g = buildItem(it, {open:true}); R.item = g; R.scene.add(g);
    const bb = new THREE.Box3().setFromObject(g), sz = new THREE.Vector3(), c = new THREE.Vector3(); bb.getSize(sz); bb.getCenter(c);
    const sm = Math.max(sz.x, sz.y, sz.z);
    R.controls.target.copy(c); R.camera.position.set(c.x+sm*0.75, c.y+sm*0.35, c.z+sm*1.35); R.controls.update(); R.size(); requestAnimationFrame(() => R.size());
  } else if (QV.tab === 'plan') qViewPlan(it, body);
  else if (QV.tab === 'house') qViewHouse(it, body);
  else body.innerHTML = `<div class="qv-2d">${elevation(it, QV.tab === 'int')}</div>`;
}
// the unit's place on the floor plan: room framed, unit outlined in gold
function qViewPlan(it, body){
  syncPlan();
  const pl = PLAN(), room = pl.rooms.find(r => r.name === it.room), b = planBox(pl);
  const [x0, y0, w0, h0] = room ? room.r : [b.x0, b.y0, b.w, b.h];
  body.innerHTML = `<div class="qv-plan"><svg id="qvPlanSvg"></svg></div><p class="qv-tip"><button type="button" class="qv-ed" id="qvWhole">${QV.whole ? 'Zoom to ' + esc(it.room) : 'Show whole plan'}</button> · unit outlined in gold</p>`;
  const box = body.querySelector('.qv-plan'), W = box.clientWidth || 480, H = box.clientHeight || 480, svg = $('qvPlanSvg');
  const [fx, fy, fw, fh] = QV.whole ? [b.x0, b.y0, b.w, b.h] : [x0, y0, w0, h0], pad = QV.whole ? 30 : 40;
  const save = {view:ST.view, sel:ST.sel, d:ST.draw, p:ST.place};
  ST.view = {cx: fx + fw/2, cy: fy + fh/2, k: Math.min(W / (fw + pad*2), H / (fh + pad*2))}; ST.sel = {k:'item', id:it.id}; ST.draw = null; ST.place = null;
  try { renderCanvas({svg, w:W, h:H, export:true}); } finally { Object.assign(ST, {view:save.view, sel:save.sel, draw:save.d, place:save.p}); }
  svg.setAttribute('width', W); svg.setAttribute('height', H);
  const [rx, ry, rw, rh] = itemRect(it), k = Math.min(W / (fw + pad*2), H / (fh + pad*2));
  svg.insertAdjacentHTML('beforeend', `<rect x="${rx-4/k}" y="${ry-4/k}" width="${rw+8/k}" height="${rh+8/k}" rx="${3/k}" fill="none" stroke="#ECB22E" stroke-width="${3/k}" class="qv-pulse"/>`);
}
// the whole house in 3D with this unit outlined, camera on its room
function qViewHouse(it, body){
  if (!has3D){ body.innerHTML = '<p class="st-muted" style="padding:20px">3D could not load in this browser.</p>'; return; }
  if (!QV.elH){ QV.elH = document.createElement('div'); QV.elH.className = 'qv-3d'; }
  body.innerHTML = ''; body.append(QV.elH); body.insertAdjacentHTML('beforeend', '<p class="qv-tip">Unit outlined in gold · walls kept low so you can see in · drag to look around</p>');
  if (!QV.RH) QV.RH = makeView(QV.elH);
  buildHouseInto(QV.RH, {low: true, select: it.id});
  const R = QV.RH, room = PLAN().rooms.find(r => r.name === it.room), b = planBox();
  const [x, z, w, d] = room ? room.r : [b.x0, b.y0, b.w, b.h], sm = Math.max(w, d);
  const g = R.groups && R.groups[it.id], c = new THREE.Vector3(x + w/2, 20, z + d/2);
  if (g){ new THREE.Box3().setFromObject(g).getCenter(c); }
  // gold marker: outline box plus a pin above the unit, so it stands out from any angle
  if (R.mark) R.house.remove(R.mark);
  if (g){
    const bb = new THREE.Box3().setFromObject(g), sz = new THREE.Vector3(); bb.getSize(sz);
    const mk = new THREE.Group(), gold = new THREE.LineBasicMaterial({color:0xECB22E});
    const ol = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(sz.x+4, sz.y+4, sz.z+4)), gold); ol.position.copy(c); mk.add(ol);
    const pin = new THREE.Mesh(new THREE.ConeGeometry(5, 12, 16), new THREE.MeshBasicMaterial({color:0xECB22E})); pin.rotation.x = Math.PI; pin.position.set(c.x, bb.max.y + 22, c.z); mk.add(pin);
    R.mark = mk; R.house.add(mk);
    R.tick = ts => { pin.position.y = bb.max.y + 22 + Math.sin(ts/260)*4; R.controls.update(); };
  }
  const dd = Math.max(sm*0.75, 130); R.camera.position.set(c.x + dd*0.25, c.y + dd*0.95, c.z + dd*0.85); R.controls.target.copy(c); R.controls.update(); R.size(); requestAnimationFrame(() => R.size());
}
function qViewClose(){ QV.id = null; const d = $('qview'); if (d) d.hidden = true; document.body.classList.remove('qv-open'); document.querySelectorAll('#qt tr.qsel').forEach(r => r.classList.remove('qsel')); }
LK.on('click', '[data-qview]', (e, el) => { const [id, tab] = el.dataset.qview.split(':'); if (QV.id === id && QV.tab === tab && !$('qview').hidden) qViewClose(); else qViewOpen(id, tab); }, 'quote');
LK.on('click', '[data-qvtab]', (e, el) => { QV.tab = el.dataset.qvtab; document.querySelectorAll('[data-qvtab]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); qViewDraw(); }, 'quote');
LK.on('click', '[data-qvnav]', (e, el) => { const a = QITEMS(), i = a.findIndex(x => x.id === QV.id); if (!a.length) return; qViewOpen(a[(i + +el.dataset.qvnav + a.length) % a.length].id); }, 'quote');
LK.on('click', '#qvClose', qViewClose, 'quote');
LK.on('click', '#qvWhole', () => { QV.whole = !QV.whole; qViewDraw(); }, 'quote');
LK.on('keydown', null, e => { if (S.screen !== 'quote' || e.key !== 'Escape' || !QV.id || !$('modal').hidden) return false; qViewClose(); }, 'quote');

// keep the panel in step with the table
LK.hook('quote.table', () => document.querySelectorAll('#qt tr[data-row]').forEach(r => r.classList.toggle('qsel', r.dataset.row === QV.id)));
LK.hook('quote.changed', () => { if (!QV.id) return; const it = byId(QV.id); if (it && !it.noQuote) qViewOpen(QV.id); else qViewClose(); });
LK.hook('quote.shown', () => { if (QV.id && byId(QV.id)) qViewOpen(QV.id); else qViewClose(); });
LK.hook('models.loaded', () => { if (S.screen === 'quote' && QV.id) qViewDraw(); });
LK.beforeGo.push(s => { if (s !== 'quote') document.body.classList.remove('qv-open'); });
