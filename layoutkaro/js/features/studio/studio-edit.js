/* LayoutKaro · Studio · edits
   Select, remove, rotate (90° either way or 180°), snap to wall, move a wall, add a room. Every edit
   ends in afterEdit() which redraws, rebuilds 3D and saves.
   Uses: studio-core, studio-render, engine/plan
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- mutations ----------
// overlaps are allowed: the piece turns red and a warning says what it sits on
function warnClash(o){ const hit = o && clashWith(o, allPieces()); if (hit) toast(`Overlaps “${hit.name}”. Shown in red; move or resize one of them before making the cutting list.`); return hit; }
// apply a footprint rect [x,y,w,h] (inches) to the selected piece; units keep W along the wall
function setSelRect(o, k, [x, y, w, h]){
  if (k === 'loose'){ Object.assign(o, {x, y, w, d: h}); return; }
  const ns = o.face === 'N' || o.face === 'S'; o.x = x; o.y = y; o.W = Math.round((ns ? w : h) * 25.4); o.D = Math.round((ns ? h : w) * 25.4);
}
function afterEdit(opts){ syncPlan(); renderCanvas(); renderStPanel(); renderStLeft(); if (ST.is3d && R1) buildHouse(); if (LK.save) LK.save(); }
function select(k, id){ ST.sel = k ? {k, id} : null; if (k==='item') selId = id; renderCanvas(); renderStPanel(); if (ST.is3d && R1){ highlight(); } }
function removeSel(){
  const s = ST.sel; if (!s) return; const p = P(), pl = p.plan; pushUndo();
  if (s.k==='item') p.items[p.opt] = ITEMS().filter(i => i.id !== s.id);
  else if (s.k==='loose') p.loose[p.opt] = LOOSE().filter(l => l.id !== s.id);
  else if (s.k==='op') pl.openings = pl.openings.filter(o => o.id !== s.id);
  else if (s.k==='wall'){ pl.walls = pl.walls.filter(w => w.id !== s.id); pl.openings = pl.openings.filter(o => o.wall !== s.id); }
  else if (s.k==='room'){ const r = pl.rooms.find(x => x.id===s.id); pl.rooms = pl.rooms.filter(x => x.id !== s.id);
    if (r){ p.items[p.opt] = ITEMS().filter(i => i.room !== r.name); p.loose[p.opt] = LOOSE().filter(l => l.room !== r.name); } }
  ST.sel = null; afterEdit(); toast('Removed. Ctrl+Z to undo.');
}
function rotateSel(dir){
  const o = selObj(), s = ST.sel; if (!o) return; pushUndo();
  if (s.k==='item' || s.k==='loose'){ const keep = clone(o);
    if (s.k==='item'){ const f0 = footprint(o), cx = o.x+f0.w/2, cy = o.y+f0.d/2; o.face = dir === 2 ? OPP[o.face] : dir === -1 ? {N:'W', W:'S', S:'E', E:'N'}[o.face] : NEXT[o.face]; const f = footprint(o); o.x = Math.round(cx-f.w/2); o.y = Math.round(cy-f.d/2); snapToWall(o); }
    else if (dir === 2){ o.rot = ((o.rot || 0) + 180) % 360; }
    else { const cx = o.x+o.w/2, cy = o.y+o.d/2, t = o.w; o.w = o.d; o.d = t; o.x = Math.round(cx-o.w/2); o.y = Math.round(cy-o.d/2); }
    if (!slideFree(o)) warnClash(o); }
  else if (s.k==='op'){ if (hasLeaf(o)){ if (o.hinge) o.side = -o.side; o.hinge = o.hinge ? 0 : 1; } else o.side = -o.side; }
  afterEdit();
}
// pull a unit flush to the wall it backs onto when it is within 8"
function snapToWall(it){
  const r = itemRect(it), room = roomAt(r[0]+r[2]/2, r[1]+r[3]/2); if (!room) return; it.room = room.name;
  const [x,y,w,h] = room.r, f = footprint(it), tol = 8;
  if (it.face==='N' && Math.abs(it.y - y) < tol) it.y = y; if (it.face==='S' && Math.abs(it.y+f.d-(y+h)) < tol) it.y = y+h-f.d;
  if (it.face==='W' && Math.abs(it.x - x) < tol) it.x = x; if (it.face==='E' && Math.abs(it.x+f.w-(x+w)) < tol) it.x = x+w-f.w;
  // keep inside the room sideways
  if (it.x < x && it.x > x - tol) it.x = x; if (it.x+f.w > x+w && it.x+f.w < x+w+tol) it.x = x+w-f.w;
  if (it.y < y && it.y > y - tol) it.y = y; if (it.y+f.d > y+h && it.y+f.d < y+h+tol) it.y = y+h-f.d;
}
// stick a piece's sides to the sides of nearby pieces (within ~10 screen px), so units sit side by side easily.
// Only pieces level with it on the other axis count. Returns the snapped lines for the guide.
function snapEdges(r, self, tol){
  tol = tol || Math.min(8, 10/ST.view.k); const out = {dx:0, dy:0, lines:[]}, others = allPieces().filter(b => b !== self && b.id !== self.id && b.kind !== 'rug').map(pieceRect);
  const clear = q => !others.some(c => q[0] < c[0]+c[2]-.5 && c[0] < q[0]+q[2]-.5 && q[1] < c[1]+c[3]-.5 && c[1] < q[1]+q[3]-.5);
  [0, 1].forEach(ax => { const o = 1 - ax; let best = null;
    others.forEach(c => { const level = !(r[o] >= c[o] + c[2+o] || c[o] >= r[o] + r[2+o]), near = !(r[o] > c[o] + c[2+o] + 36 || c[o] > r[o] + r[2+o] + 36);
      // level pieces: side against side. pieces in a row above/below: line up the same sides
      const pairs = level ? [[r[ax], c[ax] + c[2+ax], 0], [r[ax] + r[2+ax], c[ax], 0]] : near ? [[r[ax], c[ax], 1], [r[ax] + r[2+ax], c[ax] + c[2+ax], 1]] : [];
      pairs.forEach(([mine, theirs, rank]) => { const d = theirs - mine; if (Math.abs(d) > tol) return;
        const q = r.slice(); q[ax] += d; if (!clear(q)) return;   // never stick into another piece
        const score = Math.abs(d) + rank * 2; if (!best || score < best.score) best = {d, at: theirs, score}; }); });
    if (best){ out[ax ? 'dy' : 'dx'] = best.d; r = r.slice(); r[ax] += best.d; out.lines.push([ax, best.at]); } });
  return out;
}
function snapToPieces(o){ const r = pieceRect(o), s = snapEdges(r, o); o.x += s.dx; o.y += s.dy; ST.guides = s.lines; }
// move an axis-aligned wall across by d; joined walls, room edges and flush units follow
function moveWall(w, d){
  const ax = wAxis(w); if (!ax || !d) return; const pl = PLAN(), i = ax==='h' ? 1 : 0, c = w.a[i], lo = Math.min(w.a[1-i], w.b[1-i]) - w.t, hi = Math.max(w.a[1-i], w.b[1-i]) + w.t;
  pl.walls.forEach(o => { if (o === w) return; [o.a, o.b].forEach(p => { if (Math.abs(p[i] - c) <= w.t/2 + .6 && p[1-i] >= lo && p[1-i] <= hi) p[i] += d; }); });
  pl.rooms.forEach(r => { const R = r.r, s0 = R[1-i], s1 = R[1-i] + R[3-i]; if (s1 < lo || s0 > hi) return;
    const e0 = R[i], e1 = R[i] + R[2+i];
    if (Math.abs(e1 - (c - w.t/2)) < 1.2){ R[2+i] = Math.max(12, R[2+i] + d); ITEMS().concat([]).forEach(it => { if (it.room !== r.name) return; const f = footprint(it); if (Math.abs((i ? it.y+f.d : it.x+f.w) - e1) < 1) { if (i) it.y += d; else it.x += d; } }); }
    else if (Math.abs(e0 - (c + w.t/2)) < 1.2){ R[i] += d; R[2+i] = Math.max(12, R[2+i] - d); ITEMS().forEach(it => { if (it.room !== r.name) return; if (Math.abs((i ? it.y : it.x) - e0) < 1){ if (i) it.y += d; else it.x += d; } }); }
  });
  w.a[i] += d; w.b[i] += d;
}
// new room: interior rectangle + the walls around it that are not there yet
function addRoom(type, x, y, w, h, U){
  const pl = PLAN(); if (!U){ x = gs(x); y = gs(y); w = Math.max(24, gs(w)); h = Math.max(24, gs(h)); }
  const n = pl.rooms.filter(r => r.type === type).length, base = ROOM_TYPE[type].l.split(' /')[0];
  let name = n ? base + ' ' + (n+1) : base; while (pl.rooms.some(r => r.name === name)) name += "'";
  const room = {id:uid('r'), name, type, r:[x, y, w, h]}; pl.rooms.push(room);
  // outside walls (on the edge of the whole plan, or the very first room) are thicker
  const tin = pl.wallT || 4.5, tout = pl.ext || 9, first = pl.rooms.length === 1;
  const te = [U ? (Math.abs(y - U.y0) < .5 ? tout : tin) : (first ? tout : tin), U ? (Math.abs(y + h - U.y1) < .5 ? tout : tin) : (first ? tout : tin), U ? (Math.abs(x - U.x0) < .5 ? tout : tin) : (first ? tout : tin), U ? (Math.abs(x + w - U.x1) < .5 ? tout : tin) : (first ? tout : tin)];
  const edges = [[[x, y - te[0]/2], [x + w, y - te[0]/2], 'h', te[0]], [[x, y + h + te[1]/2], [x + w, y + h + te[1]/2], 'h', te[1]], [[x - te[2]/2, y], [x - te[2]/2, y + h], 'v', te[2]], [[x + w + te[3]/2, y], [x + w + te[3]/2, y + h], 'v', te[3]]];
  // each new wall runs past the room corners by the thickness of the wall it meets, so corners close
  const ext = [[te[2], te[3]], [te[2], te[3]], [te[0], te[1]], [te[0], te[1]]];
  edges.forEach(([a, b, ax, t], ei) => {
    const i = ax==='h' ? 1 : 0, j = 1 - i, line = a[i], s0 = a[j] - ext[ei][0], s1 = b[j] + ext[ei][1];
    // parts of this edge already covered by an existing wall whose face touches it
    const cover = pl.walls.filter(o => wAxis(o) === ax && Math.abs(o.a[i] - line) <= o.t/2 + t/2 + .6);
    let gaps = [[s0, s1]];
    cover.forEach(o => { const c0 = Math.min(o.a[j], o.b[j]), c1 = Math.max(o.a[j], o.b[j]); gaps = gaps.flatMap(([g0, g1]) => c1 <= g0 || c0 >= g1 ? [[g0, g1]] : [[g0, c0], [c1, g1]].filter(([p, q]) => q - p > 1)); });
    gaps.forEach(([g0, g1]) => { const A = [0,0], B = [0,0]; A[i] = B[i] = line; A[j] = g0; B[j] = g1; if (B[j] - A[j] > 1) pl.walls.push({id:uid('w'), a:A, b:B, t}); });
  });
  return room;
}
