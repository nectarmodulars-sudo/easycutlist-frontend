/* LayoutKaro · 3D screen
   House in 3D: dollhouse / low / full walls, realistic look, room zoom, item list, walk-through.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
function renderList(){
  const rooms = ['Kitchen','Hall','Bed 1','Pooja','Bed 2'];
  $('cnt').textContent = ITEMS().length + ' Cutlist items';
  $('list').innerHTML = rooms.map(r => `<div class="grp">${r}</div>` +
    ITEMS().filter(i => i.room===r).map(i => `<button type="button" class="it${i.id===selId?' on':''}" data-id="${i.id}"><span class="sw" style="background:${lam(i.lam).c}"></span><span class="m"><b>${esc(i.name)}</b><span>${i.W} × ${i.H}${i.loft?' + '+i.loft:''} × ${i.D}</span></span><span class="chip gold">ASM</span></button>`).join('') +
    LOOSE().filter(l => l.room===r).map(l => `<div class="it" style="cursor:default"><span class="sw" style="background:#8A8A92"></span><span class="m"><b>${esc(l.name)}</b><span>loose furniture</span></span><span class="chip">Not quoted</span></div>`).join('')).join('');
  const it = byId(selId), box = $('selbox');
  if (!it){ box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<h3>${esc(it.name)}</h3><div class="kvg"><span>Cutlist item</span><b>${TYPES[it.type].l}</b><span>Size</span><b>${it.W} × ${it.H}${it.loft?' + '+it.loft:''} × ${it.D} mm</b><span>Laminate</span><b>${lam(it.lam).code} · ${esc(lam(it.lam).name)}</b><span>Quote basis</span><b>${sqft(it).toFixed(1)} ${it.type==='base'&&kitchenBasis==='rft'?'running ft':'sq ft'}</b></div>
    <div class="acts"><button class="btn gold" data-edit="${it.id}">Open in editor</button><button class="btn" data-s="drawings">Room drawings</button></div>`;
}

LK.on('click', '.it[data-id]', (e, el) => { selId = el.dataset.id; renderList(); highlight(); }, '3D');
LK.on('click', '[data-room]', (e, el) => { if (!R1 || walking) return; document.querySelectorAll('[data-room]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); frameRoom(el.dataset.room); }, '3D');
LK.on('click', '[data-look]', (e, el) => { real = el.dataset.look === 'real'; document.querySelectorAll('[data-look]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); [R1, R2].forEach(applyLook); if (R1) buildHouse(); if (R2 && S.screen === 'editor') draw2(); }, '3D');
LK.on('click', '[data-walls]', (e, el) => { if (!R1 || walking) return; doll = el.dataset.walls === 'doll'; wallsLow = el.dataset.walls === 'low'; setWallBtns(); buildHouse(); frameRoom('all'); document.querySelectorAll('[data-room]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.room === 'all'))); }, '3D');
LK.on('click', '#walkBtn', () => walk(), 'walk-through');
LK.on('click', '#recBtn', () => toast('Video recording comes with the server render (HD walk-through, 2 credits).'), 'walk-through');
LK.screen('three', {show(){ init3D(); if (R1){ R1.size(); buildHouse(); } renderList(); }});
