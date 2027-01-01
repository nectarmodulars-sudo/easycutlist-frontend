/* LayoutKaro · Quote · screen
   The quotation screen: header fields, the table of units and extra lines, totals, rate card, hardware mode,
   revisions, share, send to Optimizer.
   Uses: engine/pricing, quote-format
   Hooks: Emits: quote.table (table redrawn), quote.changed (lines edited / undone), quote.shown.
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
function renderQuote(){
  qLoad(); const p = P();
  $('qn').value = 'NM-2611-0' + p.id.slice(1) + '4'; $('qc').value = p.client || p.name; $('qs').value = p.status; $('qk').value = kitchenBasis; $('qhw').value = HWM();
  qfmtBar(); qTable();
  $('qver').textContent = p.vers.length ? 'v' + p.vers[p.vers.length-1].v + ' saved' : 'not saved';
  $('tot').innerHTML = `<div class="qrws"><h5>Room-wise</h5><div id="t-rooms"></div></div><div class="r"><span>Woodwork</span><span id="t-sub"></span></div><div class="r"><span>Hardware</span><span id="t-hw"></span></div>
    <div class="r"><span>Discount <input id="q-disc" type="number" min="0" value="${disc}" aria-label="Discount percent"> %</span><span id="t-d"></span></div>
    <div class="r"><span>Install &amp; transport <input id="q-inst" type="number" min="0" value="${inst}" aria-label="Installation percent"> %</span><span id="t-ins"></span></div>
    <div class="r"><span>GST <input id="q-gst" type="number" min="0" value="${gst}" aria-label="GST percent"> %</span><span id="t-g"></span></div>
    <div class="r big"><span>Total</span><span id="t-total"></span></div><div class="r" style="color:var(--ink2);font-size:12px"><span id="t-n"></span><span id="t-sf"></span></div>`;
  qTotals();
  qRates();
  const w = $('qwrap'); w.classList.toggle('locked', !p.unlocked);
  let ov = w.querySelector(':scope > .lockov'); if (ov) ov.remove();
  if (!p.unlocked){ ov = document.createElement('div'); ov.className = 'lockov'; ov.style.alignItems = 'flex-start'; ov.style.paddingTop = '60px'; ov.innerHTML = lockCard('Unlock this quotation'); w.appendChild(ov); }
}
// totals numbers only: never touches the inputs, so typing is not interrupted
function qTotals(){
  qRoomSubs();
  const t = totals(), sf = QITEMS().reduce((a,i)=>a+(i.type==='base'&&kitchenBasis==='rft'?0:qtyOf(i)),0) + QX().reduce((a,x)=>a+(x.unit==='sq ft'?+x.qty||0:0),0);
  const set = (id, v) => { const e = $(id); if (e) e.textContent = v; };
  const hm = HWM(), hr = $('t-hw') && $('t-hw').parentElement, sl = $('t-sub') && $('t-sub').previousElementSibling;
  if (hr) hr.hidden = hm !== 'sep'; if (sl) sl.textContent = hm === 'inc' ? 'Woodwork incl. hardware' : hm === 'off' ? 'Woodwork (hardware not quoted)' : 'Woodwork';
  set('t-sub', '₹ ' + fmt(hm === 'inc' ? t.sub + t.hw : t.sub)); set('t-hw', '₹ ' + fmt(t.hw)); set('t-d', '− ₹ ' + fmt(t.d)); set('t-ins', '₹ ' + fmt(t.ins)); set('t-g', '₹ ' + fmt(t.g)); set('t-total', '₹ ' + fmt(t.total));
  set('t-n', (QITEMS().length + QX().length) + ' items · ' + OPTIONS[P().opt].name); set('t-sf', sf.toFixed(0) + ' sq ft');
}
function qRates(){
  $('rates').innerHTML = Object.keys(TYPES).filter(k => QITEMS().some(i => i.type===k)).map(k => `<div class="r"><label for="rt-${k}">${TYPES[k].l} <small>${TYPES[k].basis==='top'?'top area':'front area'}</small></label><input id="rt-${k}" type="number" min="0" data-rate="${k}" value="${RATES[k]}" step="50"></div>`).join('') +
    (kitchenBasis==='rft' ? `<div class="r"><label for="rt-rft">Kitchen base <small>per running ft</small></label><input id="rt-rft" type="number" min="0" data-rft="1" value="${rftRate}" step="100"></div>` : '') +
    `<div class="r"><small>Finish: laminate 1.0 · acrylic 1.2 · PU 1.5. Carcass: BWP 1.0 · HDHMR 0.95 · MR 0.9</small></div>`;
}
function qTable(){
  const its = QITEMS(), xs = QX(), gone = ITEMS().filter(i => i.noQuote);
  const rooms = qRoomOrder();
  const allRooms = [...new Set([...ITEMS().map(i => i.room), ...(PLAN && PLAN() ? (PLAN().rooms || []).map(r => r.name) : []), ...rooms, 'Extra'].filter(Boolean))];
  const roomOpts = sel => allRooms.map(r => `<option${r===sel?' selected':''}>${esc(r)}</option>`).join('');
  const hm = HWM(), sep = hm === 'sep', inc = hm === 'inc', off = hm === 'off', cols = sep ? 6 : 5;
  const dimIn = (k, it, f) => `<input class="qi qs4" data-k="${k}" data-f="${f}" value="${esc(toU(it[f]))}" title="${f === 'loft' ? 'Loft' : {W:'Width',H:'Height',D:'Depth'}[f]}" aria-label="${f}">`;
  const num = (k, v, f, cls, step) => `<input class="qi ${cls||''}" type="number" min="0" step="${step||'any'}" data-k="${k}" data-f="${f}" value="${v}" aria-label="${f}">`;
  const rs = (k, f) => `<button type="button" class="qrs" data-reset="${k}:${f}" title="Back to auto">↺ auto</button>`;
  let rows = '', n = 0;
  rooms.forEach(r => {
    rows += `<tr class="qroom"><td colspan="${cols}"><span>${esc(r||'Other')}</span><button type="button" class="qadd" data-addline="${esc(r||'Other')}">+ Add</button></td></tr>`;
    its.filter(i => qRoomOf(i)===r).forEach(it => {
      n++; const k = 'i' + it.id, f = factorOf(it), rft = it.type==='base' && kitchenBasis==='rft', hl = hardware(it), q = qtyOf(it), hwv = hwOf(it), hwPer = inc && q > 0 ? hwv / q : 0;
      rows += `<tr data-row="${it.id}"><td class="qno"><span>${n}</span><span class="qact"><button type="button" class="qib" data-qview="${it.id}:3d" title="View in 3D">3D</button><button type="button" class="qib" data-qview="${it.id}:front" title="View 2D drawing">2D</button><button type="button" class="qib" data-edit="${it.id}" title="Open in unit editor">✎</button><button type="button" class="qib del" data-qdel="${k}" title="Remove from quote">✕</button></span></td><td><input class="qi qname" data-k="${k}" data-f="name" value="${esc(it.name)}" aria-label="Item name">
          <span class="qsz">${QF().order.split('').map(d => dimIn(k, it, d) + (d === 'H' && it.loft ? '+' + dimIn(k, it, 'loft') : '')).join('×')}<small>${uSfx()}</small></span>
          <span class="sub">${lam(it.lam).code} · ${FINISH[it.fin].n} · ${CARCASS[it.car].n}</span></td>
        <td class="n">${num(k, qtyOf(it).toFixed(1), 'qty', 'qn')}<span class="sub">${it.qOv != null ? rs(k, 'qty') : rft ? 'running ft' : TYPES[it.type].basis==='top' ? 'sq ft top' : 'sq ft front'}</span></td>
        <td class="n">${num(k, Math.round(rateOf(it) + hwPer), 'rate', 'qn')}<span class="sub">${it.rOv != null ? rs(k, 'rate') : baseRate(it) + ' × ' + f.toFixed(2)}${inc && hwv ? ' + hw ' + Math.round(hwPer) : ''}</span></td>
        ${sep ? `<td class="n">${num(k, Math.round(hwv), 'hw', 'qn')}<span class="sub">${it.hwOv != null ? rs(k, 'hw') : hl.map(h => h[1] + ' ' + h[0].toLowerCase()).join(', ') || '—'}</span></td>` : ''}
        <td class="n">${fmt(price(it) + (off ? 0 : hwv))}</td></tr>`;
    });
    xs.filter(x => x.room===r).forEach(x => {
      n++; const k = 'x' + x.id, xhw = +x.hw||0, xPer = inc && +x.qty > 0 ? xhw / +x.qty : 0;
      rows += `<tr class="qx" data-xrow="${x.id}"><td class="qno"><span>${n}</span><span class="qact"><button type="button" class="qib del" data-qdel="${k}" title="Delete line">✕</button></span></td><td><input class="qi qname" data-k="${k}" data-f="name" value="${esc(x.name)}" placeholder="Item name" aria-label="Item name">
          <input class="qi qsize" data-k="${k}" data-f="size" value="${esc(x.size||'')}" placeholder="Size / note (optional)" aria-label="Size or note"><span class="sub">Room <select class="qi qu" data-k="${k}" data-f="room" aria-label="Room">${roomOpts(x.room)}</select> · not in layout</span></td>
        <td class="n">${num(k, x.qty, 'qty', 'qn')}<span class="sub"><select class="qi qu" data-k="${k}" data-f="unit" aria-label="Unit">${['sq ft','running ft','nos','lump sum'].map(u => `<option${u===x.unit?' selected':''}>${u}</option>`).join('')}</select></span></td>
        <td class="n">${num(k, Math.round((+x.rate||0) + xPer), 'rate', 'qn')}<span class="sub">per ${x.unit==='lump sum' ? 'job' : x.unit}${inc && xhw ? ' · incl. hw' : ''}</span></td>
        ${sep ? `<td class="n">${num(k, x.hw, 'hw', 'qn')}<span class="sub">hardware ₹</span></td>` : ''}
        <td class="n">${fmt(xWood(x) + (off ? 0 : xhw))}</td></tr>`;
    });
    if (its.some(i => qRoomOf(i) === r) || xs.some(x => x.room === r))
      rows += `<tr class="qsub"><td></td><td colspan="${cols-2}">${esc(r||'Other')} total</td><td class="n" data-rsub="${esc(r||'Other')}">₹ 0</td></tr>`;
  });
  rows += `<tr class="qfoot"><td colspan="${cols}"><select class="t qaddroom" id="qAddRoom" aria-label="Room for new item">${roomOpts(rooms[0] || 'Extra')}</select><button type="button" class="btn sm" data-addline="">+ Add item</button>${gone.length ? `<span class="qoff">Removed from quote: ${gone.map(i => `<button type="button" class="qrs" data-qback="${i.id}" title="Put back">${esc(i.name)} ↩</button>`).join(' ')}</span>` : ''}</td></tr>`;
  $('qt').innerHTML = `<thead><tr><th>#</th><th>Item · size</th><th class="n">Qty</th><th class="n">Rate ₹${inc ? ' <small>incl. hw</small>' : ''}</th>${sep ? '<th class="n">Hardware ₹</th>' : ''}<th class="n">Amount ₹</th></tr></thead><tbody>${rows}</tbody>`;

  qRoomSubs(); LK.emit('quote.table');}
// room subtotals: kept live while typing (qTotals runs on every edit)
function qRoomSubs(){ const m = {}; roomTotals().forEach(t => m[t.room] = t.amt);
  document.querySelectorAll('[data-rsub]').forEach(e => { e.textContent = '₹ ' + fmt(m[e.dataset.rsub] || 0); });
  const rw = $('t-rooms'); if (rw) rw.innerHTML = roomTotals().map(t => `<div class="qrw"><span>${esc(t.room)} <small>${t.n} item${t.n > 1 ? 's' : ''}</small></span><b>₹ ${fmt(t.amt)}</b></div>`).join(''); }
LK.on('input', '#qwrap input', (e, t) => {
  if (t.value === '') return;            // field being cleared: wait for a number
  const v = Math.max(0, +t.value||0);
  if (t.dataset.rate) RATES[t.dataset.rate] = v;
  else if (t.dataset.rft) rftRate = v;
  else if (t.id==='q-disc') disc = v;
  else if (t.id==='q-inst') inst = v;
  else if (t.id==='q-gst') gst = v;
  else return;
  qKeep();
  if (t.dataset.rate || t.dataset.rft) qTable();
  qTotals();
}, 'quote');
LK.on('change', '#rates input, #tot input', (e, t) => { if (t.value === ''){ t.value = t.dataset.rate ? RATES[t.dataset.rate] : t.dataset.rft ? rftRate : {'q-disc':disc,'q-inst':inst,'q-gst':gst}[t.id]; } LK.save(); }, 'quote');
LK.on('change', '#qs', (e, el) => { P().status = el.value; toast('Status: ' + el.value); }, 'quote');
LK.on('change', '#qhw', (e, el) => { pushUndo(); P().hwMode = el.value; LK.save(); qTable(); qTotals(); toast({sep:'Hardware shown in its own column.', inc:'Hardware folded into each rate.', off:'Hardware left out of the quote.'}[el.value]); }, 'quote');
LK.on('change', '#qk', (e, el) => { kitchenBasis = el.value; qKeep(); renderQuote(); }, 'quote');
LK.on('click', '#qRev', () => { const p = P(), v = p.vers.length + 1; p.vers.push({v, d:LK.today(), note: v===1 ? 'First quote' : 'Revision ' + v, tot: totals().total}); renderQuote(); toast('Saved as v' + v + '. Earlier versions stay in History.'); }, 'quote');
LK.on('click', '#qShare', () => modal(`<div class="mb"><h3>Share with client</h3><p style="margin:0;color:var(--ink2);font-size:13px">View-only link: 3D walk-through, layout and quotation. No editing, no cutting list.</p>
  <input class="t" readonly value="layoutkaro.com/s/${P().id.toLowerCase()}-7h2k" id="shareLink" aria-label="Share link"><div class="row"><button class="btn" data-close>Close</button><button class="btn gold" id="copyLink">Copy link</button></div></div>`), 'quote');
LK.on('click', '#qDxf', () => toast(P().unlocked ? 'DXF export is next on the build list.' : 'Unlock the project first.'), 'quote');
LK.on('click', '#qOpt', () => {
  const mats = {}; QITEMS().forEach(it => parts(it).forEach(p => { mats[p.m] = (mats[p.m]||0) + p.q; }));
  const total = Object.values(mats).reduce((a,b)=>a+b,0);
  modal(`<div class="mb"><h3>Send to Optimizer</h3><p style="margin:0;color:var(--ink2);font-size:13px">One cutting job with every panel from ${QITEMS().length} items, grouped by material:</p>
    <div class="tbl"><table><thead><tr><th>Material</th><th class="n">Panels</th></tr></thead><tbody>${Object.keys(mats).map(k => `<tr><td>${esc(k)}</td><td class="n">${mats[k]}</td></tr>`).join('')}<tr><td><b>Total</b></td><td class="n"><b>${total}</b></td></tr></tbody></table></div>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" data-close data-toast="Cutting job created in Optimizer: ${total} panels.">Create cutting job</button></div></div>`);
}, 'quote');


LK.screen('quote', {show: () => { renderQuote(); LK.emit('quote.shown'); }});
