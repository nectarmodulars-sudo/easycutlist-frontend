/* LayoutKaro · Unit editor · Panels tab (SketchUp-like panel editing)
   The unit's front with its insides: add your own shelves and vertical partitions, drag them into place
   (snaps to 10 mm and to other panels), set exact sizes, delete them. "Make shelves editable" turns the
   unit's even shelves into panels you can move one by one.
   Saved on the unit as it.xp = [{id, k: 'shelf'|'part', a, s0, s1, d}] in mm:
   shelf: a = height from the unit's bottom, s0..s1 = from left to right; partition: a = from left, s0..s1 = bottom to top.
   They show in every 3D view and picture, in the cut list (Send to Optimizer), and in the wall elevation.
   Uses: editor (selId, byId, renderViews), three/items3d (buildItem), engine/parts (parts), core (toast)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const XP = {sel: null, drag: null};
const xpList = it => (it.xp = it.xp || []);
const XT = 18;   // board thickness, mm
const xpInner = it => ({x0: XT, x1: it.W - XT, y0: XT, y1: it.H - XT - (it.type === 'base' ? 40 : 0)});
// shelves the unit makes by itself (it.shelves, evenly spaced), for drawing and for "make editable"
function xpAutoShelves(it){ const I = xpInner(it), n = it.type === 'wardrobe' ? 0 : (it.shelves | 0), out = [];
  for (let i = 1; i <= n; i++) out.push(Math.round(I.y0 + (I.y1 - I.y0) * i / (n + 1))); return out; }

// the unit was resized (anywhere) since the panels were made: full-width ones stay full, the rest stay inside
function xpSync(it){
  if (!it || !it.xp || !it.xp.length) return; const W0 = it.xpW || it.W, H0 = it.xpH || it.H; it.xpW = it.W; it.xpH = it.H; if (W0 === it.W && H0 === it.H) return;
  const A = xpInner(Object.assign({}, it, {W: W0, H: H0})), Z = xpInner(it);
  it.xp.forEach(p => { const sh = p.k === 'shelf', end0 = sh ? A.x1 : A.y1, end = sh ? Z.x1 : Z.y1, hi = (sh ? Z.y1 : Z.x1) - XT;
    p.s1 = Math.abs(p.s1 - end0) <= 2 ? end : Math.min(p.s1, end); p.s0 = Math.min(p.s0, Math.max(0, p.s1 - 50)); p.a = Math.max(0, Math.min(p.a, hi)); });
}

// ---------- 3D: extra panels on every build ----------
const _buildItemXp = buildItem;
buildItem = function(it, opts){ xpSync(it);
  const g = _buildItemXp(it, opts); if (!it || !it.xp || !it.xp.length || it.model || typeof THREE === 'undefined') return g;
  const m = mats(), W = inch(it.W), D = inch(it.D), x0 = -W / 2, z0 = -D / 2, yb = ['wall', 'tv', 'shoe', 'unit'].includes(it.type) && it.elev ? inch(it.elev) : (it.type === 'base' && baseMode(it) !== 'floor' ? 4 : 0), t = inch(XT);
  it.xp.forEach(p => { const d = inch(Math.min(p.d || it.D - 20, it.D)), a = inch(p.a), s0 = inch(p.s0), s1 = inch(p.s1);
    const box = p.k === 'shelf' ? [x0 + s0, x0 + s1, yb + a, yb + a + t] : [x0 + a, x0 + a + t, yb + s0, yb + s1];
    const b = new THREE.Mesh(new THREE.BoxGeometry(Math.max(box[1] - box[0], .05), Math.max(box[3] - box[2], .05), d), m.car);
    b.position.set((box[0] + box[1]) / 2, (box[2] + box[3]) / 2, z0 + .3 + d / 2); b.castShadow = b.receiveShadow = true; b.userData.xp = p.id; g.add(b); });
  return g;
};
// ---------- cut list ----------
const _partsXp = parts;
parts = function(it){ xpSync(it);
  const out = _partsXp(it); if (!it.xp || !it.xp.length || out === undefined) return out;
  const car = CARCASS[it.car] ? CARCASS[it.car].n : 'Carcass', D = it.D;
  it.xp.forEach(p => out.push({c: p.k === 'shelf' ? 'Shelf (custom)' : 'Partition (custom)', w: Math.round(p.s1 - p.s0), h: Math.round(Math.min(p.d || D - 20, D)), q: 1, m: car}));
  return out;
};

// ---------- the Panels tab ----------
function renderPanels(it){
  const box = $('xpBox'); if (!box) return; xpSync(it); const L = xpList(it), I = xpInner(it), W = it.W, H = it.H, pad = 60, fy = y => pad + H - y;
  const auto = xpAutoShelves(it), sel = L.find(p => p.id === XP.sel);
  const rect = p => p.k === 'shelf' ? {x: pad + p.s0, y: fy(p.a + XT), w: p.s1 - p.s0, h: XT} : {x: pad + p.a, y: fy(p.s1), w: XT, h: p.s1 - p.s0};
  const svg = `<svg id="xpSvg" viewBox="0 0 ${W + pad * 2} ${H + pad * 2}" role="img" aria-label="Inside of ${esc(it.name)} seen from the front">
      <rect x="${pad}" y="${pad}" width="${W}" height="${H}" class="xp-out"/>
      <rect x="${pad + I.x0}" y="${fy(I.y1)}" width="${I.x1 - I.x0}" height="${I.y1 - I.y0}" class="xp-in"/>
      ${it.type === 'wardrobe' ? `<rect x="${pad + W / 2 - XT / 2}" y="${fy(I.y1)}" width="${XT}" height="${I.y1 - I.y0}" class="xp-auto"/>` : ''}
      ${auto.map(y => `<rect x="${pad + I.x0}" y="${fy(y + XT)}" width="${I.x1 - I.x0}" height="${XT}" class="xp-auto"/>`).join('')}
      ${L.map(p => { const r = rect(p); return `<rect x="${r.x}" y="${r.y}" width="${Math.max(r.w, 1)}" height="${Math.max(r.h, 1)}" class="xp-p${p.id === XP.sel ? ' on' : ''}" data-xp="${p.id}" tabindex="0" role="button" aria-label="${p.k === 'shelf' ? 'Shelf at ' + p.a + ' mm' : 'Partition at ' + p.a + ' mm'}"/>`; }).join('')}
      <text x="${pad + W / 2}" y="${pad + H + 40}" class="xp-dim">${W} mm</text><text x="${pad - 14}" y="${pad + H / 2}" class="xp-dim v" transform="rotate(-90 ${pad - 14} ${pad + H / 2})">${H} mm</text>
    </svg>`;
  const num = (k, l, v) => `<label class="xp-f">${l}<input class="t" type="number" data-xpf="${k}" value="${Math.round(v)}" step="10"> <small>mm</small></label>`;
  const side = sel ? `<b>${sel.k === 'shelf' ? 'Shelf' : 'Partition'}</b>
      ${num('a', sel.k === 'shelf' ? 'Height from bottom' : 'From left', sel.a)}${num('s0', sel.k === 'shelf' ? 'Starts at (left)' : 'Starts at (bottom)', sel.s0)}${num('s1', sel.k === 'shelf' ? 'Ends at (left)' : 'Ends at (bottom)', sel.s1)}${num('d', 'Depth', sel.d || it.D - 20)}
      <div class="row" style="gap:6px"><button type="button" class="btn sm" id="xpFull">Full width</button><button type="button" class="btn sm" id="xpDel">Delete</button></div>`
    : `<p class="xp-tip">Click a panel to edit it. Drag shelves up and down, partitions left and right.</p>`;
  box.innerHTML = `<div class="xp">${svg}<aside class="xp-side">
      <div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="btn sm" data-xpadd="shelf">＋ Shelf</button><button type="button" class="btn sm" data-xpadd="part">＋ Partition</button>
        ${auto.length ? `<button type="button" class="btn sm" id="xpConv" title="Turn the ${auto.length} even shelves into panels you can move">Make shelves editable</button>` : ''}</div>
      ${side}<p class="xp-tip">Grey: the unit's own parts. Brown: your panels (18 mm, in the cut list). Snaps to 10 mm and to other panels; hold Alt to place freely.</p></aside></div>`;
}
function xpSave(it, msg){ xpSync(it); addItem3D(it); highlight(); if (typeof LK.save === 'function') LK.save(); renderPanels(it); if (msg) toast(msg); }
LK.on('click', '[data-xpadd]', (e, el) => { const it = byId(selId); if (!it) return; const I = xpInner(it), L = xpList(it), k = el.dataset.xpadd;
  const p = k === 'shelf' ? {id: uid('xp'), k, a: Math.round((I.y0 + I.y1) / 2 / 10) * 10, s0: I.x0, s1: I.x1, d: it.D - 20}
    : {id: uid('xp'), k, a: Math.round((I.x0 + I.x1) / 2 / 10) * 10 - XT / 2, s0: I.y0, s1: I.y1, d: it.D - 20};
  if (typeof pushUndo === 'function') pushUndo(); L.push(p); XP.sel = p.id; xpSave(it, (k === 'shelf' ? 'Shelf' : 'Partition') + ' added. Drag it into place.'); }, 'panels');
LK.on('click', '#xpConv', () => { const it = byId(selId); if (!it) return; const I = xpInner(it), ys = xpAutoShelves(it); if (typeof pushUndo === 'function') pushUndo();
  ys.forEach(y => xpList(it).push({id: uid('xp'), k: 'shelf', a: y, s0: I.x0, s1: I.x1, d: it.D - 20})); it.shelves = 0; XP.sel = null; xpSave(it, 'Shelves are now editable panels.'); renderEditor(); }, 'panels');
LK.on('click', '#xpDel', () => { const it = byId(selId); if (!it) return; if (typeof pushUndo === 'function') pushUndo(); it.xp = xpList(it).filter(p => p.id !== XP.sel); XP.sel = null; xpSave(it, 'Panel removed.'); }, 'panels');
LK.on('click', '#xpFull', () => { const it = byId(selId), p = it && xpList(it).find(x => x.id === XP.sel); if (!p) return; const I = xpInner(it);
  if (p.k === 'shelf'){ p.s0 = I.x0; p.s1 = I.x1; } else { p.s0 = I.y0; p.s1 = I.y1; } xpSave(it); }, 'panels');
LK.on('click', '#xpSvg [data-xp]', (e, el) => { if (XP.moved) return; XP.sel = el.dataset.xp; renderPanels(byId(selId)); }, 'panels');
LK.on('change', '[data-xpf]', (e, el) => { const it = byId(selId), p = it && xpList(it).find(x => x.id === XP.sel); if (!p) return;
  const v = Math.max(0, Math.round(+el.value || 0)), k = el.dataset.xpf, lim = p.k === 'shelf' ? (k === 'a' ? it.H - XT : it.W) : (k === 'a' ? it.W - XT : it.H);
  if (typeof pushUndo === 'function') pushUndo(); p[k] = Math.min(k === 'd' ? it.D : lim, v); if (p.s1 < p.s0 + 50) p.s1 = p.s0 + 50; xpSave(it); }, 'panels');
// drag: shelves up / down, partitions left / right
function xpPt(e){ const s = $('xpSvg'), q = s.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; return q.matrixTransform(s.getScreenCTM().inverse()); }
document.addEventListener('pointerdown', e => { const r = e.target.closest && e.target.closest('#xpSvg [data-xp]'); if (!r || e.button !== 0) return;
  const it = byId(selId), p = it && xpList(it).find(x => x.id === r.dataset.xp); if (!p) return;
  XP.drag = {it, p, a0: p.a, q0: xpPt(e), undo: false}; XP.moved = false; XP.sel = p.id; });
document.addEventListener('pointermove', e => { const D = XP.drag; if (!D) return; const q = xpPt(e), it = D.it, p = D.p, I = xpInner(it);
  let a = p.k === 'shelf' ? D.a0 - (q.y - D.q0.y) : D.a0 + (q.x - D.q0.x); if (!XP.moved && Math.abs(a - D.a0) < 3) return;
  if (!D.undo && typeof pushUndo === 'function'){ pushUndo(); D.undo = true; } XP.moved = true;
  const lo = p.k === 'shelf' ? I.y0 : I.x0, hi = (p.k === 'shelf' ? I.y1 : I.x1) - XT;
  if (!e.altKey){ a = Math.round(a / 10) * 10; const lines = [lo, hi].concat(...xpList(it).filter(x => x !== p && x.k === p.k).map(x => [x.a]), p.k === 'shelf' ? xpAutoShelves(it) : []);
    for (const y of lines) if (Math.abs(a - y) < 15){ a = y; break; } }
  p.a = Math.max(lo, Math.min(hi, a)); renderPanels(it); });
document.addEventListener('pointerup', () => { const D = XP.drag; if (!D) return; XP.drag = null; if (XP.moved){ xpSave(D.it); setTimeout(() => { XP.moved = false; }, 0); } });
document.addEventListener('keydown', e => { if (!XP.sel || S.screen !== 'editor' || !$('xpBox') || $('xpBox').closest('[hidden]') || (e.target.closest && e.target.closest('input,select,textarea'))) return;
  if (e.key === 'Delete' || e.key === 'Backspace'){ e.preventDefault(); $('xpDel') && $('xpDel').click(); }
  const st = {ArrowUp: 10, ArrowDown: -10, ArrowRight: 10, ArrowLeft: -10}[e.key]; if (!st) return;
  const it = byId(selId), p = xpList(it).find(x => x.id === XP.sel); if (!p) return; if ((p.k === 'shelf') !== /Up|Down/.test(e.key)) return;
  e.preventDefault(); const I = xpInner(it), lo = p.k === 'shelf' ? I.y0 : I.x0, hi = (p.k === 'shelf' ? I.y1 : I.x1) - XT; p.a = Math.max(lo, Math.min(hi, p.a + (e.shiftKey ? st * 10 : st))); xpSave(it); });
