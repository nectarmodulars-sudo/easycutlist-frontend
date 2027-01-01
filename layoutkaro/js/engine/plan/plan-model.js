/* LayoutKaro · plan model
   The house plan of a project: walls (centre line + thickness), openings (doors/windows on a wall) and rooms
   (interior rectangles). Inches, x to the right, y down the screen. Room types, length units, ids,
   sample → plan, syncPlan() (ROOMS / OPEN / SWINGS globals for 3D and drawings), undo / redo.
   Uses: core/store (P, S), data/sample-plan
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- room types (Indian homes) ----------
const ROOM_GROUPS = [
  ['Living', [['living','Living / Hall'],['dining','Dining'],['foyer','Foyer'],['family','Family lounge']]],
  ['Bedrooms', [['master','Master bedroom'],['bedroom','Bedroom'],['kids','Kids room'],['guest','Guest room']]],
  ['Kitchen & utility', [['kitchen','Kitchen'],['utility','Utility / wash'],['store','Store'],['servant','Servant room']]],
  ['Toilets', [['toilet','Attached toilet'],['ctoilet','Common toilet'],['powder','Powder room']]],
  ['Pooja & study', [['pooja','Pooja'],['study','Study / office']]],
  ['Outdoor', [['balcony','Balcony'],['dry','Dry balcony'],['terrace','Terrace'],['parking','Parking'],['portico','Portico']]],
  ['Circulation', [['passage','Passage'],['stair','Staircase']]]
];
const ROOM_TYPE = {}; ROOM_GROUPS.forEach(([g, list]) => list.forEach(([k, l]) => ROOM_TYPE[k] = {k, l, g}));
const ROOM_TINT = {Living:'#F4EBDD', Bedrooms:'#EEE6F3', 'Kitchen & utility':'#F6EEDB', Toilets:'#E3EEF4', 'Pooja & study':'#FBEFD6', Outdoor:'#E7F0E0', Circulation:'#F1F0EC'};
const roomTint = r => ROOM_TINT[(ROOM_TYPE[r.type] || {}).g] || '#F2F0EB';

// ---------- units ----------
const UNIT = {mode:'ftin', face:true, snap:90, grid:1, furn:true, labels:true, dims:true};
function ftin(inches){ const v = Math.round(Math.abs(inches)*2)/2, f = Math.floor(v/12 + 1e-9), i = v - f*12, ip = Math.floor(i); return (inches < 0 ? '-' : '') + f + "'" + ip + (i - ip ? '½' : '') + '"'; }
function mmOf(inches){ return Math.round(inches*25.4); }
function fmtLen(inches){ if (UNIT.mode === 'mm') return fmt(mmOf(inches)) + ' mm'; if (UNIT.mode === 'both') return ftin(inches) + ' · ' + mmOf(inches); return ftin(inches); }
function fmtArea(sqin){ const f = sqin/144; return UNIT.mode === 'mm' ? (f*0.092903).toFixed(1) + ' m²' : Math.round(f) + ' sq ft'; }
// "10'6"", "10' 6", "10.5'", "3200mm", "3200" (mm when 100+), "10" (feet when under 100)
function parseLen(str){
  const s = String(str).trim().toLowerCase(); if (!s) return NaN;
  const m = s.match(/^(-?\d+(?:\.\d+)?)\s*'\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in)?)?$/); if (m) return (+m[1])*12 + (+(m[2]||0));
  const i = s.match(/^(\d+(?:\.\d+)?)\s*(?:"|in)$/); if (i) return +i[1];
  const mm = s.match(/^(\d+(?:\.\d+)?)\s*mm$/); if (mm) return (+mm[1])/25.4;
  const n = parseFloat(s); if (isNaN(n)) return NaN; return n >= 100 ? n/25.4 : n*12;
}

// ---------- ids, geometry ----------
let UIDN = Date.now() % 100000;
const uid = p => p + (UIDN++).toString(36);
const wLen = w => Math.hypot(w.b[0]-w.a[0], w.b[1]-w.a[1]);
const wDir = w => { const L = wLen(w) || 1; return [(w.b[0]-w.a[0])/L, (w.b[1]-w.a[1])/L]; };
const wAxis = w => Math.abs(w.a[1]-w.b[1]) < .01 ? 'h' : (Math.abs(w.a[0]-w.b[0]) < .01 ? 'v' : null);
const PLAN = () => P().plan;
const roomByName = n => PLAN().rooms.find(r => r.name === n);
function planBox(pl){
  pl = pl || PLAN(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  pl.walls.forEach(w => [w.a, w.b].forEach(p => { x0 = Math.min(x0, p[0]-w.t/2); y0 = Math.min(y0, p[1]-w.t/2); x1 = Math.max(x1, p[0]+w.t/2); y1 = Math.max(y1, p[1]+w.t/2); }));
  pl.rooms.forEach(r => { x0 = Math.min(x0, r.r[0]); y0 = Math.min(y0, r.r[1]); x1 = Math.max(x1, r.r[0]+r.r[2]); y1 = Math.max(y1, r.r[1]+r.r[3]); });
  if (x0 > x1) return {x0:0, y0:0, x1:480, y1:480, w:480, h:480};
  return {x0, y0, x1, y1, w:x1-x0, h:y1-y0};
}
function opEnds(o, w){ w = w || PLAN().walls.find(x => x.id === o.wall); const d = wDir(w); return [[w.a[0]+d[0]*o.s, w.a[1]+d[1]*o.s], [w.a[0]+d[0]*(o.s+o.w), w.a[1]+d[1]*(o.s+o.w)]]; }
const isDoor = o => ['door','main','sliding','pocket','opening','french'].includes(o.type);
const hasLeaf = o => o.type === 'door' || o.type === 'main';
const OP_TYPES = {door:'Hinged door', main:'Main door', sliding:'Sliding door', pocket:'Pocket door', opening:'Open arch', french:'French door',
  window:'Casement window', slidewin:'Sliding window', vent:'Ventilator', bay:'Bay window'};
const OP_DEF = {door:{w:36,h:84}, main:{w:42,h:84}, sliding:{w:72,h:84}, pocket:{w:32,h:84}, opening:{w:48,h:84}, french:{w:60,h:84},
  window:{w:48,h:48,sill:36}, slidewin:{w:60,h:48,sill:36}, vent:{w:24,h:18,sill:72}, bay:{w:72,h:54,sill:24}};

// ---------- sample plan → plan model ----------
function sampleToPlan(){
  const walls = SAMPLE_WALLS.map(w => { const c = (w.w[0]+w.w[1])/2, t = w.w[1]-w.w[0];
    return {id:uid('w'), a: w.o==='h' ? [w.s[0], c] : [c, w.s[0]], b: w.o==='h' ? [w.s[1], c] : [c, w.s[1]], t, o:w.o, band:w.w}; });
  const openings = [];
  SAMPLE_OPEN.forEach(o => {
    const w = walls.find(x => x.o === o.o && x.band[0] === o.w[0] && x.band[1] === o.w[1]); if (!w) return;
    const s0 = (o.o==='h' ? w.a[0] : w.a[1]);
    const type = o.t === 'win' ? 'window' : (o.t === 'open' ? 'opening' : 'door');
    let side = 1; const sw = SAMPLE_SWINGS.find(q => { const r = q.r; return o.o==='h' ? (r[0] < o.b && r[0]+r[2] > o.a && (r[1]+r[3] <= o.w[0]+.1 || r[1] >= o.w[1]-.1)) : (r[1] < o.b && r[1]+r[3] > o.a && (r[0]+r[2] <= o.w[0]+.1 || r[0] >= o.w[1]-.1)); });
    if (sw){ const c = o.o==='h' ? sw.r[1]+sw.r[3]/2 : sw.r[0]+sw.r[2]/2; side = c < (o.w[0]+o.w[1])/2 ? -1 : 1; if (o.o==='v') side = -side; } // side is along the wall normal (-dy, dx)
    const main = sw && sw.n === 'main door';
    const d = OP_DEF[main ? 'main' : type];
    openings.push({id:uid('o'), wall:w.id, s:o.a - s0, w:o.b - o.a, h:d.h, sill:d.sill||0, type: main ? 'main' : type, side, hinge:0});
  });
  walls.forEach(w => { delete w.o; delete w.band; });
  const TYPEOF = {Kitchen:'kitchen', Hall:'living', 'Bed 1':'master', 'Bed 2':'bedroom', Pooja:'pooja', Lobby:'passage'};
  const rooms = Object.keys(SAMPLE_ROOMS).map(n => ({id:uid('r'), name:n, type:TYPEOF[n] || 'bedroom', r:SAMPLE_ROOMS[n].slice()}));
  return {sample:true, north:0, facing:'S', ceil:120, wallT:4.5, ext:9, walls, openings, rooms, fin:{floor:'wood', wall:'#EEECE3'}};
}
function blankPlan(){ return {sample:false, north:0, facing:'E', ceil:120, wallT:4.5, ext:9, walls:[], openings:[], rooms:[], fin:{floor:'wood', wall:'#EEECE3'}}; }

// ---------- derived globals for 3D, drawings and checks ----------
function syncPlan(){
  const p = P(); if (!p) return;
  if (!p.plan) p.plan = sampleToPlan();
  const pl = p.plan, R = {}, O = [], SW = [];
  pl.rooms.forEach(r => R[r.name] = r.r);
  pl.openings.forEach(o => {
    const w = pl.walls.find(x => x.id === o.wall); if (!w) return;
    const ax = wAxis(w); if (!ax) return;
    const [e0, e1] = opEnds(o, w), c = ax==='h' ? w.a[1] : w.a[0], band = [c - w.t/2, c + w.t/2];
    const a = ax==='h' ? Math.min(e0[0], e1[0]) : Math.min(e0[1], e1[1]), b = a + o.w;
    O.push({o:ax, w:band, a, b, t: isDoor(o) ? (o.type==='opening' ? 'open' : 'door') : 'win', id:o.id});
    const dd = wDir(w), sg = o.side * (ax==='h' ? dd[0] : -dd[1]);   // +1 = towards +y (h) / +x (v)
    if (hasLeaf(o)) SW.push({n:(OP_TYPES[o.type]||'door').toLowerCase(), id:o.id, r: ax==='h' ? [a, sg < 0 ? band[0]-o.w : band[1], o.w, o.w] : [sg < 0 ? band[0]-o.w : band[1], a, o.w, o.w]});
  });
  ROOMS = R; OPEN = O; SWINGS = SW;
}

// ---------- undo / redo ----------
const HIST = {u:[], r:[]};
function snap(){ const p = P(); return JSON.stringify({plan:p.plan, items:p.items, loose:p.loose, qx:p.qx||{}, hwMode:p.hwMode||'sep'}); }
function pushUndo(){ HIST.u.push(snap()); if (HIST.u.length > 80) HIST.u.shift(); HIST.r = []; }
function restoreSnap(j){ const p = P(), o = JSON.parse(j); p.plan = o.plan; p.items = o.items; p.loose = o.loose; if (o.qx) p.qx = o.qx; if (o.hwMode) p.hwMode = o.hwMode; syncPlan(); }
function undo(){ if (!HIST.u.length) return false; HIST.r.push(snap()); restoreSnap(HIST.u.pop()); return true; }
function redo(){ if (!HIST.r.length) return false; HIST.u.push(snap()); restoreSnap(HIST.r.pop()); return true; }

// the room an (x,y) point falls in
const roomAt = (x, y) => PLAN().rooms.find(r => x >= r.r[0] && x <= r.r[0]+r.r[2] && y >= r.r[1] && y <= r.r[1]+r.r[3]);
LK.beforeGo.push(() => syncPlan());
