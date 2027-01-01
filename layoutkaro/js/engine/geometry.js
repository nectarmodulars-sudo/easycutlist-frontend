/* LayoutKaro · geometry
   Footprints on the plan, quote quantity (sq ft / running ft), and layout metrics.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
function footprint(it){ const W = inch(it.W), D = inch(it.D), ns = it.face==='N'||it.face==='S'; return {w: ns?W:D, d: ns?D:W}; }
function sqft(it){
  const t = TYPES[it.type];
  if (it.type==='foldtable') return it.W*762/92903;
  if (it.type==='base' && kitchenBasis==='rft') return it.W/304.8;
  const a = t.basis==='top' ? it.W*it.D : it.W*(it.H + (it.loft||0)); return a / 92903;
}
let kitchenBasis = 'sqft', rftRate = 6000;
function metrics(items, loose){
  const ROOM_A = Object.values(ROOMS).reduce((a, r) => a + r[2]*r[3], 0) || 60048; let foot = 0, store = 0, sleeps = 0, seats = 0;
  items.forEach(it => {
    const f = footprint(it), a = f.w*f.d;
    if (it.type !== 'wall' && !(it.type==='tv' && it.elev)) foot += a;
    const v = it.W*it.D*(it.H + (it.loft||0)) / 28316846;
    if (['wardrobe','unit','wall','shoe','base','tv','dresser','side'].includes(it.type)) store += v*0.85;
    if (it.type==='mandir') store += it.W*it.D*760/28316846;
    if (it.type==='bed' && it.hyd) store += it.W*it.D*250/28316846;
    if (it.type==='bed') sleeps += it.W >= 1500 ? 2 : 1;
    if (it.type==='murphy') sleeps += it.W >= 1600 && it.H > 2000 ? 2 : 1;
    if (it.type==='foldtable') seats += 4;
  });
  loose.forEach(l => { foot += l.w*l.d + (l.kind==='dining' ? 2*48*14 : 0); if (l.kind==='sofa'){ seats += 3; sleeps += l.sleeps||0; } if (l.kind==='dining') seats += 4; });
  return {free: Math.round((1-foot/ROOM_A)*100), store: Math.round(store), sleeps, seats};
}
