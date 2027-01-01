/* LayoutKaro · door count
   One door per 450–500 mm. When a unit's width changes, fitDoors() sets how many doors it gets.
   Left alone: sliding wardrobes, imported models, fillers, open units (0 doors) and units whose count was typed by hand (it.shFix).
   it.shOff = doors dropped because the drawers took the whole width; they come back when the unit gets wider.
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const DOOR = {aim: 475, max: 600, drawers: 610, min: 200};   // mm: usual door, widest door, drawer bank in a base unit, narrowest door
const hasDoors = it => ['wardrobe', 'base', 'wall', 'tv', 'shoe', 'unit', 'mandir'].includes(it.type) && !it.filler && !it.model && !(it.type === 'wardrobe' && it.slide);
const doorRun = it => it.type === 'base' && it.dr ? it.W - DOOR.drawers : it.W;      // a base unit with drawers keeps 610 mm for them
function doorsByWidth(mm){ let n = Math.max(1, Math.round(mm / DOOR.aim)); while (mm / n > DOOR.max) n++; return n; }
// new count, and the number in names like "Base · 2 doors" follows it
function setDoors(it, n, old){
  if (n > 0) it.name = String(it.name || '').replace(/\b(\d+)([ -])door(s?)\b/i, (m, d, gap) => +d === old ? n + gap + 'door' + (gap === ' ' && n !== 1 ? 's' : '') : m);
  it.sh = n;
}
// was = the unit before the change: {W, sh, shOff, name}
function fitDoors(it, was){
  if (!hasDoors(it) || it.shFix) return;
  if (Math.abs(it.W - was.W) < 2){ it.sh = was.sh; it.name = was.name; if (was.shOff) it.shOff = was.shOff; else delete it.shOff; return; }   // dragged back to where it was
  if (!was.sh && !was.shOff) return;
  const run = doorRun(it); it.name = was.name;
  if (run < DOOR.min){ it.sh = 0; it.shOff = 1; return; }
  delete it.shOff; setDoors(it, doorsByWidth(run), was.sh);
}
const doorsWas = it => ({W: it.W, sh: it.sh || 0, shOff: it.shOff, name: it.name});
// typed by hand: stays until Auto is ticked again
function fixDoors(it, n){ const old = it.sh || 0; delete it.shOff; it.shFix = 1; setDoors(it, Math.max(0, Math.min(12, Math.round(n) || 0)), old); }
function autoDoors(it, on){ if (!on){ it.shFix = 1; return; } delete it.shFix; if (!hasDoors(it)) return; const old = it.sh || 0, run = doorRun(it); if (run < DOOR.min){ it.sh = 0; it.shOff = 1; } else { delete it.shOff; setDoors(it, doorsByWidth(run), old); } }
const doorsAuto = it => !it.shFix && !!(it.sh || it.shOff);
