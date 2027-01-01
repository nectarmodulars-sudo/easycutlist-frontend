/* LayoutKaro · Studio · state + view
   Editor state (ST), pan / zoom view box, plan geometry helpers (wall pieces, item rects, clearances).
   Uses: engine/plan
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const ST = {tool:'select', sel:null, view:null, drag:null, draw:null, place:null, roomType:null, hover:null, is3d:false};
const svgNS = 'http://www.w3.org/2000/svg';
const stSvg = () => $('stSvg');

// ---------- view (pan / zoom) ----------
function stFit(){
  const el = $('stCanvas'); if (!el) return; const b = planBox(), wpx = el.clientWidth || 900, hpx = el.clientHeight || 600;
  const k = Math.min((wpx - 120) / (b.w + 40), (hpx - 190) / (b.h + 40));
  ST.view = {cx: b.x0 + b.w/2, cy: b.y0 + b.h/2 + 8/Math.max(k,.4), k: Math.max(.4, Math.min(k, 6))};
}
function stTarget(){ const el = $('stCanvas'); return {svg: stSvg(), w: (el && el.clientWidth) || 900, h: (el && el.clientHeight) || 600}; }
function stViewBox(T){ T = T || stTarget(); const v = ST.view; return [v.cx - T.w/2/v.k, v.cy - T.h/2/v.k, T.w/v.k, T.h/v.k]; }
function stPt(e){ const s = stSvg(), p = s.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(s.getScreenCTM().inverse()); return [q.x, q.y]; }
const gs = v => { const g = UNIT.grid || 1; return Math.round(v / g) * g; };

// ---------- geometry helpers ----------
function wallJointExt(w){ const pl = PLAN(), j = p => pl.walls.some(o => o !== w && [o.a,o.b].some(q => Math.hypot(q[0]-p[0], q[1]-p[1]) < .6)); return [j(w.a) ? w.t/2 : 0, j(w.b) ? w.t/2 : 0]; }
function wallPieces(w){
  const L = wLen(w), [ea, eb] = wallJointExt(w), ops = PLAN().openings.filter(o => o.wall === w.id).sort((a,b) => a.s - b.s), out = []; let p = -ea;
  ops.forEach(o => { if (o.s > p) out.push([p, o.s]); p = Math.max(p, o.s + o.w); }); if (L + eb > p) out.push([p, L + eb]); return out;
}
const wP = (w, u, v) => { const d = wDir(w); return [w.a[0] + d[0]*u - d[1]*v, w.a[1] + d[1]*u + d[0]*v]; };
const poly = pts => pts.map(p => p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' ');
function itemRect(it){ const f = footprint(it); return [it.x, it.y, f.w, f.d]; }
function selObj(){ const s = ST.sel; if (!s) return null; const pl = PLAN();
  if (s.k==='room') return pl.rooms.find(r => r.id===s.id); if (s.k==='wall') return pl.walls.find(w => w.id===s.id); if (s.k==='op') return pl.openings.find(o => o.id===s.id);
  if (s.k==='item') return ITEMS().find(i => i.id===s.id); if (s.k==='loose') return LOOSE().find(l => l.id===s.id); return null; }
function nearestWall(x, y, maxD){
  let best = null; PLAN().walls.forEach(w => { const L = wLen(w), d = wDir(w), u = Math.max(0, Math.min(L, (x-w.a[0])*d[0] + (y-w.a[1])*d[1])), px = w.a[0]+d[0]*u, py = w.a[1]+d[1]*u, dist = Math.hypot(x-px, y-py);
    if (dist <= (maxD || 1e9) && (!best || dist < best.dist)) best = {w, u, dist}; }); return best; }
// distances from a rectangle to the room faces around it (for clearance dims)
function clearances(r){
  const cx = r[0]+r[2]/2, cy = r[1]+r[3]/2, room = roomAt(cx, cy); if (!room) return null;
  const [x,y,w,h] = room.r; return {room, L: r[0]-x, R: x+w-(r[0]+r[2]), T: r[1]-y, B: y+h-(r[1]+r[3])};
}
