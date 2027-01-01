/* LayoutKaro · Studio · select, hide and delete single walls in 3D
   The selected wall turns blue in 3D. Right-click a wall in 3D → it is selected, with Hide this wall (to look inside)
   or Delete wall (Ctrl+Z undoes). Right-click a unit or furniture in 3D → the Studio item menu (replace, delete…). A hidden wall leaves a gold outline on the floor:
   right-click it → Show this wall. The Walls picker gets "Show hidden walls (n)". Only the Studio 3D is affected:
   2D, PDF pictures and exports keep every wall. Stored per wall as w.hide3 (saved with the project).
   Uses: studio-3d, studio-3d-edit (setWalls3), studio-edit (select, removeSel), three/house3d (wallGhost, 3d.highlight hook), studio.css (.st-ctx menu look)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const W3 = {id: null};
const hidden3 = () => PLAN().walls.filter(w => w.hide3);
function w3Picker(){ const o = document.querySelector('#st3walls option[value="showall"]'), n = hidden3().length;
  if (o){ o.hidden = !n; o.textContent = `Unhide (${n})`; } }
function w3Close(){ const m = $('w3Menu'); if (m) m.hidden = true; }
// which wall (or hidden-wall outline) is under the mouse
function w3Hit(e){
  if (!R1 || !R1.house) return null; const cv = R1.renderer.domElement, r = cv.getBoundingClientRect(), ray = new THREE.Raycaster();
  ray.setFromCamera({x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1}, R1.camera);
  // units and furniture in front are looked through: the first wall or hidden-wall outline behind the mouse counts
  for (const hit of ray.intersectObject(R1.house, true)){ let o = hit.object;
    while (o && o !== R1.house){ if (o.userData.wall) return {id: o.userData.wall, hidden: false}; if (o.userData.ghostWall) return {id: o.userData.ghostWall, hidden: true}; o = o.parent; } }
  return null;
}
// the unit or furniture right under the mouse (the nearest thing hit), if any
function w3Unit(e){
  if (!R1 || !R1.house) return null; const cv = R1.renderer.domElement, r = cv.getBoundingClientRect(), ray = new THREE.Raycaster();
  ray.setFromCamera({x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1}, R1.camera);
  const hit = ray.intersectObject(R1.house, true)[0]; let o = hit && hit.object;
  while (o && o !== R1.house){ if (o.userData.id){ const id = o.userData.id; return ITEMS().some(i => i.id === id) ? {k: 'item', id} : LOOSE().some(l => l.id === id) ? {k: 'loose', id} : null; }
    if (o.userData.loose && LOOSE().some(l => l.id === o.userData.loose)) return {k: 'loose', id: o.userData.loose};
    if (o.userData.wall || o.userData.ghostWall) return null; o = o.parent; }
  return null;
}
document.addEventListener('contextmenu', e => {
  if (S.screen !== 'studio' || !ST.is3d || ST.walk || !e.target.closest || !e.target.closest('#st3d')) return;
  const u = w3Unit(e); if (u){ e.preventDefault(); w3Close(); select(u.k, u.id); ctxMenuAt(e, u.k); return; }   // a unit or piece of furniture in front: its own menu
  const h = w3Hit(e), n = hidden3().length; if (!h && !n) return; e.preventDefault(); W3.id = h && h.id;
  if (h) select('wall', h.id);   // right-click selects the wall too (blue)
  let m = $('w3Menu'); if (!m){ m = document.createElement('div'); m.id = 'w3Menu'; m.className = 'st-ctx'; m.setAttribute('role', 'menu'); document.body.appendChild(m); }
  m.innerHTML = (h ? (h.hidden ? `<button type="button" role="menuitem" data-w3="show"><span>▮</span>Show this wall</button>` : `<button type="button" role="menuitem" data-w3="hide"><span>◌</span>Hide this wall</button>`)
      + `<button type="button" role="menuitem" data-w3="del"><span>✕</span>Delete wall</button>` : '')
    + (n ? `${h ? '<hr>' : ''}<button type="button" role="menuitem" data-w3="all"><span>▦</span>Show all hidden walls (${n})</button>` : '');
  m.hidden = false; const W = m.offsetWidth, H = m.offsetHeight; m.style.left = Math.min(e.clientX, innerWidth - W - 8) + 'px'; m.style.top = Math.min(e.clientY, innerHeight - H - 8) + 'px';
});
document.addEventListener('pointerdown', e => { const m = $('w3Menu'); if (m && !m.hidden && !m.contains(e.target)) w3Close(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') w3Close(); });
function w3Apply(){ LK.save(); buildHouse(); w3Picker(); }
LK.on('click', '[data-w3]', (e, el) => { const k = el.dataset.w3, w = PLAN().walls.find(x => x.id === W3.id); w3Close();
  if (k === 'del'){ if (w){ ST.sel = {k:'wall', id: w.id}; removeSel(); w3Picker(); } return; }   // removeSel: undo point, rebuild, save, toast
  if (k === 'all'){ hidden3().forEach(x => delete x.hide3); toast('All walls shown again.'); }
  else if (w){ if (k === 'hide'){ w.hide3 = true; toast('Wall hidden in 3D. Right-click its outline on the floor to show it again.'); } else delete w.hide3; }
  w3Apply(); }, 'studio 3D');
// Walls picker: "Show hidden walls (n)" shows them, then goes back to the wall mode that was chosen
LK.on('change', '#st3walls', (e, el) => { if (el.value !== 'showall') return false; hidden3().forEach(x => delete x.hide3); el.value = ST.walls3 || 'full'; w3Apply(); toast('All walls shown again.'); }, 'studio 3D');
LK.hook('studio3d.toggle', () => setTimeout(w3Picker, 0));
LK.hook('studio.shown', () => setTimeout(w3Picker, 0));

// the selected wall (or hidden-wall outline) shows blue in the on-screen 3D; PDF pictures and exports are not tinted
let W3MAT = null;
function w3Tint(R){
  if (!R || !R.house) return;
  const id = S.screen === 'studio' && ST.sel && ST.sel.k === 'wall' ? ST.sel.id : null;
  if (!W3MAT) W3MAT = {mesh: new THREE.MeshStandardMaterial({color: 0x2F7BF5, roughness: .6, emissive: 0x1D4ED8, emissiveIntensity: .55}), line: new THREE.LineBasicMaterial({color: 0x3B82F6})};
  R.house.children.forEach(g => { const wid = g.userData.wall || g.userData.ghostWall; if (!wid) return;
    g.traverse(o => { if (!o.isMesh && !o.isLine) return;
      if (o.userData.m0){ o.material = o.userData.m0; delete o.userData.m0; }
      if (wid === id && !(o.material && o.material.transparent)){ o.userData.m0 = o.material; o.material = o.isMesh ? W3MAT.mesh : W3MAT.line; } }); });
}
LK.hook('3d.highlight', R => w3Tint(R));
