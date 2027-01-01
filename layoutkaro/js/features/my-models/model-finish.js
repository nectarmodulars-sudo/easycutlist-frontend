/* LayoutKaro · My 3D models · finishes
   Paint the parts of an imported model: click a part (Shift+click = only that face) and pick
   the unit's laminate, a laminate from the catalogue, or a photo. Saved with the model (M.fin), so every
   copy in every project shows it. Also the "My 3D models" list (sidebar) to reopen finishes or remove a model.
   Uses: my-models (MODELS, modelMeshes, modelSave, prepModel, shrinkImage), three/viewer, data/catalogue
   Hooks: listens to model.finish (Studio right-click); adds a sidebar entry
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const FN = {M: null, sel: new Set(), R: null, el: null, meshes: [], done: null, lamPrev: 'MRK-4401'};

// open the editor. M = {parts, tex, fin}; done(M) is called on save
function finishModal(M, title, done, lamPrev){
  FN.M = {parts: M.parts, tex: (M.tex || []).slice(), fin: Object.assign({}, M.fin || {}), _tex: (M._tex || []).slice(), size: M.size};
  FN.sel = new Set(); FN.done = done; FN.lamPrev = lamPrev || 'MRK-4401';
  const sw = [['unit', 'Unit’s laminate', 'Follows the Laminate set on each placed unit', lam(FN.lamPrev).c], ...LAMS.map(l => [l.code, l.name, l.code, l.c])];
  modal(`<div class="mb co-m fn-m"><div class="row" style="justify-content:space-between;align-items:center"><h3>Finishes · ${esc(title)}</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <div class="fn-wrap"><div class="fn-view" id="fnView"></div>
      <div class="fn-side">
        <p class="fn-hint">Click a part to select it. <b>Shift+click</b> picks only that face. <b>Ctrl+click</b> adds to the selection.</p>
        <div class="fn-sel" id="fnSel">Nothing selected</div>
        <div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="btn sm" data-fnpick="all">Select all</button><button type="button" class="btn sm" data-fnpick="same">Same colour</button><button type="button" class="btn sm" data-fnpick="none">Clear</button></div>
        <h5>Apply</h5>
        <div class="fn-sw">${sw.map(([k, n, s, c]) => `<button type="button" data-fnset="${k}" title="${esc(s)}"><span style="background:${c}"></span><b>${esc(n)}</b></button>`).join('')}
          <label class="fn-photo"><span>📷</span><b>Photo…</b><input type="file" id="fnPhoto" accept="image/*" hidden></label>
          <button type="button" data-fnset="orig"><span class="fn-orig"></span><b>As in the file</b></button></div>
      </div></div>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" id="fnSave">Save finishes</button></div></div>`);
  $('mcard').classList.add('wide', 'fn-card');
  if (!has3D){ $('fnView').innerHTML = '<p class="fn-hint">3D is not available in this browser.</p>'; return; }
  if (!FN.el){ FN.el = document.createElement('div'); FN.el.style.cssText = 'width:100%;height:100%'; }
  $('fnView').appendChild(FN.el); if (!FN.R) FN.R = makeView(FN.el, '#1A1A1D'); FN.R.size();
  FN.el.onpointerdown = e => { FN.down = [e.clientX, e.clientY]; };
  FN.el.onpointerup = e => { if (FN.down && Math.hypot(e.clientX - FN.down[0], e.clientY - FN.down[1]) < 5) fnPick(e); };
  fnDraw(true); requestAnimationFrame(() => { FN.R.size(); fnDraw(true); });   // the modal has its final size one frame later
}
// draw at the model's own size (inches), one mesh per part so parts can be picked
function fnDraw(frame){
  const R = FN.R; if (!R) return; if (R.item) R.scene.remove(R.item);
  const M = FN.M, sz = M.size || [36, 36, 24], g = new THREE.Group();
  M._mats = {};   // fresh materials: the editor tints the selection
  FN.meshes = modelMeshes(M, {lam: FN.lamPrev}, sz[0], sz[1], sz[2], true);
  FN.meshes.forEach(m => { if (m.userData.edges){ g.add(m); return; } m.material = m.material.clone(); if (FN.sel.has(m.userData.parts[0])){ m.material.emissive = new THREE.Color(0x2F6BFF); m.material.emissiveIntensity = .5; m.material.color = m.material.color.clone().lerp(new THREE.Color(0x5B8CFF), .55); } g.add(m); });
  R.item = g; R.scene.add(g);
  if (frame){ // fit the whole model in the (narrow) view
    const rad = Math.hypot(...sz) / 2, c = R.camera, fv = c.fov * Math.PI / 360, fh = Math.atan(Math.tan(fv) * c.aspect), d = rad / Math.sin(Math.min(fv, fh)) * 1.08;
    const dir = new THREE.Vector3(.75, .5, 1.1).normalize(); R.controls.target.set(0, sz[1]/2, 0); c.position.set(dir.x*d, sz[1]/2 + dir.y*d, dir.z*d); c.near = d/100; c.far = d*10; c.updateProjectionMatrix(); R.controls.update(); }
  const n = FN.sel.size, bodies = new Set([...FN.sel].map(i => M.parts[i].b));
  $('fnSel').textContent = n ? `${bodies.size} part${bodies.size > 1 ? 's' : ''} selected (${n} face${n > 1 ? 's' : ''})` : 'Nothing selected';
}
function fnPick(e){
  const R = FN.R, r = R.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster();
  ray.setFromCamera({x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1}, R.camera);
  const hit = ray.intersectObjects(FN.meshes)[0];
  if (!e.ctrlKey && !e.metaKey) FN.sel.clear();
  if (hit){ const i = hit.object.userData.parts[0], M = FN.M, add = e.shiftKey ? [i] : M.parts.map((p, j) => j).filter(j => M.parts[j].b === M.parts[i].b);
    const on = add.every(j => FN.sel.has(j)) && (e.ctrlKey || e.metaKey); add.forEach(j => on ? FN.sel.delete(j) : FN.sel.add(j)); }
  fnDraw();
}
function fnApply(f){
  if (!FN.sel.size){ toast('Select a part first: click it in the 3D view.'); return; }
  FN.sel.forEach(i => { if (f) FN.M.fin[i] = f; else delete FN.M.fin[i]; }); FN.sel.clear(); fnDraw();
}
LK.on('click', '[data-fnpick]', (e, el) => { const M = FN.M, k = el.dataset.fnpick; if (!M) return;
  if (k === 'none') FN.sel.clear();
  else if (k === 'all') M.parts.forEach((p, i) => FN.sel.add(i));
  else { const keys = new Set([...FN.sel].map(i => finKey(M, i, {lam: FN.lamPrev}))); if (!keys.size){ toast('Select a part first, then “Same colour” adds every part that looks the same.'); return; }
    M.parts.forEach((p, i) => { if (keys.has(finKey(M, i, {lam: FN.lamPrev}))) FN.sel.add(i); }); }
  fnDraw(); }, 'finishes');
LK.on('click', '[data-fnset]', (e, el) => { const k = el.dataset.fnset; fnApply(k === 'orig' ? null : {lam: k}); }, 'finishes');
LK.on('change', '#fnPhoto', async (e, el) => {
  const f = el.files[0]; el.value = ''; if (!f) return; if (!FN.sel.size){ toast('Select a part first: click it in the 3D view.'); return; }
  const r = await shrinkImage(new Uint8Array(await f.arrayBuffer()), f.type || 'image/jpeg'); if (!r){ toast('Could not read that picture.'); return; }
  FN.M.tex.push(r.url); const P = await prepModel({parts: [], tex: [r.url]}); FN.M._tex.push(P._tex[0]);
  fnApply({img: FN.M.tex.length - 1});
}, 'finishes');
LK.on('click', '#fnSave', async () => { const M = FN.M; if (!M || !FN.done) return; $('fnSave').disabled = true;
  try { await FN.done({parts: M.parts, tex: M.tex, fin: M.fin}); closeModal(); } catch (err) { toast(err.message); $('fnSave').disabled = false; } }, 'finishes');

// ---------- from the import window (before the model is saved) ----------
LK.on('click', '#miFin', () => { if (!MI.parts) return;
  const keep = {raw: MI.raw, turn: MI.turn, files: MI.files, file: MI.file, name: $('miName').value, type: $('miType').value}, base = (MI.raw.tex || []).length;
  finishModal(Object.assign({}, MODELS.__preview, {fin: MI.fin, size: MI.size.map(v => v / 25.4)}), keep.name || 'new model', async M => {
    // back to the import window with everything as it was, plus the finishes (and any photos added)
    setTimeout(async () => { importModelModal(); Object.assign(MI, {raw: keep.raw, turn: keep.turn, files: keep.files, file: keep.file, fin: M.fin, photos: M.tex.slice(base)});
      $('miName').value = keep.name; $('miType').value = keep.type; await miPreview(); $('miSave').disabled = false; $('miFin').disabled = false; }, 0);
  });
}, 'finishes');

// ---------- a saved model ----------
async function editModelFinish(id, lamPrev){
  const m = myModels().find(x => x.id === id); let M;
  try { M = await modelLoad(id); } catch (e) { toast('This model file is missing.'); return; }
  finishModal(Object.assign({}, M, {size: [m ? m.W : 900, m ? m.H : 900, m ? m.D : 600].map(v => v / 25.4)}), m ? m.name : 'model', async N => {
    const data = {parts: N.parts, tex: N.tex, fin: N.fin};
    await modelSave(id, data);
    MODELS[id] = await prepModel(Object.assign({}, data));
    toast('Finishes saved. Every copy of ' + (m ? m.name : 'this model') + ' uses them.');
    if (R1 && R1.house) buildHouse(); LK.emit('models.loaded', id);
  }, lamPrev);
}
LK.hook('model.finish', it => { if (it && it.model) editModelFinish(it.model, it.lam); });

// ---------- "My 3D models" list ----------
function myModelsModal(){
  const L = myModels();
  modal(`<div class="mb co-m"><div class="row" style="justify-content:space-between;align-items:center"><h3>My 3D models</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    ${L.length ? `<div class="mm-list">${L.map(m => `<div class="mm-row"><div><b>${esc(m.name)}</b><small>${m.W} × ${m.H} × ${m.D} mm · ${esc((TYPES[m.type] || {}).l || m.type)}${m.file ? ' · ' + esc(m.file) : ''}</small></div>
      <span class="row" style="gap:6px"><button type="button" class="btn sm" data-mifin="${m.id}">🎨 Finishes</button><button type="button" class="btn sm" data-midel="${m.id}" aria-label="Remove ${esc(m.name)}">✕</button></span></div>`).join('')}</div>`
      : '<p class="fn-hint">No models yet.</p>'}
    <div class="row"><button type="button" class="btn gold" data-miimport>＋ Import 3D model</button></div></div>`);
}
LK.on('click', '[data-mifin]', (e, el) => editModelFinish(el.dataset.mifin), 'finishes');
SIDE_MENU.splice(SIDE_MENU.findIndex(m => m.sep === 'Create') + 1, 0, {k: 'mymodels', icon: '🪑', label: 'My 3D models', run: () => myModelsModal()});
