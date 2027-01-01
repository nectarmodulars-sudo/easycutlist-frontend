/* LayoutKaro · Quote PDF · document
   The printable A4 quotation (opens in a new tab → Save as PDF) and the PDF button.
   Uses: company, customer, pdf-pictures, quote-format (sizeText), engine/pricing
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- the printable quotation ----------
function quoteHtml(shots, extra){
  extra = extra || {}; const pics = Object.keys(shots).length > 0;
  const p = P(), c = CO(), t = totals(), hm = HWM(), sep = hm === 'sep', inc = hm === 'inc', off = hm === 'off';
  const cu = p.cust || {}, qno = cu.ref || $('qn').value, client = cu.name || $('qc').value, its = QITEMS(), xs = QX();
  const qdate = cu.date ? new Date(cu.date + 'T00:00') : new Date(), dt = d => d.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'numeric'});
  const until = cu.valid && +cu.valid > 0 ? new Date(qdate.getTime() + cu.valid * 864e5) : null;
  const rooms = qRoomOrder();
  let n = 0, body = ''; const RT = (cu.inc || {}).roomTot === false ? [] : roomTotals();   // room-wise totals can be left out (PDF options)
  rooms.forEach(r => {
    if (!its.some(i => qRoomOf(i) === r) && !xs.some(x => x.room === r)) return;   // an empty room heading
    body += `<tr class="rm"><td colspan="${(sep ? 7 : 6) - (pics ? 0 : 1)}">${esc(r || 'Other')}</td></tr>`;
    its.filter(i => qRoomOf(i) === r).forEach(it => {
      n++; const q = qtyOf(it), hw = hwOf(it), rate = rateOf(it) + (inc && q > 0 ? hw / q : 0), l = lam(it.lam);
      const unit = it.type === 'base' && kitchenBasis === 'rft' ? 'running ft' : 'sq ft';
      const hwList = hardware(it).map(h => h[1] + ' ' + h[0].toLowerCase()).join(', ');
      body += `<tr class="it"><td class="no">${n}</td>
        ${pics ? `<td class="pic">${shots[it.id] ? `<img src="${shots[it.id]}" alt="">` : ''}</td>` : ''}
        <td><b>${esc(it.name)}</b><div class="dim">${esc(sizeText(it, true))}</div>
          <div class="sp"><span class="sw" style="background:${l.c}"></span>${esc(l.code)} ${esc(l.name || '')}</div>
          <div class="sp">Shutter: ${esc(FINISH[it.fin].n)} · Carcass: ${esc(CARCASS[it.car].n)}</div>
          ${hwList && !off ? `<div class="sp">Hardware: ${esc(hwList)}${inc ? ' (included)' : ''}</div>` : ''}</td>
        <td class="n">${q.toFixed(1)}<small>${unit}</small></td><td class="n">${fmt(rate)}</td>${sep ? `<td class="n">${fmt(hw)}</td>` : ''}<td class="n b">${fmt(price(it) + (off ? 0 : hw))}</td></tr>`;
    });
    xs.filter(x => x.room === r).forEach(x => {
      n++; const xhw = +x.hw || 0, rate = (+x.rate || 0) + (inc && +x.qty > 0 ? xhw / +x.qty : 0);
      body += `<tr class="it"><td class="no">${n}</td>${pics ? '<td class="pic"></td>' : ''}<td><b>${esc(x.name)}</b>${x.size ? `<div class="dim">${esc(x.size)}</div>` : ''}</td>
        <td class="n">${+x.qty || 0}<small>${esc(x.unit)}</small></td><td class="n">${fmt(rate)}</td>${sep ? `<td class="n">${fmt(xhw)}</td>` : ''}<td class="n b">${fmt(xWood(x) + (off ? 0 : xhw))}</td></tr>`;
    });
    const rt = RT.find(t => t.room === (r || 'Other'));
    if (rt) body += `<tr class="rs"><td colspan="${(sep ? 6 : 5) - (pics ? 0 : 1)}">${esc(r || 'Other')} total</td><td class="n">₹ ${fmt(rt.amt)}</td></tr>`;
  });
  const sum = RT.length > 1 ? `<table class="rws"><thead><tr><th>Room</th><th class="n">Items</th><th class="n">Amount ₹</th></tr></thead><tbody>${RT.map(t => `<tr><td>${esc(t.room)}</td><td class="n">${t.n}</td><td class="n">${fmt(t.amt)}</td></tr>`).join('')}
    <tr class="all"><td>All rooms</td><td class="n">${RT.reduce((a, t) => a + t.n, 0)}</td><td class="n">${fmt(RT.reduce((a, t) => a + t.amt, 0))}</td></tr></tbody></table>` : '';
  const row = (l, v, cls) => `<tr class="${cls||''}"><td>${l}</td><td class="n">${v}</td></tr>`;
  const tot = (inc ? row('Woodwork incl. hardware', '₹ ' + fmt(t.sub + t.hw)) : row('Woodwork', '₹ ' + fmt(t.sub)) + (sep ? row('Hardware', '₹ ' + fmt(t.hw)) : ''))
    + (disc ? row(`Discount ${disc}%`, '− ₹ ' + fmt(t.d)) : '') + (inst ? row(`Installation & transport ${inst}%`, '₹ ' + fmt(t.ins)) : '')
    + row(`GST ${gst}%`, '₹ ' + fmt(t.g)) + row('Total', '₹ ' + fmt(t.total), 'grand');
  const lines = s => esc(s).split('\n').filter(Boolean);
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(qno)} · ${esc(client)}</title>
<style>
@page{size:A4;margin:12mm 11mm 14mm}
*{box-sizing:border-box}body{margin:0;font:11px/1.45 'Segoe UI',Arial,sans-serif;color:#1B2430;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.bar{position:sticky;top:0;background:#151517;color:#fff;padding:10px 16px;display:flex;gap:10px;align-items:center;font-size:13px}.bar button{background:#ECB22E;border:0;border-radius:7px;padding:8px 16px;font-weight:700;cursor:pointer}
.pg{max-width:190mm;margin:0 auto;padding:10px 0}
.hd{display:flex;justify-content:space-between;gap:20px;border-bottom:3px solid #ECB22E;padding-bottom:12px}
.hd img{max-height:64px;max-width:220px;display:block;margin-bottom:6px}.co{font-size:20px;font-weight:800}.tag{color:#5B6676}.ct{color:#5B6676;font-size:10.5px;margin-top:4px}
.qb{text-align:right}.qb h1{margin:0 0 6px;font-size:22px;letter-spacing:2px;color:#151517}.qb td{padding:1px 0 1px 12px;font-size:11px}.qb td:first-child{color:#5B6676}
.to{display:flex;justify-content:space-between;margin:12px 0;padding:10px 12px;background:#F6F3EE;border-radius:6px}.to b{font-size:13px}
table.q{width:100%;border-collapse:collapse}table.q th{background:#151517;color:#fff;font-size:10px;text-transform:uppercase;letter-spacing:.5px;padding:6px;text-align:left}
table.q td{padding:7px 6px;border-bottom:1px solid #E5E1DA;vertical-align:top}.n{text-align:right;white-space:nowrap}.b{font-weight:700}.n small{display:block;color:#8A93A0;font-size:9px}
tr.rs td{font-weight:700;background:#FAFAF7;border-top:1px solid #D9D3C3;padding:5px 6px}
table.rws{width:auto;min-width:62%;margin:14px 0 6px auto;border-collapse:collapse}table.rws th,table.rws td{padding:4px 10px;border-bottom:1px solid #E7E2D6;text-align:left}table.rws th{font-size:9.5px;text-transform:uppercase;letter-spacing:.5px;color:#8A6510;background:#FBF3DF}table.rws .n{text-align:right}table.rws tr.all td{font-weight:800;border-top:1.5px solid #1B2430}
tr.rm td{background:#FBF3DF;font-weight:800;color:#8A6510;text-transform:uppercase;font-size:10px;letter-spacing:.6px;padding:5px 6px}
tr.it{page-break-inside:avoid}.no{width:18px;color:#8A93A0}.pic{width:120px}.pic img{width:112px;height:86px;object-fit:cover;border-radius:4px;border:1px solid #E5E1DA}
.dim{color:#5B6676;margin:2px 0}.sp{color:#5B6676;font-size:10px}.sw{display:inline-block;width:9px;height:9px;border-radius:2px;border:1px solid #0002;margin-right:4px;vertical-align:-1px}
.end{display:flex;gap:20px;margin-top:14px;page-break-inside:avoid}.end>div:first-child{flex:1}
table.t{width:250px;border-collapse:collapse}table.t td{padding:4px 6px}table.t tr.grand td{border-top:2px solid #151517;font-size:15px;font-weight:800;padding-top:8px}
h4{margin:12px 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:.6px;color:#8A6510}ol{margin:0;padding-left:16px;color:#3C4654}
.close{page-break-inside:avoid;break-inside:avoid}.sig{margin-top:34px;display:flex;justify-content:space-between;page-break-inside:avoid}.sig div{width:200px;border-top:1px solid #1B2430;padding-top:4px;text-align:center;color:#5B6676}
.apx{page-break-before:always;break-before:page}.apx h2{margin:0 0 10px;font-size:16px;border-bottom:3px solid #ECB22E;padding-bottom:6px}
.fig{page-break-inside:avoid;break-inside:avoid;margin-bottom:14px}.fig h3{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:#8A6510}.fig img{width:100%;border-radius:6px;border:1px solid #E5E1DA;display:block}
.p2 svg{width:100%;height:auto;max-height:235mm;border:1px solid #E5E1DA;border-radius:6px;display:block}
.rg{display:grid;grid-template-columns:1fr 1fr;gap:12px}.rg .fig{margin:0}
.ft{margin-top:16px;text-align:center;color:#8A93A0;font-size:9.5px}
@media print{.bar{display:none}.pg{padding:0}}
</style></head><body>
<div class="bar"><span style="flex:1">Quotation ready · in the print window choose <b>Save as PDF</b></span><button onclick="print()">Save as PDF / Print</button></div>
<div class="pg">
<div class="hd"><div>${c.logo ? `<img src="${c.logo}" alt="">` : ''}<div class="co">${esc(c.name)}</div>${c.tag ? `<div class="tag">${esc(c.tag)}</div>` : ''}
  <div class="ct">${[c.addr && esc(c.addr).replace(/\n/g, ', '), c.phone && '☎ ' + esc(c.phone), c.email && esc(c.email), c.web && esc(c.web), c.gst && 'GSTIN ' + esc(c.gst)].filter(Boolean).join(' · ')}</div></div>
  <div class="qb"><h1>QUOTATION</h1><table><tr><td>Quote no.</td><td><b>${esc(qno)}</b></td></tr><tr><td>Date</td><td>${dt(qdate)}</td></tr>${until ? `<tr><td>Valid till</td><td>${dt(until)}</td></tr>` : ''}${p.vers.length ? `<tr><td>Revision</td><td>v${p.vers[p.vers.length-1].v}</td></tr>` : ''}</table></div></div>
<div class="to"><div><span style="color:#5B6676">Prepared for</span><br><b>${esc(client)}</b>${cu.site ? `<br>${esc(cu.site).replace(/\n/g, ', ')}` : ''}${cu.phone || cu.email ? `<br><span style="color:#5B6676">${[cu.phone && '☎ ' + esc(cu.phone), cu.email && esc(cu.email)].filter(Boolean).join(' · ')}</span>` : ''}</div><div style="text-align:right"><span style="color:#5B6676">Project</span><br><b>${esc(p.name)}</b><br><span style="color:#5B6676">${its.length + xs.length} items · ${esc(OPTIONS[p.opt].name)}</span></div></div>
${cu.note ? `<p style="margin:0 0 10px;padding:8px 12px;border-left:3px solid #ECB22E;background:#FFFBF0">${esc(cu.note)}</p>` : ''}<table class="q"><thead><tr><th>#</th>${pics ? '<th>View</th>' : ''}<th>Item & specification</th><th class="n">Qty</th><th class="n">Rate ₹${inc ? ' (incl. hw)' : ''}</th>${sep ? '<th class="n">Hardware ₹</th>' : ''}<th class="n">Amount ₹</th></tr></thead><tbody>${body}</tbody></table>
${sum ? '<h4 style="margin:14px 0 0;text-align:right">Room-wise summary</h4>' + sum : ''}
<div class="close"><div class="end"><div>${c.terms ? `<h4>Terms & conditions</h4><ol>${lines(c.terms).map(l => `<li>${l}</li>`).join('')}</ol>` : ''}${c.bank ? `<h4>Bank details</h4><div style="white-space:pre-line;color:#3C4654">${esc(c.bank)}</div>` : ''}</div>
  <table class="t">${tot}</table></div>
<div class="sig"><div>Client signature</div><div>For ${esc(c.name)}</div></div></div>
${extra.plan2d || extra.full || (extra.rooms && extra.rooms.length) ? `<div class="apx"><h2>Design</h2>
  ${extra.plan2d ? `<div class="fig"><h3>Floor plan with furniture</h3><div class="p2">${extra.plan2d}</div></div>` : ''}
  ${extra.full ? `<div class="fig"><h3>3D layout</h3><img src="${extra.full}" alt=""></div>` : ''}
  ${extra.rooms && extra.rooms.length ? `<div class="rg">${extra.rooms.map(r => `<div class="fig sm"><h3>${esc(r.name)}</h3><img src="${r.img}" alt=""></div>`).join('')}</div>` : ''}</div>` : ''}
<div class="ft">3D pictures are for reference; final colours and finishes as per approved samples.${off ? ' Hardware not included in this quotation.' : ''}</div>
</div></body></html>`;
}

function makeQuotePdf(ready){
  if (!CO().name){ companyModal(custModal); toast('Add your company details once. They go on every quotation.'); return; }
  if (ready !== true){ custModal(); return; }
  const w = window.open('', '_blank');
  if (!w){ toast('Allow pop-ups for localhost to open the PDF.'); return; }
  w.document.write('<p style="font:15px Arial;padding:30px">Preparing quotation with 3D pictures…</p>');
  setTimeout(() => {
    try {
      const inc = Object.assign({}, (P().cust || {}).inc || {}), shots = {}, extra = {};
      if (!(PLAN().rooms || []).length) inc.plan2d = inc.plan3d = inc.rooms = false;
      if (inc.unit) QITEMS().forEach(it => { try { shots[it.id] = unitShot(it); } catch (e) { console.warn('[pdf] 3D', it.name, e); } });
      if (inc.plan2d){ try { extra.plan2d = planSvgForExport().replace(/^<\?xml[^>]*>/, ''); } catch (e) { console.warn('[pdf] plan', e); } }
      try { Object.assign(extra, houseShots(inc.plan3d, inc.rooms)); } catch (e) { console.warn('[pdf] house', e); }
      w.document.open(); w.document.write(quoteHtml(shots, extra)); w.document.close();
      setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 600);
    } catch (e) { LK.fail && LK.fail('quote', e); w.close(); toast('Could not make the PDF: ' + e.message); }
  }, 50);
}
LK.on('click', '#qPdf', () => makeQuotePdf(), 'quote');
