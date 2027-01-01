/* LayoutKaro · Quote · size format
   How sizes show and are typed in the quote: units (generic, mm, cm, m, inch, ft-in), table font size,
   order (W×H×D …). Sizes are always stored in mm. sizeText() is also used by the side panel and the PDF.
   Uses: core/store
   Hooks: emits quote.changed
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---- size display: units, font size, order (saved for all quotations) ----
const QF_UNITS = [['gen','Generic (16.5)'],['mm','Millimeters (16.5 mm)'],['cm','Centimeters (16.5 cm)'],['m','Meters (16.5 m)'],['in','Inches (16.5")'],['ftin',"Feet-inches (5' 4\")"]];
const QF_ORDER = ['WHD','HWD','WDH'];
const QF = () => (S.qfmt = Object.assign({u:'mm', font:14, order:'WHD'}, S.qfmt || {}));
const r1 = v => Math.round(v * 10) / 10;
function toU(mm){ const u = QF().u, v = +mm || 0;
  if (u === 'cm') return String(r1(v / 10)); if (u === 'm') return String(Math.round(v) / 1000); if (u === 'in') return String(r1(v / 25.4));
  if (u === 'ftin'){ const t = Math.round(v / 25.4 * 2) / 2, ft = Math.floor(t / 12), i = r1(t - ft * 12); return ft + "'" + (i ? ' ' + i + '"' : ''); }
  return String(Math.round(v)); }
function fromU(str){ const u = QF().u, s = String(str).trim().replace(/[″“”]/g, '"').replace(/[′‘’]/g, "'");
  const fi = s.match(/^(\d+(?:\.\d+)?)\s*'\s*(?:(\d+(?:\.\d+)?)\s*"?)?$/); if (fi) return Math.round(((+fi[1]) * 12 + (+fi[2] || 0)) * 25.4);
  const n = parseFloat(s); if (!isFinite(n)) return NaN;
  if (/mm$/i.test(s)) return Math.round(n); if (/cm$/i.test(s)) return Math.round(n * 10); if (/m$/i.test(s)) return Math.round(n * 1000); if (/("|in)$/i.test(s)) return Math.round(n * 25.4);
  return Math.round(u === 'cm' ? n * 10 : u === 'm' ? n * 1000 : u === 'in' ? n * 25.4 : u === 'ftin' ? n * 12 * 25.4 : n); }
const uSfx = () => ({gen:'', mm:'mm', cm:'cm', m:'m', in:'in', ftin:''})[QF().u];
const dimLabel = k => ({W:'W', H:'H', D:'D'})[k];
// "W × H (+ loft) × D" in the chosen order and unit, for text (side panel, PDF)
function sizeText(it, tags){ const o = QF().order.split(''), sf = uSfx(), val = k => toU(it[k]) + (k === 'H' && it.loft ? ' + ' + toU(it.loft) + (tags ? ' loft' : '') : '');
  return o.map(k => val(k) + (tags ? ' ' + dimLabel(k) : '')).join(' × ') + (sf ? ' ' + sf : ''); }
function qfmtBar(){ const q = QF();
  $('qfmt').innerHTML = `<label>units <select class="t" id="qfU" aria-label="Size units">${QF_UNITS.map(([k, l]) => `<option value="${k}"${k === q.u ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <span class="qf-f">font <button type="button" class="btn sm" data-qff="-1" aria-label="Smaller text">−</button><b>${q.font}</b><button type="button" class="btn sm" data-qff="1" aria-label="Bigger text">+</button></span>
    <label>format <button type="button" class="btn sm qf-o" id="qfO" title="Change the order of sizes">${q.order.split('').join('×')}</button></label>`;
  $('qt').style.fontSize = q.font + 'px'; }
LK.on('change', '#qfU', (e, el) => { QF().u = el.value; LK.save(); qfmtBar(); qTable(); LK.emit('quote.changed'); }, 'quote');
LK.on('click', '[data-qff]', (e, el) => { const q = QF(); q.font = Math.max(10, Math.min(20, q.font + +el.dataset.qff)); LK.save(); qfmtBar(); }, 'quote');
LK.on('click', '#qfO', () => { const q = QF(); q.order = QF_ORDER[(QF_ORDER.indexOf(q.order) + 1) % QF_ORDER.length]; LK.save(); qfmtBar(); qTable(); LK.emit('quote.changed'); }, 'quote');
