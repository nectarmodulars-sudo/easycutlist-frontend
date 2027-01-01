/* LayoutKaro · Studio · textures and paint bucket (SketchUp style)
   3D → "◧ Paint" (bottom tool bar) opens the texture tray: Merino and other laminates (from the catalogue), wood, stone and solids drawn in code,
   and your own photos (upload a picture of a laminate, tile or fabric). Pick one, then click in 3D:
   click = the whole unit (its laminate fronts / all of a piece of furniture), Shift+click = only that panel,
   Alt+click = pick up the texture of what you click (eyedropper).
   A catalogue laminate on a whole unit sets the unit's laminate, so the quote, PDF and cut list follow it.
   Other textures are for the look: saved on the unit as it.pall (whole) / it.pf {panel number: texture} with it.pfN.
   Own photos live in S.textures [{id, n, img}] (shrunk to 512 px).
   Uses: three/materials (LM, TM, ctex, grain, noise, rnd), three/items3d (buildItem), three/house3d (R1, buildLoose),
         studio-edit (pushUndo, afterEdit), core (toast)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const TEXLIB = [
  {id: 'tx:oak', n: 'Light oak', g: 'Wood', c: '#C9A27A', k: 'wood'}, {id: 'tx:teak', n: 'Teak', g: 'Wood', c: '#9A6234', k: 'wood'},
  {id: 'tx:walnut', n: 'Dark walnut', g: 'Wood', c: '#5A3A24', k: 'wood'}, {id: 'tx:wenge', n: 'Wenge', g: 'Wood', c: '#3B2A20', k: 'wood'},
  {id: 'tx:ash', n: 'White ash', g: 'Wood', c: '#E2D5C0', k: 'wood'},
  {id: 'tx:marble', n: 'White marble', g: 'Stone', c: '#EDEBE7', k: 'marble'}, {id: 'tx:granite', n: 'Black granite', g: 'Stone', c: '#2A2A2E', k: 'speckle'},
  {id: 'tx:concrete', n: 'Concrete', g: 'Stone', c: '#9C9A95', k: 'noise'}, {id: 'tx:terrazzo', n: 'Terrazzo', g: 'Stone', c: '#E6E1D8', k: 'terrazzo'},
  {id: 'tx:wgloss', n: 'White gloss', g: 'Solid', c: '#F6F6F4', k: 'gloss'}, {id: 'tx:bmatt', n: 'Black matt', g: 'Solid', c: '#1E1E21', k: 'matt'},
  {id: 'tx:sage', n: 'Sage matt', g: 'Solid', c: '#93A68C', k: 'matt'}, {id: 'tx:navy', n: 'Navy gloss', g: 'Solid', c: '#223555', k: 'gloss'},
  {id: 'tx:brass', n: 'Brass', g: 'Solid', c: '#B48A3E', k: 'metal'}, {id: 'tx:steel', n: 'Brushed steel', g: 'Solid', c: '#B9BEC4', k: 'metal'}];
const myTex = () => (S.textures = S.textures || []);
const PT = {on: false, cur: '21091', tab: 'Merino', mat: {}, sw: {}, down: null};
const texName = code => { const l = LAMS.find(x => x.code === code); if (l) return l.code + ' · ' + l.name; const t = TEXLIB.find(x => x.id === code); if (t) return t.n; const p = myTex().find(x => 'ph:' + x.id === code); return p ? p.n : code; };

// ---------- materials ----------
function texDraw(t, ctx, w, h){
  if (t.k === 'wood') grain(ctx, w, h, t.c);
  else if (t.k === 'marble'){ noise(ctx, w, h, t.c, 6); for (let i = 0; i < 14; i++){ ctx.strokeStyle = `rgba(120,120,125,${.08 + rnd() * .18})`; ctx.lineWidth = .6 + rnd() * 2; ctx.beginPath(); let x = rnd() * w, y = 0; ctx.moveTo(x, y); while (y < h){ x += (rnd() - .5) * 40; y += 12 + rnd() * 20; ctx.lineTo(x, y); } ctx.stroke(); } }
  else if (t.k === 'speckle'){ noise(ctx, w, h, t.c, 30); for (let i = 0; i < 900; i++){ ctx.fillStyle = `rgba(255,255,255,${rnd() * .3})`; ctx.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); } }
  else if (t.k === 'terrazzo'){ noise(ctx, w, h, t.c, 8); const cs = ['#b9a58e', '#8f8f8f', '#c9b9a6', '#6f6a64', '#d9cbb8']; for (let i = 0; i < 160; i++){ ctx.fillStyle = cs[i % cs.length]; ctx.beginPath(); ctx.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 6, 1.5 + rnd() * 4, rnd() * 3, 0, 7); ctx.fill(); } }
  else if (t.k === 'metal'){ ctx.fillStyle = t.c; ctx.fillRect(0, 0, w, h); for (let y = 0; y < h; y++){ ctx.fillStyle = `rgba(255,255,255,${rnd() * .07})`; ctx.fillRect(0, y, w, 1); } }
  else noise(ctx, w, h, t.c, t.k === 'noise' ? 26 : 4);
}
function TXM(code){
  if (!code) return null;
  if (LAMS.some(l => l.code === code)) return LM(code);
  if (PT.mat[code]) return PT.mat[code];
  const t = TEXLIB.find(x => x.id === code);
  if (t){ const tex = ctex(512, 512, (x, w, h) => texDraw(t, x, w, h));
    return PT.mat[code] = t.k === 'gloss' ? new THREE.MeshPhysicalMaterial({color: '#ffffff', map: tex, roughness: .12, clearcoat: 1, clearcoatRoughness: .08})
      : t.k === 'metal' ? new THREE.MeshStandardMaterial({color: '#ffffff', map: tex, metalness: .8, roughness: .3}) : TM(tex, {roughness: t.k === 'matt' ? .85 : .5}); }
  const p = myTex().find(x => 'ph:' + x.id === code); if (!p) return null;
  const tex = new THREE.Texture(); tex.encoding = THREE.sRGBEncoding; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
  const im = new Image(); im.onload = () => { tex.image = im; tex.needsUpdate = true; if (R1 && R1.renderer) R1.dirty = true; }; im.src = p.img;
  return PT.mat[code] = TM(tex, {roughness: .55});
}
// the meshes of one unit / piece of furniture, always in the same order (panel numbers)
const paintMeshes = g => { const out = []; g.traverse(o => { if (o.isMesh) out.push(o); }); return out; };
function paintApply(o, g, loose){
  if (!o || (!o.pall && !o.pf) || typeof THREE === 'undefined') return g;
  const M = paintMeshes(g), L = !loose && o.lam ? LM(o.lam) : null;
  if (o.pall){ const m = TXM(o.pall); if (m) M.forEach(x => { if (loose ? x.material && !x.material.transparent : x.material === L) x.material = m; }); }
  if (o.pf && o.pfN === M.length) Object.keys(o.pf).forEach(i => { const m = TXM(o.pf[i]); if (m && M[+i]) M[+i].material = m; });
  return g;
}
// every unit build (on screen, pictures, PDF) gets its paint
const _buildItemPainted = buildItem;
buildItem = function(it, opts){ return paintApply(it, _buildItemPainted(it, opts), false); };
const _buildLoosePainted = buildLoose;
buildLoose = function(l, h, box, m){ const before = h.children.length; _buildLoosePainted(l, h, box, m); const g = h.children[before]; if (g) paintApply(l, g, true); };

// ---------- the tray ----------
function swatch(code){
  if (PT.sw[code]) return PT.sw[code];
  const l = LAMS.find(x => x.code === code);
  if (l && l.wood){ const c = document.createElement('canvas'); c.width = c.height = 96; lamGrain(c.getContext('2d'), 96, 96, l); return PT.sw[code] = `url(${c.toDataURL('image/jpeg', .8)})`; }
  if (l) return PT.sw[code] = l.c;
  const t = TEXLIB.find(x => x.id === code); if (t){ const c = document.createElement('canvas'); c.width = c.height = 96; texDraw(t, c.getContext('2d'), 96, 96); return PT.sw[code] = `url(${c.toDataURL('image/jpeg', .8)})`; }
  const p = myTex().find(x => 'ph:' + x.id === code); return p ? `url(${p.img})` : '#888';
}
function trayHtml(){
  const tabs = ['Merino', 'Laminates', 'Wood', 'Stone', 'Solid', 'My photos'];
  const list = ['Merino', 'Laminates'].includes(PT.tab) ? LAMS.filter(l => (l.b === 'Merino') === (PT.tab === 'Merino')).map(l => l.code) : PT.tab === 'My photos' ? myTex().map(p => 'ph:' + p.id) : TEXLIB.filter(t => t.g === PT.tab).map(t => t.id);
  return `<div class="pt-h"><b>Textures</b><button type="button" class="btn sm" id="ptClose" aria-label="Close textures">✕</button></div>
    <div class="pt-tabs" role="tablist">${tabs.map(t => `<button type="button" role="tab" aria-selected="${t === PT.tab}" data-pttab="${t}">${t}</button>`).join('')}</div>
    <div class="pt-grid">${list.map(c => `<button type="button" class="pt-sw${c === PT.cur ? ' on' : ''}" data-ptc="${esc(c)}" aria-pressed="${c === PT.cur}" title="${esc(texName(c))}"><i style="background:${swatch(c)};background-size:cover"></i><span>${esc(texName(c).replace(/^[A-Z]{3}-\d+ · /, '').replace(/^\d+ · Merino /, ''))}</span>${/^\d+$/.test(c) ? `<small>${c}</small>` : ''}</button>`).join('')}
      ${PT.tab === 'My photos' ? `<label class="pt-sw pt-up"><i>＋</i><span>Upload photo</span><input type="file" accept="image/*" id="ptUp" hidden></label>` : ''}</div>
    <div class="pt-cur"><i style="background:${swatch(PT.cur)};background-size:cover"></i><span>${esc(texName(PT.cur))}</span></div>
    <p class="pt-tip">Click a unit: whole unit · <b>Shift</b>+click: one panel · <b>Alt</b>+click: pick up a texture. Laminates also change the quote; other textures are for the look.</p>`;
}
function trayShow(){
  let t = $('ptTray'); if (!t){ t = document.createElement('div'); t.id = 'ptTray'; t.className = 'pt-tray'; t.setAttribute('aria-label', 'Texture tray'); $('stCanvas').appendChild(t); }
  t.hidden = !PT.on; if (PT.on) t.innerHTML = trayHtml();
  const b = $('ptBtn'); if (b){ b.setAttribute('aria-pressed', String(PT.on)); }
  if (R1 && R1.renderer) R1.renderer.domElement.style.cursor = PT.on ? 'crosshair' : '';
}
function paintBtn(){
  const bar = document.querySelector('#stCanvas .st-tools'); if (!bar) return;
  let b = $('ptBtn'); if (!b){ b = document.createElement('button'); b.type = 'button'; b.id = 'ptBtn'; b.className = 'tb'; b.textContent = '◧ Paint'; b.title = 'Textures and paint bucket'; bar.appendChild(b); }
  b.hidden = !ST.is3d || ST.walk; b.disabled = false;   // studio-3d disables the 2D tools in 3D; this one is for 3D
}
LK.hook('studio3d.toggle', on => { if (!on && PT.on){ PT.on = false; trayShow(); } setTimeout(paintBtn, 0); });
LK.hook('studio3d.shown', () => setTimeout(paintBtn, 0));
LK.hook('studio.shown', () => setTimeout(paintBtn, 0));
LK.on('click', '#ptBtn', () => { PT.on = !PT.on; trayShow(); }, 'paint');
LK.on('click', '#ptClose', () => { PT.on = false; trayShow(); }, 'paint');
LK.on('click', '[data-pttab]', (e, el) => { PT.tab = el.dataset.pttab; trayShow(); }, 'paint');
LK.on('click', '[data-ptc]', (e, el) => { PT.cur = el.dataset.ptc; trayShow(); }, 'paint');
LK.on('change', '#ptUp', (e, el) => {
  const f = el.files && el.files[0]; if (!f) return; const rd = new FileReader();
  rd.onload = () => { const im = new Image(); im.onload = () => { const s = Math.min(1, 512 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const id = 'u' + Date.now().toString(36), n = f.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Photo';
    myTex().push({id, n, img: c.toDataURL('image/jpeg', .85)}); PT.cur = 'ph:' + id; LK.save(); trayShow(); toast('Photo added to your textures.'); }; im.src = rd.result; };
  rd.readAsDataURL(f);
}, 'paint');
// right-click your photo texture → remove it
document.addEventListener('contextmenu', e => { const b = e.target.closest && e.target.closest('#ptTray [data-ptc^="ph:"]'); if (!b) return; e.preventDefault();
  if (!confirm('Remove this photo from your textures? Panels painted with it go back to their laminate.')) return;
  const code = b.dataset.ptc; S.textures = myTex().filter(p => 'ph:' + p.id !== code); delete PT.mat[code]; delete PT.sw[code];
  const clean = o => { if (o.pall === code) delete o.pall; if (o.pf) Object.keys(o.pf).forEach(k => { if (o.pf[k] === code) delete o.pf[k]; }); };
  S.projects.forEach(p => Object.values(p.items || {}).forEach(L => (L || []).forEach(clean)) || Object.values(p.loose || {}).forEach(L => (L || []).forEach(clean)));
  if (PT.cur === code) PT.cur = 'MRK-4401'; LK.save(); trayShow(); if (ST.is3d && R1) buildHouse(); });

// ---------- the bucket: clicks in 3D paint instead of select ----------
function ptHit(e){
  if (!R1 || !R1.house) return null; const cv = R1.renderer.domElement, r = cv.getBoundingClientRect(), ray = new THREE.Raycaster();
  ray.setFromCamera({x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1}, R1.camera);
  for (const hit of ray.intersectObject(R1.house, true)){ if (!hit.object.isMesh) continue; let o = hit.object, g = null, k = null, id = null;
    while (o && o !== R1.house){ if (o.userData.id && ITEMS().some(i => i.id === o.userData.id)){ k = 'item'; id = o.userData.id; g = R1.groups[id]; break; }
      if (o.userData.loose){ k = 'loose'; id = o.userData.loose; g = o; while (g.parent && g.parent !== R1.house && g.parent.userData.loose === id) g = g.parent; break; }
      if (o.userData.wall || o.userData.ghostWall) return null; o = o.parent; }
    if (k && g) return {k, id, g, mesh: hit.object, obj: k === 'item' ? ITEMS().find(i => i.id === id) : LOOSE().find(l => l.id === id)}; }
  return null;
}
document.addEventListener('pointerdown', e => { if (PT.on && e.button === 0 && R1 && e.target === R1.renderer.domElement) PT.down = [e.clientX, e.clientY]; }, true);
document.addEventListener('pointerup', e => {
  if (!PT.on || !PT.down || !R1 || e.target !== R1.renderer.domElement) return; const d = PT.down; PT.down = null;
  if (Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5) return;   // that was an orbit drag
  const h = ptHit(e);   // (house3d skips its own pick while painting; the event must still reach the orbit controls) if (!h || !h.obj){ toast('Click a unit or a piece of furniture.'); return; }
  const o = h.obj, M = paintMeshes(h.g), idx = M.indexOf(h.mesh);
  if (e.altKey){ PT.cur = (o.pf && o.pfN === M.length && o.pf[idx]) || o.pall || o.lam || PT.cur; trayShow(); toast('Picked ' + texName(PT.cur) + '.'); return; }
  pushUndo();
  if (e.shiftKey && idx >= 0){ if (!o.pf || o.pfN !== M.length) o.pf = {}; o.pfN = M.length; o.pf[idx] = PT.cur; }
  else if (h.k === 'item' && LAMS.some(l => l.code === PT.cur)){ o.lam = PT.cur; delete o.pall; delete o.pf; delete o.pfN; }
  else { o.pall = PT.cur; delete o.pf; delete o.pfN; }
  afterEdit();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && PT.on && !e.target.closest('input,textarea')){ PT.on = false; trayShow(); } });
