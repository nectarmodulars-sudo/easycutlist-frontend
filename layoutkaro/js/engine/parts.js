/* LayoutKaro · cutting list
   Panels (output sizes) for every Cutlist Builder item type. Feeds the editor and Send to Optimizer.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
function parts(it){
  if (LK.pipe('item.cut', true, it) === false) return [];   // e.g. bought-in models (my-models)
  const T = 18, W = it.W, H = it.H, D = it.D, out = [], L = lam(it.lam).code, car = CARCASS[it.car].n;
  const p = (c,w,h,q,m) => { if (q>0 && w>0 && h>0) out.push({c, w:Math.round(w), h:Math.round(h), q, m}); };
  if (it.filler){ p('Filler panel',W,H,1,L); return out; }
  if (it.type==='bed'){ p('Base top',W-36,D-80,1,car); p('Side rails',D-80,300,2,L); p('Head / foot rails',W-36,300,2,L); p('Headboard',W,1060,1,L); if (it.hyd) p('Lift panel',W-60,(D-80)*0.65,1,car); return out; }
  if (it.type==='study'){ p('Top',W,D,1,L); p('Side panels',D,H-18,2,L); if (it.dr) p('Drawer front',380,150,1,L); if (it.shelves) p('Wall shelf',W,250,1,L); return out; }
  if (it.type==='murphy'){ p('Sides',H,D,2,car); p('Top / bottom',W-2*T,D,2,car); p('Bed panel (front)',W-6,H-6,1,L); p('Bed frame long rails',H-100,150,2,car); p('Bed frame base',W-80,H-120,1,car); if (it.desk) p('Desk top',W*0.6,450,1,L); return out; }
  if (it.type==='foldtable'){ p('Table top',W,762,1,L); p('Wall back panel',W,500,1,L); p('Bottom rail',W,100,1,car); return out; }
  const body = it.type==='base' ? (baseMode(it) === 'floor' ? H-40 : H-140) : (it.type==='mandir' ? 760 : H);
  p('Sides',body,D,2,car); p('Top / bottom',W-2*T,D,2,car); p('Back (8mm)',W,body,1,car);
  if (it.type==='wardrobe'){
    p('Centre partition',body-2*T,D-20,1,car); p('Shelves',W/2-1.5*T,D-20,it.shelves,car);
    if (it.slide) p('Sliding shutters',W/2+25,body-60,2,L); else p('Shutters',W/it.sh-3,body-3,it.sh,L);
    p('Drawer fronts',W/2-2*T-6,177,it.dr,L); p('Drawer sides',D-110,150,it.dr*2,car);
    if (it.loft){ p('Loft sides',it.loft,D,2,car); p('Loft top / bottom',W-2*T,D,2,car); p('Loft shutters',W/Math.max(2,it.sh)-3,it.loft-3,Math.max(2,it.sh),L); }
  } else {
    p('Shelves',W-2*T,D-20,it.shelves,car);
    if (it.type==='base'){ const dw = it.dr ? (it.sh ? Math.min(W,610) : W) : 0; if (it.sh) p('Shutters',(W-dw)/Math.max(1,it.sh)-3,body-3,it.sh,L); p('Drawer fronts',dw-3,body/Math.max(1,it.dr)-3,it.dr,L); p('Drawer sides',D-60,140,it.dr*2,car); if (baseMode(it) === 'skirt') p('Skirting',W,100,1,L); }
    else if (['dresser','side'].includes(it.type) || it.id==='b4'){ p('Drawer fronts',W-3,H/Math.max(1,it.dr)-3,Math.max(1,it.dr),L); p('Drawer sides',D-60,140,Math.max(1,it.dr)*2,car); }
    else { p('Shutters',W/Math.max(1,it.sh)-3,(it.type==='tv'?H*0.55:body)-3,it.sh,L); if (it.dr) p('Drawer fronts',W-3,(it.type==='tv'?H*0.45:180)-3,it.dr,L); }
    if (it.type==='mandir'){ p('Back panel (mandir)',W,it.H-760,1,L); p('Side posts',it.H-900,120,2,L); }
  }
  return out;
}
