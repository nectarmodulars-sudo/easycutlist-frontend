/* LayoutKaro · house 3D
   Walls, floors, doors, windows, curtains, dollhouse surroundings, and every item of the chosen layout.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
let massing = false, view3 = 'iso', HOUSE_OFFSCREEN = false;
// Build the house into another view (PDF pictures, quote side panel, SketchUp export) without touching
// the on-screen 3D. opt: {low, hide, doll, walking, select, view}
function buildHouseInto(R, opt){
  opt = opt || {}; const keep = {R1, hl, selId, wallsLow, wallsHide, doll, walking, view3};
  try { R1 = R; hl = null; selId = opt.select || null; wallsLow = !!opt.low; wallsHide = !!opt.hide; doll = opt.doll !== false; walking = !!opt.walking; view3 = opt.view || 'iso'; HOUSE_OFFSCREEN = true; buildHouse(); }
  finally { ({R1, hl, selId, wallsLow, wallsHide, doll, walking, view3} = keep); HOUSE_OFFSCREEN = false; }
  R.house.updateMatrixWorld(true); return R;
}
function buildHouse(){
  if (!R1) return;
  syncPlan();
  const s = R1.scene, m = mats(), pl = PLAN(), bb = planBox(pl);
  if (R1.house) s.remove(R1.house);
  const h = new THREE.Group(); R1.house = h; s.add(h);
  const CEIL = pl.ceil || 120, WH = wallsLow ? 30 : (doll ? CEIL - 12 : CEIL);
  const box = (x,z,w,d,y0,y1,mat,par) => { const b = new THREE.Mesh(new THREE.BoxGeometry(Math.max(w,.05),Math.max(y1-y0,.05),Math.max(d,.05)),mat); b.position.set(x+w/2,(y0+y1)/2,z+d/2); b.castShadow=b.receiveShadow=true; (par||h).add(b); return b; };
  // sun and shadows follow the size of the house
  R1.sun.target.position.set(bb.x0+bb.w/2, 0, bb.y0+bb.h/2); R1.sun.position.set(bb.x0+bb.w/2+260, 420, bb.y0+bb.h/2+300);
  const ext = Math.max(bb.w, bb.h)*0.75 + 80; Object.assign(R1.sun.shadow.camera, {left:-ext, right:ext, top:ext, bottom:-ext}); R1.sun.shadow.camera.updateProjectionMatrix();
  if (doll){
    box(bb.x0-90, bb.y0-70, bb.w+180, bb.h+200, -4, -3, m.grass);
    if (pl.sample){ // portico, steps, stair and toilet around the sample house
      box(-23,291,156,102,-3,-.5,m.paving); box(0,291,78,27,-3,4,m.step); box(0,291,78,13,4,8,m.step);
      box(138,291,96,99,-3,0,m.paving); for (let i=0;i<8;i++) box(140+i*11.5,293,11,94,0,(i+1)*3,m.step);
      [[236,291,31,1.5],[236,355.5,31,1.5],[236,291,1.5,66],[265.5,291,1.5,66]].forEach(([x,z,w,d]) => box(x,z,w,d,0,84,m.wallIn));
      box(237.5,292.5,28,63,0,.3,m.tileW);
    }
  }
  box(bb.x0, bb.y0, bb.w, bb.h, -3, 0, (doll || real) ? m.wood : m.floor);
  pl.rooms.forEach(r => { const [x,z,w,d] = r.r, g = (ROOM_TYPE[r.type]||{}).g;
    if (g==='Toilets' || r.type==='utility' || r.type==='dry') box(x,z,w,d,0,.25,m.tileW);
    else if (g==='Outdoor') box(x,z,w,d,0,.25,m.paving);
    else if (r.type==='kitchen' || r.type==='pooja') box(x,z,w,d,0,.2,m.tileW);
    if (real) {} else if (doll){ for (let j=z+6;j<z+d;j+=6) box(x,j-.12,w,.24,0,.04,m.plank); }
    else { for (let i=x+24;i<x+w;i+=24) box(i-.2,z,.4,d,0,.05,m.tile); for (let j=z+24;j<z+d;j+=24) box(x,j-.2,w,.4,0,.05,m.tile); } });
  if (doll && !walking) pl.rooms.forEach(r => { if (r.type==='passage' || Math.min(r.r[2], r.r[3]) < 40) return; h.add(floorLabel(r.name.toUpperCase(), ftin(r.r[2]) + ' × ' + ftin(r.r[3]), r.r[0]+r.r[2]/2, r.r[1]+r.r[3]/2)); });
  // walls: each is a box along its centre line, split around its openings
  const ends = []; pl.walls.forEach(w => { if (!w.inv) ends.push(w.a, w.b); });
  const joint = (p, self) => pl.walls.some(o => o !== self && !o.inv && [o.a, o.b].some(q => Math.hypot(q[0]-p[0], q[1]-p[1]) < .6));
  pl.walls.forEach(w => {
    if (w.inv || wallsHide) return;
    if (w.hide3 && !HOUSE_OFFSCREEN){ wallGhost(h, w); return; }   // hidden in the Studio 3D only (right-click → Show wall)
    const L = wLen(w), d = wDir(w), ang = Math.atan2(d[1], d[0]), ea = joint(w.a, w) ? w.t/2 : 0, eb = joint(w.b, w) ? w.t/2 : 0;
    const g = new THREE.Group(); g.userData.wall = w.id; g.position.set(w.a[0], 0, w.a[1]); g.rotation.y = -ang; h.add(g);
    const seg = (u0,u1,y0,y1,mat,v0,v1) => { if (u1-u0 <= .01 || y1 <= y0) return; v0 = v0 === undefined ? -w.t/2 : v0; v1 = v1 === undefined ? w.t/2 : v1;
      const b = new THREE.Mesh(new THREE.BoxGeometry(u1-u0, y1-y0, v1-v0), mat); b.position.set((u0+u1)/2, (y0+y1)/2, (v0+v1)/2); b.castShadow = b.receiveShadow = true; g.add(b);
      if (doll && y1===WH && mat!==m.glass){ const c = new THREE.Mesh(new THREE.BoxGeometry(u1-u0, .6, v1-v0), m.cap); c.position.set((u0+u1)/2, WH+.3, (v0+v1)/2); g.add(c); } };
    const ops = pl.openings.filter(o => o.wall === w.id).sort((a,b) => a.s - b.s);
    let pos = -ea;
    ops.forEach(o => { const a = o.s, b = o.s + o.w, top = Math.min(o.type==='vent' ? (o.sill||72)+(o.h||18) : (isDoor(o) ? (o.h||84) : (o.sill||36)+(o.h||48)), WH);
      seg(pos, a, 0, WH, m.wallIn);
      if (isDoor(o)){ if (!wallsLow) seg(a, b, top, WH, m.wallIn); }
      else { const sill = Math.min(o.sill||36, WH); seg(a, b, 0, sill, m.wallIn); if (!wallsLow){ seg(a, b, top, WH, m.wallIn); seg(a, b, sill, top, m.glass, -.6, .6); } }
      if (real && !wallsLow) opDetail(g, o, w, m, WH, seg);
      pos = b; });
    seg(pos, L + eb, 0, WH, m.wallIn);
  });
  if (real && !wallsLow && !wallsHide) houseDetails(h, box, m, WH);
  LOOSE().forEach(l => buildLoose(l, h, box, m));
  R1.groups = {};
  if (!massing) ITEMS().forEach(addItem3D);
  else { ITEMS().forEach(addItem3D); const clay = new THREE.MeshStandardMaterial({color:'#F2F0EC', roughness:.9}); h.traverse(o => { if (o.isMesh && o.material !== m.glass) o.material = clay; }); }
  highlight();
}
// door leaf (open 90°), window frame and curtains, drawn in the wall's own frame (u along the wall, v across it)
function opDetail(g, o, w, m, WH, seg){
  const a = o.s, b = o.s + o.w, t = w.t;
  if (hasLeaf(o)){ const hu = o.hinge ? b : a, dir = o.side >= 0 ? 1 : -1, v0 = dir > 0 ? t/2 : -t/2;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.5, (o.h||84)-1, o.w*0.96), m.door); leaf.position.set(hu + (o.hinge ? -.75 : .75), ((o.h||84)-1)/2, v0 + dir*o.w*0.48); leaf.castShadow = true; g.add(leaf); }
  else if (o.type==='sliding' || o.type==='french'){ const fr = new THREE.Mesh(new THREE.BoxGeometry(o.w, (o.h||84), .8), m.glass); fr.position.set((a+b)/2, (o.h||84)/2, 0); g.add(fr);
    [[a,a+2],[b-2,b],[(a+b)/2-.8,(a+b)/2+.8]].forEach(([u0,u1]) => seg(u0, u1, 0, o.h||84, m.frame, -t/2*.5, t/2*.5)); }
  else if (!isDoor(o)){
    const sill = o.sill||36, top = Math.min(sill + (o.h||48), WH);
    seg(a, b, sill-1.5, sill, m.frame, -t/2-1, t/2+1); seg(a, b, top, top+1.5, m.frame, -t/2, t/2); seg(a, a+2, sill, top, m.frame); seg(b-2, b, sill, top, m.frame); seg((a+b)/2-.8, (a+b)/2+.8, sill, top, m.frame, -t*.1, t*.1);
    if (WH > 100 && o.type !== 'vent'){ const d = wDir(w), n = [-d[1], d[0]], c = [w.a[0]+d[0]*(a+b)/2, w.a[1]+d[1]*(a+b)/2];
      const inSide = roomAt(c[0]+n[0]*(t/2+8), c[1]+n[1]*(t/2+8)) ? 1 : -1, v0 = inSide > 0 ? t/2+.5 : -t/2-2.5;
      seg(a-12, a+3, 4, WH-10, m.curtain, v0, v0+2); seg(b-3, b+12, 4, WH-10, m.curtain, v0, v0+2); seg(a-13, b+13, WH-9.5, WH-8.7, m.steel, v0, v0+.8); }
  }
}
function buildLoose(l, h, box, m){
  const g = new THREE.Group(); g.userData.loose = l.id; const b = (x,z,w,d,y0,y1,mat) => box(x,z,w,d,y0,y1,mat,g);
  if (l.kind==='sofa'){ const along = l.w >= l.d, fl = l.rot === 180; if (along){ b(l.x,l.y,l.w,l.d,0,16,m.loose); b(l.x,fl ? l.y : l.y+l.d-9,l.w,9,16,32,m.loose); b(l.x,l.y,8,l.d,16,24,m.loose); b(l.x+l.w-8,l.y,8,l.d,16,24,m.loose); }
    else { b(l.x,l.y,l.w,l.d,0,16,m.loose); b(fl ? l.x+l.w-9 : l.x,l.y,9,l.d,16,32,m.loose); b(l.x,l.y,l.w,8,16,24,m.loose); b(l.x,l.y+l.d-8,l.w,8,16,24,m.loose); } }
  else if (l.kind==='dining'){ const mt = real ? m.looseWood : m.loose; b(l.x,l.y,l.w,l.d,28.5,30,mt); [[0,0],[l.w-2,0],[0,l.d-2],[l.w-2,l.d-2]].forEach(([a,c])=>b(l.x+a,l.y+c,2,2,0,28.5,mt));
    [[6,-14],[l.w-24,-14],[6,l.d+2],[l.w-24,l.d+2]].forEach(([a,c])=>b(l.x+a,l.y+c,18,12,0,18,m.loose)); }
  else if (l.kind==='washer') b(l.x+1,l.y+1,l.w-2,l.d-2,0,34,m.fridge);
  else if (l.kind==='plant'){ b(l.x+l.w/2-4,l.y+l.d/2-4,8,8,0,12,m.pot); const lf = new THREE.Mesh(new THREE.SphereGeometry(9,14,10), m.leaf); lf.scale.y = 1.6; lf.position.set(l.x+l.w/2,26,l.y+l.d/2); g.add(lf); }
  else if (l.kind==='rug') b(l.x,l.y,l.w,l.d,0,.4,m.rug);
  else if (l.kind==='chair') { b(l.x,l.y,l.w,l.d,0,17,m.loose); b(l.x,l.y,l.w,3,17,32,m.loose); }
  else b(l.x+1,l.y+1,l.w-2,l.d-2,0,l.kind==='fridge'?66:30,m.fridge);
  g.traverse(o => { o.userData.loose = l.id; });
  h.add(g);
}
// skirting, sample plants, and the ceiling with downlights for the eye-level walk
function houseDetails(h, box, m, WH){
  const pl = PLAN(), bb = planBox(pl);
  pl.rooms.forEach(r => { if ((ROOM_TYPE[r.type]||{}).g === 'Outdoor') return; const [x,z,w,d] = r.r;
    box(x,z,w,.5,0,4,m.skirt); box(x,z+d-.5,w,.5,0,4,m.skirt); box(x,z,.5,d,0,4,m.skirt); box(x+w-.5,z,.5,d,0,4,m.skirt); });
  if (pl.sample) [[118,262],[244,112]].forEach(([x,z]) => { box(x,z,8,8,0,12,m.pot); const lf = new THREE.Mesh(new THREE.SphereGeometry(9,14,10), m.leaf); lf.scale.y = 1.6; lf.position.set(x+4,26,z+4); lf.castShadow = true; h.add(lf); });
  if (walking){
    box(bb.x0, bb.y0, bb.w, bb.h, WH, WH+1, m.ceiling);
    pl.rooms.forEach(r => { const x = r.r[0]+r.r[2]/2, z = r.r[1]+r.r[3]/2; const c = new THREE.Mesh(new THREE.CylinderGeometry(3,3,.4,20), m.lamp); c.position.set(x,WH-.4,z); h.add(c); const p = new THREE.PointLight(0xFFE2B8, .5, 260, 2); p.position.set(x,WH-10,z); h.add(p); });
  }
}
function floorLabel(a, b, x, z){
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const c = cv.getContext('2d');
  c.fillStyle = 'rgba(0,0,0,0)'; c.fillRect(0,0,512,192); c.textAlign = 'center'; c.fillStyle = '#2A1A0A';
  c.font = '800 70px Georgia, serif'; c.fillText(a, 256, 82); c.font = '700 52px Georgia, serif'; c.fillText(b, 256, 160);
  const tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(58, 22), new THREE.MeshBasicMaterial({map:tx, transparent:true, depthWrite:false}));
  p.rotation.x = -Math.PI/2; p.position.set(x, .3, z); return p;
}
function addItem3D(it){
  if (!R1 || !R1.house) return;
  if (R1.groups[it.id]) R1.house.remove(R1.groups[it.id]);
  const g = buildItem(it); placeItem(it, g); g.traverse(o => { o.userData.id = it.id; });
  R1.groups[it.id] = g; R1.house.add(g);
}
function highlight(){
  if (!R1 || !R1.house) return;
  if (hl){ R1.house.remove(hl); hl = null; }
  if (!HOUSE_OFFSCREEN) LK.emit('3d.highlight', R1);
  const g = R1.groups[selId]; if (!g) return;
  const bb = new THREE.Box3().setFromObject(g), sz = new THREE.Vector3(), c = new THREE.Vector3(); bb.getSize(sz); bb.getCenter(c);
  hl = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(sz.x+2,sz.y+2,sz.z+2)), new THREE.LineBasicMaterial({color:0xECB22E}));
  hl.position.copy(c); R1.house.add(hl);
}
function frameRoom(room){
  const c = R1.camera, ctl = R1.controls;
  if (room==='all'){ const b = planBox(), cx = b.x0+b.w/2, cz = b.y0+b.h/2, s = Math.max(b.w, b.h);
    if (view3 === 'top'){ c.position.set(cx, s*2.1, cz+1); ctl.target.set(cx, 0, cz); }
    else if (doll){ c.position.set(cx + s*0.02, s*2.05, cz + s*1.25); ctl.target.set(cx, 0, cz + s*0.1); } else { c.position.set(cx + s*0.55, s*1.15, cz + s*1.5); ctl.target.set(cx, 0, cz); } }
  else { const [x,z,w,d] = ROOMS[room], s = Math.max(w,d); c.position.set(x+w/2+s*0.55, s*1.25+40, z+d/2+s*1.05); ctl.target.set(x+w/2,20,z+d/2); }
  ctl.update();
}
function init3D(){
  if (R1) return;
  if (!has3D){ $('e1').hidden = false; return; }
  R1 = makeView($('v1'));
  buildHouse(); frameRoom('all');
  const ray = new THREE.Raycaster(), mv = new THREE.Vector2(); let down = null; const cv = R1.renderer.domElement;
  cv.addEventListener('pointerdown', e => { down = [e.clientX,e.clientY]; });
  cv.addEventListener('pointerup', e => {
    if (!down || e.button !== 0 || Math.hypot(e.clientX-down[0], e.clientY-down[1]) > 5 || walking || (typeof PT !== 'undefined' && PT.on)) return;   // paint mode: the bucket handles clicks (studio-paint)   // right-click is the wall menu, not a pick
    const r = cv.getBoundingClientRect(); mv.set(((e.clientX-r.left)/r.width)*2-1, -((e.clientY-r.top)/r.height)*2+1);
    ray.setFromCamera(mv, R1.camera);
    // the first unit or wall under the pointer (walls and hidden-wall outlines are picked too)
    let pickItem = null, pickWall = null;
    for (const hit of ray.intersectObject(R1.house, true)){ let o = hit.object;
      while (o && o !== R1.house){ if (o.userData.id){ pickItem = o.userData.id; break; } if (o.userData.wall || o.userData.ghostWall){ pickWall = o.userData.wall || o.userData.ghostWall; break; } o = o.parent; }
      if (pickItem || pickWall) break; }
    if (pickItem){ selId = pickItem; if (window.onPick3D) onPick3D(selId); if ($('list')) renderList(); highlight(); const b = document.querySelector(`.it[data-id="${selId}"]`); b && b.scrollIntoView({block:'nearest'}); }
    else if (pickWall && window.onPickWall3D){ selId = null; onPickWall3D(pickWall); highlight(); }
  });
}
// walk-through: eye-height camera along a path through the house

// a wall hidden in 3D: its outline on the floor, which can be right-clicked to show the wall again
function wallGhost(h, w){
  const L = wLen(w), d = wDir(w), ang = Math.atan2(d[1], d[0]), g = new THREE.Group(); g.userData.ghostWall = w.id;
  g.position.set(w.a[0], 0, w.a[1]); g.rotation.y = -ang; h.add(g);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(L, 1.2, w.t), new THREE.MeshBasicMaterial({color: 0xECB22E, transparent: true, opacity: .35, depthWrite: false}));
  pad.position.set(L/2, .6, 0); g.add(pad);
  const ol = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(L, 1.2, w.t)), new THREE.LineBasicMaterial({color: 0xECB22E}));
  ol.position.copy(pad.position); ol.raycast = () => {}; g.add(ol);
}
