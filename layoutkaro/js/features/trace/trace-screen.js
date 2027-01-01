/* LayoutKaro · Trace · screen
   Upload a plan (photo, scan or PDF) → every closed room is found and every size label read, automatically →
   the scale comes from the labelled rooms (no scale step) → build the plan and open it in the Studio.
   Fixes when needed: tap a missed room, drag a box, remove a wrong one, type a size that could not be read.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const TR_STATUS = {reading:['gold','Reading…'], read:['green','✓ Read'], typed:['blue','Typed'], need:['red','Type size'], check:['gold','Check size']};
function renderPlan(){
  const p = P(); $('planTitle').textContent = TR.cv ? 'Trace your plan · ' + p.name : 'Upload house plan';
  if (!TR.cv){
    $('planState').textContent = 'Waiting for plan'; $('planState').className = 'chip';
    $('planArea').innerHTML = `<div class="drop" id="dropZone"><b>Drop your house plan here</b><span>JPG, PNG or PDF · a clear photo of a printed plan works</span>
      <div class="acts" style="justify-content:center"><label class="btn gold" for="upl" style="display:inline-flex;align-items:center">Choose file</label><input id="upl" type="file" accept="image/*,.pdf" hidden>
      <button class="btn" id="useSample">Try the sample plan</button></div><span style="font-size:12px">Nothing is uploaded: the plan is read in your browser.</span></div>`;
    $('readArea').innerHTML = `<ol class="tr-how"><li><b>Upload</b> the plan.</li><li><b>Rooms are found automatically</b> and the size printed in each is read.</li><li><b>Check the list</b>: fix a type, type a missing size, tap a missed room. The scale comes from the sizes, so there is nothing to set.</li><li><b>Build</b> and fine-tune it in the Studio.</li></ol>`;
    return;
  }
  const k = traceScale(), reading = !!TR.busy || TR.rooms.some(r => r.st === 'reading');
  $('planState').textContent = TR.busy || (TR.rooms.length ? `${TR.rooms.length} rooms · ${TR.rooms.filter(r => r.size).length} sized` : 'No rooms found'); $('planState').className = 'chip ' + (TR.busy ? 'gold' : k ? 'green' : 'gold');
  const box = trBoxSvg;
  $('planArea').innerHTML = `<div class="tr-bar">
      <div class="seg" role="group" aria-label="Tool"><button data-trmode="tap" aria-pressed="${TR.mode==='tap'}">☝ Tap a room</button><button data-trmode="box" aria-pressed="${TR.mode==='box'}">▭ Drag a box</button></div>
      <button class="btn sm" data-trrot="-90" title="Turn left">⟲</button><button class="btn sm" data-trrot="90" title="Turn right">⟳</button>
      <button class="btn sm${TR.quad ? ' gold' : ''}" id="trPersp" title="Plan photographed at an angle? Drag the 4 corners onto the plan's outer corners">⬚ Perspective</button>
      <label class="tr-fine">Straighten<input type="range" min="-15" max="15" step="0.1" value="${TR.fine}" id="trFine" aria-label="Straighten"><b>${TR.fine}°</b></label>
      <label class="tr-fine">Door gaps<select class="st-in" id="trGap" style="width:auto"><option value="s"${TR.gap==='s'?' selected':''}>Small</option><option value="m"${TR.gap==='m'?' selected':''}>Medium</option><option value="l"${TR.gap==='l'?' selected':''}>Large</option><option value="xl"${TR.gap==='xl'?' selected':''}>Extra large</option></select></label>
      ${TR.aiOk ? `<label class="tr-fine"><input type="checkbox" id="trAI" ${TR.useAI !== false ? 'checked' : ''}> Smart read</label>` : ''}
      <span class="sp"></span><button class="btn sm" id="trAuto" ${TR.busy?'disabled':''}>✦ Find rooms again</button><button class="btn sm" id="trUndo">Undo</button>${P() && P().read ? '<button class="btn sm" id="trToStudio" title="Leave the tracing as it is">← Studio</button>' : ''}<button class="btn sm" id="redoPlan">Another plan</button></div>
    <div class="tr-wrap"><canvas id="trCv"></canvas><svg id="trSvg" viewBox="0 0 ${TR.W} ${TR.H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Plan with traced rooms">${TR.pq ? perspSvg() : TR.rooms.map(box).join('')}${TR.drag ? `<rect x="${Math.min(TR.drag.a[0], TR.drag.b[0])}" y="${Math.min(TR.drag.a[1], TR.drag.b[1])}" width="${Math.abs(TR.drag.b[0]-TR.drag.a[0])}" height="${Math.abs(TR.drag.b[1]-TR.drag.a[1])}" fill="#ECB22E" fill-opacity=".15" stroke="#ECB22E" stroke-width="3" vector-effect="non-scaling-stroke"/>` : ''}</svg>
      <div class="tr-tip">${TR.pq ? `Drag the 4 round handles onto the outer corners of the plan, then <button class="btn sm gold" id="trPqOk">✓ Straighten plan</button> <button class="btn sm" id="trPqNo">Cancel</button>${TR.quad ? ' <button class="btn sm" id="trPqOff">Remove perspective fix</button>' : ''}` : TR.busy ? TR.busy : TR.mode === 'tap' ? 'Tap a room to select it, then drag it to move or pull the white handles to resize. Missed a room? Tap inside it. Arrow keys nudge, Shift+arrows resize.' : 'Drag a box from one corner of the room to the other (inside the walls).'}</div></div>`;
  const cv = $('trCv'); cv.width = TR.W; cv.height = TR.H; cv.getContext('2d').drawImage(TR.cv, 0, 0);
  $('readArea').innerHTML = `${TR.rooms.length ? `<div class="tr-list">${TR.rooms.map(r => `<div class="tr-row${TR.sel===r.id?' on':''}" data-trsel="${r.id}">
      <select class="st-in" data-trtype="${r.id}" aria-label="Room type">${ROOM_GROUPS.map(([g, l]) => `<optgroup label="${g}">${l.map(([a,b]) => `<option value="${a}"${a===r.type?' selected':''}>${b}</option>`).join('')}</optgroup>`).join('')}</select>
      <input class="st-in" data-trsize="${r.id}" value="${r.size ? esc(ftin(r.size[0]) + ' × ' + ftin(r.size[1])) : ''}" placeholder="10'0&quot; × 12'0&quot;" aria-label="Room size">
      <span class="chip ${TR_STATUS[r.st][0]}">${TR_STATUS[r.st][1]}</span><button class="st-ic" data-trdel="${r.id}" aria-label="Remove ${esc(r.name)}">✕</button></div>`).join('')}</div>`
    : `<p class="st-muted" style="margin:0">${TR.busy ? TR.busy : 'No closed rooms found. Try “Door gaps: Large” and “Find rooms again”, or tap / drag the rooms.'}</p>`}
    <div class="note" style="margin-top:10px">${k ? `Scale from ${k.n} sized room${k.n>1?'s':''}: <b>1 ft = ${(12/k.sx).toFixed(1)} px across, ${(12/k.sy).toFixed(1)} px down</b>. No scale step needed.` : (TR.rooms.length ? 'Type the size of at least one room (as printed on the plan). The scale comes from it.' : 'The scale comes from the room sizes, so there is nothing to set.')}
      ${TR.aiInfo ? `<br>Room positions are approximate; sizes come from the printed labels.` : ''}
      ${TR.ocr === false && !TR.aiInfo ? '<br>The label reader could not load here, so type the sizes from the plan.' : ''}</div>
    <div class="acts" style="margin-top:12px"><button class="btn gold" id="trBuild" ${k && TR.rooms.length && !reading ? '' : 'disabled'}>Build plan → Studio</button></div>
    <p style="margin:8px 0 0;font-size:12px;color:var(--ink2)">Doors are placed by rule (bedrooms to the hall or passage, toilets to bedrooms). Move them in the Studio if your plan differs.</p>`;
}
const newTrRoom = box => ({id:'t' + Math.random().toString(36).slice(2, 8), box, type:'bedroom', name:'Room ' + (TR.rooms.length+1), st:'reading', size:null});
async function addTraced(box){
  const r = newTrRoom(box); TR.rooms.push(r); TR.sel = r.id; renderPlan();
  let lab = null; try { lab = await readRoomLabel(r); } catch (e){ console.warn(e); }
  if (!TR.rooms.includes(r)) return; if (!applyLabel(r, lab || {})) r.st = r.size ? r.st : 'need'; if (r.name.startsWith('Room ') && lab && lab.type) r.name = ROOM_TYPE[r.type].l.split(' /')[0];
  if (S.screen === 'plan') renderPlan();
}
// find every room, read every label, then read the rooms still missing a size one by one
async function runAuto(){
  if (TR.busy) return; TR.rooms = []; TR.sel = null; TR.aiInfo = null;
  // AI first when it is set up (reads photos, sideways labels and brochure plans); the built-in reader is the fallback
  if (TR.useAI !== false && await aiReady()){
    TR.busy = 'Reading the plan… (10–30 s)'; renderPlan();
    try { let rs = await traceAI();
      // the plan is sideways or upside down: turn it so the labels read upright, straighten, read again (once)
      const turn = TR.aiInfo && TR.aiInfo.turn; if (turn && !TR.turned && !TR.quad){ TR.turned = true; TR.rot = (TR.rot + turn) % 360; traceRender(); traceStraighten();
        TR.busy = 'Turned the plan ' + turn + '° so the labels read upright. Reading again…'; renderPlan(); rs = await traceAI(); }
      if (rs.length){ TR.rooms = rs; TR.busy = null; if (S.screen === 'plan') renderPlan();
        const m = rs.filter(r => r.size).length; toast(`Found ${rs.length} rooms and read ${m} sizes.` + (m < rs.length ? ' Type the missing ones.' : ' Check them, then build.')); return; }
      toast('No rooms found. Trying the simple reader.'); }
    catch (e){ toast(e.message + ' Using the simple reader for now.'); }
  }
  TR.busy = 'Finding rooms…'; renderPlan();
  await new Promise(r => setTimeout(r, 30));
  try { traceAuto().forEach(b => TR.rooms.push(newTrRoom(b))); } catch (e){ LK.fail('room finder', e); }
  TR.busy = TR.rooms.length ? `Reading the sizes in ${TR.rooms.length} rooms…` : null; renderPlan();
  if (TR.rooms.length){
    try { const ok = await readAllLabels(); if (!ok) TR.rooms.forEach(r => r.st = 'need');
      for (const r of TR.rooms.filter(x => !x.size)){ TR.busy = 'Taking a closer look at ' + r.name + '…'; renderPlan(); const lab = await readRoomLabel(r).catch(() => null); applyLabel(r, lab || {}); } }
    catch (e){ console.warn(e); TR.rooms.forEach(r => { if (r.st === 'reading') r.st = 'need'; }); }
  }
  reconcileReads(); TR.busy = null; if (S.screen === 'plan') renderPlan();
  const n = TR.rooms.length, m = TR.rooms.filter(r => r.size).length;
  toast(n ? `${n} rooms found, ${m} sizes read.` + (m < n ? ' Type the missing sizes, or remove rooms you do not need.' : ' Check them, then build.') : 'No closed rooms found. Try Door gaps: Large, or tap the rooms.');
}
// one traced room on the plan; the selected one gets 8 handles to resize and can be dragged to move
function trBoxSvg(r){
  const [x, y, w, h] = r.box, c = r.st === 'need' ? '#FF6B8A' : r.st === 'reading' ? '#ECB22E' : '#3DDC97', on = TR.sel === r.id;
  const hs = Math.max(TR.W, TR.H) / 90, H = [['nw',x,y],['n',x+w/2,y],['ne',x+w,y],['e',x+w,y+h/2],['se',x+w,y+h],['s',x+w/2,y+h],['sw',x,y+h],['w',x,y+h/2]];
  return `<g data-trr="${r.id}"${on ? ' class="tr-on"' : ''}><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" fill-opacity="${on ? .22 : .1}" stroke="${c}" stroke-width="${on ? 5 : 3}" vector-effect="non-scaling-stroke"/>
    <rect x="${x+4}" y="${y+4}" width="${Math.max(70, (r.name.length+2)*9.5)}" height="24" rx="4" fill="${c}"/><text x="${x+10}" y="${y+21}" font-size="15" font-weight="800" fill="#151517" font-family="Plus Jakarta Sans,sans-serif">${r.st==='need'?'?':'✓'} ${esc(r.name)}</text>
    ${on ? H.map(([k, hx, hy]) => `<rect data-trh="${k}" x="${hx-hs/2}" y="${hy-hs/2}" width="${hs}" height="${hs}" rx="${hs/5}" fill="#fff" stroke="#151517" stroke-width="1.5" vector-effect="non-scaling-stroke" style="cursor:${k}-resize"/>`).join('') : ''}</g>`;
}
function trSvgOnly(){ const s = $('trSvg'); if (s) s.innerHTML = TR.rooms.map(trBoxSvg).join(''); }
function trPt(e){ const s = $('trSvg'), p = s.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(s.getScreenCTM().inverse()); return [q.x, q.y]; }
document.addEventListener('pointerdown', e => { const s = e.target.closest && e.target.closest('#trSvg'); if (!s || e.button !== 0) return;
  if (TR.pq){ const k = e.target.closest('[data-pq]'); if (k){ TR.pqDrag = +k.dataset.pq; s.setPointerCapture(e.pointerId); } return; }
  try { const pt = trPt(e), hit = e.target.closest('[data-trr]'), hd = e.target.closest('[data-trh]');
    const sel = TR.rooms.find(r => r.id === TR.sel);
    if (hd && sel){ TR.edit = {r: sel, h: hd.dataset.trh, a: pt, o: sel.box.slice()}; s.setPointerCapture(e.pointerId); return; }
    if (hit && sel && hit.dataset.trr === sel.id){ TR.edit = {r: sel, h: 'move', a: pt, o: sel.box.slice()}; s.setPointerCapture(e.pointerId); return; }
    if (hit && TR.mode === 'tap'){ TR.sel = hit.dataset.trr; renderPlan(); return; }
    if (TR.mode === 'box'){ TR.drag = {a:pt, b:pt}; s.setPointerCapture(e.pointerId); return; }
    const f = traceFill(pt[0], pt[1]);
    if (!f){ toast('That spot is on a wall or text. Tap in an empty part of the room.'); return; }
    if (f.leak){ const b = rayBox(pt[0], pt[1]);
      if (!b){ toast('Could not find the walls around this spot. Use Drag a box.'); return; }
      addTraced(b); toast('Open area: the box stops at the nearest walls and rooms. Pull the handles to fit.'); return; }
    addTraced(f.box); } catch (err){ LK.fail('plan tracing', err); } });
document.addEventListener('pointermove', e => {
  if (TR.pq && TR.pqDrag !== undefined && TR.pqDrag !== null && $('trSvg')){ const p = trPt(e); TR.pq[TR.pqDrag] = [Math.max(0, Math.min(TR.W, p[0])), Math.max(0, Math.min(TR.H, p[1]))]; $('trSvg').innerHTML = perspSvg(); return; }
  if (TR.edit && $('trSvg')){ const E = TR.edit, p = trPt(e), dx = p[0] - E.a[0], dy = p[1] - E.a[1], m = 15;
    let [x, y, w, h] = E.o, x2 = x + w, y2 = y + h;
    if (E.h === 'move'){ x = Math.max(0, Math.min(TR.W - w, x + dx)); y = Math.max(0, Math.min(TR.H - h, y + dy)); x2 = x + w; y2 = y + h; }
    else { if (E.h.includes('w')) x = Math.min(x2 - m, Math.max(0, x + dx)); if (E.h.includes('e')) x2 = Math.max(x + m, Math.min(TR.W, x2 + dx));
           if (E.h.includes('n')) y = Math.min(y2 - m, Math.max(0, y + dy)); if (E.h.includes('s')) y2 = Math.max(y + m, Math.min(TR.H, y2 + dy)); }
    E.r.box = [Math.round(x), Math.round(y), Math.round(x2 - x), Math.round(y2 - y)]; E.moved = true; trSvgOnly(); return; }
  if (!TR.drag || !$('trSvg')) return; TR.drag.b = trPt(e); const r = $('trSvg').querySelector('rect:last-child'); if (r){ const a = TR.drag.a, b = TR.drag.b; r.setAttribute('x', Math.min(a[0], b[0])); r.setAttribute('y', Math.min(a[1], b[1])); r.setAttribute('width', Math.abs(b[0]-a[0])); r.setAttribute('height', Math.abs(b[1]-a[1])); } else renderPlan(); });
document.addEventListener('pointerup', () => { TR.pqDrag = null; });
document.addEventListener('pointerup', () => {
  if (TR.edit){ const E = TR.edit; TR.edit = null; if (E.moved){ E.r.edited = true; renderPlan(); } return; }
  if (!TR.drag) return; const {a, b} = TR.drag; TR.drag = null; const w = Math.abs(b[0]-a[0]), h = Math.abs(b[1]-a[1]);
  if (w < 20 || h < 20){ renderPlan(); return; } addTraced([Math.min(a[0], b[0]), Math.min(a[1], b[1]), w, h]); });

LK.on('click', '#useSample', () => { traceLoadUrl(PLAN_IMG, 'Sample 2BHK').then(() => runAuto()).catch(err => toast(err.message)); }, 'plan');
LK.on('change', '#upl', (e, el) => { if (!el.files || !el.files[0]) return; const f = el.files[0]; toast('Opening ' + f.name + '…'); traceLoadFile(f).then(() => runAuto()).catch(err => toast('Could not open the plan: ' + err.message)); }, 'plan');
LK.on('click', '#trAuto', () => runAuto(), 'plan');
// perspective: show the plain photo with the 4 corners to drag; Straighten warps it into a rectangle and reads it again
function perspSvg(){ const q = TR.pq, r = Math.max(TR.W, TR.H) / 70;
  return `<polygon points="${q.map(p => p.join(',')).join(' ')}" fill="#ECB22E" fill-opacity=".08" stroke="#ECB22E" stroke-width="3" vector-effect="non-scaling-stroke"/>` +
    q.map((p, i) => `<circle data-pq="${i}" cx="${p[0]}" cy="${p[1]}" r="${r}" fill="#fff" stroke="#ECB22E" stroke-width="3" vector-effect="non-scaling-stroke" style="cursor:move"/>`).join(''); }
LK.on('click', '#trPersp', () => { if (TR.busy) return; const had = TR.quad; TR.pq = []; traceRender();   // shows the photo as taken
  TR.pq = had ? had.map(p => p.slice()) : guessQuad(); TR.sel = null; renderPlan(); }, 'plan');
LK.on('click', '#trPqOk', () => { const q = TR.pq, d = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
  if (d(q[0], q[1]) < 40 || d(q[0], q[3]) < 40){ toast('Spread the corners over the whole plan.'); return; }
  TR.quad = q.map(p => p.slice()); TR.pq = null; TR.turned = true; traceRender(); runAuto(); }, 'plan');
LK.on('click', '#trPqNo', () => { TR.pq = null; traceRender(); renderPlan(); }, 'plan');
LK.on('click', '#trPqOff', () => { TR.pq = null; TR.quad = null; traceRender(); runAuto(); }, 'plan');
LK.on('keydown', null, e => {
  if (S.screen !== 'plan' || !TR.sel || e.target.matches('input,select,textarea')) return false;
  const r = TR.rooms.find(x => x.id === TR.sel), d = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]}[e.key]; if (!r || !d) return false;
  e.preventDefault(); const st = e.altKey ? 1 : 4;
  if (e.shiftKey){ r.box[2] = Math.max(15, r.box[2] + d[0]*st); r.box[3] = Math.max(15, r.box[3] + d[1]*st); } else { r.box[0] += d[0]*st; r.box[1] += d[1]*st; }
  r.edited = true; trSvgOnly(); clearTimeout(TR.kt); TR.kt = setTimeout(renderPlan, 400);
}, 'plan');
LK.on('change', '#trAI', (e, el) => { TR.useAI = el.checked; runAuto(); }, 'plan');
LK.on('click', '#redoPlan', () => { TR.cv = null; TR.src = null; TR.rooms = []; renderPlan(); }, 'plan');
LK.on('click', '[data-trmode]', (e, el) => { TR.mode = el.dataset.trmode; renderPlan(); }, 'plan');
LK.on('click', '[data-trrot]', (e, el) => { if (TR.busy) return; TR.rot = (TR.rot + (+el.dataset.trrot) + 360) % 360; TR.turned = true; TR.quad = null; TR.pq = null; traceRender(); runAuto(); }, 'plan');
LK.on('change', '#trFine', (e, el) => { if (TR.busy) return; TR.fine = +el.value; TR.quad = null; TR.pq = null; traceRender(); runAuto(); }, 'plan');
LK.on('change', '#trGap', (e, el) => { traceGap(el.value); renderPlan(); }, 'plan');
LK.on('click', '#trUndo', () => { TR.rooms.pop(); TR.sel = null; renderPlan(); }, 'plan');
LK.on('click', '[data-trdel]', (e, el) => { TR.rooms = TR.rooms.filter(r => r.id !== el.dataset.trdel); renderPlan(); }, 'plan');
LK.on('click', '[data-trsel]', (e, el) => { if (e.target.closest('select,input,button')) return false; TR.sel = el.dataset.trsel; renderPlan(); }, 'plan');
LK.on('change', '[data-trtype]', (e, el) => { const r = TR.rooms.find(x => x.id === el.dataset.trtype); r.type = el.value; r.name = ROOM_TYPE[r.type].l.split(' /')[0]; renderPlan(); }, 'plan');
LK.on('change', '[data-trsize]', (e, el) => { const r = TR.rooms.find(x => x.id === el.dataset.trsize), v = el.value.trim();
  if (!v){ r.size = null; r.st = 'need'; renderPlan(); return; }
  const lab = parseLabel(v.replace(/×/g, 'x')); if (!lab.size){ toast('Type it like 10\'0" x 12\'6" or 3000 x 3600.'); return; } r.size = lab.size; r.st = 'typed'; renderPlan(); }, 'plan');
LK.on('click', '#trBuild', () => {
  const p = P(); let rs;
  try { rs = traceToPlan(); } catch (err){ toast(err.message); return; }
  const prev = p.read ? {plan: p.plan, items: p.items, loose: p.loose, opt: p.opt} : null;   // a rebuild can be undone once
  traceKeep(p);
  p.plan = blankPlan(); p.plan.facing = ({top:'N', right:'E', bottom:'S', left:'W'})[(TR.aiInfo || {}).door] || 'E'; syncPlan();
  const U = rs.reduce((b, r) => ({x0:Math.min(b.x0, r.r[0]), y0:Math.min(b.y0, r.r[1]), x1:Math.max(b.x1, r.r[0]+r.r[2]), y1:Math.max(b.y1, r.r[1]+r.r[3])}), {x0:1e9, y0:1e9, x1:-1e9, y1:-1e9});
  rs.forEach(r => { const room = addRoom(r.type, r.r[0], r.r[1], r.r[2], r.r[3], U); // keep the name printed on the plan
    if (r.name && !/^Room \d/.test(r.name) && !p.plan.rooms.some(o => o !== room && o.name === r.name)) room.name = r.name; });
  autoOpenings(p.plan); p.items = {standard:[], saver:[], storage:[]}; p.loose = {standard:[], saver:[], storage:[]}; p.opt = 'standard';
  furnishAll(); p.read = true; p.upd = 'Today'; syncPlan(); ST.view = null; ST.sel = null; ST.proj = null;
  go('studio');
  if (prev) toast(rs.length + ' rooms rebuilt from your tracing.', {label: 'Undo', fn: () => { Object.assign(p, prev); syncPlan(); ST.view = null; ST.sel = null; LK.save(); go('studio'); toast('Previous Studio plan restored.'); }});
  else toast(rs.length + ' rooms built from your plan and furnished. Check doors and windows.');
}, 'plan');
LK.screen('plan', {show(){ aiReady().then(ok => { TR.aiOk = ok; if (S.screen === 'plan') renderPlan(); }); renderPlan(); }});
document.addEventListener('dragover', e => { if (e.target.closest && e.target.closest('#dropZone')) e.preventDefault(); });
document.addEventListener('drop', e => { if (!(e.target.closest && e.target.closest('#dropZone'))) return; e.preventDefault(); const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return;
  traceLoadFile(f).then(() => runAuto()).catch(err => toast('Could not open the plan: ' + err.message)); });

// ---------- back to tracing from the Studio ----------
// The traced picture (as drawn, max 1600 px) and the room boxes are kept with the project (P().trace),
// so the tracing can be reopened and corrected at any time, also after a refresh.
function traceKeep(p){
  if (!TR.cv) return;
  p.trace = {img: TR.cv.toDataURL('image/jpeg', .85), name: TR.name, gap: TR.gap, aiInfo: TR.aiInfo || null,
    rooms: TR.rooms.map(r => ({id: r.id, box: r.box.slice(), name: r.name, type: r.type, size: r.size, st: r.st, src: r.src, edited: r.edited}))};
}
function traceRestore(p){
  return new Promise((res, rej) => {
    const t = p.trace, img = new Image();
    img.onload = () => { traceSetSource(img, t.name); TR.gap = t.gap || TR.gap; TR.aiInfo = t.aiInfo; TR.rooms = t.rooms.map(r => Object.assign({}, r, {box: r.box.slice()})); TR.sel = null; res(); };
    img.onerror = () => rej(new Error('The saved plan picture could not be opened.'));
    img.src = t.img;
  });
}
LK.hook('studio.shown', p => { const b = $('stRetrace'); if (b) b.hidden = !(p && p.trace); });
LK.hook('studio.next', (list, p) => p.trace ? list.concat(`<button type="button" data-next="retrace"><i>↩</i><b>Back to tracing</b><span>Fix the rooms read from your plan</span></button>`) : list);
LK.on('click', '[data-next="retrace"]', () => {
  modal(`<div class="mb"><h3>Back to tracing?</h3><p style="color:var(--ink2);margin:0">Your traced rooms open again so you can move, resize, add or remove them. Nothing changes until you press <b>Build plan → Studio</b>; that rebuilds the Studio plan (walls, doors, units) from the tracing, and you can undo the rebuild once.</p>
    <div class="row"><button class="btn" data-close>Stay in Studio</button><button class="btn gold" id="trBackGo">Open tracing</button></div></div>`);
}, 'plan');
LK.on('click', '#trBackGo', async () => {
  closeModal();
  try { await traceRestore(P()); go('plan'); toast('Tracing opened. Fix the rooms, then Build plan → Studio.'); }
  catch (e) { toast(e.message); }
}, 'plan');
LK.on('click', '#trToStudio', () => go('studio'), 'plan');
