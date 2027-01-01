/* LayoutKaro · Studio · wall elevation editor
   One wall of a room seen from the front, with the top view under it (same scale).
   Drag a unit along the wall; wall units, lofts, TV and tall units also drag up and down (height from floor).
   The selected unit has arrows on its edges: drag them to change width and height (stops at the neighbours).
   Right-click an empty spot → add a unit there. Right-click a unit → replace, copy, unit editor, delete.
   A new unit that is too big for the free space is made smaller to fit (evFit).
   Snaps to 10 mm, to the neighbours' edges and to their top / bottom lines.
   Gaps (to the wall and between units) are measured on each row; a gap up to 300 mm can be closed with "+ Filler" (bigger gaps offer "+ Unit")
   (a laminated front panel, priced and cut like a unit front). The gap above wall units / tall units to the
   ceiling can get a top filler. Opens from right-click on a room or a unit (Wall elevation…), or the room panel.
   Uses: studio-core/edit (ST, select, pushUndo, afterEdit), engine (footprint, fmtLen, parseLen, PLAN, ITEMS),
         data (UNIT_PRESETS, LAMS, I), studio-context-menu (menus), core (modal, toast)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const EV = {room: null, side: 'N', sel: null, drag: null};
const EV_SIDES = {N: 'Top wall', E: 'Right wall', S: 'Bottom wall', W: 'Left wall'};
const evLift = it => ['wall', 'tv', 'shoe', 'unit'].includes(it.type);          // these hang on the wall: height from floor can change
const evRaise = it => evLift(it) || !!it.filler;
const evRoom = () => PLAN().rooms.find(r => r.id === EV.room);
const evLen = (r, sd) => (sd === 'N' || sd === 'S') ? r.r[2] : r.r[3];
const evCeil = () => PLAN().ceil || 120;
const evMM = inch => Math.round(inch * 25.4);
// position along the wall, as seen standing in the room facing it (left → right), in inches
function evAlong(it, r){ const f = footprint(it), [rx, ry, rw, rh] = r.r;
  return {N: it.x - rx, S: rx + rw - (it.x + f.w), E: it.y - ry, W: ry + rh - (it.y + f.d)}[it.face]; }
function evSetAlong(it, r, s){ const f = footprint(it), [rx, ry, rw, rh] = r.r;
  if (it.face === 'N') it.x = rx + s; else if (it.face === 'S') it.x = rx + rw - s - f.w; else if (it.face === 'E') it.y = ry + s; else it.y = ry + rh - s - f.d;
  if (it.face === 'N') it.y = ry; else if (it.face === 'S') it.y = ry + rh - f.d; else if (it.face === 'E') it.x = rx + rw - f.w; else it.x = rx; }
// units on this wall, with their box in elevation (inches): s = left, w = width, z = bottom, h = height
function evUnits(r, sd){
  return ITEMS().filter(it => it.room === r.name && it.face === wallFace(sd)).map(it => {
    const z = evLift(it) ? (it.elev || 0) / 25.4 : 0, h = (it.H + (it.loft || 0)) / 25.4;
    return {it, s: evAlong(it, r), w: it.W / 25.4, z, h, d: it.D / 25.4};
  }).sort((a, b) => a.s - b.s);
}
// a unit's face says which wall its back is on (N = top wall)
const wallFace = sd => sd;

// rows: on the floor (bottom < 1") and on the wall (raised); gaps along each row incl. the walls
function evGaps(U, L){
  const rows = [['floor', U.filter(u => u.z < 1)], ['wall', U.filter(u => u.z >= 1)]];
  const out = [];
  rows.forEach(([row, list]) => { if (!list.length) return;
    let at = 0, prev = null;
    list.slice().sort((a, b) => a.s - b.s).forEach(u => { if (u.s - at > .4) out.push({row, a: at, b: u.s, left: prev, right: u}); at = Math.max(at, u.s + u.w); prev = u; });
    if (L - at > .4) out.push({row, a: at, b: L, left: prev, right: null}); });
  return out;
}

// ---------- open / close ----------
function elevOpen(roomId, side){
  const r = PLAN().rooms.find(x => x.id === roomId); if (!r) return;
  EV.room = r.id; EV.side = side || EV.side || 'N';
  if (!evUnits(r, EV.side).length){ const best = Object.keys(EV_SIDES).find(sd => evUnits(r, sd).length); if (best && !side) EV.side = best; }
  let v = $('elevView');
  if (!v){ v = document.createElement('div'); v.id = 'elevView'; v.className = 'elv-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Wall elevation'); document.body.appendChild(v); }
  v.hidden = false; elevDraw();
}
function elevClose(){ evMenuClose(); const v = $('elevView'); if (v) v.hidden = true; EV.drag = null; }

// ---------- draw ----------
function elevDraw(){
  const v = $('elevView'); if (!v || v.hidden) return; const r = evRoom(); if (!r) return elevClose();
  const sd = EV.side, L = evLen(r, sd), C = evCeil(), U = evUnits(r, sd), G = evGaps(U, L), sel = U.find(u => u.it.id === EV.sel);
  const pad = 14, top = 10, dpt = EV.drag && EV.drag.dpt || Math.max(24, ...U.map(u => u.d)) + 6, ty = top + C + 22, W = L + pad * 2, H = ty + dpt + 8;
  const lc = it => (LAMS.find(l => l.code === it.lam) || LAMS[0]).c;
  const unitSvg = u => { const it = u.it, x = pad + u.s, y = top + C - u.z - u.h, on = it.id === EV.sel, n = Math.max(0, it.sh | 0), dr = Math.max(0, it.dr | 0);
    let lines = '';
    if (it.filler) lines = '';
    else { const hb = it.loft ? it.H / 25.4 : u.h, yb = y + u.h - hb;
      if (it.loft) lines += `<line x1="${x}" y1="${yb}" x2="${x + u.w}" y2="${yb}" class="ev-ln"/>`;
      if (dr && it.type === 'base' && !n) for (let i = 1; i < dr; i++) lines += `<line x1="${x}" y1="${yb + hb * i / dr}" x2="${x + u.w}" y2="${yb + hb * i / dr}" class="ev-ln"/>`;
      if (n > 1) for (let i = 1; i < n; i++) lines += `<line x1="${x + u.w * i / n}" y1="${yb}" x2="${x + u.w * i / n}" y2="${yb + hb}" class="ev-ln"/>`; }
    return `<g class="ev-u${on ? ' on' : ''}${evLift(it) || it.filler ? ' lift' : ''}" data-evu="${it.id}" tabindex="0" role="button" aria-label="${esc(it.name)}, ${evMM(u.w)} mm wide, ${evMM(u.z)} mm from floor">
      <rect x="${x}" y="${y}" width="${u.w}" height="${u.h}" fill="${lc(it)}" fill-opacity="${it.filler ? .55 : .85}"/>${lines}
      ${u.w > 14 && u.h > 6 ? `<text x="${x + u.w / 2}" y="${y + u.h / 2}" class="ev-t">${esc(it.filler ? 'Filler' : it.name.replace(/^Kitchen /, ''))}</text><text x="${x + u.w / 2}" y="${y + u.h / 2 + 4.2}" class="ev-t s">${evMM(u.w)} × ${evMM(u.h)}</text>` : ''}</g>`; };
  const gapSvg = g => { const y = top + C - (g.row === 'floor' ? 4 : (g.left || g.right).z - 4), mid = pad + (g.a + g.b) / 2, w = g.b - g.a, ok = w >= .4 && w <= 12, big = w > 12;
    return `<g class="ev-gap"><line x1="${pad + g.a}" y1="${y}" x2="${pad + g.b}" y2="${y}" class="ev-dim"/><line x1="${pad + g.a}" y1="${y - 1.5}" x2="${pad + g.a}" y2="${y + 1.5}" class="ev-dim"/><line x1="${pad + g.b}" y1="${y - 1.5}" x2="${pad + g.b}" y2="${y + 1.5}" class="ev-dim"/>
      <text x="${mid}" y="${y - 1.6}" class="ev-g">${evMM(w)}</text>${ok ? `<g class="ev-fill" data-evfill="${g.row}:${g.a.toFixed(2)}:${g.b.toFixed(2)}" role="button" tabindex="0" aria-label="Add a ${evMM(w)} mm filler"><rect x="${mid - 7}" y="${y + 1.5}" width="14" height="4.6" rx="1.2"/><text x="${mid}" y="${y + 4.9}">+ Filler</text></g>` : big ? `<g class="ev-fill" data-evaddat="${((g.a + g.b) / 2).toFixed(2)}:${g.row === 'floor' ? 1 : ((g.left || g.right).z + 1).toFixed(2)}:${g.left ? g.a.toFixed(3) : 9999}" role="button" tabindex="0" aria-label="Add a unit in this ${evMM(w)} mm gap"><rect x="${mid - 7}" y="${y + 1.5}" width="14" height="4.6" rx="1.2"/><text x="${mid}" y="${y + 4.9}">+ Unit</text></g>` : ''}</g>`; };
  const topGaps = U.filter(u => u.z >= 1 || u.h > 60).map(u => ({u, g: C - (u.z + u.h)})).filter(o => o.g > .4);
  const topSvg = o => { const x = pad + o.u.s + o.u.w * .75, y1 = top, y2 = top + o.g, ok = o.g >= 1 && o.g <= 36;
    return `<g class="ev-gap"><line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" class="ev-dim"/><text x="${x + 1.5}" y="${(y1 + y2) / 2 + 1}" class="ev-g l">${evMM(o.g)}</text>${ok ? `<g class="ev-fill" data-evtop="${o.u.it.id}" role="button" tabindex="0" aria-label="Add a ${evMM(o.g)} mm top filler"><rect x="${x - 16}" y="${(y1 + y2) / 2 - 2.6}" width="13" height="4.6" rx="1.2"/><text x="${x - 9.5}" y="${(y1 + y2) / 2 + .8}">+ Top</text></g>` : ''}</g>`; };
  // resize arrows just outside the selected unit's edges (floor units have none at the bottom)
  const handle = (k, x, y) => { const p = {l: [-5, 0, -1, -3, -1, 3], r: [5, 0, 1, -3, 1, 3], t: [0, -5, -3, -1, 3, -1], b: [0, 5, -3, 1, 3, 1], d: [0, 5, -3, 1, 3, 1]}[k];
    const hx = k === 'l' ? x - 7 : k === 'r' ? x : x - 6, hy = k === 't' ? y - 7 : k === 'b' || k === 'd' ? y : y - 6, side = k === 'l' || k === 'r';
    return `<g class="ev-h ${side ? 'ew' : 'ns'}" data-evh="${k}"><rect x="${hx}" y="${hy}" width="${side ? 7 : 12}" height="${side ? 12 : 7}"/><polygon points="${x + p[0]},${y + p[1]} ${x + p[2]},${y + p[3]} ${x + p[4]},${y + p[5]}"/></g>`; };
  const handles = !sel ? '' : (() => { const x = pad + sel.s, y = top + C - sel.z - sel.h, cx = x + sel.w / 2, cy = y + sel.h / 2;
    return handle('l', x, cy) + handle('r', x + sel.w, cy) + handle('t', cx, y) + (evRaise(sel.it) ? handle('b', cx, y + sel.h) : '')
      + `<text x="${cx}" y="${ty + 3 + sel.d / 2 + 1}" class="ev-dp">${evMM(sel.d)} deep</text>` + handle('d', cx, ty + 3 + sel.d); })();   // depth: front edge in the top view
  // top view: the wall at the top, units' depth below it
  const tv = U.map(u => `<rect x="${pad + u.s}" y="${ty + 3}" width="${u.w}" height="${u.d}" fill="${lc(u.it)}" fill-opacity="${u.z >= 1 ? .35 : .8}" class="ev-tv${u.it.id === EV.sel ? ' on' : ''}" data-evu="${u.it.id}"/>`).join('');
  const box = sel ? evSideBox(sel) : `<p class="st-muted">Click a unit to edit it, then drag its arrows to resize. The arrow in the top view changes the depth. Right-click the wall to add a unit, or a unit to replace or delete it.</p>`;
  v.innerHTML = `<div class="elv-h"><b>${esc(r.name)} · wall elevation</b><span class="st-muted">${fmtLen(L)} wall · ${fmtLen(C)} ceiling</span><i></i>
      <div class="elv-tabs" role="tablist">${Object.keys(EV_SIDES).map(k => `<button type="button" role="tab" aria-selected="${k === sd}" data-evside="${k}">${EV_SIDES[k]} <small>${fmtLen(evLen(r, k))} · ${evUnits(r, k).length}</small></button>`).join('')}</div>
      <button type="button" class="btn" id="evClose" aria-label="Close">✕</button></div>
    <div class="elv-b"><div class="elv-draw">
      <svg id="evSvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Front view of the ${EV_SIDES[sd].toLowerCase()}">
        <rect x="${pad}" y="${top}" width="${L}" height="${C}" class="ev-wall"/>
        <line x1="${pad - 6}" y1="${top + C}" x2="${pad + L + 6}" y2="${top + C}" class="ev-floor"/>
        ${U.map(unitSvg).join('')}${G.map(gapSvg).join('')}${topGaps.map(topSvg).join('')}
        <text x="${pad}" y="${top + C + 9}" class="ev-g l">◄ wall ${evMM(L)} mm ►</text>
        <text x="${pad}" y="${ty - 1.5}" class="ev-cap">Top view</text><rect x="${pad}" y="${ty}" width="${L}" height="3" class="ev-wallp"/>${tv}${handles}
      </svg>
    </div><aside class="elv-side">${box}
      <hr class="elv-hr"><button type="button" class="btn" id="evAdd">＋ Add unit on this wall</button>
      <p class="st-muted">Snaps to 10 mm and to neighbouring edges · hold Alt to place freely · Ctrl+Z undoes</p></aside></div>`;
}
function evSideBox(u){
  const it = u.it, inp = (k, l, mm, dis) => `<label class="elv-f">${l}<input class="t" data-evf="${k}" value="${mm}"${dis ? ' disabled' : ''} inputmode="numeric"> <small>mm</small></label>`;
  return `<b class="elv-name">${esc(it.filler ? 'Filler' : it.name)}</b>
    ${inp('W', 'Width', it.W)}${inp('H', 'Height', it.H)}${inp('D', 'Depth', it.D)}
    ${hasDoors(it) ? `<label class="elv-f">Doors<input class="t" data-evf="sh" value="${it.sh || 0}" inputmode="numeric"> <span class="elv-auto"><input type="checkbox" id="evAuto" aria-label="Set doors by width"${doorsAuto(it) ? ' checked' : ''}>Auto</span></label>` : ''}
    ${inp('elev', 'From floor', evMM(u.z), !(evLift(it) || it.filler))}
    ${inp('left', 'From left wall', evMM(u.s))}
    ${!(evLift(it) || it.filler) ? '<p class="st-muted">Floor units stand on the floor.</p>' : ''}
    <div class="cam-q"><button type="button" class="btn" id="evDup">Copy</button><button type="button" class="btn" id="evDel">Delete</button><button type="button" class="btn" id="ev3d">Select in plan</button></div>`;
}

// ---------- editing ----------
LK.on('click', '#evClose', () => elevClose(), 'elevation');
LK.on('click', '[data-evside]', (e, el) => { EV.side = el.dataset.evside; EV.sel = null; elevDraw(); }, 'elevation');
LK.on('click', '[data-evu]', (e, el) => { if (EV.moved) return; EV.sel = el.dataset.evu; elevDraw(); }, 'elevation');
LK.on('change', '[data-evf]', (e, el) => {
  const r = evRoom(), it = ITEMS().find(i => i.id === EV.sel); if (!r || !it) return;
  const k = el.dataset.evf, t = el.value.trim(), mm = /^\d+(\.\d+)?$/.test(t) ? +t : (parseLen(t) * 25.4);
  if (!isFinite(mm) || mm < 0){ toast('Check the number.'); elevDraw(); return; }
  pushUndo(); const s0 = evAlong(it, r), was = doorsWas(it);
  if (k === 'sh'){ fixDoors(it, mm); afterEdit(); elevDraw(); return; }
  if (k === 'W' || k === 'H' || k === 'D'){ it[k] = Math.max(k === 'W' && it.filler ? 10 : 50, Math.round(mm)); if (k === 'W') fitDoors(it, was); }
  else if (k === 'elev'){ it.elev = Math.max(0, Math.min(Math.round(mm), Math.round(evCeil() * 25.4 - it.H))); }
  if (k === 'left') evSetAlong(it, r, Math.max(0, Math.min(mm / 25.4, evLen(r, EV.side) - it.W / 25.4)));
  else evSetAlong(it, r, s0);
  afterEdit(); elevDraw();
}, 'elevation');
LK.on('change', '#evAuto', (e, el) => { const it = ITEMS().find(i => i.id === EV.sel); if (!it) return; pushUndo(); autoDoors(it, el.checked); afterEdit(); elevDraw(); }, 'elevation');
LK.on('keydown', '[data-evf]', e => { if (e.key !== 'Enter') return false; e.target.blur(); }, 'elevation');
LK.on('click', '#evDel', () => { const it = ITEMS().find(i => i.id === EV.sel); if (!it) return; pushUndo(); P().items[P().opt] = ITEMS().filter(i => i !== it); EV.sel = null; afterEdit(); elevDraw(); toast('Removed. Ctrl+Z to undo.'); }, 'elevation');
LK.on('click', '#evDup', () => { const r = evRoom(), it = ITEMS().find(i => i.id === EV.sel); if (!r || !it) return;
  const L = evLen(r, EV.side), U = evUnits(r, EV.side), w = it.W / 25.4, z = evLift(it) ? (it.elev || 0) / 25.4 : 0;
  const s = evFreeSpot(U, L, w, z, it.H / 25.4); if (s === null){ toast('No free space on this wall for a copy.'); return; }
  pushUndo(); const c = clone(it); c.id = uid('i'); evSetAlong(c, r, s); ITEMS().push(c); EV.sel = c.id; afterEdit(); elevDraw(); }, 'elevation');
LK.on('click', '#ev3d', () => { const id = EV.sel; elevClose(); select('item', id); }, 'elevation');
// free stretch on the same row, left to right
function evFreeSpot(U, L, w, z, h){
  const row = U.filter(u => !(u.z + u.h <= z || u.z >= z + h)).sort((a, b) => a.s - b.s); let at = 0;
  for (const u of row){ if (u.s - at >= w - .01) return at; at = Math.max(at, u.s + u.w); }
  return L - at >= w - .01 ? at : null;
}
// fillers
function evFiller(r, s, w, z, h, d, lamCode){
  const f = I({id: uid('i'), name: 'Filler ' + Math.round(w * 25.4) + ' mm', type: 'unit', filler: true, room: r.name, face: wallFace(EV.side),
    W: Math.round(w * 25.4), H: Math.round(h * 25.4), D: Math.round(d * 25.4), elev: Math.round(z * 25.4), sh: 0, shelves: 0, dr: 0, lam: lamCode || 'MRK-4401'});
  evSetAlong(f, r, s); return f;
}
LK.on('click', '[data-evfill]', (e, el) => {
  const r = evRoom(); if (!r) return; const [row, a, b] = el.dataset.evfill.split(':'), A = +a, Bv = +b;
  const U = evUnits(r, EV.side), nb = U.filter(u => (row === 'floor') === (u.z < 1)).filter(u => Math.abs(u.s + u.w - A) < .5 || Math.abs(u.s - Bv) < .5);
  const ref = nb[0] || U[0]; if (!ref){ toast('Place a unit first.'); return; }
  const z = row === 'floor' ? 0 : Math.min(...nb.map(u => u.z)), h = Math.max(...nb.map(u => u.z + u.h)) - z, d = Math.min(...nb.map(u => u.d));
  pushUndo(); const f = evFiller(r, A, Bv - A, z, h, d, ref.it.lam); ITEMS().push(f); EV.sel = f.id; afterEdit(); elevDraw(); toast('Filler added. It is priced and cut like a unit front.');
}, 'elevation');
LK.on('click', '[data-evtop]', (e, el) => {
  const r = evRoom(); if (!r) return; const u = evUnits(r, EV.side).find(x => x.it.id === el.dataset.evtop); if (!u) return;
  const z = u.z + u.h, h = evCeil() - z; pushUndo(); const f = evFiller(r, u.s, u.w, z, h, u.d, u.it.lam); ITEMS().push(f); EV.sel = f.id; afterEdit(); elevDraw(); toast('Top filler added up to the ceiling.');
}, 'elevation');
LK.on('keydown', '.ev-fill', (e, el) => { if (e.key !== 'Enter' && e.key !== ' ') return false; e.preventDefault(); el.dispatchEvent(new MouseEvent('click', {bubbles: true})); }, 'elevation');
// add a unit on this wall: pick from the usual list, it goes into the first free stretch
LK.on('click', '#evAdd', () => evPick('add', null), 'elevation');
LK.on('click', '[data-evaddat]', (e, el) => { const [x, z, a] = el.dataset.evaddat.split(':'); evPick('add', {s: +x, z: +z, left: +a}); }, 'elevation');
// the unit list. mode 'add' (at = the clicked spot in inches, or null = first free place) or 'repl' (the selected unit)
function evPick(mode, at){
  const old = mode === 'repl' && ITEMS().find(i => i.id === EV.sel); if (mode === 'repl' && !old) return;
  EV.pick = {mode, at, id: old && old.id};
  const units = UNIT_PRESETS.map(([g, l], gi) => `<div class="qa-g"><h5>${esc(g)}</h5>${l.map((u, i) => `<button type="button" data-evadd="${gi}:${i}">${esc(u.name)}<small>${u.W}×${u.H}×${u.D} mm</small></button>`).join('')}</div>`).join('');
  modal(`<div class="mb"><div class="row" style="justify-content:space-between;align-items:center"><h3>${old ? 'Replace ' + esc(old.name) : 'Add to ' + esc(EV_SIDES[EV.side].toLowerCase())}</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <input class="t" placeholder="Search…" id="evAddQ" aria-label="Search units"><div class="qa-grid">${units}</div></div>`);
  $('mcard').classList.add('wide'); setTimeout(() => $('evAddQ') && $('evAddQ').focus(), 30);
}
LK.on('input', '#evAddQ', (e, el) => { const q = el.value.toLowerCase(); document.querySelectorAll('[data-evadd]').forEach(b => b.hidden = q && !b.textContent.toLowerCase().includes(q)); }, 'elevation');

// Room for unit n around the point at = {s, z, left?}: {s, z, w, h} in inches, made smaller if it has to be; null = no room.
const EV_MIN = 150 / 25.4;
function evFit(n, U, L, C, at){
  const w0 = n.W / 25.4, h0 = (n.H + (n.loft || 0)) / 25.4, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  let z = 0, h = Math.min(h0, C);
  if (evLift(n)){ let lo = 0, hi = C;
    for (const u of U) if (u.s <= at.s && u.s + u.w > at.s){ if (u.z + u.h <= at.z + .2) lo = Math.max(lo, u.z + u.h); else if (u.z >= at.z - .2) hi = Math.min(hi, u.z); else return null; }
    h = Math.min(h0, hi - lo); if (h - (n.loft || 0) / 25.4 < EV_MIN) return null;
    const pref = at.keepZ !== undefined ? at.keepZ : (n.elev || 0) / 25.4;
    z = pref >= lo - .2 && pref <= hi - h + .2 ? cl(pref, lo, hi - h) : cl(at.z - h / 2, lo, hi - h); }
  let a = 0, b = L;
  for (const u of U){ if (u.z + u.h <= z + .2 || u.z >= z + h - .2) continue;
    if (u.s + u.w <= at.s + .01) a = Math.max(a, u.s + u.w); else if (u.s >= at.s - .01) b = Math.min(b, u.s); else return null; }
  const w = Math.min(w0, b - a); if (w < EV_MIN) return null;
  let s = cl(at.left !== undefined ? at.left : at.s - w / 2, a, b - w);
  if (at.left === undefined){ if (s - a < 4) s = a; else if (b - w - s < 4) s = b - w; }   // no slivers next to a neighbour
  return {s, z, w, h, full: w > w0 - .05 && h > h0 - .05};
}
// no spot clicked: try every free place, the first that takes the full size wins, else the roomiest
function evFindSpot(n, U, L, C){
  const xs = [...new Set([0, L].concat(...U.map(u => [u.s, u.s + u.w])))].filter(x => x >= 0 && x <= L).sort((p, q) => p - q);
  const zs = [...new Set([0, C].concat(...U.map(u => [u.z, u.z + u.h])))].sort((p, q) => p - q);
  const mids = v => v.slice(1).map((x, i) => (x + v[i]) / 2), pref = (n.elev || 0) / 25.4 + n.H / 50.8;
  let best = null;
  for (const z of evLift(n) ? [pref].concat(mids(zs)) : [0]) for (const x of mids(xs)){ const f = evFit(n, U, L, C, {s: x, z}); if (!f) continue;
    if (f.full) return evFit(n, U, L, C, {s: x, z, left: 0}) || f;
    if (!best || f.w * f.h > best.w * best.h) best = f; }
  return best;
}
LK.on('click', '[data-evadd]', (e, el) => {
  const r = evRoom(), pk = EV.pick; if (!r || !pk) return closeModal(); const [g, i] = el.dataset.evadd.split(':');
  const n = I(Object.assign(clone(UNIT_PRESETS[+g][1][+i]), {id: uid('i'), room: r.name, face: wallFace(EV.side)}));
  const L = evLen(r, EV.side), C = evCeil(), old = pk.mode === 'repl' ? ITEMS().find(x => x.id === pk.id) : null, all = evUnits(r, EV.side), U = all.filter(u => u.it !== old);
  let f;
  if (old){ const o = all.find(u => u.it === old); if (!o) return closeModal();
    f = evFit(n, U, L, C, Object.assign({s: o.s + o.w / 2, z: o.z + o.h / 2, left: o.s}, evRaise(old) && o.z >= 1 && evLift(n) ? {keepZ: o.z} : {})); }
  else f = pk.at ? evFit(n, U, L, C, pk.at) : evFindSpot(n, U, L, C);
  if (!f){ toast((pk.at || old ? 'No room there for ' : 'This wall has no room left for ') + n.name + '. Make a unit smaller or delete one first.'); return; }
  pushUndo();
  const W0 = n.W, H0 = n.H, was = doorsWas(n); if (!f.full){ n.W = Math.min(W0, Math.floor(f.w * 25.4 + .01)); n.H = Math.min(H0, Math.floor(f.h * 25.4 + .01) - (n.loft || 0)); fitDoors(n, was); }
  if (evLift(n)) n.elev = Math.round(f.z * 25.4);
  evSetAlong(n, r, f.s);
  if (old) ITEMS().splice(ITEMS().indexOf(old), 1, n); else ITEMS().push(n);
  closeModal(); EV.sel = n.id; afterEdit(); elevDraw();
  const cut = [n.W < W0 ? n.W + ' mm wide' : '', n.H < H0 ? n.H + ' mm high' : ''].filter(Boolean).join(', ');
  toast((old ? old.name + ' replaced with ' + n.name : n.name + ' added') + (cut ? '. Made ' + cut + ' to fit.' : '.'));
}, 'elevation');

// ---------- right-click ----------
function evMenuClose(){ const m = $('evMenu'); if (m) m.hidden = true; }
document.addEventListener('contextmenu', e => {
  if (!e.target.closest || !e.target.closest('#evSvg')) return; e.preventDefault(); EV.drag = null;
  const r = evRoom(); if (!r) return; const g = e.target.closest('[data-evu]'), p = evPt(e), L = evLen(r, EV.side), C = evCeil();
  let rows;
  if (g || e.target.closest('[data-evh]')){ if (g) EV.sel = g.dataset.evu; elevDraw(); rows = [['repl', '⇄', 'Replace with…'], ['dup', '⧉', 'Copy'], ['ed', '⚙', 'Open in unit editor'], ['sep'], ['del', '✕', 'Delete']]; }
  else { const s = p.x - 14, z = 10 + C - p.y; if (s < 0 || s > L || z < 0 || z > C) return evMenuClose(); EV.at = {s, z}; rows = [['add', '＋', 'Add unit here…']]; }
  let m = $('evMenu'); if (!m){ m = document.createElement('div'); m.id = 'evMenu'; m.className = 'st-ctx'; m.setAttribute('role', 'menu'); document.body.appendChild(m); }
  m.innerHTML = rows.map(([k, i, t]) => k === 'sep' ? '<hr>' : `<button type="button" role="menuitem" data-evm="${k}"${k === 'del' ? ' class="del"' : ''}><span>${i}</span>${t}</button>`).join('');
  m.hidden = false; m.style.left = Math.min(e.clientX, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = Math.min(e.clientY, innerHeight - m.offsetHeight - 8) + 'px';
});
document.addEventListener('pointerdown', e => { if (!e.target.closest || !e.target.closest('#evMenu')) evMenuClose(); }, true);
LK.on('click', '[data-evm]', (e, el) => { const k = el.dataset.evm; evMenuClose();
  if (k === 'add') evPick('add', EV.at); else if (k === 'repl') evPick('repl');
  else if (k === 'dup') $('evDup') && $('evDup').click(); else if (k === 'del') $('evDel') && $('evDel').click();
  else if (k === 'ed'){ selId = EV.sel; elevClose(); go('editor'); } }, 'elevation');

// ---------- dragging in the elevation ----------
function evPt(e){ const svg = $('evSvg'), p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
// arrows: the opposite edge stays; stops at the wall, the ceiling and the next unit; snaps to 10 mm and to other units' lines
document.addEventListener('pointerdown', e => {
  const hd = e.target.closest && e.target.closest('#evSvg [data-evh]'); if (!hd || e.button !== 0) return;
  const r = evRoom(), u = r && evUnits(r, EV.side).find(x => x.it.id === EV.sel); if (!u) return; e.preventDefault();
  const k = hd.dataset.evh, L = evLen(r, EV.side), C = evCeil(), O = evUnits(r, EV.side).filter(x => x.it !== u.it), eps = .2, x1 = u.s + u.w, z1 = u.z + u.h;
  const beside = O.filter(o => o.z < z1 - eps && o.z + o.h > u.z + eps), over = O.filter(o => o.s < x1 - eps && o.s + o.w > u.s + eps);
  const lim = {l: Math.max(0, ...beside.filter(o => o.s + o.w <= u.s + eps).map(o => o.s + o.w)), r: Math.min(L, ...beside.filter(o => o.s >= x1 - eps).map(o => o.s)),
    d: EV.side === 'N' || EV.side === 'S' ? r.r[3] : r.r[2],
    b: Math.max(0, ...over.filter(o => o.z + o.h <= u.z + eps).map(o => o.z + o.h)), t: Math.min(C, ...over.filter(o => o.z >= z1 - eps).map(o => o.z))}[k];
  EV.drag = {rs: k, it: u.it, u, p0: evPt(e), lim, dpt: k === 'd' ? Math.max(24, ...evUnits(r, EV.side).map(x => x.d)) + 6 : 0, was: doorsWas(u.it), undo: false, lines: k === 'd' ? O.map(o => o.d) : k === 'l' || k === 'r' ? [].concat(...O.map(o => [o.s, o.s + o.w])) : [].concat(...O.map(o => [o.z, o.z + o.h]))}; EV.moved = false;
});
// depth: the back stays on the wall, the front moves; stops at the opposite wall, snaps to 10 mm and to the other units' fronts
function evDepth(e, D, r){
  const u = D.u, it = D.it, d = evPt(e).y - D.p0.y; if (!EV.moved && Math.abs(d) < .4) return; if (!D.undo){ pushUndo(); D.undo = true; } EV.moved = true;
  let v = u.d + d; if (!e.altKey){ v = Math.round(v * 2.54) / 2.54; const near = D.lines.filter(x => Math.abs(x - v) < .8).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0]; if (near !== undefined) v = near; }
  it.D = Math.round(Math.max(100 / 25.4, Math.min(D.lim, v)) * 25.4); evSetAlong(it, r, u.s); elevDraw();
}
function evResize(e, D, r){
  if (D.rs === 'd') return evDepth(e, D, r);
  const p = evPt(e), k = D.rs, u = D.u, it = D.it, side = k === 'l' || k === 'r', d = side ? p.x - D.p0.x : D.p0.y - p.y;
  if (!EV.moved && Math.abs(d) < .4) return; if (!D.undo){ pushUndo(); D.undo = true; } EV.moved = true;
  const min = (it.filler ? 10 : 100) / 25.4 + (side ? 0 : (it.loft || 0) / 25.4), lo = k === 'l' || k === 'b';
  const fix = {l: u.s + u.w, r: u.s, b: u.z + u.h, t: u.z}[k];   // the edge that stays
  let v = {l: u.s, r: u.s + u.w, b: u.z, t: u.z + u.h}[k] + d;
  if (!e.altKey){ v = fix + Math.round((v - fix) * 2.54) / 2.54; const near = D.lines.concat(D.lim).filter(x => Math.abs(x - v) < 1.2).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0]; if (near !== undefined) v = near; }
  v = lo ? Math.min(fix - min, Math.max(D.lim, v)) : Math.max(fix + min, Math.min(D.lim, v));
  const mm = Math.floor(Math.abs(v - fix) * 25.4 + .3);
  if (side){ it.W = mm; fitDoors(it, D.was); evSetAlong(it, r, k === 'l' ? fix - mm / 25.4 : fix); }
  else { it.H = mm - (it.loft || 0); if (k === 'b') it.elev = Math.round(fix * 25.4) - mm; }
  elevDraw();
}
document.addEventListener('pointerdown', e => {
  if (e.button === 0 && e.target.closest && e.target.closest('#evSvg') && !e.target.closest('[data-evu],[data-evh],.ev-fill') && EV.sel){ EV.sel = null; elevDraw(); return; }   // click the empty wall: nothing selected
  const g = e.target.closest && e.target.closest('#evSvg [data-evu]'); if (!g || e.button !== 0) return;
  const r = evRoom(), it = ITEMS().find(i => i.id === g.dataset.evu); if (!r || !it) return;
  const p = evPt(e); EV.drag = {it, p0: p, s0: evAlong(it, r), z0: evLift(it) || it.filler ? (it.elev || 0) / 25.4 : 0, undo: false, flat: !!e.target.closest('.ev-tv')}; EV.moved = false; EV.sel = it.id;
  g.setPointerCapture && g.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', e => {
  const D = EV.drag; if (!D) return; const r = evRoom(); if (!r) return; if (D.rs) return evResize(e, D, r);
  const p = evPt(e), dx = p.x - D.p0.x, dy = D.flat ? 0 : p.y - D.p0.y;   // from the top view: along the wall only
  if (!EV.moved && Math.hypot(dx, dy) < .8) return;
  if (!D.undo){ pushUndo(); D.undo = true; } EV.moved = true;
  const it = D.it, L = evLen(r, EV.side), w = it.W / 25.4, h = (it.H + (it.loft || 0)) / 25.4, C = evCeil(), free = e.altKey;
  let s = Math.max(0, Math.min(L - w, D.s0 + dx)), z = (evLift(it) || it.filler) ? Math.max(0, Math.min(C - h, D.z0 - dy)) : 0;
  if (!free){ const snap = 10 / 25.4, others = evUnits(r, EV.side).filter(u => u.it !== it), tol = 1.5;
    s = Math.round(s / snap) * snap; z = Math.round(z / snap) * snap;
    const xs = [0, L].concat(...others.map(u => [u.s, u.s + u.w])), zs = [0, C].concat(...others.map(u => [u.z, u.z + u.h]));
    for (const x of xs){ if (Math.abs(s - x) < tol){ s = x; break; } if (Math.abs(s + w - x) < tol){ s = x - w; break; } }
    if (evLift(it) || it.filler) for (const y of zs){ if (Math.abs(z - y) < tol){ z = y; break; } if (Math.abs(z + h - y) < tol){ z = y - h; break; } }
    s = Math.max(0, Math.min(L - w, s)); z = Math.max(0, Math.min(C - h, z)); }
  evSetAlong(it, r, s); if (evLift(it) || it.filler) it.elev = Math.round(z * 25.4);
  elevDraw();
});
document.addEventListener('pointerup', () => { const D = EV.drag; if (!D) return; EV.drag = null; if (EV.moved){ if (D.rs === 'd') warnClash(D.it); afterEdit(); elevDraw(); setTimeout(() => { EV.moved = false; }, 0); } });
document.addEventListener('keydown', e => { const v = $('elevView'); if (!v || v.hidden) return;
  if (!$('modal').hidden) return;   // the unit list is open: its keys are its own
  if (e.key === 'Escape' && $('evMenu') && !$('evMenu').hidden){ e.stopImmediatePropagation(); evMenuClose(); return; }
  if (e.key === 'Escape'){ e.stopImmediatePropagation(); elevClose(); return; }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'y')) setTimeout(elevDraw, 30);
  if (e.target.closest && e.target.closest('input,select,textarea')) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && EV.sel){ e.preventDefault(); e.stopImmediatePropagation(); $('evDel') && $('evDel').click(); return; }
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.evu){ EV.sel = e.target.dataset.evu; elevDraw(); }
}, true);

// ---------- ways in ----------
// right-click a room or a unit → "Wall elevation…" (added to the Studio menu), and a button in the room panel
LK.hook('studio.panel', (h, s) => {
  if (ST.walk || !s) return h;
  if (s.k === 'room') return h.replace('<div class="st-sec">', `<div class="st-sec"><button type="button" class="btn" id="evOpenRoom" style="width:100%;margin-bottom:10px">▥ Wall elevation (front view)</button>`);
  if (s.k === 'item'){ const it = selObj(); if (it && !it.model) return h.replace('<div class="st-sec">', `<div class="st-sec"><button type="button" class="btn" id="evOpenItem" style="width:100%;margin-bottom:10px">▥ Wall elevation of this wall</button>`); }
  return h;
});
LK.on('click', '#evOpenRoom', () => { const r = selObj(); if (r) elevOpen(r.id); }, 'elevation');
LK.on('click', '#evOpenItem', () => { const it = selObj(), r = it && roomByName(it.room); if (r){ EV.sel = it.id; elevOpen(r.id, it.face); } }, 'elevation');
LK.hook('studio.shown', () => elevClose());
