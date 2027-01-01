/* LayoutKaro · Studio · cameras and photos
   Camera tool in the 2D plan: click to place a view cone, drag its tip to move, the gold dot to aim, the white
   dots to widen or narrow the view. The side bar sets height, tilt and view angle, shows a live preview and
   takes photos. Photos are listed in the side bar and open in a viewer (download, retake, go to camera).
   Data: P().cams [{id,n,x,y,a (deg, plan direction),fov (deg, across),h (in),tilt (deg)}]
         P().shots [{id,n,cam,t,v:{camera copy},th (small jpeg)}]; full photos are files on this PC (/api/shots/<id>).
   Uses: studio-core/edit/render/panel/screen (hooks studio.svg, studio.panel, studio.tool), three/viewer (offscreenView),
         three/house3d (buildHouseInto)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const CAMS = () => (P().cams = P().cams || []), SHOTS = () => (P().shots = P().shots || []);
const camById = id => CAMS().find(c => c.id === id);
const CM = {drag: null, view: null, prevT: 0, prevPend: false, big: null, small: null, cur: null};
const camRoom = c => { const r = PLAN().rooms.find(r => c.x >= r.r[0] && c.x <= r.r[0] + r.r[2] && c.y >= r.r[1] && c.y <= r.r[1] + r.r[3]); return r ? r.name : ''; };
const rad = d => d * Math.PI / 180;

// ---------- 2D: cones on the plan ----------
LK.hook('studio.svg', (o, T, k) => {
  if (T && T.export) return o; const sel = ST.sel || {};
  CAMS().forEach(c => { const on = sel.k === 'cam' && sel.id === c.id, R = (on ? 78 : 46) / k, a = rad(c.a), h = rad(c.fov) / 2;
    const P1 = [c.x + R*Math.cos(a-h), c.y + R*Math.sin(a-h)], P2 = [c.x + R*Math.cos(a+h), c.y + R*Math.sin(a+h)], ctl = R / Math.cos(h);
    const Q = [c.x + ctl*Math.cos(a), c.y + ctl*Math.sin(a)], col = on ? '#ECB22E' : '#8F8FA0', lw = 1.6/k;
    o += `<g class="st-cam">`
      + `<path d="M${c.x} ${c.y} L${P1[0]} ${P1[1]} Q${Q[0]} ${Q[1]} ${P2[0]} ${P2[1]} Z" fill="${col}" fill-opacity="${on?.28:.22}" stroke="${col}" stroke-width="${lw}" data-k="cam" data-id="${c.id}" style="cursor:move"/>`;
    if (on){ const A = [c.x + R*Math.cos(a), c.y + R*Math.sin(a)];
      o += `<line x1="${c.x}" y1="${c.y}" x2="${A[0]}" y2="${A[1]}" stroke="${col}" stroke-width="${lw}" stroke-dasharray="${4/k} ${4/k}" pointer-events="none"/>`
        + `<circle cx="${P1[0]}" cy="${P1[1]}" r="${5/k}" fill="#fff" stroke="${col}" stroke-width="${2/k}" data-k="camh" data-id="fov:${c.id}" style="cursor:ew-resize"/>`
        + `<circle cx="${P2[0]}" cy="${P2[1]}" r="${5/k}" fill="#fff" stroke="${col}" stroke-width="${2/k}" data-k="camh" data-id="fov:${c.id}" style="cursor:ew-resize"/>`
        + `<circle cx="${A[0]}" cy="${A[1]}" r="${7/k}" fill="${col}" stroke="#17171A" stroke-width="${2/k}" data-k="camh" data-id="aim:${c.id}" style="cursor:grab"/>`
        + `<g pointer-events="none"><rect x="${c.x + 12/k}" y="${c.y + 8/k}" width="${(c.n.length*6.2 + 92)/k}" height="${18/k}" rx="${5/k}" fill="#17171A" stroke="${col}" stroke-width="${1/k}"/>`
        + `<text x="${c.x + 18/k}" y="${c.y + 21/k}" font-size="${11/k}" fill="${col}" text-anchor="start" font-weight="600">${esc(c.n)} · ${ftin(c.h)} · ${Math.round(c.fov)}°</text></g>`; }
    o += `<circle cx="${c.x}" cy="${c.y}" r="${(on?8:5)/k}" fill="#17171A" stroke="${col}" stroke-width="${(on?3:2)/k}" data-k="camh" data-id="pos:${c.id}" style="cursor:move"/>`;
    if (!on) o += `<text x="${c.x}" y="${c.y + 16/k}" font-size="${10/k}" fill="#8F8FA0" text-anchor="middle" pointer-events="none">${esc(c.n)}</text>`;
    o += `</g>`; });
  return o;
});

// default direction: towards the middle of the room the camera stands in
function camAim(x, y){ const r = PLAN().rooms.find(r => x >= r.r[0] && x <= r.r[0] + r.r[2] && y >= r.r[1] && y <= r.r[1] + r.r[3]);
  if (!r) return 0; const cx = r.r[0] + r.r[2]/2, cy = r.r[1] + r.r[3]/2; return Math.hypot(cx-x, cy-y) < 6 ? 0 : Math.atan2(cy-y, cx-x) * 180 / Math.PI; }
function newCam(x, y){
  const n = CAMS().reduce((m, c) => Math.max(m, +(/(\d+)$/.exec(c.n) || [0,0])[1]), 0) + 1;
  const c = {id: uid('cam'), n: 'Camera ' + n, x, y, a: camAim(x, y), fov: 60, h: 60, tilt: -5}; CAMS().push(c); return c;
}

// pointer: runs before the Studio's own handler, only for cameras and the Camera tool
document.addEventListener('pointerdown', e => {
  if (S.screen !== 'studio' || ST.is3d || e.button !== 0 || !e.target.closest || !e.target.closest('#stSvg')) return;
  const el = e.target.closest('[data-k="cam"],[data-k="camh"]');
  if (!el && ST.tool !== 'cam') return;
  if (!el && (ST.space)) return;
  e.stopImmediatePropagation(); e.preventDefault();
  const p = stPt(e);
  let c, mode;
  if (el){ const [m, id] = el.dataset.k === 'cam' ? ['pos', el.dataset.id] : el.dataset.id.split(':'); c = camById(id); mode = m; }
  else { c = newCam(p[0], p[1]); mode = 'aim0'; }
  if (!c) return;
  ST.sel = {k: 'cam', id: c.id}; CM.drag = {c, mode, p0: p, x0: c.x, y0: c.y, moved: false};
  renderCanvas(); renderStPanel();
}, true);
window.addEventListener('pointermove', e => {
  const d = CM.drag; if (!d) return; const p = stPt(e), c = d.c;
  if (Math.hypot(p[0]-d.p0[0], p[1]-d.p0[1]) > 2) d.moved = true; if (!d.moved) return;
  if (d.mode === 'pos'){ c.x = d.x0 + p[0] - d.p0[0]; c.y = d.y0 + p[1] - d.p0[1]; }
  else if (d.mode === 'aim' || d.mode === 'aim0'){ c.a = Math.atan2(p[1]-c.y, p[0]-c.x) * 180 / Math.PI; }
  else if (d.mode === 'fov'){ const dirA = rad(c.a), ang = Math.atan2(p[1]-c.y, p[0]-c.x); let df = Math.abs(Math.atan2(Math.sin(ang-dirA), Math.cos(ang-dirA))); c.fov = Math.max(25, Math.min(120, Math.round(df * 360 / Math.PI))); }
  renderCanvas(); camPanelVals(); camPreview();
});
window.addEventListener('pointerup', () => { const d = CM.drag; if (!d) return; CM.drag = null;
  if (d.mode === 'aim0') setTool('select');
  LK.save(); renderCanvas(); renderStPanel(); });
// Delete removes the selected camera (its photos stay)
document.addEventListener('keydown', e => {
  if (S.screen !== 'studio' || !ST.sel || ST.sel.k !== 'cam' || e.target.matches('input,select,textarea')) return;
  if (e.key === 'Delete' || e.key === 'Backspace'){ e.preventDefault(); e.stopImmediatePropagation(); camDelete(ST.sel.id); }
}, true);
function camDelete(id){ P().cams = CAMS().filter(c => c.id !== id); ST.sel = null; LK.save(); renderCanvas(); renderStPanel(); toast('Camera removed. Its photos are kept.'); }

LK.hook('studio.tool', t => {
  if (t !== 'cam') return;
  const s = stSvg(); if (s) s.style.cursor = 'crosshair';
  if (!ST.place){ $('stHint').hidden = false; $('stHint').textContent = 'Click on the plan to place a camera (drag to aim) · drag the tip to move · gold dot to aim · white dots to widen · Esc to finish'; }
});

// ---------- 3D render from a camera ----------
function camRender(c, w, h, small){
  const key = small ? 'small' : 'big';
  if (!CM[key] || CM[key].W !== w){ CM[key] = offscreenView(w, h, '#E9E4DC'); CM[key].W = w; }
  const R = buildHouseInto(CM[key], {doll: false, walking: true, view: 'walk'}), cam = R.camera;
  const asp = w / h, vf = 2 * Math.atan(Math.tan(rad(c.fov) / 2) / asp) * 180 / Math.PI;
  cam.fov = vf; cam.aspect = asp; cam.near = 1; cam.updateProjectionMatrix();
  const a = rad(c.a), t = rad(c.tilt);
  cam.position.set(c.x, c.h, c.y); cam.lookAt(c.x + Math.cos(a)*Math.cos(t), c.h + Math.sin(t), c.y + Math.sin(a)*Math.cos(t));
  R.renderer.render(R.scene, cam);
  return R.renderer.domElement;
}
function camPreview(){
  if (CM.prevPend) return; CM.prevPend = true;
  setTimeout(() => { CM.prevPend = false; const c = ST.sel && ST.sel.k === 'cam' && camById(ST.sel.id), img = $('camPrev');
    if (!c || !img || !has3D) return; try { img.src = camRender(c, 600, 338, true).toDataURL('image/jpeg', .8); } catch (e) { console.warn('[camera preview]', e); } }, 140);
}
const thumbOf = (cv, w) => { const t = document.createElement('canvas'); t.width = w; t.height = Math.round(w * cv.height / cv.width); t.getContext('2d').drawImage(cv, 0, 0, t.width, t.height); return t.toDataURL('image/jpeg', .78); };
async function camShoot(c, replace){
  if (!has3D) return toast('3D is not available in this browser.');
  const cv = camRender(c, 1600, 900), full = cv.toDataURL('image/jpeg', .9), th = thumbOf(cv, 320);
  const sh = replace || {id: uid('ph'), n: (camRoom(c) || 'View') + ' · ' + c.n, cam: c.id};
  Object.assign(sh, {t: Date.now(), v: {x: c.x, y: c.y, a: c.a, fov: c.fov, h: c.h, tilt: c.tilt}, th});
  let ok = false;
  try { const r = await fetch('/api/shots/' + sh.id, {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({img: full})}); ok = r.ok; } catch (e) {}
  if (ok) delete sh.img; else { sh.img = full; toast('The photo could not be uploaded, so it is kept inside the project.'); }
  sh.ver = (sh.ver || 0) + 1;
  if (!replace) SHOTS().unshift(sh);
  LK.save(); renderStPanel(); return sh;
}
const shotSrc = s => s.img || (LKE.shots + s.id + '?v=' + (s.ver || 1));

// ---------- side bar ----------
const camSlider = (f, label, v, min, max, step, txt) => `<div class="cam-sl"><label for="cam_${f}">${label}<b id="camv_${f}">${txt}</b></label><input type="range" id="cam_${f}" data-cam="${f}" min="${min}" max="${max}" step="${step}" value="${v}"></div>`;
const fovTxt = f => Math.round(f) + '° · ' + (f < 45 ? 'zoomed' : f <= 75 ? 'normal' : 'wide');
const tiltTxt = t => (t > 0 ? '+' : t < 0 ? '−' : '') + Math.abs(Math.round(t)) + '°';
function camPanelVals(){ const c = ST.sel && ST.sel.k === 'cam' && camById(ST.sel.id); if (!c) return;
  [['h', ftin(c.h), c.h], ['tilt', tiltTxt(c.tilt), c.tilt], ['fov', fovTxt(c.fov), c.fov]].forEach(([f, t, v]) => { const b = $('camv_' + f), i = $('cam_' + f); if (b) b.textContent = t; if (i && document.activeElement !== i) i.value = v; }); }
function photosHtml(){
  const L = SHOTS();
  return sec('Photos (' + L.length + ')', `<div class="cam-grid">${L.map(s => `<button type="button" class="cam-th${CM.cur === s.id ? ' on' : ''}" data-shot="${s.id}" title="${esc(s.n)}"><img src="${s.th}" alt="${esc(s.n)}"><span>${esc(s.n)}</span></button>`).join('')}
    <button type="button" class="cam-th cam-new" id="camNew">+ New camera</button></div>
    ${L.length ? '<p class="st-muted cam-tip">Click a photo to open it · right-click for more</p>' : ''}`);
}
LK.hook('studio.panel', (h, s) => {
  if (ST.walk) return h;
  if (s && s.k === 'cam'){ const c = camById(s.id); if (!c) return h;
    setTimeout(camPreview, 0);
    return `<div class="st-ph"><input class="st-title" id="camName" value="${esc(c.n)}" aria-label="Camera name"><span class="chip">${esc(camRoom(c) || 'Outside rooms')}</span></div>
      <div class="cam-prev"><img id="camPrev" alt="Live preview from ${esc(c.n)}"><span>Live preview</span></div>
      <div class="st-sec">${camSlider('h', 'Height', c.h, 12, 110, 1, ftin(c.h))}${camSlider('tilt', 'Tilt (up / down)', c.tilt, -45, 45, 1, tiltTxt(c.tilt))}${camSlider('fov', 'View area (lens)', c.fov, 25, 120, 1, fovTxt(c.fov))}
        <div class="cam-q"><button type="button" class="btn" data-camq="eye">Eye level</button><button type="button" class="btn" data-camq="wide">Wide</button><button type="button" class="btn" data-camq="look">Look in 3D</button></div>
        <button type="button" class="btn gold cam-shoot" id="camShoot">◉ Click photo</button></div>`
      + photosHtml() + `<div class="st-acts st-foot"><button class="btn" id="camDel">Remove camera</button></div>`; }
  if (!s && SHOTS().length) return h + photosHtml();
  return h;
});
LK.on('input', '[data-cam]', (e, el) => { const c = camById(ST.sel && ST.sel.id); if (!c) return; c[el.dataset.cam] = +el.value; camPanelVals(); renderCanvas(); camPreview(); return false; }, 'cameras');
LK.on('change', '[data-cam]', () => LK.save(), 'cameras');
LK.on('change', '#camName', (e, el) => { const c = camById(ST.sel && ST.sel.id); if (!c) return; c.n = el.value.trim() || c.n; LK.save(); renderCanvas(); }, 'cameras');
LK.on('click', '[data-camq]', (e, el) => { const c = camById(ST.sel && ST.sel.id); if (!c) return; const q = el.dataset.camq;
  if (q === 'eye'){ c.h = 60; c.tilt = -5; } else if (q === 'wide'){ c.fov = 90; }
  else if (q === 'look'){ camLook(c); return; }
  LK.save(); renderCanvas(); camPanelVals(); camPreview(); }, 'cameras');
LK.on('click', '#camShoot', async (e, el) => { const c = camById(ST.sel && ST.sel.id); if (!c) return; el.disabled = true; el.textContent = 'Taking photo…';
  try { const s = await camShoot(c); CM.cur = s.id; toast('Photo saved: ' + s.n); renderStPanel(); } catch (err) { LK.fail('camera', err); el.disabled = false; } }, 'cameras');
LK.on('click', '#camDel', () => ST.sel && camDelete(ST.sel.id), 'cameras');
LK.on('click', '#camNew', () => { setTool('cam'); toast('Click on the plan to place the camera.'); }, 'cameras');
LK.on('click', '[data-shot]', (e, el) => openShot(el.dataset.shot), 'cameras');
function camLook(c){ // walk-through view from this camera
  if (!ST.is3d){ const b = document.querySelector('[data-dim="3d"]'); if (b) b.click(); }
  setTimeout(() => { if (typeof enterWalk !== 'function' || !R1) return; enterWalk(); WK.x = c.x; WK.z = c.y; WK.yaw = rad(c.a); WK.pitch = rad(c.tilt); WK.eye = c.h; WK.fov = c.fov / (R1.camera.aspect || 1.6) * 1.1; R1.camera.fov = WK.fov; R1.camera.updateProjectionMatrix(); }, 120);
}
function goToCam(id){ const c = camById(id); closeShot(); if (!c) return toast('That camera was removed.');
  if (ST.is3d){ const b = document.querySelector('[data-dim="2d"]'); if (b) b.click(); }
  setTimeout(() => { ST.sel = {k: 'cam', id: c.id}; renderCanvas(); renderStPanel(); }, 60); }

// ---------- photo right-click menu ----------
function shotMenuClose(){ const m = $('camMenu'); if (m) m.hidden = true; }
document.addEventListener('contextmenu', e => {
  const b = e.target.closest && e.target.closest('[data-shot]'); if (!b) return; e.preventDefault(); const id = b.dataset.shot;
  let m = $('camMenu'); if (!m){ m = document.createElement('div'); m.id = 'camMenu'; m.className = 'st-ctx'; m.setAttribute('role', 'menu'); document.body.appendChild(m); }
  const s = SHOTS().find(x => x.id === id), hasCam = s && camById(s.cam);
  m.innerHTML = [['open', '▣', 'Open'], ['retake', '◉', 'Retake'], hasCam && ['go', '◭', 'Go to camera'], ['ren', '✎', 'Rename'], ['dl', '⤓', 'Download'], ['del', '✕', 'Delete']].filter(Boolean)
    .map(([k, i, t]) => `<button type="button" role="menuitem" data-shm="${k}" data-id="${id}"><span>${i}</span>${t}</button>`).join('');
  m.hidden = false; const W = m.offsetWidth, H = m.offsetHeight; m.style.left = Math.min(e.clientX, innerWidth - W - 8) + 'px'; m.style.top = Math.min(e.clientY, innerHeight - H - 8) + 'px';
});
document.addEventListener('pointerdown', e => { const m = $('camMenu'); if (m && !m.hidden && !m.contains(e.target)) shotMenuClose(); }, true);
LK.on('click', '[data-shm]', (e, el) => { shotMenuClose(); shotAct(el.dataset.shm, el.dataset.id); }, 'cameras');
async function shotAct(k, id){
  const s = SHOTS().find(x => x.id === id); if (!s) return;
  if (k === 'open') return openShot(id);
  if (k === 'go') return goToCam(s.cam);
  if (k === 'dl') return download(s.n.replace(/[^\w]+/g, '-') + '.jpg', shotSrc(s));
  if (k === 'ren'){ const n = prompt('Photo name', s.n); if (n && n.trim()){ s.n = n.trim(); LK.save(); renderStPanel(); drawShot(); } return; }
  if (k === 'del'){ if (!confirm('Delete this photo?')) return; P().shots = SHOTS().filter(x => x.id !== id); try { [id].concat((s.renders || []).map(r => r.id)).forEach(f => fetch('/api/shots/' + f, {method: 'DELETE'})); } catch (e) {}
    LK.save(); if (CM.cur === id){ const n = SHOTS()[0]; if (n) openShot(n.id); else closeShot(); } renderStPanel(); toast('Photo deleted.'); return; }
  if (k === 'retake'){ const c = camById(s.cam) || Object.assign({id: s.cam, n: s.n}, s.v); await camShoot(c, s); drawShot(); toast('Photo retaken' + (camById(s.cam) ? ' from the camera as it is now.' : '.')); }
}

// ---------- photo viewer ----------
function openShot(id){ CM.cur = id; let v = $('camView');
  if (!v){ v = document.createElement('div'); v.id = 'camView'; v.className = 'cam-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Photo'); document.body.appendChild(v); }
  v.hidden = false; drawShot(); renderStPanel(); }
function closeShot(){ const v = $('camView'); if (v) v.hidden = true; }
function drawShot(){ const v = $('camView'); if (!v || v.hidden) return; const s = SHOTS().find(x => x.id === CM.cur); if (!s) return closeShot();
  const d = s.v || {}, when = new Date(s.t).toLocaleString([], {day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'});
  v.innerHTML = `<div class="cam-vh"><b>${esc(s.n)}</b><span>${ftin(d.h || 60)} high · ${Math.round(d.fov || 60)}° view · ${when}</span><i></i>
      ${camById(s.cam) ? `<button type="button" class="btn" data-shm="go" data-id="${s.id}">Go to camera</button>` : ''}
      <button type="button" class="btn" data-shm="retake" data-id="${s.id}">Retake</button>
      <button type="button" class="btn" data-shm="dl" data-id="${s.id}">Download</button>
      <button type="button" class="btn" id="camClose" aria-label="Close">✕</button></div>
    <div class="cam-vb">${LK.pipe('shot.stage', `<img src="${shotSrc(s)}" alt="${esc(s.n)}">`, s)}<div class="cam-vl">${SHOTS().map(x => `<button type="button" class="cam-th${x.id === s.id ? ' on' : ''}" data-shot="${x.id}" title="${esc(x.n)}"><img src="${x.th}" alt="${esc(x.n)}"></button>`).join('')}</div>${LK.pipe('shot.side', '', s)}</div>`;
}
LK.on('click', '#camClose', () => closeShot(), 'cameras');
document.addEventListener('keydown', e => { const v = $('camView'); if (!v || v.hidden) return;
  if (e.key === 'Escape'){ e.stopImmediatePropagation(); closeShot(); return; }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft'){ const L = SHOTS(), i = L.findIndex(x => x.id === CM.cur), n = L[(i + (e.key === 'ArrowRight' ? 1 : -1) + L.length) % L.length]; if (n){ CM.cur = n.id; drawShot(); } e.preventDefault(); } }, true);
LK.hook('studio.shown', () => closeShot());
