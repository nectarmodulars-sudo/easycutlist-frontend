/* LayoutKaro · Quote · editing lines
   Typing into the table (name, sizes, qty, rate, hardware), ↺ auto resets, delete / put back, undo / redo.
   Uses: quote-screen, engine/plan (undo)
   Hooks: emits quote.changed
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---- editing lines in the table ----
const qFind = k => k[0]==='x' ? QX().find(x => 'x' + x.id === k) : ITEMS().find(i => 'i' + i.id === k);
function qRedraw(){ LK.save(); setTimeout(() => { const a = document.activeElement, k = a && a.dataset && a.dataset.k, f = a && a.dataset && a.dataset.f; qTable(); qTotals(); LK.emit('quote.changed'); if (!(a && a.closest && a.closest('#rates'))) qRates(); if (k){ const el = document.querySelector(`#qt [data-k="${k}"][data-f="${f}"]`); el && el.focus(); } }, 0); }
LK.on('change', '#qt [data-f]', (e, el) => {
  const o = qFind(el.dataset.k), f = el.dataset.f; if (!o) return;
  pushUndo();
  const v = el.value, nv = Math.max(0, +v || 0);
  if (f==='name') o.name = v.trim() || o.name;
  else if (f==='size' || f==='unit' || f==='room') o[f] = v;
  else if (el.dataset.k[0]==='x'){ if (f==='rate' && HWM()==='inc' && +o.qty > 0) o.rate = Math.max(0, nv - (+o.hw||0) / +o.qty); else o[f] = nv; }
  else if (f==='W' || f==='H' || f==='D' || f==='loft'){ const mm = fromU(v); if (!isFinite(mm) || (f!=='loft' && mm < 50)){ toast(isFinite(mm) ? 'Size must be at least 50 mm.' : 'Could not read that size. Try 2438, 243.8 cm or 8\' 0".'); qTable(); return; } o[f] = Math.max(0, mm); }
  else if (f==='qty') o.qOv = nv; else if (f==='rate') o.rOv = HWM()==='inc' && qtyOf(o) > 0 ? Math.max(0, nv - hwOf(o) / qtyOf(o)) : nv; else if (f==='hw') o.hwOv = nv;
  qRedraw();
}, 'quote');
LK.on('keydown', '#qt input[data-f]', (e, el) => { if (e.key !== 'Enter') return false; el.blur(); }, 'quote');
LK.on('click', '[data-reset]', (e, el) => { const [k, f] = el.dataset.reset.split(':'), o = qFind(k); if (!o) return; pushUndo(); delete o[{qty:'qOv', rate:'rOv', hw:'hwOv'}[f]]; qRedraw(); }, 'quote');
LK.on('click', '[data-qdel]', (e, el) => {
  const k = el.dataset.qdel, o = qFind(k); if (!o) return;
  pushUndo();
  if (k[0]==='x'){ const a = QX(); a.splice(a.indexOf(o), 1); }
  else o.noQuote = true;
  toast((k[0]==='x' ? 'Line deleted.' : 'Removed from the quote (unit stays in the layout).'), {label:'Undo', fn: qUndo});
  qRedraw();
}, 'quote');
LK.on('click', '[data-qback]', (e, el) => { const it = byId(el.dataset.qback); if (!it) return; pushUndo(); delete it.noQuote; qRedraw(); }, 'quote');
function qUndo(){ if (undo()){ renderQuote(); LK.emit('quote.changed'); LK.save(); toast('Undone.'); } else toast('Nothing to undo.'); }
function qRedo(){ if (redo()){ renderQuote(); LK.emit('quote.changed'); LK.save(); toast('Redone.'); } else toast('Nothing to redo.'); }
LK.on('click', '#qUndo', qUndo, 'quote');
LK.on('click', '#qRedo', qRedo, 'quote');
LK.on('keydown', null, e => {
  if (S.screen !== 'quote' || e.target.matches('input,select,textarea')) return false;
  const k = e.key, ctrl = e.ctrlKey || e.metaKey; if (!ctrl) return false;
  if ((k === 'z' || k === 'Z') && !e.shiftKey){ e.preventDefault(); qUndo(); return; }
  if (k === 'y' || k === 'Y' || ((k === 'z' || k === 'Z') && e.shiftKey)){ e.preventDefault(); qRedo(); return; }
  return false;
}, 'quote');
