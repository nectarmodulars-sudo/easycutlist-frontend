/* LayoutKaro · openings + templates
   Doors and windows for a new plan (autoOpenings) and the starter 1BHK / 3BHK templates.
   Uses: plan-model, furnish
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- doors and windows for a new plan ----------
// every room gets a door to the hall / passage / dining next to it (toilets to the bedroom they touch),
// the hall gets the main door on an outside wall, and outside walls of living rooms get windows
const CIRC = ['living','passage','dining','foyer','family'];
function autoOpenings(pl){
  pl = pl || PLAN(); syncPlan(); const has = (w) => pl.openings.filter(o => o.wall === w.id);
  const wallOnSide = (r, side) => { const [x,y,w,h] = r.r, mid = side==='N'?[x+w/2,y]:side==='S'?[x+w/2,y+h]:side==='W'?[x,y+h/2]:[x+w,y+h/2];
    return pl.walls.filter(q => { const ax = wAxis(q); if (!ax || (ax==='h') !== (side==='N'||side==='S')) return false; const i = ax==='h'?1:0; const face = side==='N'||side==='W' ? q.a[i] + q.t/2 : q.a[i] - q.t/2; return Math.abs(face - mid[i]) < 1.2; }); };
  const neighbour = (r, side, at) => { const [x,y,w,h] = r.r, g = 14; return roomAt(side==='W'?x-g:side==='E'?x+w+g:at, side==='N'?y-g:side==='S'?y+h+g:at); };
  const addOp = (q, r, side, type, prefer) => {
    const d = wDir(q), i = (side==='N'||side==='S') ? 0 : 1, lo = r.r[i], hi = r.r[i] + r.r[2+i];
    const u0 = Math.min((lo - q.a[i]) * d[i], (hi - q.a[i]) * d[i]), u1 = Math.max((lo - q.a[i]) * d[i], (hi - q.a[i]) * d[i]);
    const a = Math.max(0, u0), b = Math.min(wLen(q), u1), W = OP_DEF[type].w; if (b - a < W + 6) return false;
    const s = prefer === 'center' ? a + (b - a - W)/2 : a + 6;
    if (has(q).some(o => o.s < s + W + 4 && s < o.s + o.w + 4)) return false;
    const n = [-d[1], d[0]], c = [q.a[0] + d[0]*(s + W/2), q.a[1] + d[1]*(s + W/2)], into = roomAt(c[0] + n[0]*(q.t/2 + 8), c[1] + n[1]*(q.t/2 + 8)) === r ? 1 : -1;
    pl.openings.push({id:uid('o'), wall:q.id, s:Math.round(s), w:W, h:OP_DEF[type].h, sill:OP_DEF[type].sill||0, type, side: type === 'main' ? into : into, hinge:0}); syncPlan(); return true;
  };
  pl.rooms.forEach(r => { if (CIRC.includes(r.type) || (ROOM_TYPE[r.type]||{}).g === 'Outdoor' && r.type !== 'balcony' && r.type !== 'dry') return;
    const toilet = ['toilet','powder'].includes(r.type), want = toilet ? ['master','bedroom','kids','guest'] : CIRC;
    const sides = ['N','E','S','W'].map(sd => { const [x,y,w,h] = r.r, at = sd==='N'||sd==='S' ? x + w/2 : y + h/2; return [sd, neighbour(r, sd, at)]; });
    let pick = sides.find(([sd, n]) => n && want.includes(n.type)) || sides.find(([sd, n]) => n && CIRC.includes(n.type)) || sides.find(([sd, n]) => n);
    if (!pick) return; for (const q of wallOnSide(r, pick[0])) if (addOp(q, r, pick[0], (ROOM_TYPE[r.type]||{}).g === 'Outdoor' ? 'sliding' : 'door', 'start')) break; });
  const hall = pl.rooms.find(r => r.type === 'living') || pl.rooms[0];
  // plot facing is a compass direction: turn it into a side of the screen using the north arrow
  const scr = c => ['N','E','S','W'][Math.round(((({N:0,E:90,S:180,W:270})[c] + (pl.north||0)) % 360) / 90) % 4];
  if (hall){ const f = scr((pl.facing||'E')[0]), order = [f, NEXT[f], NEXT[NEXT[NEXT[f]]], OPP[f]];
    for (const sd of order){ if (neighbour(hall, sd, sd==='N'||sd==='S' ? hall.r[0]+hall.r[2]/2 : hall.r[1]+hall.r[3]/2)) continue; if (wallOnSide(hall, sd).some(q => addOp(q, hall, sd, 'main', 'center'))) break; } }
  pl.rooms.forEach(r => { const g = (ROOM_TYPE[r.type]||{}).g; if (['passage','stair','store','pooja'].includes(r.type) || g === 'Outdoor') return;
    ['N','E','S','W'].forEach(sd => { const at = sd==='N'||sd==='S' ? r.r[0]+r.r[2]/2 : r.r[1]+r.r[3]/2; if (neighbour(r, sd, at)) return; wallOnSide(r, sd).some(q => addOp(q, r, sd, g === 'Toilets' ? 'vent' : 'window', 'center')); }); });
}
// ---------- starter templates ----------
// interior rectangles laid out with 9" outside walls and 4.5" inside walls
const TEMPLATES = {
  '1bhk': {name:'1BHK · 450 sq ft', facing:'E', north:270, rooms:[['living',9,9,132,180],['kitchen',145.5,9,96,108],['toilet',145.5,121.5,96,84],['bedroom',9,193.5,132,132],['dry',145.5,210,96,115.5]]},
  '3bhk': {name:'3BHK · 1,250 sq ft', facing:'E', north:270, rooms:[['living',9,9,156,172.5],['dining',169.5,9,132,172.5],['kitchen',306,9,120,120],['utility',306,133.5,120,48],['passage',9,186,417,48],
    ['master',9,238.5,156,156],['bedroom',169.5,238.5,132,156],['kids',306,238.5,120,156],['toilet',9,399,96,60],['pooja',109.5,399,55.5,60],['ctoilet',169.5,399,132,60],['balcony',306,399,120,60]]}
};
function buildTemplate(key){
  const T = TEMPLATES[key], pl = PLAN(); pl.facing = T.facing; pl.north = T.north || 0;
  const U = T.rooms.reduce((b, [t,x,y,w,h]) => ({x0:Math.min(b.x0,x), y0:Math.min(b.y0,y), x1:Math.max(b.x1,x+w), y1:Math.max(b.y1,y+h)}), {x0:1e9,y0:1e9,x1:-1e9,y1:-1e9});
  T.rooms.forEach(([t,x,y,w,h]) => addRoom(t, x, y, w, h, U));
  if (key === '3bhk'){ const m = pl.rooms.find(r => r.type==='master'); if (m) m.name = 'Master bedroom'; }
  autoOpenings(pl); syncPlan();
}
