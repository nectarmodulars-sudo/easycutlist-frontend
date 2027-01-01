/* LayoutKaro · sample plan
   Rooms, walls, doors and windows of the sample plan (inches), door-swing zones, and what text recognition reads off it.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const PLAN_IMG = 'img/sample-plan.jpg';
const SAMPLE_ROOMS = {Kitchen:[9,9,120,72], Hall:[9,90,120,192], 'Bed 1':[138,9,120,120], 'Bed 2':[138,186,120,96], Pooja:[207,133.5,51,48], Lobby:[138,133.5,64.5,48]};
const SAMPLE_OPEN = [
  {o:'v',w:[0,9],a:44,b:74,t:'win'},{o:'h',w:[0,9],a:147,b:184,t:'win'},{o:'v',w:[0,9],a:181,b:257,t:'win'},
  {o:'h',w:[282,291],a:81,b:127,t:'win'},{o:'h',w:[282,291],a:144,b:179,t:'win'},{o:'v',w:[258,267],a:147,b:172,t:'win'},
  {o:'h',w:[81,90],a:39,b:69,t:'door'},{o:'h',w:[129,133.5],a:147,b:181,t:'door'},{o:'h',w:[181.5,186],a:147,b:181,t:'door'},
  {o:'v',w:[202.5,207],a:140,b:170,t:'door'},{o:'h',w:[282,291],a:33,b:78,t:'door'},{o:'v',w:[129,138],a:133.5,b:181.5,t:'open'}
];
const SAMPLE_SWINGS = [{n:'kitchen door',r:[39,51,30,30]},{n:'Bed 1 door',r:[147,95,34,34]},{n:'Bed 2 door',r:[147,186,34,34]},{n:'pooja door',r:[207,140,30,30]},{n:'main door',r:[33,237,45,45]}];
const READ = [ // what text recognition reads off the sample plan, matched to room boxes (inches)
  {room:'Kitchen', txt:'6\'0" × 10\'0"', ok:true, r:[9,9,120,72]}, {room:'Hall', txt:'10\'0" × 16\'0"', ok:true, r:[9,90,120,192]},
  {room:'Bed 1', txt:'10\'0" × 10\'0"', ok:true, r:[138,9,120,120]}, {room:'Pooja', txt:'4\'3" × 4\'0"', ok:false, r:[207,133.5,51,48], why:'Text overlaps the window mark. Check it.'},
  {room:'Bed 2', txt:'10\'0" × 8\'0"', ok:true, r:[138,186,120,96]}, {room:'Portico', txt:'10\'9" × 8\'0"', ok:true, r:[-23,291,156,102], outside:1},
  {room:'Toilet', txt:'4\'3" × 5\'6"', ok:true, r:[236,291,31,66], outside:1}
];
// outer + inner walls of the sample (band = wall thickness across, s = span along)
const SAMPLE_WALLS = [{o:'h',w:[0,9],s:[0,267]},{o:'h',w:[282,291],s:[0,267]},{o:'v',w:[0,9],s:[0,291]},{o:'v',w:[258,267],s:[0,291]},{o:'h',w:[81,90],s:[9,129]},{o:'v',w:[129,138],s:[9,282]},{o:'h',w:[129,133.5],s:[138,258]},{o:'h',w:[181.5,186],s:[138,258]},{o:'v',w:[202.5,207],s:[133.5,181.5]}];
// live values: rebuilt from the open project's plan by syncPlan() (engine/plan-model.js)
let ROOMS = SAMPLE_ROOMS, OPEN = SAMPLE_OPEN, SWINGS = SAMPLE_SWINGS;
