/* LayoutKaro · plan generator (rule-based)
   Turns a brief (plot size, main-door side, rooms, Vastu) into floor plan options.
   Layout pattern used by most Indian homes: a front band (living, dining, pooja, kitchen + utility),
   a passage, and a back band of bedrooms with toilet columns between them. Each option is a variation
   (mirrored, different front order), scored for Vastu, with doors, windows and furniture placed.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const GEN_AREA = {parking:170, living:190, dining:110, pooja:30, kitchen:95, master:150, bedroom:125, kids:115, guest:115, servant:75, study:85};
const GEN_MIN = {parking:108, living:126, dining:96, pooja:54, kitchen:90, master:126, bedroom:114, kids:108, guest:108, servant:90, study:90, tcol:60};
const T_IN = 4.5;

// share a band width among columns by area, keeping each above its minimum
function splitBand(cols, total, depth){
  const n = cols.length, avail = total - T_IN*(n-1);
  let w = cols.map(c => c.fixed || (GEN_AREA[c.type] || 100)*144/depth), sum = w.reduce((a,b) => a+b, 0);
  w = w.map((v, i) => cols[i].fixed ? v : v * (avail - cols.filter(c => c.fixed).reduce((a,c) => a + c.fixed, 0)) / (sum - cols.filter(c => c.fixed).reduce((a,c) => a + c.fixed, 0)));
  for (let pass = 0; pass < 4; pass++){
    let deficit = 0; w = w.map((v, i) => { const m = cols[i].fixed || GEN_MIN[cols[i].type] || 60; if (v < m){ deficit += m - v; return m; } return v; });
    if (deficit < .5) break;
    const flex = w.map((v, i) => cols[i].fixed ? 0 : Math.max(0, v - (GEN_MIN[cols[i].type] || 60))), fs = flex.reduce((a,b) => a+b, 0);
    if (fs <= 0) break; w = w.map((v, i) => v - deficit * flex[i] / fs);
  }
  w = w.map(v => Math.round(v*2)/2); const diff = avail - w.reduce((a,b) => a+b, 0); let big = 0; w.forEach((v, i) => { if (!cols[i].fixed && v > w[big]) big = i; }); w[big] += diff;
  return w;
}
// one option, in the local frame (front / main door at the top), then turned to the real side
function genLayout(req, v){
  const IW = req.W - 18, IH = req.D - 18, ns = req.facing === 'N' || req.facing === 'S', LW = ns ? IW : IH, LD = ns ? IH : IW, R = req.rooms, out = [];
  // front band
  let front = []; if (R.parking) front.push({type:'parking'}); front.push({type:'living'});
  const rest = []; if (R.dining) rest.push({type:'dining'}); if (R.pooja) rest.push({type:'pooja'}); rest.push({type:'kitchen'});
  if (v.order) rest.reverse(); front = front.concat(rest);
  // back band: bedrooms with toilet columns between them
  const beds = []; for (let i = 0; i < (R.master||0); i++) beds.push('master'); for (let i = 0; i < (R.bedroom||0); i++) beds.push('bedroom');
  for (let i = 0; i < (R.kids||0); i++) beds.push('kids'); for (let i = 0; i < (R.guest||0); i++) beds.push('guest'); if (R.study) beds.push('study'); if (R.servant) beds.push('servant');
  let att = Math.min(R.toilet||0, beds.length), com = R.ctoilet||0; const tcols = Math.ceil((att + com)/2), back = [];
  beds.forEach((b, i) => { back.push({type:b}); if (i % 2 === 0 && back.filter(c => c.type==='tcol').length < tcols) back.push({type:'tcol'}); });
  while (back.filter(c => c.type==='tcol').length < tcols) back.push({type:'tcol'});
  if (back.length && back[back.length-1].type === 'tcol' && back.length > 2 && v.order) { const t = back.pop(); back.splice(back.length-1, 0, t); }
  const passage = back.length >= 2 || com > 0, P = 42;
  const Af = front.reduce((a, c) => a + (GEN_AREA[c.type]||100), 0) * 144;
  let Df = Math.max(126, Math.min(LD*0.5, Af / LW)), Db = LD - Df - (passage ? P + 2*T_IN : T_IN);
  if (Db < 126 && back.length){ Df = Math.max(108, LD - 126 - (passage ? P + 2*T_IN : T_IN)); Db = LD - Df - (passage ? P + 2*T_IN : T_IN); }
  if (!back.length){ Df = LD; Db = 0; }
  // front columns
  const fw = splitBand(front, LW, Df); let x = 0;
  front.forEach((c, i) => { const w = fw[i];
    if (c.type === 'kitchen' && R.utility && Df > 150){ out.push(['kitchen', x, 0, w, Df - 48 - T_IN]); out.push(['utility', x, Df - 48, w, 48]); }
    else if (c.type === 'pooja' && Df > 110){ out.push(['pooja', x, 0, w, 60]); out.push(['store', x, 60 + T_IN, w, Df - 60 - T_IN]); }
    else out.push([c.type, x, 0, w, Df]);
    x += w + T_IN; });
  // passage + back columns
  let y0 = Df + T_IN; if (passage && back.length){ out.push(['passage', 0, y0, LW, P]); y0 += P + T_IN; }
  if (back.length){
    back.forEach(c => { if (c.type === 'tcol') c.fixed = Math.min(72, Math.max(60, LW*0.12)); });
    const bw = splitBand(back, LW, Db); x = 0; let balc = R.balcony || 0;
    back.forEach((c, i) => { const w = bw[i];
      if (c.type === 'tcol'){ const h = (Db - T_IN)/2;
        const low = att > 0 ? (att--, 'toilet') : (com > 0 ? (com--, 'ctoilet') : 'store');
        const high = com > 0 ? (com--, 'ctoilet') : (att > 0 ? (att--, 'toilet') : 'store');
        if (low === 'store' && high === 'store') out.push(['store', x, y0, w, Db]); else { out.push([high, x, y0, w, h]); out.push([low, x, y0 + h + T_IN, w, h]); } }
      else if (balc > 0 && ['master','bedroom','kids','guest'].includes(c.type) && Db > 180){ balc--; out.push([c.type, x, y0, w, Db - 48 - T_IN]); out.push(['balcony', x, y0 + Db - 48, w, 48]); }
      else out.push([c.type, x, y0, w, Db]);
      x += w + T_IN; });
  }
  // mirror, then turn so the front faces the main-door side
  return out.map(([t, x, y, w, h]) => {
    if (v.mirror) x = LW - x - w;
    let X, Y, W2 = w, H2 = h;
    if (req.facing === 'N'){ X = x; Y = y; }
    else if (req.facing === 'S'){ X = LW - x - w; Y = LD - y - h; }
    else if (req.facing === 'E'){ X = LD - y - h; Y = x; W2 = h; H2 = w; }
    else { X = y; Y = LW - x - w; W2 = h; H2 = w; }
    return [t, Math.round((X + 9)*2)/2, Math.round((Y + 9)*2)/2, Math.round(W2*2)/2, Math.round(H2*2)/2];
  });
}
// the wall pieces between two touching rooms, with the shared stretch along each
function sharedWalls(a, b){
  const pl = PLAN(), [ax, ay, aw, ah] = a.r, [bx, by, bw, bh] = b.r, out = [];
  const vert = Math.abs(ax + aw - bx) < 20 || Math.abs(bx + bw - ax) < 20, horiz = Math.abs(ay + ah - by) < 20 || Math.abs(by + bh - ay) < 20;
  pl.walls.forEach(w => { const axis = wAxis(w); if (!axis) return; const i = axis === 'h' ? 1 : 0, j = 1 - i;
    if ((axis === 'v' && !vert) || (axis === 'h' && !horiz)) return;
    const lo = Math.min(a.r[i] + a.r[2+i], b.r[i] + b.r[2+i]), hi = Math.max(a.r[i], b.r[i]); if (!(w.a[i] > lo - .6 && w.a[i] < hi + .6)) return;
    const s0 = Math.max(a.r[j], b.r[j]), s1 = Math.min(a.r[j] + a.r[2+j], b.r[j] + b.r[2+j]), d = wDir(w);
    const u0 = Math.max(0, Math.min((s0 - w.a[j]) * d[j], (s1 - w.a[j]) * d[j])), u1 = Math.min(wLen(w), Math.max((s0 - w.a[j]) * d[j], (s1 - w.a[j]) * d[j]));
    if (u1 - u0 > 6) out.push({w, u0, u1}); });
  return out;
}
function openUp(a, b, keepDoors){ // living–dining (and open kitchens): no wall between them
  sharedWalls(a, b).forEach(({w, u0, u1}) => { const pl = PLAN(); if (u1 - u0 >= wLen(w) - 1 && !pl.openings.some(o => o.wall === w.id)) w.inv = true;
    else if (!pl.openings.some(o => o.wall === w.id && o.s < u1 && o.s + o.w > u0)) pl.openings.push({id:uid('o'), wall:w.id, s:Math.round(u0 + 6), w:Math.round(u1 - u0 - 12), h:96, sill:0, type:'opening', side:1, hinge:0}); });
}
function archBetween(a, b, W){
  const sw = sharedWalls(a, b).sort((p, q) => (q.u1 - q.u0) - (p.u1 - p.u0))[0]; if (!sw) return false;
  const pl = PLAN(); if (pl.openings.some(o => o.wall === sw.w.id && o.s < sw.u1 && o.s + o.w > sw.u0)) return true;
  const w = Math.min(W || 48, sw.u1 - sw.u0 - 8); if (w < 30) return false;
  pl.openings.push({id:uid('o'), wall:sw.w.id, s:Math.round(sw.u0 + (sw.u1 - sw.u0 - w)/2), w:Math.round(w), h:84, sill:0, type:'opening', side:1, hinge:0}); return true;
}
function vastuScore(pl){ const KEY = {kitchen:3, master:3, pooja:3, toilet:2, ctoilet:2, living:1}; let s = 0, m = 0; pl.rooms.forEach(r => { const k = KEY[r.type] || 0; if (!k) return; m += k; const v = vastuCheck(r, pl); s += v.ok > 0 ? k : v.ok < 0 ? -k : k*.4; }); return m ? Math.max(0, Math.round(s/m*100)) : 100; }
// build the plan for one option into the open project
function buildGenerated(req, v){
  const p = P(); p.plan = blankPlan(); p.plan.facing = req.facing; p.plan.north = 0; HIST.u = []; HIST.r = [];
  const rs = genLayout(req, v), U = rs.reduce((b, [t,x,y,w,h]) => ({x0:Math.min(b.x0,x), y0:Math.min(b.y0,y), x1:Math.max(b.x1,x+w), y1:Math.max(b.y1,y+h)}), {x0:1e9,y0:1e9,x1:-1e9,y1:-1e9});
  rs.forEach(([t,x,y,w,h]) => addRoom(t, x, y, w, h, U));
  const pl = p.plan, find = t => pl.rooms.find(r => r.type === t), all = t => pl.rooms.filter(r => r.type === t);
  if (find('master')) find('master').name = 'Master bedroom';
  syncPlan(); autoOpenings(pl);
  const L = find('living'), D = find('dining'), K = find('kitchen'), Pa = find('passage');
  if (L && D) openUp(L, D); if (req.openKitchen && K && (D || L)){ pl.openings = pl.openings.filter(o => !(o.type === 'door' && sharedWalls(K, D || L).some(s => s.w.id === o.wall))); openUp(K, D || L); }
  if (Pa){ if (!(L && archBetween(Pa, L, 48))) D && archBetween(Pa, D, 48); }
  all('parking').forEach(r => { const sw = PLAN().walls.filter(w => { const ax = wAxis(w); if (!ax) return false; const i = ax==='h'?1:0; return [r.r[i] - w.t/2, r.r[i] + r.r[2+i] + w.t/2].some(f => Math.abs(w.a[i] - f) < 1) && !pl.rooms.some(o => o !== r && sharedWalls(o, r).some(s => s.w === w)); }); sw.forEach(w => w.inv = !pl.openings.some(o => o.wall === w.id)); });
  syncPlan(); p.items = {standard:[], saver:[], storage:[]}; p.loose = {standard:[], saver:[], storage:[]}; p.opt = req.style || 'standard';
  furnishAll(); syncPlan();
  return {plan:clone(pl), items:clone(p.items), loose:clone(p.loose), score:vastuScore(pl), rooms:pl.rooms.length};
}
const GEN_VARIANTS = [{mirror:0, order:0}, {mirror:1, order:0}, {mirror:0, order:1}, {mirror:1, order:1}];
function generateOptions(req, n){
  const res = GEN_VARIANTS.map(v => Object.assign(buildGenerated(req, v), {v}));
  if (req.vastu) res.sort((a, b) => b.score - a.score);
  return res.slice(0, n);
}
