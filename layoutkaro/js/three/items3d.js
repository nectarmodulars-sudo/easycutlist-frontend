/* LayoutKaro · 3D items
   Builds each Cutlist Builder item in 3D from its inputs, and places it in the house.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
function B(g, x0,x1,y0,y1,z0,z1,m){ const b = new THREE.Mesh(new THREE.BoxGeometry(Math.max(x1-x0,.05),Math.max(y1-y0,.05),Math.max(z1-z0,.05)),m); b.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2); b.castShadow=b.receiveShadow=true; g.add(b); return b; }
function C(g, x,z,r,y0,y1,m){ const c = new THREE.Mesh(new THREE.CylinderGeometry(r,r,y1-y0,24),m); c.position.set(x,(y0+y1)/2,z); g.add(c); return c; }
// One Cutlist Builder item. Local frame: width centred on x=0, back at z=-D/2, front at +D/2, floor y=0. Inches.
function buildItem(it, opts){
  const own = LK.pipe('item3d.build', null, it, opts); if (own) return own;   // e.g. imported models (my-models)
  const g = new THREE.Group(), m = mats(), W = inch(it.W), H = inch(it.H), D = inch(it.D), L = LM(it.lam), t = .7;
  const x0 = -W/2, x1 = W/2, z0 = -D/2, z1 = D/2, open = opts && opts.open;
  if (it.filler){ const yb = it.elev ? inch(it.elev) : 0; B(g,x0,x1,yb,yb+H,z1-.8,z1,L); return g; }   // a filler: one laminated panel, flush with the units' fronts
  const carcass = (yb, yt) => { B(g,x0,x0+t,yb,yt,z0,z1-.1,m.car); B(g,x1-t,x1,yb,yt,z0,z1-.1,m.car); B(g,x0,x1,yb,yb+t,z0,z1-.1,m.car); B(g,x0,x1,yt-t,yt,z0,z1-.1,m.car); B(g,x0,x1,yb,yt,z0,z0+.3,m.car); };
  const shutters = (n, yb, yt, sliding) => {
    if (!n) return;
    if (sliding){ const w2 = W/2 + 1; B(g,x0,x0+w2,yb+.3,yt-.3,z1+.2,z1+1,L); B(g, open?x0+.2:x1-w2, open?x0+.2+w2:x1, yb+.3, yt-.3, z1+1.3, z1+2.1, L); B(g,x0,x1,yt-.4,yt,z1,z1+2.4,m.steel); return; }
    const sw = W/n;
    for (let i=0;i<n;i++){
      const a = x0+i*sw+.1, b = x0+(i+1)*sw-.1;
      if (open && i >= Math.ceil(n/2)){ const p = new THREE.Group(); p.position.set(b,0,z1+.4); p.rotation.y = -1.75; B(p,-(b-a),0,yb+.2,yt-.2,-.4,.4,L); g.add(p); }
      else { B(g,a,b,yb+.2,yt-.2,z1,z1+.8,L); const hx = (i%2===0) ? b-1.4 : a+1; B(g,hx,hx+.4,(yb+yt)/2-3,(yb+yt)/2+3,z1+.8,z1+1.4,m.steel); }
    }
  };
  const drawersFront = (n, yb, yt) => { const h = (yt-yb)/n; for (let i=0;i<n;i++){ B(g,x0+.1,x1-.1,yb+i*h+.15,yb+(i+1)*h-.15,z1,z1+.8,L); B(g,-3,3,yb+(i+.5)*h-.3,yb+(i+.5)*h+.3,z1+.8,z1+1.3,m.steel); } };
  const shelves = (n, yb, yt, xa, xb) => { for (let i=1;i<=n;i++){ const y = yb+(yt-yb)*i/(n+1); B(g,xa,xb,y,y+.7,z0+.3,z1-.6,m.car); } };
  if (it.type==='wardrobe'){
    const lofth = it.loft ? inch(it.loft) : 0;
    carcass(0,H); B(g,-t/2,t/2,t,H-t,z0,z1-.6,m.car);
    for (let i=0;i<it.dr;i++) B(g,x0+t,-t/2,t+i*7+.2,t+(i+1)*7-.2,z0+2,z1-1,LM('MRK-4401'));
    const rod = C(g,x0/2,0,.5,-.5,.5,m.steel); rod.rotation.z = Math.PI/2; rod.scale.y = W/2-2*t; rod.position.y = H-12;
    shelves(it.shelves,t,H-t,t/2,x1-t); shutters(it.sh,0,H,it.slide);
    if (lofth){ carcass(H,H+lofth); shutters(Math.max(2,it.sh),H,H+lofth,false); }
  } else if (it.type==='base'){
    const bm = baseMode(it), y0 = bm === 'floor' ? 0 : 4;
    if (bm === 'skirt') B(g,x0+.5,x1-.5,0,4,z0+.5,z1-2,m.black); else if (bm === 'legs') [[x0+2,z0+3],[x1-2,z0+3],[x0+2,z1-4],[x1-2,z1-4]].forEach(([lx,lz]) => C(g,lx,lz,.8,0,4,m.black));
    carcass(y0,H-1.6); shelves(it.shelves,y0,H-1.6,x0+t,x1-t);
    if (it.dr){ const dw = it.sh ? Math.min(W,24) : W, h = (H-1.6-y0)/it.dr; for (let i=0;i<it.dr;i++){ B(g,x0+.1,x0+dw-.1,y0+i*h+.15,y0+(i+1)*h-.15,z1,z1+.8,L); const cx = x0+dw/2, hy = y0+(i+1)*h-1.6; B(g,cx-3,cx+3,hy-.3,hy+.3,z1+.8,z1+1.3,m.steel); }
      const n = it.sh, sw = (W-dw)/Math.max(n,1); for (let i=0;i<n;i++){ const a = x0+dw+i*sw+.1, bb = x0+dw+(i+1)*sw-.1; B(g,a,bb,y0+.2,H-1.8,z1,z1+.8,L); const hx = (i%2===0) ? bb-1.4 : a+1; B(g,hx,hx+.4,H-10,H-4,z1+.8,z1+1.4,m.steel); } }
    else shutters(it.sh,y0,H-1.6);
    B(g,x0,x1,H-1.6,H,z0,z1+.8,m.granite);
    if (it.extra==='sink'){ const sx = W > 48 ? W*0.1 : 0, sh = Math.min(13, W/2-2); B(g,sx-sh,sx+sh,H-6,H+.05,-8,8,m.steel); C(g,sx,-9,.6,H,H+10,m.steel); }
    if (it.extra==='hob'){ C(g,-7,0,5,H,H+.6,m.black); C(g,7,0,5,H,H+.6,m.black); B(g,-11,11,H+36,H+48,z0,z0+20,m.steel); B(g,-4,4,H+48,120,z0,z0+8,m.steel); }
  } else if (['wall','tv','shoe','unit','mandir'].includes(it.type)){
    const yb = it.type==='mandir' ? 0 : (it.elev ? inch(it.elev) : 0), top = it.type==='mandir' ? inch(760) : yb + H;
    carcass(yb, top);
    if (it.type==='tv'){ drawersFront(1,yb,yb+(top-yb)*0.45); shutters(it.sh,yb+(top-yb)*0.45,top); B(g,-Math.min(W*0.32,30),Math.min(W*0.32,30),top+8,top+8+Math.min(W*0.36,34),z0-.2,z0+1.2,m.screen); }
    else if (it.type==='mandir'){ drawersFront(it.dr,yb,top); B(g,x0,x1,top,H,z0,z0+1,L); B(g,x0,x0+1.5,top,H-6,z0,z1-2,L); B(g,x1-1.5,x1,top,H-6,z0,z1-2,L); B(g,x0,x1,H-6,H,z0,z1-2,m.gold); B(g,-4,4,top,top+10,z0+2,z0+8,m.gold); B(g,x0+1.5,x1-1.5,top+16,top+17,z0+1,z1-3,L); }
    else if (it.id==='b4'){ drawersFront(Math.max(1,it.dr),yb,top); B(g,-W*0.35,W*0.35,top+4,top+34,z0-.2,z0+.6,m.mirror); }
    else { shelves(it.shelves,yb,top,x0+t,x1-t); shutters(it.sh,yb,top); }
  } else if (it.type==='dresser' || it.type==='side'){
    carcass(0,H); drawersFront(Math.max(1,it.dr),1,H-.8);
    if (it.type==='dresser') B(g,-W*0.35,W*0.35,H+6,H+40,z0-.2,z0+.6,m.mirror);
  } else if (it.type==='study'){
    B(g,x0,x1,H-1.2,H,z0,z1,L); B(g,x0,x0+t,0,H-1.2,z0,z1,L); B(g,x1-t,x1,0,H-1.2,z0,z1,L);
    if (it.dr){ B(g,x1-16,x1-t,H-7,H-1.2,z0+1,z1-1,m.car); B(g,x1-16,x1-t,H-7,H-1.4,z1-1,z1-.2,L); }
    if (it.shelves) B(g,x0,x1,H+14,H+15,z0,z0+10,L);
    B(g,-9,9,17,18.5,z1+2,z1+16,m.fabric); B(g,-9,9,18.5,34,z1+15,z1+16.5,m.fabric); C(g,0,z1+9,1,0,17,m.steel);
  } else if (it.type==='bed'){
    const h = H;
    B(g,x0,x1,0,h-8,z0+3,z1,L); B(g,x0+1,x1-1,h-8,h,z0+4,z1-1,m.sheet); B(g,x0,x1,0,42,z0,z0+3,L);
    B(g,x0+3,-1,h,h+4,z0+5,z0+19,m.pillow); B(g,1,x1-3,h,h+4,z0+5,z0+19,m.pillow); B(g,x0+1,x1-1,h,h+.6,z1-26,z1-2,m.fabric);
  } else if (it.type==='murphy'){
    carcass(0,H); B(g,x0+1,x1-1,1,H-1,z1-.2,z1+.6,L);
    B(g,x0+W*0.25,x0+W*0.25+.6,H*0.35,H*0.65,z1+.6,z1+1.2,m.steel); B(g,x1-W*0.25,x1-W*0.25+.6,H*0.35,H*0.65,z1+.6,z1+1.2,m.steel);
    if (it.desk){ B(g,-W*0.3,W*0.3,29,30.5,z1+.6,z1+18,LM('GRN-880')); B(g,-9,9,17,18.5,z1+20,z1+34,m.fabric); B(g,-9,9,18.5,34,z1+33,z1+34.5,m.fabric); C(g,0,z1+27,1,0,17,m.steel); }
    if (open && !it.desk){ const bl = inch(it.W) > 60 ? 80 : 75; B(g,x0+1,x1-1,10,18,z1+1,z1+bl,m.sheet); B(g,x0+1,x1-1,0,10,z1+bl-2,z1+bl,L); }
  } else if (it.type==='foldtable'){
    B(g,x0,x1,20,30.5,z0,z0+D,L); B(g,x0,x1,29,30.5,z0,z0+30,LM(it.lam)); B(g,-1,1,0,29,z0+26,z0+28,m.steel);
    [[x0+3],[x1-21]].forEach(([a]) => { B(g,a,a+18,17,18.5,z0+32,z0+46,m.fabric); B(g,a,a+18,18.5,34,z0+45,z0+46,m.steel); });
  }
  return g;
}
function placeItem(it, g){ const rot = {N:0,S:Math.PI,E:-Math.PI/2,W:Math.PI/2}[it.face], f = footprint(it); g.rotation.y = rot; g.position.set(it.x+f.w/2, 0, it.y+f.d/2); }

// ---------- SketchUp-style outlines ----------
// every unit gets thin dark lines on its panel borders and folds (not across flat faces), like SketchUp
const EDGE_GEO = new WeakMap(); let ITEM_EDGE_MAT = null;
function outlineGroup(g){
  if (!ITEM_EDGE_MAT) ITEM_EDGE_MAT = new THREE.LineBasicMaterial({color: 0x1B1B1D, transparent: true, opacity: .55});
  const ms = []; g.traverse(o => { if (o.isMesh && o.geometry && !o.userData.noEdge) ms.push(o); });
  ms.forEach(o => { let eg = EDGE_GEO.get(o.geometry); if (!eg){ eg = new THREE.EdgesGeometry(o.geometry, 20); EDGE_GEO.set(o.geometry, eg); }
    const e = new THREE.LineSegments(eg, ITEM_EDGE_MAT); e.raycast = () => {}; e.userData.edges = true; o.add(e); });
  return g;
}
const buildItemPlain = buildItem;
buildItem = function(it, opts){ const g = buildItemPlain(it, opts); let has = false; g.traverse(o => { if (o.userData.edges) has = true; }); return has ? g : outlineGroup(g); };
