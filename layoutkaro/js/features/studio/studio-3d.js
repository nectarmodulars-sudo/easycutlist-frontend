/* LayoutKaro · Studio · 3D view
   2D / 3D switch inside the studio and the four camera views: Isometric (dollhouse), Overhead, Walk-through, Massing.
   Walk-through: drag to look, W A S D / arrows to walk, mini-map with the camera and its view cone, field of view and eye height.
   Emits: studio3d.toggle (on/off), studio3d.view (camera view changed), studio3d.shown (3D opened).
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const WK = {x:0, z:0, yaw:0, pitch:-.05, eye:64, fov:60, keys:{}, last:null, mapT:0, tour:null, drag:null};
function set3d(on){
  ST.is3d = !!on; closeStMenu();
  document.querySelectorAll('[data-dim]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.dim === '3d') === ST.is3d)));
  $('stSvg').style.display = ST.is3d ? 'none' : ''; $('st3d').hidden = !ST.is3d; $('st3view').hidden = !ST.is3d; $('stSnap').hidden = !ST.is3d;
  document.querySelectorAll('.st-tools .tb').forEach(b => b.disabled = ST.is3d && !b.dataset.menu);
  if (ST.is3d) show3dStudio(true); else { if (ST.walk) exitWalk(true); renderCanvas(); renderStPanel(); }

  LK.emit('studio3d.toggle', ST.is3d);}
function show3dStudio(){
  const box = $('st3d'), v = $('v1'); if (v.parentNode !== box) box.appendChild(v);
  init3D(); if (!R1) return; R1.size(); applyView3(view3 === 'walk' ? 'iso' : view3);

  LK.emit('studio3d.shown');}
function applyView3(v){
  if (!R1) return; if (ST.walk && v !== 'walk') exitWalk(true);
  view3 = v; const sel = $('st3view'); if (sel) sel.value = v;
  if (v === 'walk'){ enterWalk(); return; }
  doll = true; wallsLow = false; massing = v === 'mass'; walking = false; R1.controls.enabled = true;
  R1.camera.fov = 45; R1.camera.updateProjectionMatrix(); buildHouse(); frameRoom('all'); renderStPanel();

  LK.emit('studio3d.view', v);}
function enterWalk(){
  ST.walk = true; walking = true; doll = false; wallsLow = false; massing = false; buildHouse();
  R1.controls.enabled = false; WK.fov = WK.fov || 60; R1.camera.fov = WK.fov; R1.camera.updateProjectionMatrix();
  const pl = PLAN(), r = pl.rooms.find(x => x.type === 'living') || pl.rooms[0];
  if (r){ WK.x = r.r[0] + r.r[2]*.5; WK.z = r.r[1] + r.r[3]*.82; WK.yaw = -Math.PI/2; } else { const b = planBox(); WK.x = b.x0 + b.w/2; WK.z = b.y0 + b.h/2; }
  WK.pitch = -.05; WK.last = null; WK.tour = null; R1.tick = walkTick; bindWalk(); renderStPanel(); $('stHint').textContent = 'Drag to look around · W A S D or arrow keys to walk · click the map to jump'; $('stHint').hidden = false;
}
function exitWalk(quiet){
  ST.walk = false; walking = false; WK.tour = null; if (!R1) return; R1.tick = null; R1.controls.enabled = true; R1.camera.fov = 45; R1.camera.updateProjectionMatrix();
  $('stHint').hidden = true; if (view3 === 'walk') view3 = 'iso'; const sel = $('st3view'); if (sel) sel.value = view3;
  if (!quiet){ doll = true; buildHouse(); frameRoom('all'); } renderStPanel();
}
function walkTick(ts){
  if (WK.last === null) WK.last = ts; const dt = Math.min(ts - WK.last, 50) / 1000; WK.last = ts;
  if (WK.tour){ const P0 = WK.tour.path, seg = 2.2; WK.tour.t += dt / seg; const i = Math.floor(WK.tour.t);
    if (i >= P0.length - 1){ WK.tour = null; renderStPanel(); } else { const f = WK.tour.t - i, e = f < .5 ? 2*f*f : 1 - Math.pow(-2*f+2, 2)/2, a = P0[i], b = P0[i+1];
      WK.x = a[0] + (b[0]-a[0])*e; WK.z = a[1] + (b[1]-a[1])*e; const ty = Math.atan2(b[1]-a[1], b[0]-a[0]); let d = ty - WK.yaw; while (d > Math.PI) d -= 2*Math.PI; while (d < -Math.PI) d += 2*Math.PI; WK.yaw += d * Math.min(1, dt*3); } }
  const k = WK.keys, sp = (k.Shift ? 110 : 60) * dt, f = (k.w||k.ArrowUp ? 1 : 0) - (k.s||k.ArrowDown ? 1 : 0), s = (k.d ? 1 : 0) - (k.a ? 1 : 0), turn = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0);
  WK.yaw += turn * dt * 1.6;
  if (f || s){ const nx = WK.x + (Math.cos(WK.yaw)*f - Math.sin(WK.yaw)*s)*sp, nz = WK.z + (Math.sin(WK.yaw)*f + Math.cos(WK.yaw)*s)*sp; if (!hitsWall(nx, nz)){ WK.x = nx; WK.z = nz; } }
  const c = R1.camera; c.position.set(WK.x, WK.eye, WK.z); c.lookAt(WK.x + Math.cos(WK.yaw)*Math.cos(WK.pitch), WK.eye + Math.sin(WK.pitch), WK.z + Math.sin(WK.yaw)*Math.cos(WK.pitch));
  if (ts - WK.mapT > 90){ WK.mapT = ts; moveMiniCam(); }
}
// keep the walker out of solid walls (doors and openings let you through)
function hitsWall(x, z){
  const pl = PLAN(), r = 7;
  return pl.walls.some(w => { if (w.inv) return false; const L = wLen(w), d = wDir(w), u = (x-w.a[0])*d[0] + (z-w.a[1])*d[1], v = -(x-w.a[0])*d[1] + (z-w.a[1])*d[0];
    if (u < -w.t/2 || u > L + w.t/2 || Math.abs(v) > w.t/2 + r) return false;
    return !pl.openings.some(o => o.wall === w.id && isDoor(o) && u > o.s + 3 && u < o.s + o.w - 3); });
}
function bindWalk(){
  const cv = R1.renderer.domElement; if (cv.dataset.walk) return; cv.dataset.walk = 1;
  cv.addEventListener('pointerdown', e => { if (!ST.walk) return; WK.drag = [e.clientX, e.clientY, WK.yaw, WK.pitch]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!ST.walk || !WK.drag) return; WK.yaw = WK.drag[2] - (e.clientX - WK.drag[0]) * .005; WK.pitch = Math.max(-1.1, Math.min(1.1, WK.drag[3] + (e.clientY - WK.drag[1]) * .004)); });
  cv.addEventListener('pointerup', () => { WK.drag = null; });
  window.addEventListener('keydown', e => { if (!ST.walk || S.screen !== 'studio' || e.target.matches('input,select,textarea')) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if ('wasd'.includes(k) || k.startsWith('Arrow') || k === 'Shift'){ WK.keys[k] = true; WK.tour = null; if (k.startsWith('Arrow')) e.preventDefault(); } if (k === 'Escape') exitWalk(); });
  window.addEventListener('keyup', e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; WK.keys[k] = false; });
  window.addEventListener('blur', () => { WK.keys = {}; });
}
function walkPanel(){
  const r = roomAt(WK.x, WK.z);
  return `<div class="st-ph"><b>${r ? esc(r.name) : 'Walk-through'}</b><span class="chip blue">Eye level</span></div>
    <div class="st-mini" id="stMini" title="Click to move the camera here"></div>
    ${sec('Camera', row('Field of view', `<span class="st-rng"><input type="range" min="35" max="95" step="1" value="${WK.fov}" id="wkFov" aria-label="Field of view"><b id="wkFovV">${WK.fov}°</b></span>`) +
      row('Eye height', `<span class="st-rng"><input type="range" min="42" max="78" step="1" value="${WK.eye}" id="wkEye" aria-label="Eye height"><b id="wkEyeV">${ftin(WK.eye)}</b></span>`))}
    <div class="st-acts"><button class="btn gold" id="wkTour">${WK.tour ? '■ Stop tour' : '▶ Play tour'}</button><button class="btn" id="wkExit">Exit walk-through</button></div>
    <p class="st-muted">Drag the 3D view to look around. W A S D or arrow keys to walk, Shift to walk faster. Click the map to jump to a spot.</p>`;
}
function drawMiniMap(){
  const el = $('stMini'); if (!el) return; const pl = PLAN(), b = planBox(pl), pad = 10;
  let s = `<svg viewBox="${b.x0-pad} ${b.y0-pad} ${b.w+pad*2} ${b.h+pad*2}" role="img" aria-label="Mini map">`;
  const fe = (pl.wallT || 4.5)/2; pl.rooms.forEach(r => s += `<rect x="${r.r[0]-fe}" y="${r.r[1]-fe}" width="${r.r[2]+2*fe}" height="${r.r[3]+2*fe}" fill="${roomTint(r)}"/>`);
  ITEMS().forEach(it => { if (it.type === 'wall') return; const q = itemRect(it); s += `<rect x="${q[0]}" y="${q[1]}" width="${q[2]}" height="${q[3]}" fill="${lam(it.lam).c}" opacity=".7"/>`; });
  pl.walls.forEach(w => { if (!w.inv) s += `<line x1="${w.a[0]}" y1="${w.a[1]}" x2="${w.b[0]}" y2="${w.b[1]}" stroke="#151517" stroke-width="${w.t}"/>`; });
  s += `<g id="stCam"><path id="stCone" fill="#38BDF8" fill-opacity=".28" stroke="#38BDF8" stroke-width="1"/><circle id="stCamDot" r="5" fill="#ECB22E" stroke="#151517" stroke-width="1.5"/></g></svg>`;
  el.innerHTML = s; moveMiniCam();
}
function moveMiniCam(){
  const dot = $('stCamDot'), cone = $('stCone'); if (!dot) return;
  dot.setAttribute('cx', WK.x); dot.setAttribute('cy', WK.z);
  const L = 60, h = (WK.fov/2) * Math.PI/180 * ((R1 && R1.camera.aspect) || 1.6), a1 = WK.yaw - Math.min(h, 1.3), a2 = WK.yaw + Math.min(h, 1.3);
  cone.setAttribute('d', `M${WK.x} ${WK.z} L${WK.x + Math.cos(a1)*L} ${WK.z + Math.sin(a1)*L} A ${L} ${L} 0 0 1 ${WK.x + Math.cos(a2)*L} ${WK.z + Math.sin(a2)*L} Z`);
  const r = roomAt(WK.x, WK.z), t = document.querySelector('#stPanel .st-ph b'); if (t && r && t.textContent !== r.name) t.textContent = r.name;
}
LK.on('click', '[data-dim]', (e, el) => set3d(el.dataset.dim === '3d'), 'studio 3D');
LK.on('change', '#st3view', (e, el) => applyView3(el.value), 'studio 3D');
LK.on('input', '#wkFov', (e, el) => { WK.fov = +el.value; R1.camera.fov = WK.fov; R1.camera.updateProjectionMatrix(); $('wkFovV').textContent = WK.fov + '°'; moveMiniCam(); }, 'walk-through');
LK.on('input', '#wkEye', (e, el) => { WK.eye = +el.value; $('wkEyeV').textContent = ftin(WK.eye); }, 'walk-through');
LK.on('click', '#wkExit', () => exitWalk(), 'walk-through');
LK.on('click', '#wkTour', () => { if (WK.tour) WK.tour = null; else { const p = tourPath(); WK.tour = {path:p, t:0}; WK.x = p[0][0]; WK.z = p[0][1]; } renderStPanel(); }, 'walk-through');
LK.on('click', '#stMini svg', (e, el) => { const pt = el.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(el.getScreenCTM().inverse()); WK.x = q.x; WK.z = q.y; WK.tour = null; moveMiniCam(); }, 'walk-through');
LK.on('click', '#stSnap', () => { if (!R1) return; R1.renderer.render(R1.scene, R1.camera); download(P().name.replace(/[^\w]+/g,'-') + '-3d.png', R1.renderer.domElement.toDataURL('image/png')); toast('3D image saved.'); }, 'studio 3D');
// a click on a unit in the 3D view selects it in the studio
window.onPick3D = id => { if (S.screen === 'studio' && !ST.walk){ ST.sel = {k:'item', id}; renderStPanel(); } };
// a click on a wall (or a hidden wall's outline) selects that wall, like in the plan
window.onPickWall3D = id => { if (S.screen === 'studio' && !ST.walk && PLAN().walls.some(w => w.id === id)){ ST.sel = {k:'wall', id}; renderStPanel(); } };
LK.beforeGo.push(s => { if (s !== 'studio' && ST.walk) exitWalk(true); if (s === 'three'){ const v = $('v1'), home = $('v1home'); if (v && home && v.parentNode !== home) home.appendChild(v); } });
