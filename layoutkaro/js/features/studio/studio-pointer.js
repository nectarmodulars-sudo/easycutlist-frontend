/* LayoutKaro · Studio · pointer
   Mouse / touch on the canvas: select, drag to move, resize handles, wall-end handles, wall draw,
   room draw, pan, wheel zoom, and placing pieces picked from the menus.
   Uses: studio-core, studio-edit
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- pointer interaction ----------
function hitAt(e){ const el = e.target.closest && e.target.closest('[data-k]'); return el ? {k: el.dataset.k, id: el.dataset.id} : {k:'bg'}; }
function stDown(e){
  if (e.button === 1 || (e.button === 0 && (ST.tool === 'pan' || ST.space))){ ST.drag = {kind:'pan', sx:e.clientX, sy:e.clientY, cx:ST.view.cx, cy:ST.view.cy}; stSvg().setPointerCapture(e.pointerId); return; }
  if (e.button !== 0) return;
  const p = stPt(e);
  if (ST.place){ placeAt(p); return; }
  if (ST.tool === 'wall'){ const q = snapPt(p); if (!ST.draw) ST.draw = {pts:[q]}; else { const a = ST.draw.pts[ST.draw.pts.length-1]; if (Math.hypot(q[0]-a[0], q[1]-a[1]) > 2){ pushUndo(); PLAN().walls.push({id:uid('w'), a:a.slice(), b:q.slice(), t:PLAN().wallT || 4.5}); ST.draw.pts.push(q); syncPlan(); } else endDraw(); } renderCanvas(); return; }
  if (ST.tool === 'room'){ ST.drag = {kind:'roomdraw', start:[gs(p[0]), gs(p[1])], cur:null}; stSvg().setPointerCapture(e.pointerId); return; }
  const h = hitAt(e);
  if (h.k === 'handle' && ST.sel && ST.sel.k === 'wall'){ const w = selObj(), end = h.id, q0 = w[end].slice();
    // ends of other walls at this corner (within a wall thickness) follow when the move runs along them
    const joined = PLAN().walls.filter(x => x !== w).flatMap(x => ['a','b'].filter(e2 => Math.hypot(x[e2][0]-q0[0], x[e2][1]-q0[1]) <= Math.max(w.t, x.t) + .6).map(e2 => [x, e2, x[e2].slice()]));
    ST.drag = {kind:'wallend', p0:p, end, q0, joined, ops: PLAN().openings.filter(o => o.wall === w.id).map(o => [o, o.s]), len0: wLen(w), undo:false}; stSvg().setPointerCapture(e.pointerId); return; }
  if (h.k === 'handle'){ const r = selRect(); if (!r) return; ST.drag = {kind:'resize', h:h.id, p0:p, r0:r.slice(), keep:clone(selObj()), undo:false}; stSvg().setPointerCapture(e.pointerId); return; }
  if (h.k === 'bg'){ select(null); ST.drag = {kind:'pan', sx:e.clientX, sy:e.clientY, cx:ST.view.cx, cy:ST.view.cy}; stSvg().setPointerCapture(e.pointerId); return; }
  select(h.k, h.id); const o = selObj();
  if (h.k === 'item' || h.k === 'loose') ST.drag = {kind:'move', p0:p, x0:o.x, y0:o.y, undo:false};
  else if (h.k === 'op') ST.drag = {kind:'slide', p0:p, s0:o.s, undo:false};
  else if (h.k === 'wall' && wAxis(o)) ST.drag = {kind:'wall', p0:p, last:0, undo:false};
  else ST.drag = {kind:'pan', sx:e.clientX, sy:e.clientY, cx:ST.view.cx, cy:ST.view.cy};
  stSvg().setPointerCapture(e.pointerId);
}
function stMove(e){
  const d = ST.drag, p = (d && d.kind === 'pan') ? null : stPt(e);
  if (!d){
    if (ST.tool === 'wall' && ST.draw){ ST.draw.cur = snapPt(p, ST.draw.pts[ST.draw.pts.length-1]); renderCanvas(); }
    if (ST.place){ ghostAt(p); renderCanvas(); }
    return;
  }
  if (d.kind === 'pan'){ ST.view.cx = d.cx - (e.clientX - d.sx)/ST.view.k; ST.view.cy = d.cy - (e.clientY - d.sy)/ST.view.k; renderCanvas(); return; }
  if (d.kind === 'roomdraw'){ d.cur = [gs(p[0]), gs(p[1])]; renderCanvas(); return; }
  const o = selObj(); if (!o) return;
  const dx = p[0] - d.p0[0], dy = p[1] - d.p0[1]; if (!d.undo && Math.hypot(dx, dy) * ST.view.k < 3) return;
  if (!d.undo){ pushUndo(); d.undo = true; }
  if (d.kind === 'move'){ const px = o.x, py = o.y, pr = o.room; o.x = gs(d.x0 + dx); o.y = gs(d.y0 + dy); if (ST.sel.k === 'item') snapToWall(o); else { const r = roomAt(o.x+o.w/2, o.y+o.d/2); if (r) o.room = r.name; }
    if (!e.altKey) snapToPieces(o);   // Alt = no sticking
    d.blocked = !!clashWith(o, allPieces()); }
  else if (d.kind === 'wallend'){ const other = o[d.end === 'a' ? 'b' : 'a'], q = snapPt(p, other);
    if (Math.hypot(q[0]-other[0], q[1]-other[1]) < 12) return;
    o[d.end] = q; const ddx = q[0] - d.q0[0], ddy = q[1] - d.q0[1];
    d.joined.forEach(([x, e2, s0]) => { const v = [x.b[0]-x.a[0], x.b[1]-x.a[1]], L = Math.hypot(v[0], v[1]) || 1, cross = Math.abs(v[0]*ddy - v[1]*ddx) / L;
      x[e2] = cross < .01 + Math.hypot(ddx, ddy) * .01 ? [s0[0] + ddx, s0[1] + ddy] : s0.slice(); });
    // openings are measured from end a: when a moves, shift them so they stay put on the wall
    const L = wLen(o); d.ops.forEach(([op, s0]) => { op.s = Math.max(0, Math.min(L - op.w, d.end === 'a' ? s0 + (L - d.len0) : s0)); }); }
  else if (d.kind === 'resize'){ const m = 6; let [x, y, w, h] = d.r0, x2 = x + w, y2 = y + h;
    if (d.h.includes('w')) x = Math.min(x2 - m, gs(x + dx)); if (d.h.includes('e')) x2 = Math.max(x + m, gs(x2 + dx));
    if (d.h.includes('n')) y = Math.min(y2 - m, gs(y + dy)); if (d.h.includes('s')) y2 = Math.max(y + m, gs(y2 + dy));
    ST.guides = [];
    if (!e.altKey){ const tol = Math.min(8, 10/ST.view.k), ed = (v, ax) => { let best = null; allPieces().forEach(b => { if (b === o || b.id === o.id || b.kind === 'rug') return; const c = pieceRect(b), oa = 1 - ax, lo = ax ? x : y, hi = ax ? x2 : y2;
        if (lo > c[oa] + c[2+oa] + tol || c[oa] > hi + tol) return; [c[ax], c[ax] + c[2+ax]].forEach(t => { if (Math.abs(t - v) <= tol && (best === null || Math.abs(t - v) < Math.abs(best - v))) best = t; }); });
        if (best !== null) ST.guides.push([ax, best]); return best === null ? v : best; };
      if (d.h.includes('w')) x = ed(x, 0); if (d.h.includes('e')) x2 = ed(x2, 0); if (d.h.includes('n')) y = ed(y, 1); if (d.h.includes('s')) y2 = ed(y2, 1); }
    setSelRect(o, ST.sel.k, [x, y, x2 - x, y2 - y]); if (ST.sel.k === 'item') fitDoors(o, d.keep); d.blocked = !!clashWith(o, allPieces()); }
  else if (d.kind === 'slide'){ const w = PLAN().walls.find(x => x.id === o.wall), dd = wDir(w); o.s = Math.max(0, Math.min(wLen(w) - o.w, gs(d.s0 + dx*dd[0] + dy*dd[1]))); }
  else if (d.kind === 'wall'){ const i = wAxis(o) === 'h' ? 1 : 0, want = gs(i ? dy : dx), step = want - d.last; if (step){ moveWall(o, step); d.last = want; } }
  syncPlan(); renderCanvas();
}
function stUp(e){
  const d = ST.drag; ST.drag = null; ST.guides = null; if (!d) return;
  if (d.kind === 'roomdraw' && d.cur){ const [x0,y0] = d.start, [x1,y1] = d.cur;
    if (Math.abs(x1-x0) >= 24 && Math.abs(y1-y0) >= 24){ pushUndo(); const r = addRoom(ST.roomType, Math.min(x0,x1), Math.min(y0,y1), Math.abs(x1-x0), Math.abs(y1-y0)); setTool('select'); ST.sel = {k:'room', id:r.id}; afterEdit(); toast(`${r.name} added. Use “Furnish room” to place units.`); }
    else renderCanvas(); return; }
  if (d.undo && d.blocked) warnClash(selObj());
  if (d.undo){ if (ST.sel && ST.sel.k === 'item') addItem3D && R1 && ST.is3d && buildHouse(); afterEdit(); }
  else renderCanvas();
}
function snapPt(p, from){
  let q = [gs(p[0]), gs(p[1])];
  // stick to wall ends nearby
  const tol = 10/ST.view.k; PLAN().walls.forEach(w => [w.a, w.b].forEach(e => { if (Math.hypot(e[0]-p[0], e[1]-p[1]) < tol) q = e.slice(); }));
  if (from && UNIT.snap){ const dx = q[0]-from[0], dy = q[1]-from[1], L = Math.hypot(dx, dy), st = UNIT.snap * Math.PI/180, a = Math.round(Math.atan2(dy, dx) / st) * st;
    if (L > 0) q = [from[0] + gs(Math.cos(a)*L*1e3)/1e3, from[1] + gs(Math.sin(a)*L*1e3)/1e3]; q = [Math.round(q[0]*2)/2, Math.round(q[1]*2)/2]; }
  return q;
}
function endDraw(){ ST.draw = null; renderCanvas(); renderStPanel(); }
function stWheel(e){
  e.preventDefault(); const p = stPt(e), f = Math.exp(-e.deltaY * .0015), k = Math.max(.25, Math.min(14, ST.view.k * f));
  ST.view.cx = p[0] - (p[0] - ST.view.cx) * ST.view.k / k; ST.view.cy = p[1] - (p[1] - ST.view.cy) * ST.view.k / k; ST.view.k = k; renderCanvas();
}
function zoomBy(f){ if (ST.is3d){ if (!R1 || ST.walk) return; const c = R1.camera, t = R1.controls.target; c.position.sub(t).multiplyScalar(1/f).add(t); R1.controls.update(); return; } ST.view.k = Math.max(.25, Math.min(14, ST.view.k * f)); renderCanvas(); }

// ---------- placing pieces from the menus ----------
function startPlace(spec){ ST.place = {spec, ghost:null}; setTool('select', true); $('stHint').textContent = spec.op ? 'Click a wall to place the ' + OP_TYPES[spec.op.type].toLowerCase() + ' · Esc to cancel' : 'Click inside a room to place · it snaps to the nearest wall · Esc to cancel'; $('stHint').hidden = false; }
function ghostAt(p){
  const sp = ST.place.spec;
  if (sp.op){ const nw = nearestWall(p[0], p[1], 30); if (!nw){ ST.place.ghost = null; return; } const s = Math.max(0, Math.min(wLen(nw.w) - sp.op.w, gs(nw.u - sp.op.w/2))); ST.place.ghost = {op:sp.op, wall:nw.w.id, s}; return; }
  const room = roomAt(p[0], p[1]);
  if (sp.unit){ const it = I(Object.assign({id:'ghost'}, sp.unit)); const side = room ? nearestSide(room, p) : 'N'; it.face = side; const f = footprint(it);
    let x = gs(p[0] - f.w/2), y = gs(p[1] - f.d/2); if (room){ const [rx, ry, rw, rh] = room.r; if (side==='N') y = ry; if (side==='S') y = ry+rh-f.d; if (side==='W') x = rx; if (side==='E') x = rx+rw-f.w; }
    it.x = x; it.y = y; const ok = slideFree(it, allPieces(), room); ST.place.ghost = {x:it.x, y:it.y, w:f.w, d:f.d, face:side, room, bad:!ok}; return; }
  if (sp.loose){ const l = Object.assign({id:'ghost'}, sp.loose, {x:gs(p[0]-sp.loose.w/2), y:gs(p[1]-sp.loose.d/2)}), ok = slideFree(l, allPieces(), room); ST.place.ghost = {x:l.x, y:l.y, w:l.w, d:l.d, room, bad:!ok}; }
}
const nearestSide = (room, p) => { const [x,y,w,h] = room.r, d = {N:p[1]-y, S:y+h-p[1], W:p[0]-x, E:x+w-p[0]}; return Object.keys(d).sort((a,b) => d[a]-d[b])[0]; };
function placeAt(p){
  ghostAt(p); const g = ST.place.ghost, sp = ST.place.spec; if (!g){ toast(sp.op ? 'Click on a wall.' : 'Click inside a room.'); return; }
  pushUndo(); const P0 = P();
  if (sp.op){ const op = Object.assign({id:uid('o'), wall:g.wall, s:g.s, side:1, hinge:0}, sp.op); PLAN().openings.push(op); ST.sel = {k:'op', id:op.id}; }
  else if (sp.unit){ const it = I(Object.assign({id:uid('i')}, sp.unit)); it.face = g.face; it.x = g.x; it.y = g.y; it.room = g.room ? g.room.name : (PLAN().rooms[0]||{}).name; ITEMS().push(it); ST.sel = {k:'item', id:it.id}; selId = it.id; }
  else { const l = Object.assign({id:uid('L')}, sp.loose, {x:g.x, y:g.y, room: g.room ? g.room.name : ''}); LOOSE().push(l); ST.sel = {k:'loose', id:l.id}; }
  cancelPlace(); afterEdit(); if (g.bad) warnClash(selObj());
}
function cancelPlace(){ ST.place = null; $('stHint').hidden = true; }
