/* LayoutKaro · walk-through
   Eye-level camera path through the house, with ceiling and downlights.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const SAMPLE_PATH = [[55,330],[55,250],[60,170],[54,100],[70,50],[54,100],[90,160],[165,158],[164,128],[205,95],[165,128],[165,158],[164,190],[205,225]];
// tour path: sample keeps its hand-made path; other plans visit each indoor room centre
function tourPath(){ const pl = PLAN(); if (pl.sample) return SAMPLE_PATH; const pts = pl.rooms.filter(r => (ROOM_TYPE[r.type]||{}).g !== 'Outdoor').map(r => [r.r[0]+r.r[2]/2, r.r[1]+r.r[3]/2]); return pts.length > 1 ? pts : [[0,0],[1,1]]; }
let PATH = SAMPLE_PATH;
let walking = false;
function walk(){
  if (!R1) return;
  if (walking){ stopWalk(); return; }
  PATH = tourPath(); walking = true; const prevLow = wallsLow; stopWalk.prevDoll = doll; wallsLow = false; doll = false; buildHouse(); setWallBtns();
  $('walkBtn').textContent = '■ Stop'; $('hint1').textContent = 'Walking through the house…';
  const seg = 2000; let last = null, el = 0;
  R1.tick = (ts) => {
    if (last === null) last = ts;
    el += Math.min(ts - last, 50); last = ts;          // a slow frame never skips part of the walk
    const p = el / seg, i = Math.floor(p);
    if (i >= PATH.length - 1){ stopWalk(prevLow); return; }
    const f = p - i, e = f<.5 ? 2*f*f : 1-Math.pow(-2*f+2,2)/2;
    const a = PATH[i], b = PATH[i+1], x = a[0]+(b[0]-a[0])*e, z = a[1]+(b[1]-a[1])*e;
    const nb = PATH[Math.min(i+2, PATH.length-1)], lx = b[0]+(nb[0]-b[0])*e*0.6, lz = b[1]+(nb[1]-b[1])*e*0.6;
    R1.camera.position.set(x, 62, z); R1.camera.lookAt(lx, 48, lz);
  };
  stopWalk.prev = prevLow;
}
function stopWalk(prevLow){
  walking = false; R1.tick = null; wallsLow = prevLow === undefined ? (stopWalk.prev !== undefined ? stopWalk.prev : false) : prevLow; if (stopWalk.prevDoll !== undefined) doll = stopWalk.prevDoll; buildHouse(); setWallBtns();
  $('walkBtn').textContent = '▶ Walk-through'; $('hint1').textContent = 'Drag to turn · scroll to zoom · click a piece to select'; frameRoom('all');
}
function setWallBtns(){ const cur = doll ? 'doll' : (wallsLow ? 'low' : 'full'); document.querySelectorAll('[data-walls]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.walls === cur))); }
LK.beforeGo.push(() => { if (walking) stopWalk(); });
