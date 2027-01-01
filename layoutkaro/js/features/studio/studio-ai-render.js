/* LayoutKaro · Studio · AI render of camera photos
   In the photo viewer: an "AI render" panel (your instruction + Render this photo). Google Gemini turns the 3D photo
   into a realistic picture, keeping the layout, units and camera. Renders are saved next to the photo
   (data/shots/<id>.jpg on this PC, listed in shot.renders) with a before / after slider. Right-click a render: download, delete.
   Server: POST /api/render (server.js, GEMINI_API_KEY in .env.local via set-gemini-key.bat).
   Uses: studio-cameras (SHOTS, CM, drawShot, shotSrc), data/catalogue (LAMS), store (P, ITEMS, LK.save)
   Hooks: shot.stage, shot.side (photo viewer), menus via the shared .st-ctx look
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const AIR = {sel: {}, busy: {}, split: 50, note: '', err: {}};
const aiRenders = s => (s.renders = s.renders || []);
const aiNewId = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

// what the AI is told: keep everything, make it real; the laminates in this project by name
function aiLams(){
  try { const codes = [...new Set(ITEMS().map(i => i.lam).filter(Boolean))]; return codes.map(c => { const l = LAMS.find(x => x.code === c); return l ? l.name + ' (' + l.code + ')' : ''; }).filter(Boolean).slice(0, 8); } catch (e) { return []; }
}
function aiPrompt(note){
  const lams = aiLams();
  return 'Turn this 3D interior view into a photorealistic photograph of the same room, as an interior photographer would shoot it. '
    + 'Keep exactly the same camera position, angle and framing. Keep the room, walls, doors, windows and every piece of furniture and cabinetry in the same place, with the same size, shape, number of doors and drawers. '
    + 'Do not add, remove or move any furniture or cabinet. Keep the colours of the cabinets and laminates as shown'
    + (lams.length ? ' (laminates used: ' + lams.join(', ') + ')' : '') + '. '
    + 'Make materials real: laminate and wood grain, matte or gloss as fits, real floor, soft shadows, natural light, clean Indian home interior, sharp focus, no people, no text or watermark.'
    + (note ? ' Also: ' + note : '');
}

// big picture: the render with the 3D photo over its left part (slider), or the plain photo
LK.hook('shot.stage', (html, s) => {
  const r = aiRenders(s).find(x => x.id === AIR.sel[s.id]), busy = AIR.busy[s.id];
  const over = busy ? '<div class="air-busy" role="status">Rendering… usually 10–30 seconds</div>' : '';
  if (!r) return `<div class="air-stage">${html}${over}</div>`;
  const src = LKE.shots + r.id;
  return `<div class="air-stage"><div class="air-cmp" style="--k:${AIR.split}%"><img src="${src}" alt="Realistic render of ${esc(s.n)}"><div class="air-top"><img src="${shotSrc(s)}" alt="3D photo"></div><i class="air-line"></i>
      <span class="air-tag l">3D photo</span><span class="air-tag r">Realistic</span></div>
    <label class="air-sl">Compare<input type="range" id="airSplit" min="0" max="100" value="${AIR.split}" aria-label="Compare 3D photo and realistic render"></label>${over}</div>`;
});

// the panel on the right of the viewer
LK.hook('shot.side', (html, s) => {
  const R = aiRenders(s), busy = AIR.busy[s.id], cur = AIR.sel[s.id];
  return html + `<aside class="air-side" aria-label="Realistic render">
    <b class="air-h">Realistic render</b>
    <p class="muted">Makes this photo look real. The layout, units and camera stay the same; laminates follow this project.</p>
    <label class="air-l" for="airNote">Your instruction (optional)</label>
    <textarea id="airNote" rows="4" placeholder="e.g. evening light, warm cove lights, white quartz top, brass handles">${esc(AIR.note)}</textarea>
    <button type="button" class="btn gold air-go" id="airGo"${busy ? ' disabled' : ''}>${busy ? 'Rendering…' : '✦ Render this photo'}</button>
    ${AIR.err[s.id] ? `<p class="air-err" role="alert">${esc(AIR.err[s.id])}</p>` : ''}
    <p class="muted air-small">Saved with the photo. ${LKE.limits.render && LKE.limits.render.perDay != null ? LKE.limits.render.perDay + " renders a day." : ""}</p>
    <div class="air-sep"></div>
    <b class="air-l">Renders of this photo (${R.length})</b>
    <div class="air-list">
      <button type="button" class="air-it${!cur ? ' on' : ''}" data-air-pick=""><img src="${s.th}" alt=""><span>3D photo<small>original</small></span></button>
      ${R.map((r, i) => `<button type="button" class="air-it${cur === r.id ? ' on' : ''}" data-air-pick="${r.id}" data-rnd="${r.id}"><img src="${LKE.shots}${r.id}" alt="" loading="lazy"><span>Render ${R.length - i}<small>${esc(r.note || 'no instruction')}</small></span></button>`).join('')}
    </div>
    ${R.length ? '<p class="muted air-small">Right-click a render: download, delete.</p>' : ''}
  </aside>`;
});

document.addEventListener('input', e => {
  if (e.target.id === 'airSplit'){ AIR.split = +e.target.value; const c = document.querySelector('.air-cmp'); if (c) c.style.setProperty('--k', AIR.split + '%'); }
  if (e.target.id === 'airNote') AIR.note = e.target.value;
});
LK.on('click', '[data-air-pick]', (e, el) => { AIR.sel[CM.cur] = el.dataset.airPick || null; drawShot(); }, 'ai-render');
LK.on('click', '#airGo', () => { aiGo(CM.cur); }, 'ai-render');

async function aiGo(shotId){
  const s = SHOTS().find(x => x.id === shotId); if (!s || AIR.busy[shotId]) return;
  if (s.img){ toast('This photo is only in the browser. Retake it first, then render.'); return; }
  const id = aiNewId(), note = AIR.note.trim();
  AIR.busy[shotId] = true; AIR.err[shotId] = ''; drawShot();
  try {
    const r = await fetch('/api/render', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({shot: s.id, id, prompt: aiPrompt(note)})});
    const j = await r.json().catch(() => ({ok: false, error: 'No answer from the server. Please try again.'}));
    if (!j.ok) throw new Error(j.error || 'Render failed');
    aiRenders(s).unshift({id, t: Date.now(), note, model: j.model}); AIR.sel[shotId] = id; LK.save(); toast('Render ready.');
  } catch (err) { AIR.err[shotId] = err.message; }
  finally { AIR.busy[shotId] = false; if (CM.cur === shotId) drawShot(); }
}

// right-click a render
function airMenuClose(){ const m = $('airMenu'); if (m) m.hidden = true; }
document.addEventListener('contextmenu', e => {
  const b = e.target.closest && e.target.closest('[data-rnd]'); if (!b) return; e.preventDefault(); e.stopPropagation();
  let m = $('airMenu'); if (!m){ m = document.createElement('div'); m.id = 'airMenu'; m.className = 'st-ctx'; m.setAttribute('role', 'menu'); m.style.zIndex = 95; document.body.appendChild(m); }
  const id = b.dataset.rnd;
  m.innerHTML = [['dl', '⤓', 'Download'], ['del', '✕', 'Delete render']].map(([k, i, t]) => `<button type="button" role="menuitem" data-airm="${k}" data-id="${id}"><span>${i}</span>${t}</button>`).join('');
  m.hidden = false; const W = m.offsetWidth, H = m.offsetHeight; m.style.left = Math.min(e.clientX, innerWidth - W - 8) + 'px'; m.style.top = Math.min(e.clientY, innerHeight - H - 8) + 'px';
}, true);
document.addEventListener('pointerdown', e => { const m = $('airMenu'); if (m && !m.hidden && !m.contains(e.target)) airMenuClose(); }, true);
LK.on('click', '[data-airm]', (e, el) => {
  airMenuClose(); const s = SHOTS().find(x => x.id === CM.cur); if (!s) return; const R = aiRenders(s), r = R.find(x => x.id === el.dataset.id); if (!r) return;
  if (el.dataset.airm === 'dl') return download(s.n.replace(/[^\w]+/g, '-') + '-render-' + (R.length - R.indexOf(r)) + '.jpg', LKE.shots + r.id);
  if (!confirm('Delete this render?')) return;
  s.renders = R.filter(x => x !== r); try { fetch('/api/shots/' + r.id, {method: 'DELETE'}); } catch (e) {}
  if (AIR.sel[s.id] === r.id) AIR.sel[s.id] = null; LK.save(); drawShot(); toast('Render deleted.');
}, 'ai-render');
