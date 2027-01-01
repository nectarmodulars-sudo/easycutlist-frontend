/* LayoutKaro · Quote · adding
   + Add in a room: a modular unit from the presets (priced, 3D, cutting list) or a free text line.
   Uses: data/presets, quote-screen
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---- adding: a modular unit (priced, drawn in 3D, in the cutlist) or a free line (labour, accessories…) ----
LK.on('click', '[data-addline]', (e, el) => {
  const room = el.dataset.addline || ($('qAddRoom') && $('qAddRoom').value) || 'Extra';
  modal(`<div class="mb"><div class="row" style="justify-content:space-between;align-items:center"><h3>Add to ${esc(room)}</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <p style="margin:0;color:var(--ink2);font-size:13px">A <b>modular unit</b> is priced from the rate card, gets a 3D picture and goes to the cutting list. Change its size in the table after adding.</p>
    <div class="row" style="gap:8px"><input class="t" placeholder="Search units…" id="qaSearch" aria-label="Search units" style="flex:1"><button type="button" class="btn sm" data-miimport>＋ Import 3D model</button></div>
    <div class="qa-grid">${UNIT_PRESETS.map(([g, l], gi) => `<div class="qa-g"><h5>${esc(g)}</h5>${l.map((u, i) => `<button type="button" data-qaunit="${gi}:${i}" data-qaroom="${esc(room)}">${esc(u.name)}<small>${u.W}×${u.H}×${u.D}</small></button>`).join('')}</div>`).join('')}</div>
    <div class="row" style="justify-content:space-between"><span style="color:var(--ink2);font-size:13px">Not a unit? Labour, false ceiling, accessories…</span><button class="btn" data-qafree="${esc(room)}">+ Free text line</button></div></div>`);
  $('mcard').classList.add('wide');
}, 'quote');
LK.on('input', '#qaSearch', (e, el) => { const q = el.value.toLowerCase(); document.querySelectorAll('[data-qaunit]').forEach(b => b.hidden = q && !b.textContent.toLowerCase().includes(q)); }, 'quote');
LK.on('click', '[data-qafree]', (e, el) => {
  closeModal(); pushUndo(); const room = el.dataset.qafree, id = Date.now().toString(36);
  QX().push({id, room, name:'New item', size:'', qty:1, unit:'nos', rate:0, hw:0});
  renderQuote(); LK.save(); const inp = document.querySelector(`#qt [data-k="x${id}"][data-f="name"]`); if (inp){ inp.focus(); inp.select(); }
}, 'quote');
LK.on('click', '[data-qaunit]', (e, el) => {
  const [g, i] = el.dataset.qaunit.split(':').map(Number), room = el.dataset.qaroom;
  closeModal(); pushUndo();
  const it = I(Object.assign(clone(UNIT_PRESETS[g][1][i]), {id: 'Q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), room, face:'N', x:0, y:0}));
  const pr = PLAN() && PLAN().rooms ? PLAN().rooms.find(r => r.name === room) : null;
  if (pr){ const f = footprint(it); it.x = Math.round(pr.r[0] + pr.r[2]/2 - f.w/2); it.y = pr.r[1]; slideFree(it, allPieces(), pr); }
  else it.offPlan = true;   // quote-only: no place on a plan
  ITEMS().push(it); LK.save(); renderQuote();
  toast(it.name + ' added to ' + room + (pr ? '. Drag it into place in Studio.' : '.'));
  const inp = document.querySelector(`#qt [data-k="i${it.id}"][data-f="name"]`); if (inp) inp.closest('tr').scrollIntoView({block:'center'});
}, 'quote');
