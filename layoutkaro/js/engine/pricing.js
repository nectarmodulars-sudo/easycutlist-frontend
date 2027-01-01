/* LayoutKaro · pricing
   Rate card, discount, installation, GST and totals for the quotation.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const RATES = {}; Object.keys(TYPES).forEach(k => RATES[k] = TYPES[k].rate);
let disc = 5, inst = 8, gst = 18;
// rate card, discount, install, GST and kitchen basis are kept per project (P().qset)
const QSET_DEF = {rates: Object.assign({}, RATES), disc: 5, inst: 8, gst: 18, kb: 'sqft', rft: 6000};
function qLoad(){ const p = P(); if (!p) return; const q = p.qset || {}; Object.assign(RATES, QSET_DEF.rates, q.rates || {});
  disc = q.disc ?? QSET_DEF.disc; inst = q.inst ?? QSET_DEF.inst; gst = q.gst ?? QSET_DEF.gst; kitchenBasis = q.kb || QSET_DEF.kb; rftRate = q.rft ?? QSET_DEF.rft; }
function qKeep(){ const p = P(); if (!p) return; p.qset = {rates: Object.assign({}, RATES), disc, inst, gst, kb: kitchenBasis, rft: rftRate}; LK.save(); }
// quote overrides on a unit: qOv (qty), rOv (final rate), hwOv (hardware ₹), noQuote (left out of the quote)
const qtyOf = it => it.qOv != null ? +it.qOv : sqft(it);
const baseRate = it => (it.type==='base' && kitchenBasis==='rft') ? rftRate : RATES[it.type];
const factorOf = it => FINISH[it.fin].f * CARCASS[it.car].f;
const rateOf = it => it.rOv != null ? +it.rOv : baseRate(it) * factorOf(it);
const hwOf = it => it.hwOv != null ? +it.hwOv : hardware(it).reduce((a,h)=>a+h[1]*h[2],0);
function price(it){ return qtyOf(it) * rateOf(it); }
// extra quote lines typed by hand (not in the layout), per project and layout style
const QX = () => { const p = P(); p.qx = p.qx || {}; return p.qx[p.opt] = p.qx[p.opt] || []; };
const QITEMS = () => ITEMS().filter(i => !i.noQuote);
const xWood = x => (+x.qty||0) * (+x.rate||0);
// hardware in the quote: 'sep' own column · 'inc' folded into the rate · 'off' not quoted
const HWM = () => P().hwMode || 'sep';
function totals(){
  qLoad();
  let sub = 0, hw = 0;
  QITEMS().forEach(it => { sub += price(it); hw += hwOf(it); });
  QX().forEach(x => { sub += xWood(x); hw += +x.hw||0; });
  if (HWM() === 'off') hw = 0;
  const base = sub+hw, d = base*disc/100, ins = (base-d)*inst/100, tx = base-d+ins, g = tx*gst/100;
  return {sub, hw, d, ins, g, total: tx+g};
}

// the room an item is listed under in the quote: moved there (quote only) or the room it stands in
const qRoomOf = it => it.qRoom || it.room;
// order of rooms in the quote: as the lines come, then rooms made in the quote that are still empty
function qRoomOrder(){ const its = QITEMS(), xs = QX(), qr = P().qrooms || [], o = [];
  // rooms keep their place (where the units stand), rooms a line was moved to come after, then empty quote rooms
  [...its.map(i => i.room), ...xs.map(x => x.room), ...its.map(qRoomOf), ...qr].forEach(r => { if (!o.includes(r)) o.push(r); });
  return o.filter(r => qr.includes(r) || its.some(i => qRoomOf(i) === r) || xs.some(x => x.room === r)); }
// room-wise totals for the quote and its PDF, in quote order: [{room, n, amt}] (amount incl. hardware unless hardware is off)
function roomTotals(){
  const off = HWM() === 'off', its = QITEMS(), xs = QX(), order = qRoomOrder();
  return order.map(r => { const a = its.filter(i => qRoomOf(i) === r), b = xs.filter(x => x.room === r);
    return {room: r || 'Other', n: a.length + b.length,
      amt: a.reduce((s, it) => s + price(it) + (off ? 0 : hwOf(it)), 0) + b.reduce((s, x) => s + xWood(x) + (off ? 0 : +x.hw || 0), 0)}; })
    .filter(t => t.n);
}
