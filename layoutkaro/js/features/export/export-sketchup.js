/* LayoutKaro · Export · SketchUp
   .skp written in the browser by OpenSKP (js/vendor/openskp.min.js, MIT) — opens with File → Open.
   .dae (COLLADA 1.4.1, schema-valid) for File → Import as a fallback.
   Real size in inches; every wall, unit and loose piece is its own named group.
   Uses: three/house3d (buildHouseInto), three/viewer (offscreenView), core/util (download)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const DAE_URL = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/exporters/ColladaExporter.js';
let XSHOT = null;
function avgColor(mat){ // flat colour for a material: its texture's average × its colour, so SketchUp shows real tones
  const c = (mat.color || new THREE.Color(0xcccccc)).clone(), img = mat.map && mat.map.image;
  if (img && (img.width || img.naturalWidth)){
    try { const cv = document.createElement('canvas'); cv.width = cv.height = 8; const x = cv.getContext('2d'); x.drawImage(img, 0, 0, 8, 8);
      const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4){ r += d[i]; g += d[i+1]; b += d[i+2]; }
      const n = d.length / 4; c.multiply(new THREE.Color(r/n/255, g/n/255, b/n/255).convertSRGBToLinear()); } catch (e) {}
  }
  return c;
}
// whole house built off-screen: full walls, no ceiling, no floor labels
function houseForExport(){
  if (!XSHOT) XSHOT = offscreenView(400, 300);
  return buildHouseInto(XSHOT, {doll: false});
}

// ---- geometry for .skp: SketchUp axes (Z up), inches, faces grouped by unit and colour ----
function skpPayload(){
  const X = houseForExport(), byGroup = new Map(), names = {}; ITEMS().forEach(i => names[i.id] = i.name); LOOSE().forEach(l => names[l.id] = l.name);
  const unitOf = {}; Object.entries(X.groups || {}).forEach(([id, g]) => unitOf[g.uuid] = names[id] || 'Unit');
  const colours = new Map(), rgb = m => { if (!colours.has(m)) { const c = avgColor(m).convertLinearToSRGB(); colours.set(m, [Math.round(c.r*255), Math.round(c.g*255), Math.round(c.b*255)]); } return colours.get(m); };
  // is point e on the plane of triangle a b c (cylinders give twisted quads that SketchUp rejects)
  const flat = (a, b, c, e) => { const u = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], v = [c[0]-a[0], c[1]-a[1], c[2]-a[2]], n = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]], L = Math.hypot(...n);
    return L > 1e-9 && Math.abs(n[0]*(e[0]-a[0]) + n[1]*(e[1]-a[1]) + n[2]*(e[2]-a[2])) / L < .005; };
  const P3 = new THREE.Vector3(), sk = v => [+v.x.toFixed(3), +(-v.z).toFixed(3), +v.y.toFixed(3)];   // three (Y up) → SketchUp (Z up), inches
  X.house.children.forEach((top, ti) => {
    const wl = top.userData.wall && PLAN().walls.find(w => w.id === top.userData.wall), wn = wl ? PLAN().walls.filter(w => !w.inv).indexOf(wl) + 1 : 0;
    const gname = unitOf[top.uuid] || (top.userData.loose && (names[top.userData.loose] || 'Furniture')) || (wl ? `Wall ${wn} · ${ftin(wLen(wl))}` : top.isMesh ? 'Floor' : 'Walls and openings');
    if (!byGroup.has(gname + ti) ) byGroup.set(gname + ti, {name: gname, parts: new Map()});
    const G = byGroup.get(gname + ti);
    top.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      if (o.geometry.type === 'BoxGeometry' && o.geometry.parameters.height <= .06 && o.position.y < .5) return;   // painted tile/plank lines: just clutter in SketchUp
      const ms = Array.isArray(o.material) ? o.material : [o.material]; if (ms.some(m => m.transparent && m.map && m.depthWrite === false)) return;
      const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count, at = i => idx ? idx.getX(i) : i;
      const groupsOf = o.geometry.groups && o.geometry.groups.length ? o.geometry.groups : [{start: 0, count: n, materialIndex: 0}];
      const W = i => sk(P3.fromBufferAttribute(pos, at(i)).applyMatrix4(o.matrixWorld));
      groupsOf.forEach(gr => {
        const mat = ms[gr.materialIndex || 0] || ms[0], key = rgb(mat).join(','); if (!G.parts.has(key)) G.parts.set(key, {color: rgb(mat), polys: []});
        const polys = G.parts.get(key).polys;
        // box faces come as two triangles: join them back into one quad so SketchUp shows clean faces
        for (let t = gr.start; t + 2 < gr.start + gr.count; t += 3){
          const a = W(t), b = W(t+1), c = W(t+2);
          if (t + 5 < gr.start + gr.count){ const d = W(t+3), e = W(t+4), f = W(t+5), eq = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2];
            // three.js box/plane pattern: (a, b, d) + (b, c, d)
            if (eq(b, d) && eq(c, f) && flat(a, b, c, e)){ polys.push([...a, ...b, ...e, ...c]); t += 3; continue; } }
          polys.push([...a, ...b, ...c]);
        }
      });
    });
  });
  // one SketchUp group per unit; walls and floors merged into two groups
  const merged = new Map();
  byGroup.forEach(G => { const k = G.name === 'Walls and openings' || G.name === 'Floor' ? G.name : G.name + '#' + merged.size;
    if (!merged.has(k)) merged.set(k, {name: G.name, parts: new Map()}); const M = merged.get(k);
    G.parts.forEach((p, key) => { if (!M.parts.has(key)) M.parts.set(key, {color: p.color, polys: []}); M.parts.get(key).polys.push(...p.polys); }); });
  return {name: P().name, groups: [...merged.values()].map(g => ({name: g.name, parts: [...g.parts.values()]}))};
}
// real .skp written in the browser with OpenSKP (MIT, no SketchUp SDK): SketchUp 2013–2020 file format,
// which every newer SketchUp opens too. File → Open, no import step.
function skpBytes(data){
  const b = OpenSKP.create(), mats = new Map();
  const mat = c => { const k = c.join(','); if (!mats.has(k)) mats.set(k, b.addMaterial('LK_' + c.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase(), c)); return mats.get(k); };
  data.groups.forEach(g => g.parts.forEach(p => mat(p.color)));   // materials must exist before any geometry
  let faces = 0, skipped = 0;
  data.groups.forEach(g => b.addGroup(def => g.parts.forEach(p => { const m = mat(p.color);
    p.polys.forEach(q => { const pts = []; for (let i = 0; i < q.length; i += 3) pts.push([q[i], q[i+1], q[i+2]]);
      try { def.addFace(pts, {material: m, backMaterial: m, autoTriangulate: true}); faces++; } catch (e) { skipped++; } }); }), {name: g.name}));
  return {bytes: b.toBytes(), faces, skipped};
}
async function exportSkp(){
  if (!has3D){ toast('3D is not available in this browser.'); return; }
  toast('Making the SketchUp file…');
  await loadScript('js/vendor/openskp.min.js');
  const r = skpBytes(skpPayload());
  download(P().name.replace(/[^\w]+/g, '-') + '.skp', new Blob([r.bytes], {type: 'application/vnd.sketchup.skp'}));
  toast(`SketchUp file downloaded (${r.faces} faces). Open it in SketchUp with File → Open.`);
  if (r.skipped) console.warn('[skp] skipped', r.skipped, 'zero-area faces');
}
LK.on('click', '#exSkpReal', () => exportSkp().catch(e => { LK.fail('SketchUp export', e); toast('Could not make the .skp: ' + e.message); }), 'export');

async function exportSketchUp(){
  if (!has3D){ toast('3D is not available in this browser.'); return; }
  toast('Building the SketchUp model…');
  await loadScript(DAE_URL);
  houseForExport();
  let nn = 0; const nm = t => { const c = String(t || '').replace(/[^A-Za-z0-9_.-]+/g, '_').replace(/^_+|_+$/g, ''); nn++; return /^[A-Za-z_]/.test(c) ? c : 'part_' + nn + (c ? '_' + c : ''); };
  const src = XSHOT.house, out = new THREE.Group(); out.name = nm(P().name);
  // name the groups: units and furniture by name, the rest as Walls / Floor
  const names = {}; ITEMS().forEach(i => names[i.id] = i.name); LOOSE().forEach(l => names[l.id] = l.name);
  Object.entries(XSHOT.groups || {}).forEach(([id, g]) => g.name = (names[id] || 'Unit') + ' ' + id);
  const cache = new Map(), mat = m => { if (!cache.has(m)) cache.set(m, new THREE.MeshLambertMaterial({color: avgColor(m), name: (m.name || 'mat') + cache.size})); return cache.get(m); };
  const copy = (o, parent) => {
    if (o.isLine || o.isLineSegments || o.isSprite || o.isLight || o.isCamera) return;
    if (o.isMesh){
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      if (ms.some(m => m.transparent && m.map && m.depthWrite === false)) return;   // floor labels
      const n = new THREE.Mesh(o.geometry, Array.isArray(o.material) ? ms.map(mat) : mat(o.material));
      n.name = nm(o.name); n.position.copy(o.position); n.quaternion.copy(o.quaternion); n.scale.copy(o.scale); parent.add(n);
      o.children.forEach(c => copy(c, n)); return; }
    const g = new THREE.Group(); g.name = nm(o.name); g.position.copy(o.position); g.quaternion.copy(o.quaternion); g.scale.copy(o.scale); parent.add(g);
    o.children.forEach(c => copy(c, g));
  };
  src.children.forEach(c => copy(c, out));
  out.updateMatrixWorld(true);
  new THREE.ColladaExporter().parse(out, res => {
    // inches, so SketchUp imports the model at real size
    const dae = daeFix(res.data);
    download(P().name.replace(/[^\w]+/g, '-') + '-sketchup.dae', new Blob([dae], {type: 'model/vnd.collada+xml'}));
    modal(`<div class="mb"><h3>SketchUp model downloaded</h3>
      <ol style="margin:0;padding-left:18px;line-height:1.7;color:var(--ink2)"><li>Open SketchUp → <b>File → Import…</b></li><li>Set the file type to <b>COLLADA (*.dae)</b> and pick the downloaded file.</li><li>Click into the model; then <b>File → Save As</b> to keep it as a <b>.skp</b>.</li></ol>
      <p style="margin:0;color:var(--ink2);font-size:12.5px">Real size in inches. Every unit and piece of furniture is its own group, named as in LayoutKaro. Colours come across; wood and laminate textures can be painted in SketchUp.</p>
      <div class="row"><button class="btn gold" data-close>OK</button></div></div>`);
  }, {});
}
// make the three.js output strict COLLADA 1.4.1 (SketchUp rejects files that break the schema)
function daeFix(x){
  x = x.replace('<up_axis>', '<unit name="inch" meter="0.0254"/><up_axis>')
       .replace(/<library_images>\s*<\/library_images>/, '')
       .replace(/<bump>\s*<\/bump>/g, '');
  // inside each <mesh>, every <source> must come before <vertices>
  return x.replace(/<mesh>([\s\S]*?)<\/mesh>/g, (m, body) => {
    const srcs = body.match(/<source[\s\S]*?<\/source>/g) || [], vert = (body.match(/<vertices[\s\S]*?<\/vertices>/) || [''])[0];
    const rest = body.replace(/<source[\s\S]*?<\/source>/g, '').replace(vert, '');
    return '<mesh>' + srcs.join('') + vert + rest + '</mesh>';
  });
}
LK.on('click', '#exSkp', () => exportSketchUp().catch(e => { LK.fail('SketchUp export', e); toast('Could not make the SketchUp file: ' + e.message); }), 'export');
