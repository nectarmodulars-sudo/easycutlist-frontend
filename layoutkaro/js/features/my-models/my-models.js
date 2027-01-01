/* LayoutKaro · My 3D models
   Import your own furniture models (.skp in SketchUp 2013–2020 format, .obj, .dae) as priced units.
   Each model is normalised to a unit box (front = +z, floor = y 0) and stretched to the unit's W × H × D,
   so it works at any size in 2D, 3D, the quote and the PDF. Not sent to the cutting list.
   Geometry is saved on this PC (data/models/<id>.json via server.js); the list lives in S.myModels.
   Uses: data/presets, three/items3d, vendor/openskp, three.js loaders
   Hooks: item3d.build, item.cut; emits models.loaded, menus.close
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const MODELS = {};                 // id → {parts:[{c:[r,g,b], p:[...], t?, uv?}], tex:[dataURL]} once loaded (_tex: THREE textures)
const MODEL_WAIT = {};
const LOADERS = {
  obj: 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/OBJLoader.js',
  dae: 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/ColladaLoader.js'
};
const myModels = () => (S.myModels = S.myModels || []);

// ---------- storage ----------
async function modelSave(id, data){
  const r = await fetch('/api/models/' + id, {method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data)});
  if (!r.ok) throw new Error('Could not save the 3D model (25 MB at most).');
}
function modelLoad(id){
  if (MODELS[id]) return Promise.resolve(MODELS[id]);
  if (!MODEL_WAIT[id]) MODEL_WAIT[id] = fetch('/api/models/' + id).then(r => { if (!r.ok) throw new Error('missing'); return r.json(); })
    .then(prepModel).then(d => { MODELS[id] = d; return d; }).catch(e => { delete MODEL_WAIT[id]; throw e; });
  return MODEL_WAIT[id];
}

// textures: decoded once per model, before it is drawn, so off-screen shots (PDF) have them too
function prepModel(M){
  if (M.parts && M.parts.length && M.parts[0].b === undefined) M.parts = splitFaces(M.parts);   // saved before faces were split
  const urls = M.tex || [];
  return Promise.all(urls.map(url => new Promise(res => { const img = new Image();
    img.onload = () => { const t = new THREE.Texture(img); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.needsUpdate = true; res(t); };
    img.onerror = () => res(null); img.src = url; }))).then(T => { M._tex = T; M._mats = {}; return M; });
}
// a texture from the file → smaller JPEG/PNG data URL (max 512 px) + its average colour (for 2D and SketchUp export)
async function shrinkImage(bytes, mime){
  const el = bytes && bytes.width !== undefined && !(bytes instanceof Uint8Array) ? bytes : null;   // or an already loaded image
  const url = el ? null : URL.createObjectURL(new Blob([bytes], {type: mime}));
  try {
    const img = el || await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('bad image')); i.src = url; });
    const k = Math.min(1, 512 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
    const x = cv.getContext('2d'); x.drawImage(img, 0, 0, cv.width, cv.height);
    const one = document.createElement('canvas'); one.width = one.height = 1; const y = one.getContext('2d'); y.drawImage(cv, 0, 0, 1, 1); const a = y.getImageData(0, 0, 1, 1).data;
    return {url: mime === 'image/png' ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', .85), avg: [a[0], a[1], a[2]]};
  } catch (e) { return null; } finally { if (url) URL.revokeObjectURL(url); }
}

// ---------- reading files into triangles (inches, Y up) ----------
async function trisFromObject(root){
  root.updateMatrixWorld(true);
  const parts = new Map(), v = new THREE.Vector3(), imgs = new Map();
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const g = o.geometry, pos = g.attributes.position, uvA = g.attributes.uv, idx = g.index, n = idx ? idx.count : pos.count;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    const groups = g.groups && g.groups.length ? g.groups : [{start:0, count:n, materialIndex:0}];
    groups.forEach(gr => {
      const m = ms[gr.materialIndex || 0] || ms[0], img = m && m.map && m.map.image && uvA ? m.map.image : null;
      const c = m && m.color ? m.color.clone() : new THREE.Color(0xcccccc);
      if (img && !imgs.has(img)) imgs.set(img, imgs.size);
      const key = img ? 't' + imgs.get(img) : [Math.round(c.r*255), Math.round(c.g*255), Math.round(c.b*255)].join(',');
      if (!parts.has(key)) parts.set(key, img ? {c: [200, 200, 200], p: [], img, uv: []} : {c: key.split(',').map(Number), p: []});
      const B = parts.get(key), P = B.p;
      for (let k = gr.start; k < gr.start + gr.count; k++){ const i = idx ? idx.getX(k) : k; v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z);
        if (B.uv) B.uv.push(uvA.getX(i), 1 - uvA.getY(i)); }   // stored the glTF way (v down), like .skp
    });
  });
  // texture images → shrunk data URLs (+ average colour)
  const tex = [], at = new Map();
  for (const [img, i] of imgs){ const r = await shrinkImage(img); if (r){ at.set(i, tex.length); tex.push(r.url); } at.set('c' + i, r); }
  // SketchUp writes every face twice (front + back side). The back sides come in SketchUp's default
  // blue-grey on the same plane as the front, which shows as stripes: drop them, the model is drawn double-sided anyway.
  const back = c => Math.abs(c[0]-163) + Math.abs(c[1]-181) + Math.abs(c[2]-193) < 24;
  if ([...parts.values()].some(pt => !pt.img && !back(pt.c))) for (const [k, pt] of parts) if (!pt.img && back(pt.c)) parts.delete(k);
  const out = [...parts.values()].map(pt => { if (!pt.img) return pt; const i = imgs.get(pt.img), r = at.get('c' + i);
    return r ? {c: r.avg, p: pt.p, t: at.get(i), uv: pt.uv} : {c: pt.c, p: pt.p}; });
  out.tex = tex; return out;
}
// .kmz / .zip (SketchUp: File → Export → 3D model → .kmz) or a .dae picked together with its texture images
async function daeBundle(files){
  const map = new Map(); let dae = null, daeName = '';
  const add = (name, blob) => { const b = name.split(/[\\/]/).pop().toLowerCase(); if (/\.dae$/.test(b) && !dae){ dae = blob; daeName = name; } else map.set(b, URL.createObjectURL(blob)); };
  for (const f of files){
    const ext = f.name.split('.').pop().toLowerCase();
    if (ext === 'kmz' || ext === 'zip'){ await loadScript('js/vendor/fflate.min.js');
      const z = fflate.unzipSync(new Uint8Array(await f.arrayBuffer()));
      Object.keys(z).forEach(n => { if (!n.endsWith('/')) add(n, new Blob([z[n]], {type: /\.png$/i.test(n) ? 'image/png' : /\.jpe?g$/i.test(n) ? 'image/jpeg' : 'application/octet-stream'})); });
    } else add(f.name, f);
  }
  if (!dae) throw new Error('No .dae model found. In SketchUp use File → Export → 3D model → .kmz (or .dae).');
  return {dae, map, name: daeName};
}
async function readModelFile(files, unit, upZ){
  files = files.length !== undefined ? [...files] : [files];
  const file = files.find(f => /\.(skp|obj|dae|kmz|zip)$/i.test(f.name)) || files[0];
  const ext = file.name.split('.').pop().toLowerCase();
  let parts, scale = 1;   // scale → inches
  if (ext === 'skp'){
    await loadScript('js/vendor/openskp.min.js');
    let sc;
    try { sc = OpenSKP.buildScene(await file.arrayBuffer()); }
    catch (e) { throw new Error('Could not read this .skp. Files from SketchUp 2021 or newer: open in SketchUp and Save As → SketchUp 2020, then try again. (' + e.message + ')'); }
    const mats = sc.gltfMaterials || [], byC = new Map(), tex = [], texAt = new Map();
    const shr = await Promise.all((sc.textures || []).map(t => shrinkImage(t.data, t.mimeType)));
    sc.glbPrimitives.forEach(pr => {
      const pb = (mats[pr.materialIndex] || {}).pbrMetallicRoughness || {}, f = pb.baseColorFactor || [.8, .8, .8, 1];
      const ti = pb.baseColorTexture && shr[pb.baseColorTexture.index] ? pb.baseColorTexture.index : -1;
      if (ti >= 0 && !texAt.has(ti)){ texAt.set(ti, tex.length); tex.push(shr[ti].url); }
      const c = ti >= 0 ? shr[ti].avg : [f[0], f[1], f[2]].map(v => Math.round(v*255)), key = ti >= 0 ? 't' + ti : c.join(',');
      if (!byC.has(key)) byC.set(key, ti >= 0 ? {c, p: [], t: texAt.get(ti), uv: []} : {c, p: []});
      const B = byC.get(key), P = B.p;
      for (const i of pr.indices){ P.push(pr.positions[i*3], pr.positions[i*3+1], pr.positions[i*3+2]); if (B.uv) B.uv.push(pr.uvs[i*2], pr.uvs[i*2+1]); }
    });
    parts = [...byC.values()]; parts.tex = tex; scale = 39.3701;   // openskp gives metres, Y up
  } else if (ext === 'dae' || ext === 'kmz' || ext === 'zip'){
    await loadScript(LOADERS.dae);
    const B = await daeBundle(files), mgr = new THREE.LoadingManager();
    let pending = 0; const done = new Promise(res => { mgr.onLoad = res; mgr.onStart = () => { pending++; }; });
    mgr.setURLModifier(u => { const b = decodeURIComponent(u).split(/[\\/]/).pop().toLowerCase(); return B.map.get(b) || u; });
    const c = new THREE.ColladaLoader(mgr).parse(await B.dae.text(), '');
    if (pending) await Promise.race([done, new Promise(r => setTimeout(r, 8000))]);   // wait for the texture images
    parts = await trisFromObject(c.scene); scale = 39.3701;   // ColladaLoader applies the file's unit → metres
    B.map.forEach(u => URL.revokeObjectURL(u));
  } else if (ext === 'obj'){
    await loadScript(LOADERS.obj);
    parts = await trisFromObject(new THREE.OBJLoader().parse(await file.text()));
    scale = {mm: 1/25.4, cm: 1/2.54, m: 39.3701, in: 1}[unit] || 1;
  } else throw new Error('Use a .skp, .obj or .dae file.');
  if (!parts.length || !parts.some(p => p.p.length)) throw new Error(ext === 'skp' ? 'No 3D faces could be read from this .skp (some SketchUp files are not supported yet). In SketchUp use File → Export → 3D model → .kmz, and import that file instead.' : 'No 3D faces found in this file.');
  parts = Object.assign(splitFaces(parts), {tex: parts.tex || []});
  // to inches; Z-up files turn to Y-up
  parts.forEach(pt => { const a = pt.p; for (let k = 0; k < a.length; k += 3){ let x = a[k]*scale, y = a[k+1]*scale, z = a[k+2]*scale; if (upZ){ const t = y; y = z; z = -t; } a[k] = x; a[k+1] = y; a[k+2] = z; } });
  return parts;
}
// unit box: x, z in −0.5…0.5, y in 0…1; turn = quarter turns about the vertical, so the right side faces the room
function normalise(parts, turn){
  const rot = (x, z) => { for (let i = 0; i < (turn % 4 + 4) % 4; i++){ const t = x; x = -z; z = t; } return [x, z]; };
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  parts.forEach(pt => { const a = pt.p; for (let k = 0; k < a.length; k += 3){ const [x, z] = rot(a[k], a[k+2]), y = a[k+1]; lo = [Math.min(lo[0], x), Math.min(lo[1], y), Math.min(lo[2], z)]; hi = [Math.max(hi[0], x), Math.max(hi[1], y), Math.max(hi[2], z)]; } });
  const sz = [hi[0]-lo[0] || 1, hi[1]-lo[1] || 1, hi[2]-lo[2] || 1], r4 = v => Math.round(v * 1e4) / 1e4;
  const out = parts.map(pt => { const a = pt.p, p = new Array(a.length);
    for (let k = 0; k < a.length; k += 3){ const [x, z] = rot(a[k], a[k+2]); p[k] = r4((x - lo[0]) / sz[0] - .5); p[k+1] = r4((a[k+1] - lo[1]) / sz[1]); p[k+2] = r4((z - lo[2]) / sz[2] - .5); }
    const q = pt.uv ? {c: pt.c, p, t: pt.t, uv: pt.uv.map(r4)} : {c: pt.c, p}; if (pt.b !== undefined) q.b = pt.b; return q; });
  return {parts: out, tex: parts.tex || [], size: sz.map(v => Math.round(v * 25.4))};   // natural size in mm: W, H, D
}

// ---------- parts: faces and bodies ----------
// Splits each colour / texture into faces (touching triangles that bend less than 25°: a flat panel side,
// or a whole curved surface) and tags each face with its body (everything joined by a shared corner:
// one board, one handle). Finishes are set per face; a click picks the whole body.
function splitFaces(parts){
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  parts.forEach(pt => { const a = pt.p; for (let k = 0; k < a.length; k += 3) for (let j = 0; j < 3; j++){ lo[j] = Math.min(lo[j], a[k+j]); hi[j] = Math.max(hi[j], a[k+j]); } });
  const q = Math.max(1e-9, Math.hypot(hi[0]-lo[0], hi[1]-lo[1], hi[2]-lo[2]) * 2e-5), key = (a, k) => Math.round(a[k]/q) + ',' + Math.round(a[k+1]/q) + ',' + Math.round(a[k+2]/q);
  const T = [];
  parts.forEach((pt, pi) => { const a = pt.p; for (let i = 0; i + 8 < a.length; i += 9){
    const e1 = [a[i+3]-a[i], a[i+4]-a[i+1], a[i+5]-a[i+2]], e2 = [a[i+6]-a[i], a[i+7]-a[i+1], a[i+8]-a[i+2]];
    const n = [e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]], L = Math.hypot(...n);
    T.push({pi, i, k: [key(a, i), key(a, i+3), key(a, i+6)], n: L ? n.map(v => v/L) : null}); } });
  const uf = n => { const P = Array.from({length: n}, (_, i) => i), f = x => { while (P[x] !== x) x = P[x] = P[P[x]]; return x; }; return {f, u: (a, b) => { a = f(a); b = f(b); if (a !== b) P[b] = a; }}; };
  const body = uf(T.length), face = uf(T.length), byV = new Map(), byE = new Map();
  T.forEach((t, ti) => { t.k.forEach(k => { const o = byV.get(k); if (o === undefined) byV.set(k, ti); else body.u(o, ti); });
    for (let j = 0; j < 3; j++){ const a = t.k[j], b = t.k[(j+1)%3], ek = a < b ? a + '|' + b : b + '|' + a; (byE.get(ek) || byE.set(ek, []).get(ek)).push(ti); } });
  byE.forEach(l => { for (let x = 0; x < l.length; x++) for (let y = x+1; y < l.length; y++){ const A = T[l[x]], B = T[l[y]];
    if (A.pi !== B.pi) continue; if (!A.n || !B.n || A.n[0]*B.n[0] + A.n[1]*B.n[1] + A.n[2]*B.n[2] > .906) face.u(l[x], l[y]); } });
  const out = [], at = new Map(), bodies = new Map();
  T.forEach((t, ti) => { const r = face.f(ti); let o = at.get(r);
    if (!o){ const src = parts[t.pi], br = body.f(ti); if (!bodies.has(br)) bodies.set(br, bodies.size);
      o = src.uv ? {c: src.c, p: [], t: src.t, uv: [], b: bodies.get(br)} : {c: src.c, p: [], b: bodies.get(br)}; at.set(r, o); out.push(o); }
    const a = parts[t.pi].p; for (let k = 0; k < 9; k++) o.p.push(a[t.i+k]);
    if (o.uv){ const u = parts[t.pi].uv, j = t.i/3*2; for (let k = 0; k < 6; k++) o.uv.push(u[j+k]); } });
  return out;
}

// ---------- finishes ----------
// M.fin[i] for part i: {lam:'unit'} follows the unit's laminate, {lam:'<code>'} a laminate from the catalogue,
// {img:n} a photo (M.tex[n]); none = the colour / texture from the file.
function finKey(M, i, it){
  const f = M.fin && M.fin[i], pt = M.parts[i];
  if (f && f.lam) return 'L:' + (f.lam === 'unit' ? (it && it.lam) || 'MRK-4401' : f.lam);
  if (f && f.img !== undefined && M._tex && M._tex[f.img]) return 'P:' + f.img;
  return pt.uv && M._tex && M._tex[pt.t] ? 't' + pt.t : 'c' + pt.c.join(',');
}
function finMat(M, k){
  const mats = M._mats || (M._mats = {});
  if (k[0] === 'L'){ const mk = k + (typeof real !== 'undefined' && real ? ':r' : ':b');   // laminate look from materials.js, both sides
    return mats[mk] || (mats[mk] = Object.assign(LM(k.slice(2)).clone(), {side: THREE.DoubleSide})); }
  if (mats[k]) return mats[k];
  if (k[0] === 'P'){ const t = M._tex[+k.slice(2)].clone(); t.needsUpdate = true; t.flipY = true; return mats[k] = new THREE.MeshStandardMaterial({map: t, roughness: .6, side: THREE.DoubleSide}); }
  if (k[0] === 't') return mats[k] = new THREE.MeshStandardMaterial({map: M._tex[+k.slice(1)], roughness: .75, side: THREE.DoubleSide});
  return mats[k] = new THREE.MeshStandardMaterial({color: new THREE.Color(`rgb(${k.slice(1)})`).convertSRGBToLinear(), roughness: .75, side: THREE.DoubleSide});
}
// real-size texture coordinates for laminates and photos: each triangle is projected on its main axis, 1 tile = 24"
function boxUV(a, out){
  for (let i = 0; i + 8 < a.length; i += 9){
    const e1 = [a[i+3]-a[i], a[i+4]-a[i+1], a[i+5]-a[i+2]], e2 = [a[i+6]-a[i], a[i+7]-a[i+1], a[i+8]-a[i+2]];
    const n = [Math.abs(e1[1]*e2[2]-e1[2]*e2[1]), Math.abs(e1[2]*e2[0]-e1[0]*e2[2]), Math.abs(e1[0]*e2[1]-e1[1]*e2[0])];
    const [u, v] = n[0] >= n[1] && n[0] >= n[2] ? [2, 1] : n[1] >= n[2] ? [0, 2] : [0, 1];
    for (let k = 0; k < 9; k += 3) out.push(a[i+k+u] / 24, a[i+k+v] / 24);
  }
}
let EDGE_MAT_;
const edgeMat = () => EDGE_MAT_ || (EDGE_MAT_ = new THREE.LineBasicMaterial({color: 0x1B1B1D, transparent: true, opacity: .7}));
// one mesh per material; `each` = one mesh per part (the finishes editor picks parts)
function modelMeshes(M, it, W, H, D, each){
  const groups = new Map(), out = [];
  M.parts.forEach((pt, i) => { const k = finKey(M, i, it), gk = each ? i : k; if (!groups.has(gk)) groups.set(gk, {k, idx: []}); groups.get(gk).idx.push(i); });
  groups.forEach(({k, idx}) => {
    const pos = [], uv = [], box = k[0] === 'L' || k[0] === 'P';
    idx.forEach(i => { const pt = M.parts[i], a = new Array(pt.p.length);
      for (let j = 0; j < a.length; j += 3){ a[j] = pt.p[j]*W; a[j+1] = pt.p[j+1]*H; a[j+2] = pt.p[j+2]*D; }
      for (const v of a) pos.push(v);
      if (box) boxUV(a, uv); else if (k[0] === 't') for (const v of pt.uv) uv.push(v); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    if (uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const mesh = new THREE.Mesh(geo, finMat(M, k)); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.parts = idx; out.push(mesh);
    // SketchUp-style outlines: panel borders and folds (>20°), not the triangle lines across flat faces
    { const ed = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), edgeMat()); ed.userData.edges = true; ed.raycast = () => {}; out.push(ed); }
  });
  return out;
}

// ---------- 3D: stretch the model to the unit's size ----------
function buildModelItem(it){
  const g = new THREE.Group(), W = inch(it.W), H = inch(it.H), D = inch(it.D), M = MODELS[it.model];
  if (!M){ // not loaded yet: a plain box now, the real model as soon as it arrives
    const b = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), new THREE.MeshStandardMaterial({color: 0xD8D2C8, roughness: .8})); b.position.y = H/2; g.add(b);
    modelLoad(it.model).then(() => LK.emit('models.loaded', it.model)).catch(() => {});
    return g;
  }
  modelMeshes(M, it, W, H, D).forEach(m => g.add(m));
  return g;
}
LK.hook('item3d.build', (g, it) => g || (it && it.model ? buildModelItem(it) : null));
LK.hook('item.cut', (ok, it) => ok && !(it && it.model));   // own models are bought-in, not cut

// ---------- presets in every unit list ----------
function syncModelPresets(){
  const list = myModels().map(m => ({name: m.name, type: m.type, W: m.W, H: m.H, D: m.D, model: m.id, sh: 0, dr: 0, shelves: 0, fin: 'lam', lam: m.lam || 'MRK-4401'}));
  const at = UNIT_PRESETS.findIndex(g => g[0] === 'My 3D models');
  if (at >= 0) UNIT_PRESETS.splice(at, 1);
  if (list.length) UNIT_PRESETS.unshift(['My 3D models', list]);
}
syncModelPresets();
myModels().forEach(m => modelLoad(m.id).catch(() => {}));

// ---------- import dialog ----------
const MI = {parts: null, file: null, turn: 0, R: null};
function importModelModal(){
  MI.parts = null; MI.file = null; MI.turn = 0; MI.fin = {}; MI.photos = [];
  modal(`<div class="mb co-m"><div class="row" style="justify-content:space-between;align-items:center"><h3>Import a 3D model</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <p style="margin:0;color:var(--ink2);font-size:13px">.skp (SketchUp 2013–2020 format), .kmz (SketchUp: File → Export → 3D model, keeps textures), .dae or .obj. It becomes a priced unit you can place in any room and stretch to any size.</p>
    <label class="btn sm" style="align-self:flex-start">Choose file…<input type="file" id="miFile" accept=".skp,.kmz,.zip,.dae,.obj,.png,.jpg,.jpeg" multiple hidden></label>
    <div class="mi-prev" id="miPrev"><span>No model yet</span></div>
    <div class="co-g">
      <label class="co-f">Name<input class="t" id="miName" placeholder="e.g. Nectar sofa 3-seater"></label>
      <label class="co-f">Priced as<select class="t" id="miType">${Object.keys(TYPES).map(k => `<option value="${k}">${TYPES[k].l} · ₹${TYPES[k].rate}/sq ft ${TYPES[k].basis}</option>`).join('')}</select></label>
      <label class="co-f">OBJ units<select class="t" id="miUnit"><option value="mm">mm</option><option value="cm">cm</option><option value="m">m</option><option value="in">inch</option></select></label>
      <label class="co-f">Up axis<select class="t" id="miUp"><option value="auto">Auto</option><option value="y">Y up</option><option value="z">Z up</option></select></label>
    </div>
    <div class="row" style="justify-content:space-between;align-items:center"><span id="miSize" style="color:var(--ink2);font-size:13px"></span><span class="row" style="gap:8px"><button type="button" class="btn sm" id="miFin" disabled>🎨 Finishes…</button><button type="button" class="btn sm" id="miTurn">⟳ Turn front</button></span></div>
    <p style="margin:0;color:var(--ink2);font-size:12px">The gold edge marks the front (the side facing the room). Turn until the doors or seat face it.</p>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" id="miSave" disabled>Add to my models</button></div></div>`);
  $('mcard').classList.add('wide');
}
async function miRead(){
  const f = MI.file; if (!f) return;
  $('miPrev').innerHTML = '<span>Reading ' + esc(f.name) + '…</span>';
  try {
    const ext = f.name.split('.').pop().toLowerCase(), up = $('miUp').value;
    MI.raw = await readModelFile(MI.files || [f], $('miUnit').value, up === 'z');
    if (!$('miName').value) $('miName').value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    MI.fin = {}; MI.photos = []; await miPreview(); $('miSave').disabled = false; $('miFin').disabled = false;
  } catch (e) { $('miPrev').innerHTML = '<span style="color:#FF6B8A">' + esc(e.message) + '</span>'; $('miSave').disabled = true; }
}
async function miPreview(){
  const N = normalise(MI.raw, MI.turn); MI.parts = N.parts; MI.tex = N.tex.concat(MI.photos || []); MI.size = N.size;
  $('miSize').textContent = `Size in the file: W ${N.size[0]} × H ${N.size[1]} × D ${N.size[2]} mm`;
  const box = $('miPrev'); box.innerHTML = '';
  if (!has3D) return;
  if (!MI.el){ MI.el = document.createElement('div'); MI.el.style.cssText = 'width:100%;height:100%'; }
  box.appendChild(MI.el); if (!MI.R) MI.R = makeView(MI.el, '#1A1A1D'); MI.R.size();
  const R = MI.R; if (R.item) R.scene.remove(R.item);
  MODELS.__preview = await prepModel({parts: N.parts, tex: MI.tex, fin: MI.fin});
  const g = buildModelItem({model: '__preview', W: N.size[0], H: N.size[1], D: N.size[2]}), W = N.size[0]/25.4, D = N.size[2]/25.4, H = N.size[1]/25.4;
  const edge = new THREE.Mesh(new THREE.BoxGeometry(W, .6, .6), new THREE.MeshBasicMaterial({color: 0xECB22E})); edge.position.set(0, .3, D/2 + .4); g.add(edge);
  R.item = g; R.scene.add(g);
  const s = Math.max(W, H, D); R.controls.target.set(0, H/2, 0); R.camera.position.set(s*.9, H/2 + s*.5, s*1.5); R.controls.update();
}
LK.on('change', '#miFile', (e, el) => { MI.files = [...el.files]; MI.file = MI.files.find(f => /\.(skp|obj|dae|kmz|zip)$/i.test(f.name)) || el.files[0]; MI.turn = 0; miRead(); }, 'my models');
LK.on('change', '#miUnit, #miUp', () => miRead(), 'my models');
LK.on('click', '#miTurn', () => { if (!MI.raw) return; MI.turn = (MI.turn + 1) % 4; miPreview(); }, 'my models');
LK.on('click', '#miSave', async () => {
  if (!MI.parts) return; const name = $('miName').value.trim() || 'My model', id = 'm' + Date.now().toString(36);
  $('miSave').disabled = true; $('miSave').textContent = 'Saving…';
  try {
    const data = {parts: MI.parts, tex: MI.tex || [], fin: MI.fin || {}};
    await modelSave(id, data);
    MODELS[id] = await prepModel(Object.assign({}, data));
    myModels().push({id, name, type: $('miType').value, W: MI.size[0], H: MI.size[1], D: MI.size[2], file: MI.file.name});
    LK.save(); syncModelPresets(); closeModal(); toast(name + ' added. Find it under Units → My 3D models.');
  } catch (e) { toast(e.message); $('miSave').disabled = false; $('miSave').textContent = 'Add to my models'; }
}, 'my models');
LK.on('click', '[data-miimport]', () => { LK.emit('menus.close'); importModelModal(); }, 'my models');
LK.on('click', '[data-midel]', (e, el) => { const id = el.dataset.midel, m = myModels().find(x => x.id === id); if (!m) return;
  S.myModels = myModels().filter(x => x.id !== id); LK.save(); syncModelPresets(); toast(m.name + ' removed from my models. Units already placed keep it.'); el.closest('.mm-row') && el.closest('.mm-row').remove(); }, 'my models');

// once a model arrives, redraw the on-screen 3D that showed a placeholder box
LK.hook('models.loaded', () => { if (R1 && R1.house) buildHouse(); });
