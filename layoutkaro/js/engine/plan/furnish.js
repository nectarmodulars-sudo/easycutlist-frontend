/* LayoutKaro · furnish
   Free runs along each room side, placing units on a side, rule-based "Furnish room" in three styles,
   and repairUnits() that re-furnishes rooms left with stray demo units when a project opens.
   Uses: plan-model, clash, data/catalogue
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- room sides, openings on them ----------
// side: N top, S bottom, W left, E right of the interior rectangle. Returns blocked intervals along the side (inches from its start).
function sideBlocks(room, side, tall){
  const [x,y,w,h] = room.r, horiz = side==='N' || side==='S', line = side==='N' ? y : side==='S' ? y+h : side==='W' ? x : x+w;
  const start = horiz ? x : y, len = horiz ? w : h, out = [];
  OPEN.forEach(o => {
    if ((o.o==='h') !== horiz) return;
    if (Math.abs(o.w[0]-line) > 1.2 && Math.abs(o.w[1]-line) > 1.2) return;
    const a = Math.max(0, o.a - start), b = Math.min(len, o.b - start); if (b <= 0 || a >= len) return;
    if (o.t === 'win' && !tall) return;               // low units can sit under a window
    out.push([a - (o.t==='win' ? 0 : 4), b + (o.t==='win' ? 0 : 4 + (o.t==='door' ? 0 : 0))]);
  });
  SWINGS.forEach(sw => { const r = sw.r; // swing square that falls inside this room along this side
    const ins = r[0] < x+w && r[0]+r[2] > x && r[1] < y+h && r[1]+r[3] > y; if (!ins) return;
    if (horiz){ const near = side==='N' ? Math.abs(r[1]-y) < 2 : Math.abs(r[1]+r[3]-(y+h)) < 2; if (near) out.push([r[0]-start-2, r[0]+r[2]-start+2]); }
    else { const near = side==='W' ? Math.abs(r[0]-x) < 2 : Math.abs(r[0]+r[2]-(x+w)) < 2; if (near) out.push([r[1]-start-2, r[1]+r[3]-start+2]); }
  });
  return {len, start, blocks: out.sort((a,b) => a[0]-b[0])};
}
function freeRuns(room, side, tall){
  const {len, blocks} = sideBlocks(room, side, tall), runs = []; let p = 0;
  blocks.forEach(([a,b]) => { if (a > p) runs.push([p, a]); p = Math.max(p, b); }); if (p < len) runs.push([p, len]);
  return runs.filter(r => r[1]-r[0] > 6);
}
const doorCount = (room, side) => sideBlocks(room, side, true).blocks.length;
const sideLen = (room, side) => (side==='N'||side==='S') ? room.r[2] : room.r[3];
const OPP = {N:'S', S:'N', E:'W', W:'E'}, NEXT = {N:'E', E:'S', S:'W', W:'N'};

// place an item of width Wmm (along the wall) and depth Dmm against a room side, starting `at` inches along the side
function placeOn(room, side, at, it){
  const [x,y,w,h] = room.r; it.face = side; it.room = room.name; const f = footprint(it);
  if (side==='N'){ it.x = Math.round(x+at); it.y = y; }
  else if (side==='S'){ it.x = Math.round(x+at); it.y = Math.round(y+h-f.d); }
  else if (side==='W'){ it.x = x; it.y = Math.round(y+at); }
  else { it.x = Math.round(x+w-f.w); it.y = Math.round(y+at); }
  return it;
}
// best free run on a side for an item of length L inches; prefer = 'start' | 'center' | 'end'
function fitOn(room, side, Lin, tall, prefer){
  const runs = freeRuns(room, side, tall).filter(r => r[1]-r[0] >= Lin - .5);
  if (!runs.length) return null;
  const r = runs.sort((a,b) => (b[1]-b[0]) - (a[1]-a[0]))[0];
  return prefer === 'center' ? r[0] + (r[1]-r[0]-Lin)/2 : prefer === 'end' ? r[1]-Lin : r[0];
}
const longestRun = (room, side, tall) => freeRuns(room, side, tall).reduce((m, r) => Math.max(m, r[1]-r[0]), 0);
const mmIn = mm => mm/25.4, inMm = i => Math.floor(i*25.4/10)*10;

// ---------- Furnish room (rule-based, three styles) ----------
// style: 'standard' | 'saver' | 'storage'
function furnishRoom(room, style){
  style = style || 'standard'; syncPlan();
  const items = [], loose = [], sides = ['N','E','S','W'];
  const byFree = tall => sides.slice().sort((a,b) => longestRun(room,b,tall) - longestRun(room,a,tall));
  const add = (o, side, at) => { const it = placeOn(room, side, at, I(Object.assign({id:uid('i')}, o))); if (!slideFree(it, items.concat(loose), room)) return it; items.push(it); return it; };
  const t = room.type, [rx,ry,rw,rh] = room.r;
  if (['master','bedroom','kids','guest','servant'].includes(t)){
    const single = t==='servant' || (t==='kids' && Math.min(rw,rh) < 108), wide = t==='master' && Math.min(rw,rh) >= 132;
    const bw = single ? 914 : (wide ? 1829 : (Math.min(rw,rh) < 114 ? 1219 : 1524));
    const head = byFree(false).find(s => longestRun(room,s,false) >= mmIn(bw) + (single?0:36)) || byFree(false)[0];
    if (style==='saver' && !single){
      const at = fitOn(room, head, mmIn(bw+150), true, 'center'); if (at !== null) add({name:(bw>=1500?'Queen':'4\'')+' wall bed', type:'murphy', W:bw+150, H:2134, D:457, lam:'MRK-7712'}, head, at);
    } else {
      const at = fitOn(room, head, mmIn(bw) + (single?0:36), false, 'center');
      if (at !== null){
        const bed = add({name:(single?'Single':bw>=1800?'King':bw>=1500?'Queen':'4\'')+' bed'+(style==='storage'?' (hydraulic)':' (box)'), type:'bed', W:bw, H:450, D:1905, hyd:style==='storage'?1:0, lam:'GRN-1220'}, head, at + (single?0:18));
        if (!single){ add({name:'Side table', type:'side', W:457, H:560, D:457, dr:2, lam:'GRN-1220'}, head, at); add({name:'Side table', type:'side', W:457, H:560, D:457, dr:2, lam:'GRN-1220'}, head, at + 18 + mmIn(bw)); }
        if (style==='storage') add({name:'Overhead cabinet above bed', type:'wall', W:bw, H:508, D:305, sh:3, elev:1320, lam:'GRN-1220'}, head, at + (single?0:18));
      }
    }
    // wardrobe on the best tall wall that is not the headboard wall
    const ws = byFree(true).filter(s => s !== head)[0];
    const runIn = longestRun(room, ws, true), Wmm = Math.min(t==='master' ? 2438 : 1829, inMm(runIn) - 20);
    if (Wmm >= 900){ const at = fitOn(room, ws, mmIn(Wmm), true, 'start');
      add({name:(Wmm>=1500?'Sliding':'Hinged')+' wardrobe'+(style!=='standard'?' + loft':''), type:'wardrobe', W:Wmm, H:2134, D:610, sh:Wmm>=1500?2:Math.max(2,Math.round(Wmm/450)), slide:Wmm>=1500?1:0, shelves:4, dr:2, loft:style!=='standard'?600:0, lam:t==='master'?'MRK-7712':'ROY-330'}, ws, at); }
    if (t==='kids' || (t==='bedroom' && style!=='saver')){ const ss = sides.filter(s => s!==head && s!==ws).sort((a,b)=>longestRun(room,b,false)-longestRun(room,a,false))[0];
      const at = ss && fitOn(room, ss, mmIn(914), false, 'center'); if (at !== null && at !== undefined) add({name:'Study table', type:'study', W:914, H:760, D:610, shelves:1, dr:1, car:'hdhmr'}, ss, at); }
    if (t==='master' && style!=='saver'){ const ds = sides.filter(s => s!==head && s!==ws).sort((a,b)=>longestRun(room,b,false)-longestRun(room,a,false))[0];
      const at = ds && fitOn(room, ds, mmIn(1219), false, 'center'); if (at !== null && at !== undefined) add({name:'Dresser with mirror', type:'dresser', W:1219, H:760, D:457, dr:3, lam:'GRN-1220'}, ds, at); }
  } else if (t==='kitchen'){
    const s1 = byFree(false)[0], r1 = longestRun(room, s1, false), W1 = Math.min(3658, inMm(r1));
    if (W1 >= 900){ const at = fitOn(room, s1, mmIn(W1), false, 'start');
      add({name:'Kitchen base · sink run', type:'base', W:W1, H:860, D:600, sh:Math.max(2,Math.round(W1/500)), shelves:1, extra:'sink', fin:'acr'}, s1, at);
      add({name:'Kitchen wall unit'+(style==='storage'?' + loft':''), type:'wall', W:W1, H:style==='storage'?1000:720, D:330, sh:Math.max(2,Math.round(W1/500)), shelves:style==='storage'?2:1, elev:1420, lam:'CNT-509', fin:'acr'}, s1, at); }
    const s2 = [NEXT[s1], OPP[NEXT[s1]]].sort((a,b)=>longestRun(room,b,false)-longestRun(room,a,false))[0], cross = (s2==='N'||s2==='S') ? rh : rw;
    if (cross >= 66){ const r2 = longestRun(room, s2, false) - 24, W2 = Math.min(2438, inMm(r2));
      if (W2 >= 900){ const runs = freeRuns(room, s2, false).sort((a,b)=>(b[1]-b[0])-(a[1]-a[0])); const at = runs[0][0] + 24;
        add({name:'Kitchen base · hob run', type:'base', W:W2, H:860, D:600, sh:2, shelves:1, dr:3, extra:'hob', fin:'acr'}, s2, at); } }
    const s3 = OPP[s1]; const at3 = fitOn(room, s3, mmIn(610), true, 'end');
    if (style==='storage' && at3 !== null && (s3==='N'||s3==='S' ? rh : rw) >= 84) add({name:'Tall pantry unit', type:'unit', W:610, H:2134, D:600, sh:2, shelves:5}, s3, at3);
    else { const f = byFree(false).find(s => s!==s1 && s!==s2); const af = f && fitOn(room, f, 30, true, 'end'); if (af !== null && af !== undefined){ const fr = {id:uid('L'), room:room.name, name:'Fridge', kind:'fridge', w:30, d:30}; placeLoose(room, f, af, fr); loose.push(fr); } }
  } else if (t==='living' || t==='family'){
    const tvS = byFree(true)[0], tvW = Math.min(style==='storage'?1930:1524, inMm(longestRun(room,tvS,true))-40);
    if (tvW >= 900){ const at = fitOn(room, tvS, mmIn(tvW), true, 'center'); add({name:'TV unit'+(style==='storage'?' with storage':' (wall-hung)'), type:'tv', W:tvW, H:style==='storage'?600:450, D:400, sh:2, dr:2, elev:style==='storage'?300:400, lam:'GRN-1220', car:'hdhmr'}, tvS, at); }
    const sofaS = OPP[tvS], depth = (tvS==='N'||tvS==='S') ? rh : rw;
    if (depth >= 96){ const L = Math.min(84, longestRun(room, sofaS, false)); if (L >= 60){ const at = fitOn(room, sofaS, L, false, 'center'); const so = {id:uid('L'), room:room.name, name:style==='saver'?'Sofa-cum-bed':'3-seater sofa', kind:'sofa', w:L, d:33, sleeps:style==='saver'?1:0}; placeLoose(room, sofaS, at, so); loose.push(so); } }
    const doorSide = sides.find(s => doorCount(room, s) > 0 && s !== tvS) || NEXT[tvS];
    const shS = [NEXT[tvS], OPP[NEXT[tvS]]].sort((a,b)=>(b===doorSide)-(a===doorSide))[0];
    const at = fitOn(room, shS, mmIn(762), false, 'end'); if (at !== null) add({name:style==='storage'?'Shoe cabinet (tall)':'Shoe rack', type:'shoe', W:762, H:style==='storage'?1219:915, D:400, sh:2, shelves:style==='storage'?5:4, lam:'GRN-1220', car:'hdhmr'}, shS, at);
  } else if (t==='dining'){
    const s = byFree(true)[0], at = fitOn(room, s, mmIn(1219), true, 'center');
    if (style==='saver'){ if (at !== null) add({name:'Folding wall dining', type:'foldtable', W:1219, H:760, D:152, lam:'GRN-880'}, s, at); }
    else { if (at !== null) add({name:'Crockery unit', type:'unit', W:1219, H:2134, D:406, sh:3, shelves:4, lam:'GRN-1220'}, s, at);
      const dt = {id:uid('L'), room:room.name, name:'Dining table, 4 seats', kind:'dining', w:48, d:30, x:Math.round(rx+rw/2-24), y:Math.round(ry+rh/2-15)}; loose.push(dt); }
  } else if (t==='pooja'){
    const door = sides.find(s => doorCount(room, s) > 0), pref = (door ? [OPP[door]] : []).concat(byFree(true));
    for (const s of pref){ const W = Math.min(1219, inMm(longestRun(room, s, true)) - 60); if (W < 450) continue; const at = fitOn(room, s, mmIn(W), true, 'center'); if (at === null) continue;
      add({name:'Mandir unit', type:'mandir', W, H:2134, D:Math.max(300, Math.min(457, inMm(sideLen(room, NEXT[s]))-450)), sh:2, dr:2, lam:'GRN-880', fin:'pu'}, s, at); break; }
  } else if (t==='study'){
    const s = byFree(false)[0], at = fitOn(room, s, mmIn(1219), false, 'center'); if (at !== null) add({name:'Study table', type:'study', W:1219, H:760, D:610, shelves:1, dr:1, car:'hdhmr'}, s, at);
    const s2 = byFree(true).find(x => x !== s), a2 = s2 && fitOn(room, s2, mmIn(864), true, 'center'); if (a2 !== null && a2 !== undefined) add({name:'Tall bookshelf', type:'unit', W:864, H:2134, D:305, shelves:6}, s2, a2);
  } else if (t==='utility' || t==='store' || t==='dry'){
    const s = byFree(true)[0], W = Math.min(1829, inMm(longestRun(room, s, true)) - 20); if (W >= 450){ const at = fitOn(room, s, mmIn(W), true, 'start'); add({name:t==='utility'?'Utility tall unit':'Storage unit', type:'unit', W, H:2134, D:Math.min(457, inMm(sideLen(room, NEXT[s]))-200), sh:Math.max(2,Math.round(W/500)), shelves:5}, s, at); }
    if (t==='utility'){ const s2 = byFree(false).find(x => x!==s), a2 = s2 && fitOn(room, s2, 26, false, 'start'); if (a2 !== null && a2 !== undefined){ const wm = {id:uid('L'), room:room.name, name:'Washing machine', kind:'washer', w:26, d:26}; placeLoose(room, s2, a2, wm); loose.push(wm); } }
  } else if (t==='foyer'){
    const s = byFree(false)[0], at = fitOn(room, s, mmIn(914), false, 'center'); if (at !== null) add({name:'Shoe rack with seat', type:'shoe', W:914, H:457, D:400, sh:2, shelves:1, lam:'GRN-1220', car:'hdhmr'}, s, at);
  }
  const keptL = []; loose.forEach(l => { if (slideFree(l, items.concat(keptL), room)) keptL.push(l); });
  return {items, loose:keptL};
}
function placeLoose(room, side, at, l){
  const [x,y,w,h] = room.r, vert = side==='W' || side==='E';
  if (vert){ const t = l.w; l.w = l.d; l.d = t; }
  if (side==='N'){ l.x = Math.round(x+at); l.y = y; } else if (side==='S'){ l.x = Math.round(x+at); l.y = Math.round(y+h-l.d); }
  else if (side==='W'){ l.x = x; l.y = Math.round(y+at); } else { l.x = Math.round(x+w-l.w); l.y = Math.round(y+at); }
  return l;
}
// replace what is in a room with a freshly furnished set
function furnishInto(room, style){
  const p = P(), k = p.opt, out = furnishRoom(room, style || {standard:'standard', saver:'saver', storage:'storage'}[k]);
  p.items[k] = ITEMS().filter(i => i.room !== room.name).concat(out.items);
  p.loose[k] = LOOSE().filter(l => l.room !== room.name).concat(out.loose);
  return out.items.length + out.loose.length;
}
function furnishAll(){ let n = 0; PLAN().rooms.forEach(r => n += furnishInto(r)); return n; }
// repair: units whose room is not on this plan (left over from demo data) are dropped, and every
// room with no units in a layout style gets furnished again. Runs when a project is opened.
function repairUnits(){
  const p = P(); if (!p || !p.plan || !p.plan.rooms || !p.plan.rooms.length) return 0;
  const names = new Set(p.plan.rooms.map(r => r.name)), keepOpt = p.opt; let fixed = 0;
  Object.keys(p.items || {}).forEach(k => {
    const inRoom = i => { if (!names.has(i.room)) return false; const r = p.plan.rooms.find(o => o.name === i.room).r, f = footprint(i), cx = i.x + f.w/2, cy = i.y + f.d/2;
      return cx >= r[0] - 6 && cx <= r[0] + r[2] + 6 && cy >= r[1] - 6 && cy <= r[1] + r[3] + 6; };
    const bad = new Set((p.items[k] || []).filter(i => !inRoom(i)).map(i => i.room));
    if (!bad.size) return;
    p.items[k] = p.items[k].filter(i => !bad.has(i.room) && names.has(i.room)); p.loose[k] = (p.loose[k] || []).filter(l => l.room && names.has(l.room) && !bad.has(l.room));
    p.opt = k;
    p.plan.rooms.forEach(r => { if (!p.items[k].some(i => i.room === r.name)) fixed += furnishInto(r); });
  });
  p.opt = keepOpt;
  if (fixed){ syncPlan(); LK.save(); }
  return fixed;
}
LK.beforeGo.push(() => { const p = P(); if (p && p.read && p._repaired !== 2){ p._repaired = 2; const n = repairUnits(); if (n) setTimeout(() => toast(n + ' units placed again in your rooms (old demo units removed).'), 300); } });
