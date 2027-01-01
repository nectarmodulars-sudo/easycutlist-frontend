/* LayoutKaro · Quote PDF · pictures
   3D picture of each unit and 3D views of the whole house and each room, rendered off-screen.
   Uses: three/items3d, three/house3d (buildHouseInto), three/viewer (offscreenView)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- 3D picture of one unit ----------
let SHOT = null;
function unitShot(it){
  if (!has3D) return '';
  if (!SHOT) SHOT = offscreenView(520, 400, '#F4F1EC');
  const R = SHOT;
  if (R.item) R.scene.remove(R.item);
  if (!R.floor){ R.floor = new THREE.Mesh(new THREE.PlaneGeometry(800,800), new THREE.MeshStandardMaterial({color:'#E9E4DC', roughness:1})); R.floor.rotation.x = -Math.PI/2; R.floor.receiveShadow = true; R.scene.add(R.floor); }
  const g = buildItem(it, {open:false}); R.item = g; R.scene.add(g);
  const bb = new THREE.Box3().setFromObject(g), sz = new THREE.Vector3(), c = new THREE.Vector3(); bb.getSize(sz); bb.getCenter(c);
  const s = Math.max(sz.x, sz.y, sz.z);
  R.camera.position.set(c.x + s*0.62, c.y + s*0.3, c.z + s*1.12); R.camera.lookAt(c); R.controls.target.copy(c);
  R.sun.target.position.copy(c); R.sun.position.set(c.x + 200, 320, c.z + 260);
  R.renderer.render(R.scene, R.camera);
  const url = R.renderer.domElement.toDataURL('image/jpeg', 0.86); return url;
}

// ---------- whole house and each room in 3D (dollhouse, walls kept low) ----------
let HSHOT = null;
function houseShots(wantFull, wantRooms){
  const out = {full:'', rooms:[]}; if (!has3D || (!wantFull && !wantRooms)) return out;
  if (!HSHOT) HSHOT = offscreenView(1200, 780, '#F4F1EC');
  const R = buildHouseInto(HSHOT, {low: true});
  const shot = (pos, tgt) => { R.camera.position.set(...pos); R.camera.lookAt(...tgt); R.controls.target.set(...tgt); R.renderer.render(R.scene, R.camera); return R.renderer.domElement.toDataURL('image/jpeg', 0.85); };
  const b = planBox(), cx = b.x0 + b.w/2, cz = b.y0 + b.h/2, s = Math.max(b.w, b.h);
  if (wantFull) out.full = shot([cx + s*0.45, s*1.25, cz + s*1.05], [cx, 0, cz]);
  if (wantRooms){
    const used = new Set([...QITEMS().map(i => i.room), ...LOOSE().map(l => l.room)]);
    PLAN().rooms.filter(r => used.has(r.name) || ((ROOM_TYPE[r.type] || {}).g !== 'Outdoor' && r.r[2] * r.r[3] > 2500)).forEach(r => {
      const [x, z, w, d] = r.r, m = Math.max(w, d);
      const dd = Math.max(m, 70); out.rooms.push({name: r.name, img: shot([x + w/2 + dd*0.2, dd*1.15 + 60, z + d/2 + dd*0.8], [x + w/2, 10, z + d/2])});
    });
  }
  return out;
}
