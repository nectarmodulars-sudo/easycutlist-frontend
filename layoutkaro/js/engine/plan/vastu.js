/* LayoutKaro · Vastu
   Eight-direction zones of a room on the plot (with the north rotation) and the room-type rules.
   Uses: plan-model
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- Vastu ----------
const DIRS = ['N','NE','E','SE','S','SW','W','NW'];
function vastuZone(rect, pl){
  pl = pl || PLAN(); const b = planBox(pl), cx = rect[0]+rect[2]/2, cy = rect[1]+rect[3]/2;
  const dx = (cx - (b.x0+b.w/2)) / (b.w/2 || 1), dy = (cy - (b.y0+b.h/2)) / (b.h/2 || 1);
  if (Math.abs(dx) < .28 && Math.abs(dy) < .28) return 'C';
  let ang = Math.atan2(dx, -dy) * 180/Math.PI;   // 0 = up the screen
  ang = (ang - (pl.north||0) + 720) % 360;          // turn so 0 = true north
  return DIRS[Math.round(ang/45) % 8];
}
const VASTU = {kitchen:['SE','NW'], master:['SW','S','W'], bedroom:['S','W','NW','SW'], kids:['W','NW','E'], guest:['NW','W'], pooja:['NE','N','E'],
  living:['N','NE','E','NW'], dining:['W','E','SE'], foyer:['N','NE','E'], family:['N','E','NE'], toilet:['NW','W','S'], ctoilet:['NW','W','S'], powder:['NW','W'],
  study:['N','E','NE','W'], store:['SW','S','W'], utility:['NW','SE'], servant:['NW','SE'], stair:['S','SW','W'], balcony:['N','E','NE'], dry:['NW','W','SE'],
  terrace:['N','E','NE'], parking:['NW','SE'], portico:['N','E','NE'], passage:['C','N','E','S','W','NE','NW','SE','SW']};
const AVOID = {toilet:['NE','C','SW'], ctoilet:['NE','C','SW'], powder:['NE','C'], kitchen:['NE','SW','C'], pooja:['S','SW','C'], master:['NE','SE'], stair:['NE','C']};
function vastuCheck(room, pl){
  const z = vastuZone(room.r, pl), good = VASTU[room.type] || [], bad = AVOID[room.type] || [];
  if (good.includes(z)) return {z, ok:1, msg:`${ROOM_TYPE[room.type].l} in ${z} — good as per Vastu.`};
  if (bad.includes(z)) return {z, ok:-1, msg:`${ROOM_TYPE[room.type].l} in ${z} is avoided in Vastu. Best: ${good.slice(0,2).join(' or ')}.`};
  return {z, ok:0, msg:`${ROOM_TYPE[room.type] ? ROOM_TYPE[room.type].l : 'Room'} in ${z}. Vastu prefers ${good.slice(0,2).join(' or ') || 'any'}.`};
}
