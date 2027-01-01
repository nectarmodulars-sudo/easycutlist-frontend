/* LayoutKaro · Studio · 3D editing
   Walls in 3D: full / low / hidden. Size handles on the selected unit: gold = width (along its wall),
   green = height, blue = depth (towards the room). The unit keeps its back on the wall and its left end in place.
   Uses: studio-3d, studio-edit, three/house3d
   Hooks: listens studio3d.view, studio3d.toggle, studio3d.shown, 3d.highlight
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
ST.walls3 = 'full';
function setWalls3(v){ ST.walls3 = v; const s = $('st3walls'); if (s) s.value = v; if (!R1 || ST.walk) return; wallsLow = v === 'low'; wallsHide = v === 'hide'; buildHouse(); }
LK.on('change', '#st3walls', (e, el) => { if (el.value === 'showall') return false; setWalls3(el.value); }, 'studio 3D');
// keep the chosen wall mode when the camera view changes; the walls picker shows only in 3D
LK.hook('studio3d.view', v => { if (v !== 'walk' && ST.walls3 !== 'full') setWalls3(ST.walls3); });
LK.hook('studio3d.toggle', on => { const s = $('st3walls'); if (s) s.hidden = !on; });

// ---------- size handles ----------
const H3 = {g:null, drag:null};
const H3_COL = {W:0xECB22E, H:0x3DDC97, D:0x38BDF8};
function h3Clear(){ if (H3.g && H3.g.parent) H3.g.parent.remove(H3.g); H3.g = null; }
function h3Item(){ return S.screen === 'studio' && ST.is3d && !ST.walk && ST.sel && ST.sel.k === 'item' ? byId(ST.sel.id) : null; }
function h3Axes(it){ // world directions: along the wall (width), into the room (depth)
  const ns = it.face === 'N' || it.face === 'S';
  return {W: ns ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,0,1), H: new THREE.Vector3(0,1,0),
          D: {N:new THREE.Vector3(0,0,1), S:new THREE.Vector3(0,0,-1), E:new THREE.Vector3(-1,0,0), W:new THREE.Vector3(1,0,0)}[it.face]};
}
function h3Build(){
  h3Clear(); const it = h3Item(); if (!it || !R1 || !R1.groups[it.id]) return;
  const bb = new THREE.Box3().setFromObject(R1.groups[it.id]), c = new THREE.Vector3(), sz = new THREE.Vector3(); bb.getCenter(c); bb.getSize(sz);
  const ax = h3Axes(it), r = Math.max(2.6, Math.min(5, Math.max(sz.x, sz.y, sz.z) * .045)), g = new THREE.Group();
  const at = {W: c.clone().addScaledVector(ax.W, (ax.W.x ? sz.x : sz.z) / 2 + r * 1.6),
              H: new THREE.Vector3(c.x, bb.max.y + r * 1.6, c.z),
              D: c.clone().addScaledVector(ax.D, (ax.D.x ? sz.x : sz.z) / 2 + r * 1.6)};
  Object.keys(at).forEach(k => {
    const m = new THREE.MeshBasicMaterial({color:H3_COL[k], depthTest:false, transparent:true});
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), m); s.position.copy(at[k]); s.renderOrder = 999; s.userData.h3 = k;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r * .55, r * 1.3, 14), m); cone.position.copy(at[k]).addScaledVector(ax[k], r * 1.7);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), ax[k]); cone.renderOrder = 999; cone.userData.h3 = k;
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([at[k].clone().addScaledVector(ax[k], -r * 1.6), at[k]]), new THREE.LineBasicMaterial({color:H3_COL[k], depthTest:false}));
    ln.renderOrder = 998; g.add(s, cone, ln);
  });
  H3.g = g; R1.house.add(g);
}
// handles follow the selection: rebuilt every time the 3D highlight is redrawn
LK.hook('3d.highlight', () => h3Build());

function h3Ray(e){ const cv = R1.renderer.domElement, r = cv.getBoundingClientRect(), ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), R1.camera); return ray; }
function h3OnAxis(e, d){ // where the pointer ray crosses the plane that holds the drag axis and faces the camera
  const ray = h3Ray(e), toCam = new THREE.Vector3().subVectors(R1.camera.position, d.p0);
  const n = new THREE.Vector3().crossVectors(d.axis, new THREE.Vector3().crossVectors(toCam, d.axis)).normalize();
  if (n.lengthSq() < 1e-6) return null;
  const q = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, d.p0), q) ? q.sub(d.p0).dot(d.axis) : null;
}
function h3Bind(){
  const box = $('st3d'); if (!box || box.dataset.h3) return; box.dataset.h3 = 1;
  box.addEventListener('pointerdown', e => {
    if (!H3.g || !R1 || e.button !== 0) return;
    const hit = h3Ray(e).intersectObjects(H3.g.children, false).find(h => h.object.userData.h3); if (!hit) return;
    e.stopPropagation(); e.preventDefault();
    const it = h3Item(); if (!it) return; const k = hit.object.userData.h3;
    H3.drag = {k, it, axis: h3Axes(it)[k], p0: hit.object.position.clone(), v0: it[k], was: doorsWas(it), x0: it.x, y0: it.y, undo: false};
    R1.controls.enabled = false; box.setPointerCapture(e.pointerId);
  }, true);
  box.addEventListener('pointermove', e => {
    const d = H3.drag; if (!d) return; let t = h3OnAxis(e, d); if (t === null) return; if (e.shiftKey) t *= .25;
    const v = Math.max(d.k === 'H' ? 150 : 100, Math.round((d.v0 + t * 25.4) / 10) * 10); if (v === d.it[d.k]) return;
    if (!d.undo){ pushUndo(); d.undo = true; }
    d.it[d.k] = v; if (d.k === 'W') fitDoors(d.it, d.was);
    if (d.k === 'D'){ const dd = (v - d.v0) / 25.4; if (d.it.face === 'S') d.it.y = Math.round((d.y0 - dd) * 10) / 10; if (d.it.face === 'E') d.it.x = Math.round((d.x0 - dd) * 10) / 10; }
    addItem3D(d.it); highlight();
    const h = $('stHint'); h.hidden = false; h.textContent = `${{W:'Width', H:'Height', D:'Depth'}[d.k]} ${v} mm (${ftin(v / 25.4)}) · W ${d.it.W} × H ${d.it.H} × D ${d.it.D}${d.k === 'W' && d.it.sh ? ` · ${d.it.sh} door${d.it.sh === 1 ? '' : 's'}` : ''}`;
  });
  const up = () => { const d = H3.drag; if (!d) return; H3.drag = null; R1.controls.enabled = true; $('stHint').hidden = true;
    if (d.undo){ afterEdit(); warnClash(d.it); } };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
}
LK.hook('studio3d.shown', () => { h3Bind(); highlight(); });
