/* LayoutKaro · Layouts screen
   Three generated layouts, comparison, drag/rotate on the 2D plan, clash checks.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
let laySel = null, drag = null;
function renderOpts(){
  const p = P();
  $('opts').innerHTML = Object.keys(OPTIONS).map(k => {
    const m = metrics(p.items[k], p.loose[k]);
    return `<button type="button" class="opt" data-opt="${k}" aria-pressed="${p.opt===k}"><b>${OPTIONS[k].name}</b><span>${OPTIONS[k].tag}</span>
      <span class="kp"><i>${m.free}% floor free</i><i>≈${m.store} cu ft storage</i><i>sleeps ${m.sleeps}</i><i>seats ${m.seats}</i></span></button>`;
  }).join('');
}
function checks(){
  const items = ITEMS(), loose = LOOSE(), out = [];
  const R = (it) => { const f = footprint(it); return [it.x, it.y, f.w, f.d]; };
  const ov = (a, b, tol) => a[0] < b[0]+b[2]-tol && b[0] < a[0]+a[2]-tol && a[1] < b[1]+b[3]-tol && b[1] < a[1]+a[3]-tol;
  const floor = items.filter(i => i.type!=='wall' && !(i.type==='tv'));
  const bad = new Set();
  items.forEach(it => { const r = R(it), rm = ROOMS[it.room]; if (r[0] < rm[0]-.5 || r[1] < rm[1]-.5 || r[0]+r[2] > rm[0]+rm[2]+.5 || r[1]+r[3] > rm[1]+rm[3]+.5){ out.push(`${it.name} sticks out of ${it.room}.`); bad.add(it.id); } });
  for (let i=0;i<floor.length;i++) for (let j=i+1;j<floor.length;j++) if (ov(R(floor[i]), R(floor[j]), 1)){ out.push(`${floor[i].name} overlaps ${floor[j].name}.`); bad.add(floor[i].id); bad.add(floor[j].id); }
  floor.forEach(it => loose.forEach(l => { if (ov(R(it), [l.x,l.y,l.w,l.d], 1)){ out.push(`${it.name} overlaps ${l.name}.`); bad.add(it.id); } }));
  floor.forEach(it => SWINGS.forEach(s => { if (ov(R(it), s.r, 2)){ out.push(`${it.name} blocks the ${s.n} swing.`); bad.add(it.id); } }));
  return {out, bad};
}
function renderPlan2D(){
  const items = ITEMS(), loose = LOOSE(), {out, bad} = checks();
  let s = `<svg id="p2" viewBox="-14 -14 295 319" role="img" aria-label="Furniture plan, drag to move">
    <rect x="0" y="0" width="267" height="291" fill="#2B3440"/>`;
  Object.keys(ROOMS).forEach(k => { const [x,y,w,h] = ROOMS[k]; s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#FFFFFF"/>`; });
  [[129,133.5,9,48],[39,81,30,9],[147,129,34,4.5],[147,181.5,34,4.5],[202.5,140,4.5,30],[33,282,45,9]].forEach(([x,y,w,h]) => s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#FFFFFF"/>`);
  [[0,44,9,30],[147,0,37,9],[0,181,9,76],[81,282,46,9],[144,282,35,9],[258,147,9,25]].forEach(([x,y,w,h]) => s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#F6F4EF" stroke="#7FB7E6" stroke-width="1"/>`);
  SWINGS.forEach(sw => { const [x,y,w,h] = sw.r; s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#9AA3AE" stroke-width=".6" stroke-dasharray="2 2"/>`; });
  Object.keys(ROOMS).forEach(k => { if (k==='Lobby') return; const [x,y,w,h] = ROOMS[k]; s += `<text x="${x+w/2}" y="${y+h/2}" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-size="7" font-weight="800" fill="#B9C0C8">${k.toUpperCase()}</text>`; });
  loose.forEach(l => s += `<rect x="${l.x}" y="${l.y}" width="${l.w}" height="${l.d}" rx="2" fill="#D9DCE0" stroke="#9AA3AE" stroke-width=".8"/><text x="${l.x+l.w/2}" y="${l.y+l.d/2+2}" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-size="4.6" fill="#5B6676">${esc(l.name.split(',')[0])}</text>`);
  const order = items.filter(i => i.type==='wall').concat(items.filter(i => i.type!=='wall'));
  order.forEach(it => {
    const f = footprint(it), wallHung = it.type==='wall', isBad = bad.has(it.id), on = laySel===it.id;
    const fill = wallHung ? 'none' : lam(it.lam).c, st = isBad ? '#E0245E' : (on ? '#C98A12' : '#7A5A1E');
    // front edge marker
    const fx = {N:[it.x,it.y+f.d,f.w,1.4], S:[it.x,it.y-0.2,f.w,1.4], E:[it.x-0.2,it.y,1.4,f.d], W:[it.x+f.w-1.2,it.y,1.4,f.d]}[it.face];
    s += `<g class="dr" data-id="${it.id}" style="cursor:grab"><rect x="${it.x}" y="${it.y}" width="${f.w}" height="${f.d}" fill="${fill}" fill-opacity="${wallHung?0:.85}" stroke="${st}" stroke-width="${on||isBad?1.6:.8}" ${wallHung?'stroke-dasharray="3 2"':''}/>
      ${wallHung?'':`<rect x="${fx[0]}" y="${fx[1]}" width="${fx[2]}" height="${fx[3]}" fill="#1D1D20"/>`}
      <text x="${it.x+f.w/2}" y="${it.y+f.d/2+1.6}" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-size="${Math.min(5, Math.max(3.2, f.w/10))}" font-weight="700" fill="${wallHung?'#7A5A1E':(lam(it.lam).c==='#EEEAE2'||lam(it.lam).c==='#8FA58A'?'#1B2430':'#FFFFFF')}" pointer-events="none">${esc(it.name.split(' ')[0] + (it.name.split(' ')[1] ? ' ' + it.name.split(' ')[1] : ''))}</text></g>`;
  });
  s += '</svg>';
  $('plan2d').innerHTML = s;
  $('warnBox').innerHTML = out.length ? out.map(o => `<div>⚠ ${esc(o)}</div>`).join('') : `<div class="ok">✓ No clashes. All pieces sit inside their rooms and clear of door swings.</div>`;
  const it = laySel && byId(laySel);
  $('rotBtn').disabled = !it;
  $('laySel').innerHTML = it ? `<div class="kvg"><span>Item</span><b>${esc(it.name)}</b><span>Cutlist item</span><b>${TYPES[it.type].l}</b><span>Size</span><b>${it.W} × ${it.H} × ${it.D}</b><span>Faces</span><b>${{N:'north',S:'south',E:'east',W:'west'}[it.face]}</b><span>Position</span><b>${Math.round(it.x)}", ${Math.round(it.y)}"</b></div>
    <div class="acts" style="margin-top:10px"><button class="btn sm gold" data-edit="${it.id}">Open in editor</button><button class="btn sm" id="rot2">⟳ Rotate</button></div>` : `<p style="margin:0;color:var(--ink2);font-size:13px">Tap a piece on the plan.</p>`;
}
function svgPt(e){ const svg = $('p2'), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); }
$('plan2d').addEventListener('pointerdown', e => {
  const g = e.target.closest('.dr'); if (!g) { return; }
  const it = byId(g.dataset.id); laySel = it.id; selId = it.id;
  const p = svgPt(e); drag = {id:it.id, dx:p.x-it.x, dy:p.y-it.y, moved:false};
  $('plan2d').setPointerCapture(e.pointerId); renderPlan2D(); e.preventDefault();
});
$('plan2d').addEventListener('pointermove', e => {
  if (!drag) return; const it = byId(drag.id), p = svgPt(e);
  it.x = Math.round(p.x - drag.dx); it.y = Math.round(p.y - drag.dy); drag.moved = true;
  const g = document.querySelector(`#p2 .dr[data-id="${it.id}"]`); if (g){ const f = footprint(it); g.setAttribute('transform', ''); renderPlan2D(); }
});
$('plan2d').addEventListener('pointerup', () => { if (drag && drag.moved){ addItem3D(byId(drag.id)); renderOpts(); } drag = null; });
function rotateSel(){
  const it = byId(laySel); if (!it) return;
  const f0 = footprint(it), cx = it.x+f0.w/2, cy = it.y+f0.d/2;
  it.face = {N:'E',E:'S',S:'W',W:'N'}[it.face];
  const f = footprint(it); it.x = Math.round(cx-f.w/2); it.y = Math.round(cy-f.d/2);
  addItem3D(it); renderPlan2D(); renderOpts();
}
$('rotBtn').onclick = rotateSel;
LK.on('keydown', null, e => { if ((e.key==='r'||e.key==='R') && S.screen==='layouts' && laySel && !e.target.matches('input,select,textarea')) { rotateSel(); return; } return false; }, 'layouts');
LK.on('click', '.opt[data-opt]', (e, el) => { P().opt = el.dataset.opt; laySel = null; if (!byId(selId)) selId = ITEMS()[0].id; if (R1) buildHouse(); renderOpts(); renderPlan2D(); }, 'layouts');
LK.on('click', '#resetLay', () => { const p = P(); p.items[p.opt] = clone(OPTIONS[p.opt].items); p.loose[p.opt] = clone(OPTIONS[p.opt].loose); laySel = null; if (R1) buildHouse(); renderOpts(); renderPlan2D(); toast('Option reset to the generated layout.'); }, 'layouts');
LK.on('click', '#rot2', () => rotateSel(), 'layouts');
LK.screen('layouts', {show(){ renderOpts(); renderPlan2D(); }});
