/* LayoutKaro · Studio · right-click menu (units, furniture, walls, doors / windows, rooms)
   edit size, rotate right / left, replace with another object (incl. My 3D models, or import one), duplicate, open in editor, delete.
   Right-click a unit in 3D opens the same menu (studio-3d-walls → ctxMenuAt). */
'use strict';
function ctxClose(){ const m = $('stCtx'); if (m) m.hidden = true; }
function ctxOpen(e){
  const h = hitAt(e); if (!['item','loose','wall','op','room'].includes(h.k)){ ctxClose(); return; }
  e.preventDefault(); select(h.k, h.id); ctxMenuAt(e, h.k);
}
// the menu for what is selected now, at the mouse (also used by right-click in 3D: studio-3d-walls)
function ctxMenuAt(e, kind){
  const h = {k: kind};
  let m = $('stCtx'); if (!m){ m = document.createElement('div'); m.id = 'stCtx'; m.className = 'st-ctx'; m.setAttribute('role', 'menu'); document.body.appendChild(m); }
  const it = h.k === 'item', o = selObj();
  const other = {wall: [['winv', '◌', o && o.inv ? 'Make solid wall' : 'Make invisible (open boundary)'], ['sep'], ['del','✕','Delete wall']],
    op: [['rotr','⇋','Flip side / swing'], ['sep'], ['del','✕','Delete ' + (o && /win|vent|bay/.test(o.type) ? 'window' : 'opening')]],
    room: [['radd','＋','Add unit / furniture…'], ['rfur','✦','Furnish this room'], ['elev','▥','Wall elevation…'], ['sep'], ['del','✕','Delete room (and its units)']]}[h.k];
  m.innerHTML = (other || [['size','✎','Edit size…'], ['rotr','⟳','Rotate right'], ['rotl','⟲','Rotate left'], ['rot180','⇅','Rotate 180°'], ['repl','⇄','Replace with…'], ['dup','⧉','Duplicate'], ...(it && o && o.model ? [['fin','🎨','Finishes…']] : []), ...(it ? [['ed','⚙','Open in unit editor'], ['elev','▥','Wall elevation…']] : []), ['sep'], ['del','✕','Delete']])
    .map(([k, i, l]) => k === 'sep' ? '<hr>' : `<button type="button" role="menuitem" data-ctx="${k}"${k === 'del' ? ' class="del"' : ''}><span>${i}</span>${l}${k === 'rotr' ? '<kbd>R</kbd>' : k === 'del' ? '<kbd>Del</kbd>' : ''}</button>`).join('');
  m.hidden = false;
  const W = m.offsetWidth, H = m.offsetHeight; m.style.left = Math.min(e.clientX, innerWidth - W - 8) + 'px'; m.style.top = Math.min(e.clientY, innerHeight - H - 8) + 'px';
}
document.addEventListener('contextmenu', e => { if (!e.target.closest || !e.target.closest('#stSvg')) return; try { ctxOpen(e); } catch (err) { LK.fail('studio menu', err); } });
document.addEventListener('pointerdown', e => { if (!e.target.closest || !e.target.closest('#stCtx')) ctxClose(); }, true);
LK.on('keydown', null, e => { if (e.key !== 'Escape' || !$('stCtx') || $('stCtx').hidden) return false; ctxClose(); }, 'studio menu');

LK.on('click', '[data-ctx]', (e, el) => {
  const k = el.dataset.ctx, s = ST.sel; ctxClose(); if (!s) return;
  if (k === 'rotr') rotateSel(1); else if (k === 'rotl') rotateSel(-1); else if (k === 'rot180') rotateSel(2);
  else if (k === 'del') removeSel();
  else if (k === 'dup') ctxDup();
  else if (k === 'ed'){ selId = s.id; go('editor'); }
  else if (k === 'fin') LK.emit('model.finish', selObj());
  else if (k === 'size') ctxSize();
  else if (k === 'repl') ctxReplace();
  else if (k === 'elev' && typeof elevOpen === 'function'){ const o = selObj(); if (s.k === 'room') elevOpen(o.id); else { const r = roomByName(o.room); if (r){ EV.sel = o.id; elevOpen(r.id, o.face); } } }
  else if (k === 'radd') ctxAddPick(selObj());
  else if (k === 'rfur'){ const r = selObj(); pushUndo(); const n = furnishInto(r); afterEdit(); toast(n ? n + ' pieces added to ' + r.name + '.' : 'Nothing more fits in ' + r.name + '.'); }
  else if (k === 'winv'){ const w = selObj(); pushUndo(); w.inv = !w.inv; afterEdit(); }
}, 'studio menu');

function ctxDup(){
  const o = selObj(), s = ST.sel, c = clone(o); c.id = uid(s.k === 'item' ? 'i' : 'L');
  if (s.k === 'item'){ const f = footprint(c); if (c.face === 'N' || c.face === 'S') c.x += f.w; else c.y += f.d; } else c.x += c.w;
  const free = slideFree(c, allPieces(), roomByName(o.room));
  pushUndo(); (s.k === 'item' ? ITEMS() : LOOSE()).push(c); select(s.k, c.id); afterEdit(); if (!free) warnClash(c);
}

// ---- edit size: W / H / D for units (mm or ft-in as set in Studio units), W / D for loose ----
function ctxSize(){
  const o = selObj(), s = ST.sel, it = s.k === 'item';
  const v = inch => esc(UNIT.mode === 'mm' ? String(Math.round(inch * 25.4)) : ftin(inch));
  const fld = (k, l, inch) => `<label class="co-f">${l}<input class="t" data-csz="${k}" value="${v(inch)}"></label>`;
  modal(`<div class="mb"><div class="row" style="justify-content:space-between;align-items:center"><h3>Size · ${esc(o.name)}</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <div class="co-g" style="grid-template-columns:repeat(${it ? 3 : 2},1fr)">${it ? fld('W', 'Width', o.W/25.4) + fld('H', 'Height', o.H/25.4) + fld('D', 'Depth', o.D/25.4) : fld('w', 'Width', o.w) + fld('d', 'Depth', o.d)}</div>
    <p style="margin:0;color:var(--ink2);font-size:12.5px">Type 2438, 2438 mm, 8' or 8' 0". The unit stays against its wall.</p>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" id="cszOk">Apply</button></div></div>`);
  setTimeout(() => { const i = document.querySelector('[data-csz]'); if (i){ i.focus(); i.select(); } }, 30);
}
LK.on('click', '#cszOk', () => {
  const o = selObj(), s = ST.sel; if (!o) return closeModal();
  const keep = clone(o), val = {};
  for (const i of document.querySelectorAll('[data-csz]')){ const t = i.value.trim(), n = /mm$/i.test(t) ? parseFloat(t) / 25.4 : parseLen(t), inch = UNIT.mode === 'mm' && /^\d+(\.\d+)?$/.test(t) ? +t / 25.4 : n;
    if (!isFinite(inch) || inch < 4){ toast('Check the ' + i.closest('label').firstChild.textContent.toLowerCase() + '.'); i.focus(); return; } val[i.dataset.csz] = inch; }
  pushUndo();
  if (s.k === 'item'){ const f0 = footprint(o); o.W = Math.round(val.W * 25.4); fitDoors(o, keep); o.H = Math.round(val.H * 25.4); o.D = Math.round(val.D * 25.4);
    const f = footprint(o); if (o.face === 'S') o.y += f0.d - f.d; if (o.face === 'E') o.x += f0.w - f.w; }   // keep the back against its wall
  else { o.w = Math.round(val.w); o.d = Math.round(val.d); }
  const free = slideFree(o, allPieces(), roomByName(o.room));
  closeModal(); afterEdit(); if (!free) warnClash(o); else toast('Size updated.');
}, 'studio menu');
LK.on('keydown', '[data-csz]', e => { if (e.key !== 'Enter') return false; $('cszOk').click(); }, 'studio menu');

// ---- replace with another object ----
function ctxReplace(){
  const o = selObj(), it = ST.sel.k === 'item';
  const list = it ? UNIT_PRESETS.map(([g, l], gi) => `<div class="qa-g"><h5>${esc(g)}</h5>${l.map((u, i) => `<button type="button" data-crep="${gi}:${i}">${esc(u.name)}<small>${u.W}×${u.H}×${u.D} mm</small></button>`).join('')}</div>`).join('')
    : `<div class="qa-g"><h5>Furniture</h5>${LOOSE_PRESETS.map((u, i) => `<button type="button" data-crep="L:${i}">${esc(u.name)}<small>${ftin(u.w)} × ${ftin(u.d)}</small></button>`).join('')}</div>`;
  modal(`<div class="mb"><div class="row" style="justify-content:space-between;align-items:center"><h3>Replace ${esc(o.name)}</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <div class="row" style="gap:8px"><input class="t" placeholder="Search…" id="crepQ" aria-label="Search objects" style="flex:1">${it ? '<button type="button" class="btn sm" data-miimport>＋ Import SketchUp / 3D model</button>' : ''}</div><div class="qa-grid">${list}</div>
    ${it ? '<p style="margin:0;color:var(--ink2);font-size:12.5px">Your imported models are under My 3D models, with their own textures. After importing, right-click the unit → Replace with… again to pick it.</p>' : ''}</div>`);
  $('mcard').classList.add('wide'); setTimeout(() => $('crepQ').focus(), 30);
}
LK.on('input', '#crepQ', (e, el) => { const q = el.value.toLowerCase(); document.querySelectorAll('[data-crep]').forEach(b => b.hidden = q && !b.textContent.toLowerCase().includes(q)); }, 'studio menu');
LK.on('click', '[data-crep]', (e, el) => {
  const o = selObj(), s = ST.sel; if (!o) return closeModal();
  const [g, i] = el.dataset.crep.split(':'), list = s.k === 'item' ? ITEMS() : LOOSE(), at = list.indexOf(o);
  let n;
  if (s.k === 'item'){ const f0 = footprint(o), cx = o.x + f0.w/2, cy = o.y + f0.d/2;
    n = I(Object.assign(clone(UNIT_PRESETS[+g][1][+i]), {id: uid('i'), room: o.room, face: o.face, x: o.x, y: o.y}));
    const f = footprint(n); if (o.face === 'N' || o.face === 'S'){ n.x = Math.round(cx - f.w/2); n.y = o.face === 'N' ? o.y : o.y + f0.d - f.d; } else { n.y = Math.round(cy - f.d/2); n.x = o.face === 'W' ? o.x : o.x + f0.w - f.w; } }
  else { const p = LOOSE_PRESETS[+i]; n = Object.assign(clone(o), {id: uid('L'), name: p.name, kind: p.kind, w: p.w, d: p.d}); n.x = Math.round(o.x + o.w/2 - p.w/2); n.y = Math.round(o.y + o.d/2 - p.d/2); }
  list.splice(at, 1);
  const free = slideFree(n, allPieces(), roomByName(o.room));
  list.splice(at, 0, o); pushUndo(); list.splice(at, 1, n);
  closeModal(); select(s.k, n.id); afterEdit(); if (!free) warnClash(n); else toast(o.name + ' replaced with ' + n.name + '.');
}, 'studio menu');

// ---- right-click a room → add a unit or a piece of furniture into it ----
function ctxAddPick(room){
  if (!room) return; ctxAddPick.room = room.id;
  const units = UNIT_PRESETS.map(([g, l], gi) => `<div class="qa-g"><h5>${esc(g)}</h5>${l.map((u, i) => `<button type="button" data-radd="${gi}:${i}">${esc(u.name)}<small>${u.W}×${u.H}×${u.D} mm</small></button>`).join('')}</div>`).join('');
  const loose = `<div class="qa-g"><h5>Furniture</h5>${LOOSE_PRESETS.map((u, i) => `<button type="button" data-radd="L:${i}">${esc(u.name)}<small>${ftin(u.w)} × ${ftin(u.d)}</small></button>`).join('')}</div>`;
  modal(`<div class="mb"><div class="row" style="justify-content:space-between;align-items:center"><h3>Add to ${esc(room.name)}</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <div class="row" style="gap:8px"><input class="t" placeholder="Search units and furniture…" id="raddQ" aria-label="Search" style="flex:1"><button type="button" class="btn sm" data-miimport>＋ Import 3D model</button></div><div class="qa-grid">${loose}${units}</div>
    <p style="margin:0;color:var(--ink2);font-size:12.5px">It goes on the free wall with the most space. Drag it after to fine-tune.</p></div>`);
  $('mcard').classList.add('wide'); setTimeout(() => $('raddQ').focus(), 30);
}
LK.on('input', '#raddQ', (e, el) => { const q = el.value.toLowerCase(); document.querySelectorAll('[data-radd]').forEach(b => b.hidden = q && !b.textContent.toLowerCase().includes(q)); }, 'studio menu');
LK.on('click', '[data-radd]', (e, el) => {
  const room = PLAN().rooms.find(r => r.id === ctxAddPick.room); if (!room) return closeModal();
  const [g, i] = el.dataset.radd.split(':'), [rx, ry, rw, rh] = room.r; let n, k, free = true;
  if (g === 'L'){ const p = LOOSE_PRESETS[+i]; k = 'loose';
    n = Object.assign({id: uid('L'), room: room.name}, clone(p), {x: Math.round(rx + rw/2 - p.w/2), y: Math.round(ry + rh/2 - p.d/2)});
    free = slideFree(n, allPieces(), room); }
  else { k = 'item'; n = I(Object.assign(clone(UNIT_PRESETS[+g][1][+i]), {id: uid('i')}));
    const L = n.W / 25.4, tall = n.H > 1000 && n.type !== 'wall';
    const best = ['N','E','S','W'].map(sd => ({sd, at: fitOn(room, sd, L, tall, 'center')})).filter(o => o.at !== null);
    if (best.length) placeOn(room, best[0].sd, best[0].at, n);
    else { placeOn(room, 'N', Math.max(0, (rw - L) / 2), n); free = slideFree(n, allPieces(), room); } }
  pushUndo(); (k === 'item' ? ITEMS() : LOOSE()).push(n); closeModal(); select(k, n.id); afterEdit();
  if (!free) warnClash(n); else toast(n.name + ' added to ' + room.name + '. Drag to adjust.');
}, 'studio menu');
