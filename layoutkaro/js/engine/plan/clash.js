/* LayoutKaro · clashes
   Footprint + height overlap between units and loose pieces, and slideFree() to find the nearest free spot.
   Uses: plan-model, geometry
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- clashes between pieces ----------
// two pieces clash when their footprints overlap and their heights overlap too
// (a wall unit above a base run, or a loft above a wardrobe, is fine)
const LOOSE_H = {sofa:32, dining:30, chair:32, fridge:66, washer:34, plant:30, rug:0};
function pieceRect(o){ if (o.kind !== undefined && o.W === undefined) return [o.x, o.y, o.w, o.d]; const f = footprint(o); return [o.x, o.y, f.w, f.d]; }
function pieceZ(o){ if (o.kind !== undefined && o.W === undefined) return [0, (LOOSE_H[o.kind] ?? 30)]; const e = (o.elev||0)/25.4; return [e, e + (o.H + (o.loft||0))/25.4]; }
function clashWith(o, list){
  if (o.kind === 'rug') return null; const a = pieceRect(o), za = pieceZ(o), t = .5;
  return list.find(b => { if (b === o || b.id === o.id || b.kind === 'rug') return false; const c = pieceRect(b), zb = pieceZ(b);
    return a[0] < c[0]+c[2]-t && c[0] < a[0]+a[2]-t && a[1] < c[1]+c[3]-t && c[1] < a[1]+a[3]-t && za[0] < zb[1]-.5 && zb[0] < za[1]-.5; }) || null;
}
const allPieces = () => ITEMS().concat(LOOSE());
// slide a piece along the wall it backs onto (or around, for loose pieces) to the nearest spot with no clash
// that stays inside its room; returns false when there is none
function slideFree(o, list, room){
  list = list || allPieces(); if (!clashWith(o, list)) return true;
  const x0 = o.x, y0 = o.y, r = pieceRect(o); room = room || roomAt(r[0]+r[2]/2, r[1]+r[3]/2);
  const inside = () => { if (!room) return true; const q = pieceRect(o), [x,y,w,h] = room.r; return q[0] >= x-.5 && q[1] >= y-.5 && q[0]+q[2] <= x+w+.5 && q[1]+q[3] <= y+h+.5; };
  const loose = o.W === undefined, along = loose ? null : (o.face==='N'||o.face==='S' ? 'x' : 'y'), lim = room ? Math.max(room.r[2], room.r[3]) : 240;
  for (let d = 1; d <= lim; d += 1){
    const tries = along ? [[along, d], [along, -d]] : [['x', d], ['x', -d], ['y', d], ['y', -d]];
    for (const [ax, s] of tries){ o.x = x0; o.y = y0; o[ax] += s; if (inside() && !clashWith(o, list)) return true; }
  }
  o.x = x0; o.y = y0; return false;
}
