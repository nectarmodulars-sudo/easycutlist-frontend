/* LayoutKaro · Editor screen
   Cutlist Builder style inputs, 3D view, elevations, output sizes, hardware for one item.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
let vtab = '3d';
const field = (lbl,key,val,ex) => `<div class="f"><label for="in-${key}">${lbl}</label><input id="in-${key}" data-k="${key}" type="number" inputmode="numeric" value="${val}" ${ex||''}></div>`;
const selectF = (lbl,key,opts,val) => `<div class="f"><label for="in-${key}">${lbl}</label><select id="in-${key}" data-k="${key}">${opts.map(([v,t]) => `<option value="${v}"${String(v)===String(val)?' selected':''}>${esc(t)}</option>`).join('')}</select></div>`;
function renderEditor(){
  if (!ITEMS().length){ toast('No units in this project yet. Add one from Studio → Units or the quote.'); setTimeout(() => go(S.lastScreen && S.lastScreen !== 'editor' ? S.lastScreen : 'studio'), 0); return; }
  if (!byId(selId)) selId = ITEMS()[0].id;
  const it = byId(selId);
  $('ed-cat').textContent = TYPES[it.type].cat; $('ed-name').textContent = it.name;
  $('ed-pick').innerHTML = ITEMS().map(i => `<option value="${i.id}"${i.id===selId?' selected':''}>${esc(i.room)} · ${esc(i.name)}</option>`).join('');
  const isBed = it.type==='bed', noSh = ['bed','study','dresser','side','murphy','foldtable'].includes(it.type);
  let h = `<h3>INPUT AREA · DIMENSIONS</h3><div class="note"><b>${esc(it.room)}</b> · placed by the layout. Changes update the 3D, the plan and the quote.</div>`;
  h += isBed ? field('Width','W',it.W,'step="10"') + field('Length','D',it.D,'step="10"') + field('Height','H',it.H,'step="10"') : field('Width','W',it.W,'step="10"') + field('Height','H',it.H,'step="10"') + field('Depth','D',it.D,'step="10"');
  if (it.type==='wardrobe') h += field('Loft height (0 = none)','loft',it.loft||0,'step="50"');
  if (it.elev !== undefined) h += field('Mounted at (from floor)','elev',it.elev,'step="10"');
  h += '<h4>Internals</h4>';
  if (!noSh) h += field('Shutters','sh',it.sh,'min="0" max="12"') + (hasDoors(it) ? `<div class="f"><label for="in-shauto">Shutters by width (auto)</label><input id="in-shauto" type="checkbox" style="width:auto"${doorsAuto(it) ? ' checked' : ''}></div>` : '');
  if (it.type==='wardrobe') h += selectF('Shutter type','slide',[[1,'Sliding'],[0,'Hinged']],it.slide?1:0);
  if (!['bed','murphy','foldtable','side','dresser'].includes(it.type)) h += field('Shelves','shelves',it.shelves,'min="0" max="10"');
  if (!['bed','murphy','foldtable','wall'].includes(it.type) || it.id==='b4') h += field('Drawers','dr',it.dr,'min="0" max="6"');
  if (isBed) h += selectF('Storage','hyd',[[1,'Hydraulic lift'],[0,'Box (no storage)']],it.hyd?1:0);
  if (it.type==='murphy') h += selectF('Fold-down desk','desk',[[1,'Yes'],[0,'No']],it.desk?1:0);
  h += '<h4>Materials</h4>' + selectF('Laminate','lam',LAMS.map(l => [l.code, l.code+' · '+l.name]),it.lam) + selectF('Shutter finish','fin',Object.keys(FINISH).map(k => [k, FINISH[k].n]),it.fin) + selectF('Carcass','car',Object.keys(CARCASS).map(k => [k, CARCASS[k].n]),it.car);
  h += `<div class="note">Laminate codes come from your <b>Laminates</b> list (☰ menu).</div>`;
  $('inp').innerHTML = h;
  renderViews();
}
function renderViews(){
  const it = byId(selId);
  if (vtab==='3d') draw2();
  if (vtab==='front') $('elevF').innerHTML = elevation(it, false);
  if (vtab==='int') $('elevI').innerHTML = elevation(it, true);
  if (vtab==='cut') cutlist(it);
  if (vtab==='hw') hwTable(it);
  if (vtab==='panels' && typeof renderPanels === 'function') renderPanels(it);
}
function draw2(){
  if (!has3D) return;
  if (!R2){ R2 = makeView($('v2'), '#1A1A1D'); }
  if (R2.floor) R2.scene.remove(R2.floor);
  R2.floor = new THREE.Mesh(new THREE.PlaneGeometry(600,600), real ? mats().wood : mats().floor2); R2.floor.rotation.x = -Math.PI/2; R2.floor.receiveShadow = true; R2.scene.add(R2.floor);
  if (R2.item) R2.scene.remove(R2.item);
  const it = byId(selId), g = buildItem(it, {open:true}); if (it.elev) g.position.y = 0; R2.item = g; R2.scene.add(g);
  const bb = new THREE.Box3().setFromObject(g), sz = new THREE.Vector3(), c = new THREE.Vector3(); bb.getSize(sz); bb.getCenter(c);
  const s = Math.max(sz.x, sz.y, sz.z);
  R2.controls.target.copy(c); R2.camera.position.set(c.x+s*0.75, c.y+s*0.35, c.z+s*1.35); R2.controls.update(); R2.size();
}
function cutlist(it){
  const ps = parts(it);
  $('cut').innerHTML = `<thead><tr><th>Component</th><th class="n">W</th><th class="n">H</th><th class="n">Qty</th><th>Material</th></tr></thead><tbody>` + ps.map(p => `<tr><td>${esc(p.c)}</td><td class="n">${p.w}</td><td class="n">${p.h}</td><td class="n">${p.q}</td><td>${esc(p.m)}</td></tr>`).join('') + '</tbody>';
  const n = ps.reduce((a,p)=>a+p.q,0), area = ps.reduce((a,p)=>a+p.w*p.h*p.q,0)/1e6;
  $('cutsum').innerHTML = `<span><b>${ps.length}</b> components</span><span><b>${n}</b> panels</span><span><b>${area.toFixed(2)} m²</b> of board</span>`;
  lockPane(document.querySelector('[data-pane="cut"]'), 'Unlock the cutting list');
}
function hwTable(it){
  const l = hardware(it);
  $('hwt').innerHTML = `<thead><tr><th>Hardware</th><th class="n">Qty</th><th class="n">Rate ₹</th><th class="n">Amount ₹</th></tr></thead><tbody>` + (l.length ? l.map(h => `<tr><td>${h[0]}</td><td class="n">${h[1]}</td><td class="n">${fmt(h[2])}</td><td class="n">${fmt(h[1]*h[2])}</td></tr>`).join('') : '<tr><td colspan="4" style="color:var(--ink2)">No hardware for this item.</td></tr>') + '</tbody>';
}
LK.on('click', '.vtab', (e, el) => { vtab = el.dataset.v; document.querySelectorAll('.vtab').forEach(b => b.setAttribute('aria-selected', String(b === el))); document.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== vtab); renderViews(); }, 'editor');
LK.on('change', '#ed-pick', (e, el) => { selId = el.value; renderEditor(); }, 'editor');
LK.on('change', '#inp [data-k]', (e, el) => {
  const k = el.dataset.k, it = byId(selId); let v = el.value;
  if (!['lam','fin','car'].includes(k)){
    v = Math.max(0, Math.round(+v || 0));
    const lim = {W:[300,3600], H:[300,2700], D:[150,2100], loft:[0,900], sh:[0,12], shelves:[0,10], dr:[0,6], elev:[0,2400]}[k]; if (lim) v = Math.min(lim[1], Math.max(lim[0], v));
    if (k === 'sh' && it.type === 'wardrobe' && it.slide) v = 2;
  }
  const was = doorsWas(it);
  if (k === 'sh' && hasDoors(it)) fixDoors(it, v); else it[k] = v;
  if (k === 'W') fitDoors(it, was);
  addItem3D(it); highlight(); renderEditor(); toast('Updated ' + it.name + '. Plan, 3D and quote follow.');
}, 'editor');
LK.on('change', '#in-shauto', (e, el) => { const it = byId(selId); autoDoors(it, el.checked); addItem3D(it); highlight(); renderEditor(); toast(el.checked ? 'Doors follow the width: about one per 450–500 mm.' : 'Doors stay at ' + (it.sh || 0) + '.'); }, 'editor');
LK.screen('editor', {show: renderEditor});
