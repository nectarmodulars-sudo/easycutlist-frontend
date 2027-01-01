/* LayoutKaro · Studio · side panels
   Right: context panel that follows the selection (floor → room → wall → door/window → unit → loose piece).
   Left: project, layout style, what's next, rooms with their Vastu zone.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const lenIn = (f, v, ex) => `<input class="st-in" data-sf="${f}" value="${esc(fmtLen(v))}" ${ex||''} aria-label="${f}">`;
const mmIn2 = (f, v, ex) => `<span class="st-mm"><input class="st-in" type="number" step="10" data-sf="${f}" value="${Math.round(v)}" ${ex||''} aria-label="${f}"><i>mm</i></span>`;
const kv = (k, v) => `<div class="st-kv"><span>${k}</span><b>${v}</b></div>`;
const sec = (t, body, extra) => `<div class="st-sec"><h4>${t}${extra||''}</h4>${body}</div>`;
const row = (label, ctl) => `<div class="st-row"><label>${label}</label>${ctl}</div>`;
const sel = (f, opts, v) => `<select class="st-in" data-sf="${f}" aria-label="${f}">${opts.map(([a,b]) => `<option value="${a}"${String(a)===String(v)?' selected':''}>${esc(b)}</option>`).join('')}</select>`;
const roomTypeSel = (f, v) => `<select class="st-in" data-sf="${f}" aria-label="Room type">${ROOM_GROUPS.map(([g, l]) => `<optgroup label="${g}">${l.map(([a,b]) => `<option value="${a}"${a===v?' selected':''}>${b}</option>`).join('')}</optgroup>`).join('')}</select>`;
const STYLE_OPTS = [['standard','Standard'],['saver','Space saver'],['storage','Max storage']];

function renderStPanel(){
  const el = $('stPanel'); if (!el) return;
  if (ST.walk){ el.innerHTML = walkPanel(); drawMiniMap(); return; }
  const s = ST.sel, o = selObj(), pl = PLAN(); let h = '';
  if (!s || !o){
    const b = planBox(pl), area = pl.rooms.filter(r => (ROOM_TYPE[r.type]||{}).g !== 'Outdoor').reduce((a, r) => a + r.r[2]*r.r[3], 0);
    h = `<div class="st-ph"><b>Ground floor</b><span class="chip">${pl.rooms.length} rooms</span></div>` +
      sec('Dimensions', kv('Carpet area', fmtArea(area)) + kv('Outside size', fmtLen(b.w) + ' × ' + fmtLen(b.h)) + kv('Units placed', ITEMS().length + ' ASM · ' + LOOSE().length + ' loose')) +
      sec('Configuration', row('Ceiling height', lenIn('ceil', pl.ceil||120)) + row('Inside walls', lenIn('wallT', pl.wallT||4.5)) + row('Outside walls', lenIn('ext', pl.ext||9)) +
        row('Layout style', sel('opt', STYLE_OPTS, P().opt))) +
      sec('Vastu', row('North points', `<div class="seg st-seg" role="group" aria-label="North points">${[[0,'↑'],[90,'→'],[180,'↓'],[270,'←']].map(([a,b]) => `<button data-north="${a}" aria-pressed="${(pl.north||0)===a}">${b}</button>`).join('')}</div>`) +
        row('Plot facing', sel('facing', [['N','North'],['E','East'],['S','South'],['W','West'],['NE','North-east'],['NW','North-west'],['SE','South-east'],['SW','South-west']], pl.facing||'E')) +
        `<div class="st-vlist">${pl.rooms.map(r => { const v = vastuCheck(r, pl); return `<button type="button" class="st-vrow" data-pick="room:${r.id}"><span>${esc(r.name)}</span><span class="chip ${v.ok>0?'green':v.ok<0?'red':''}">${v.z}</span></button>`; }).join('') || '<p class="st-muted">Add rooms to see their Vastu zones.</p>'}</div>`) +
      `<div class="st-acts"><button class="btn gold" id="stFurnAll">✦ Furnish all rooms</button><button class="btn" id="stClearAll">Clear furniture</button></div>`;
  } else if (s.k === 'room'){
    const v = vastuCheck(o, pl);
    h = `<div class="st-ph"><input class="st-title" data-sf="name" value="${esc(o.name)}" aria-label="Room name"></div>` +
      sec('Dimensions', kv('Floor area', fmtArea(o.r[2]*o.r[3])) + row('Width', lenIn('rw', o.r[2])) + row('Length', lenIn('rh', o.r[3]))) +
      sec('Configuration', row('Room type', roomTypeSel('type', o.type)) + `<div class="st-vastu ${v.ok>0?'ok':v.ok<0?'bad':''}"><b>Vastu · ${v.z}</b><span>${esc(v.msg)}</span></div>`) +
      sec('Modular units', `<div class="st-ilist">${ITEMS().filter(i => i.room===o.name).map(i => `<button type="button" class="st-irow" data-pick="item:${i.id}"><span class="sw" style="background:${lam(i.lam).c}"></span><span>${esc(i.name)}</span><b>₹ ${fmt(price(i))}</b></button>`).join('') || '<p class="st-muted">No units yet.</p>'}</div>
        ${row('Style', sel('fstyle', STYLE_OPTS, ST.fstyle || P().opt))}<div class="st-acts"><button class="btn gold" id="stFurnRoom">✦ Furnish room</button><button class="btn" id="stClearRoom">Clear</button></div>`) +
      `<div class="st-acts st-foot"><button class="btn" data-act="del">Remove room</button></div>`;
  } else if (s.k === 'wall'){
    const hasOps = pl.openings.some(x => x.wall === o.id);
    h = `<div class="st-ph"><b>Wall</b></div>` +
      sec('Dimensions', kv('Length', fmtLen(wLen(o))) + row('Thickness', `<div class="st-step"><button data-step="t:-0.5" aria-label="Thinner">−</button>${lenIn('t', o.t)}<button data-step="t:0.5" aria-label="Thicker">+</button></div>`)) +
      sec('Configuration', `<label class="st-check"><input type="checkbox" data-sf="inv" ${o.inv?'checked':''} ${hasOps?'disabled':''}> Invisible wall (open plan)</label>${hasOps?'<p class="st-muted">Remove the doors and windows first.</p>':''}
        <div class="st-acts"><button class="btn sm" data-addop="door">+ Door</button><button class="btn sm" data-addop="window">+ Window</button></div>`) +
      `<div class="st-acts st-foot"><button class="btn" data-act="del">Remove wall</button></div>`;
  } else if (s.k === 'op'){
    const door = isDoor(o), w = pl.walls.find(x => x.id === o.wall);
    h = `<div class="st-ph"><b>${OP_TYPES[o.type]}</b></div>` +
      sec('Configuration', row(door ? 'Door type' : 'Window type', sel('otype', Object.keys(OP_TYPES).filter(t => isDoor({type:t}) === door).map(t => [t, OP_TYPES[t]]), o.type))) +
      sec('Dimensions', row('Width', lenIn('ow', o.w)) + row('Height', lenIn('oh', o.h||84)) + (door ? '' : row('Sill height', lenIn('sill', o.sill||36))) + row('From wall start', lenIn('os', o.s)) + (w ? kv('Wall length', fmtLen(wLen(w))) : '')) +
      sec('Orientation', `<div class="st-acts"><button class="btn sm" id="stFlipSide">⇅ Flip side</button>${hasLeaf(o)?'<button class="btn sm" id="stFlipHinge">⇆ Flip hinge</button>':''}</div>`) +
      `<div class="st-acts st-foot"><button class="btn" data-act="del">Remove</button></div>`;
  } else if (s.k === 'item'){
    const c = clearances(itemRect(o)), t = TYPES[o.type], hit = clashWith(o, allPieces());
    h = `<div class="st-ph"><input class="st-title" data-sf="iname" value="${esc(o.name)}" aria-label="Unit name"><span class="chip gold">ASM</span></div>` +
      (hit ? `<div class="st-vastu bad" style="margin:10px 14px 0"><b>Overlap</b><span>Sits on “${esc(hit.name)}”. Move, resize or remove one of them.</span></div>` : '') +
      `<div class="st-prev">${unitPreview(o)}</div>` +
      sec('Size', row('Width', mmIn2('W', o.W)) + row('Height', mmIn2('H', o.H)) + row('Depth', mmIn2('D', o.D)) + (hasDoors(o) ? row('Doors', `<span style="display:flex;align-items:center;gap:8px"><input class="t" data-sf="sh" value="${o.sh||0}" inputmode="numeric" style="width:52px;min-width:0"><label style="font-size:12px;white-space:nowrap"><input type="checkbox" data-sf="shAuto"${doorsAuto(o)?' checked':''}> Auto</label></span>`) : '') + (o.type==='wardrobe' ? row('Loft', mmIn2('loft', o.loft||0)) : '') + (['wall','tv'].includes(o.type) ? row('From floor', mmIn2('elev', o.elev||0)) : '')) +
      sec('Finish', row('Laminate', sel('lam', LAMS.map(l => [l.code, l.code + ' · ' + l.name]), o.lam)) + row('Carcass', sel('car', Object.keys(CARCASS).map(k => [k, CARCASS[k].n]), o.car)) + row('Shutter', sel('fin', Object.keys(FINISH).map(k => [k, FINISH[k].n]), o.fin)) + (o.type==='base' ? row('Base', sel('base', [['floor','On floor'],['legs','On legs'],['skirt','Legs + skirting']], baseMode(o))) : '')) +
      sec('Placement', kv('Room', esc(o.room||'—')) + kv('Backs on', {N:'top wall',S:'bottom wall',E:'right wall',W:'left wall'}[o.face]) + (c ? kv('Clear to walls', `L ${fmtLen(c.L)} · R ${fmtLen(c.R)}`) + kv('', `T ${fmtLen(c.T)} · B ${fmtLen(c.B)}`) : '')) +
      sec('Quote', kv(t.l, sqft(o).toFixed(1) + ' sq ft × ₹ ' + fmt(RATES[o.type])) + kv('Estimate', '₹ ' + fmt(price(o)))) +
      `<div class="st-acts"><button class="btn gold" data-edit="${o.id}">Open in ASM editor</button><button class="btn" data-act="rot">⟳ Rotate</button><button class="btn" id="stDup">Duplicate</button></div>
       <div class="st-acts st-foot"><button class="btn" data-act="del">Remove unit</button></div>`;
  } else if (s.k === 'loose'){
    h = `<div class="st-ph"><input class="st-title" data-sf="lname" value="${esc(o.name)}" aria-label="Name"><span class="chip">Loose · not quoted</span></div>` +
      sec('Size', row('Width', lenIn('lw', o.w)) + row('Depth', lenIn('ld', o.d))) +
      `<div class="st-acts"><button class="btn" data-act="rot">⟳ Rotate</button></div><div class="st-acts st-foot"><button class="btn" data-act="del">Remove</button></div>`;
  }
  el.innerHTML = LK.pipe('studio.panel', h, s);   // features add or replace panel content (cameras, photos)
}
// small front view of a unit for the panel
function unitPreview(it){
  const W = it.W, H = it.H + (it.loft||0), k = Math.min(220/W, 120/H), w = W*k, h = H*k, x = (240-w)/2, y = 132-h, c = lam(it.lam).c;
  let s = `<svg viewBox="0 0 240 150" role="img" aria-label="Front of ${esc(it.name)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="#222" stroke-width="1"/>`;
  const n = it.sh || 0; for (let i = 1; i < n; i++) s += `<line x1="${x+w*i/n}" y1="${y+(it.loft||0)*k}" x2="${x+w*i/n}" y2="${y+h}" stroke="#222" stroke-width=".8"/>`;
  if (it.loft) s += `<line x1="${x}" y1="${y+it.loft*k}" x2="${x+w}" y2="${y+it.loft*k}" stroke="#222" stroke-width="1"/>`;
  for (let i = 1; i < (it.dr||0); i++) s += `<line x1="${x}" y1="${y+h-h*i/((it.dr||0)+1)}" x2="${x+w*.4}" y2="${y+h-h*i/((it.dr||0)+1)}" stroke="#222" stroke-width=".6"/>`;
  s += `<line x1="${x}" y1="${y+h+9}" x2="${x+w}" y2="${y+h+9}" stroke="#38BDF8" stroke-width="1"/><text x="120" y="${y+h+7}" text-anchor="middle" font-size="10" fill="#38BDF8" font-family="JetBrains Mono,monospace">${W}</text>
    <line x1="${x+w+9}" y1="${y}" x2="${x+w+9}" y2="${y+h}" stroke="#38BDF8" stroke-width="1"/><text x="${x+w+12}" y="${y+h/2}" font-size="10" fill="#38BDF8" font-family="JetBrains Mono,monospace">${H}</text></svg>`;
  return s;
}
// resize a room by moving the wall on its right / bottom face (or just the rectangle if there is none)
function resizeRoom(room, dim, v){
  const i = dim === 'w' ? 0 : 1, d = v - room.r[2+i]; if (!d) return;
  const face = room.r[i] + room.r[2+i], wall = PLAN().walls.find(w => wAxis(w) === (i ? 'h' : 'v') && Math.abs(w.a[i] - w.t/2 - face) < 1.2 && Math.min(w.a[1-i], w.b[1-i]) <= room.r[1-i] + 1 && Math.max(w.a[1-i], w.b[1-i]) >= room.r[1-i] + room.r[3-i] - 1);
  if (wall) moveWall(wall, d); else room.r[2+i] = v;
}
function applyField(f, el){
  const o = selObj(), pl = PLAN(), raw = el.type === 'checkbox' ? el.checked : el.value, L = parseLen(raw), N = +raw;
  const bad = () => { toast('Could not read that size. Try 10\'6" or 3200 mm.'); renderStPanel(); };
  pushUndo();
  switch (f){
    case 'ceil': if (isNaN(L)) return bad(); pl.ceil = Math.max(84, L); break;
    case 'wallT': if (isNaN(L)) return bad(); pl.wallT = Math.max(2, L); break;
    case 'ext': if (isNaN(L)) return bad(); pl.ext = Math.max(3, L); break;
    case 'opt': P().opt = raw; ST.sel = null; break;
    case 'facing': pl.facing = raw; break;
    case 'fstyle': ST.fstyle = raw; HIST.u.pop(); return;
    case 'name': { const nm = raw.trim(); if (!nm || pl.rooms.some(r => r !== o && r.name === nm)) { toast('Room names must be unique.'); break; } ITEMS().forEach(i => { if (i.room === o.name) i.room = nm; }); LOOSE().forEach(l => { if (l.room === o.name) l.room = nm; }); o.name = nm; break; }
    case 'type': o.type = raw; break;
    case 'rw': if (isNaN(L)) return bad(); resizeRoom(o, 'w', Math.max(24, L)); break;
    case 'rh': if (isNaN(L)) return bad(); resizeRoom(o, 'h', Math.max(24, L)); break;
    case 't': if (isNaN(L)) return bad(); o.t = Math.max(2, Math.min(18, L)); break;
    case 'inv': o.inv = !!raw; break;
    case 'otype': o.type = raw; if (!isDoor(o) && o.sill === undefined) o.sill = 36; break;
    case 'ow': { if (isNaN(L)) return bad(); const w = pl.walls.find(x => x.id === o.wall); o.w = Math.max(12, Math.min(wLen(w) - o.s, L)); break; }
    case 'oh': if (isNaN(L)) return bad(); o.h = Math.max(12, L); break;
    case 'sill': if (isNaN(L)) return bad(); o.sill = Math.max(0, L); break;
    case 'os': { if (isNaN(L)) return bad(); const w = pl.walls.find(x => x.id === o.wall); o.s = Math.max(0, Math.min(wLen(w) - o.w, L)); break; }
    case 'iname': o.name = raw.trim() || o.name; break;
    case 'W': case 'H': case 'D': case 'loft': case 'elev': { if (isNaN(N)) return bad(); const keep = clone(o); o[f] = Math.max(f==='loft'||f==='elev' ? 0 : 100, Math.round(N)); if (f==='W') fitDoors(o, keep); if (f==='W'||f==='D') snapToWall(o);
      if (clashWith(o, allPieces()) && !slideFree(o)) setTimeout(() => warnClash(o), 50); break; }
    case 'sh': if (!/^\d+$/.test(String(raw).trim())) return bad(); fixDoors(o, +raw); break;
    case 'shAuto': autoDoors(o, !!raw); break;
    case 'lam': case 'car': case 'fin': o[f] = raw; break;
    case 'base': delete o.skirt; if (raw === 'floor') delete o.base; else o.base = raw; break;
    case 'lname': o.name = raw.trim() || o.name; break;
    case 'lw': if (isNaN(L)) return bad(); o.w = Math.max(6, L); break;
    case 'ld': if (isNaN(L)) return bad(); o.d = Math.max(6, L); break;
  }
  afterEdit();
}
LK.on('change', '[data-sf]', (e, el) => applyField(el.dataset.sf, el), 'studio panel');
LK.on('keydown', '[data-sf]', (e, el) => { if (e.key !== 'Enter') return false; el.blur(); }, 'studio panel');
LK.on('click', '[data-step]', (e, el) => { const [f, d] = el.dataset.step.split(':'), o = selObj(); if (!o) return; pushUndo(); o[f] = Math.max(2, Math.min(18, (o[f]||0) + (+d))); afterEdit(); }, 'studio panel');
LK.on('click', '[data-north]', (e, el) => { pushUndo(); PLAN().north = +el.dataset.north; afterEdit(); }, 'studio panel');
LK.on('click', '[data-pick]', (e, el) => { const [k, id] = el.dataset.pick.split(':'); if (ST.walk) exitWalk(); select(k, id); }, 'studio panel');
LK.on('click', '#stFurnAll', () => { if (!PLAN().rooms.length){ toast('Add rooms first: Rooms menu below, then drag on the canvas.'); return; } pushUndo(); const n = furnishAll(); afterEdit(); toast(n + ' pieces placed in ' + PLAN().rooms.length + ' rooms (' + STYLE_OPTS.find(s => s[0]===P().opt)[1] + ').'); }, 'studio panel');
LK.on('click', '#stClearAll', () => { pushUndo(); const p = P(); p.items[p.opt] = []; p.loose[p.opt] = []; afterEdit(); toast('Furniture cleared. Ctrl+Z to undo.'); }, 'studio panel');
LK.on('click', '#stFurnRoom', () => { const r = selObj(); pushUndo(); const n = furnishInto(r, ST.fstyle || P().opt); afterEdit(); toast(n ? n + ' pieces placed in ' + r.name + '.' : 'No room for units here: check the doors and the room size.'); }, 'studio panel');
LK.on('click', '#stClearRoom', () => { const r = selObj(), p = P(); pushUndo(); p.items[p.opt] = ITEMS().filter(i => i.room !== r.name); p.loose[p.opt] = LOOSE().filter(l => l.room !== r.name); afterEdit(); }, 'studio panel');
LK.on('click', '#stFlipSide', () => { const o = selObj(); pushUndo(); o.side = -(o.side||1); afterEdit(); }, 'studio panel');
LK.on('click', '#stFlipHinge', () => { const o = selObj(); pushUndo(); o.hinge = o.hinge ? 0 : 1; afterEdit(); }, 'studio panel');
LK.on('click', '#stDup', () => { const o = selObj(), c = clone(o); c.id = uid('i'); const f = footprint(c); if (c.face==='N'||c.face==='S') c.x += f.w; else c.y += f.d;
  const free = slideFree(c, allPieces(), roomByName(o.room)); pushUndo(); ITEMS().push(c); select('item', c.id); afterEdit(); if (!free) warnClash(c); }, 'studio panel');
LK.on('click', '[data-addop]', (e, el) => { const w = selObj(), t = el.dataset.addop, d = OP_DEF[t]; if (wLen(w) < d.w + 4){ toast('This wall is too short.'); return; } pushUndo();
  const op = {id:uid('o'), wall:w.id, s:Math.round((wLen(w) - d.w)/2), w:d.w, h:d.h, sill:d.sill||0, type:t, side:1, hinge:0}; PLAN().openings.push(op); ST.sel = {k:'op', id:op.id}; afterEdit(); }, 'studio panel');

// ---------- left panel ----------
function renderStLeft(){
  const el = $('stLeft'); if (!el) return; const p = P(), pl = PLAN();
  el.innerHTML = `<div class="st-lh"><b>${esc(p.name)}</b><span class="chip ${p.unlocked?'gold':''}">${p.unlocked?'Unlocked':'Preview'}</span></div>
    <div class="st-lsec"><h4>Layout style</h4>${STYLE_OPTS.map(([k, n]) => { const m = metrics(p.items[k] || [], p.loose[k] || []); return `<button type="button" class="st-opt" data-stopt="${k}" aria-pressed="${p.opt===k}"><b>${n}</b><span>${(p.items[k]||[]).length} units · ${m.free}% floor free · ≈${m.store} cu ft</span></button>`; }).join('')}</div>
    <div class="st-lsec"><h4>What's next</h4><div class="st-next">
      <button type="button" data-next="furnish"><i>✦</i><b>Furnish rooms</b><span>Units by room type</span></button>
      <button type="button" data-next="units"><i>▦</i><b>Add units</b><span>Kitchen, wardrobe, TV…</span></button>
      <button type="button" data-next="3d"><i>◰</i><b>View in 3D</b><span>Dollhouse, walk-through</span></button>
      <button type="button" data-next="quote"><i>₹</i><b>Quotation</b><span>₹ ${fmt(totals().total)}</span></button>
      ${LK.pipe('studio.next', [], p).join('')}
    </div></div>
    <div class="st-lsec"><h4>Rooms</h4>${pl.rooms.map(r => { const v = vastuCheck(r, pl), on = ST.sel && ST.sel.k==='room' && ST.sel.id===r.id; return `<button type="button" class="st-rrow${on?' on':''}" data-pick="room:${r.id}"><span class="sw" style="background:${roomTint(r)}"></span><span><b>${esc(r.name)}</b><small>${ftin(r.r[2])} × ${ftin(r.r[3])} · ${ITEMS().filter(i => i.room===r.name).length} units</small></span><span class="chip ${v.ok>0?'green':v.ok<0?'red':''}" title="${esc(v.msg)}">${v.z}</span></button>`; }).join('') || '<p class="st-muted">No rooms yet. Rooms ▾ in the toolbar, then drag on the canvas.</p>'}</div>`;
}
LK.on('click', '[data-stopt]', (e, el) => { P().opt = el.dataset.stopt; ST.sel = null; afterEdit(); }, 'studio panel');
LK.on('click', '[data-next]', (e, el) => { const n = el.dataset.next;
  if (n === 'furnish'){ $('stFurnAll') ? $('stFurnAll').click() : (select(null), setTimeout(() => $('stFurnAll') && $('stFurnAll').click(), 0)); }
  else if (n === 'units') openStMenu('units');
  else if (n === '3d') set3d(true);
  else go('quote'); }, 'studio panel');
LK.on('click', '#stLeftTog', () => { $('studio').classList.toggle('noleft'); setTimeout(() => { if (ST.is3d && R1) R1.size(); else renderCanvas(); }, 220); }, 'studio panel');
