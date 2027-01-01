/* LayoutKaro · Quote PDF · customer details
   Asked every time before the PDF: customer, site, quote no., date, validity, note, and what to attach
   (unit pictures, 2D / 3D layout, room views). Saved per project (P().cust).
   Uses: company, quote-pdf
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- customer details, asked every time before the PDF ----------
const PDF_INC = [['roomTot','Room-wise totals'], ['unit','3D picture of each unit'], ['plan2d','Full 2D layout'], ['plan3d','Full 3D layout'], ['rooms','3D view of each room']];
function custModal(){
  const p = P(), c = p.cust = Object.assign({name: $('qc').value || p.client || '', phone:'', email:'', site:'', ref:'', valid:'15', note:''}, p.cust || {});
  const inc = c.inc = Object.assign({roomTot:true, unit:true, plan2d:true, plan3d:true, rooms:true}, c.inc || {});
  const f = (k, l, ph, ta) => `<label class="co-f">${l}${ta ? `<textarea class="t" data-cu="${k}" rows="2" placeholder="${ph||''}">${esc(c[k])}</textarea>` : `<input class="t" data-cu="${k}" value="${esc(c[k])}" placeholder="${ph||''}">`}</label>`;
  modal(`<div class="mb co-m"><div class="row" style="justify-content:space-between;align-items:center"><h3>Customer details</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <p style="margin:0;color:var(--ink2);font-size:13px">Printed on this quotation and saved with the project. <a href="#" id="cuCo" style="color:var(--gold)">Edit company details</a></p>
    <div class="co-g">${f('name','Customer name *','e.g. Mr. Kulkarni')}${f('phone','Phone','')}${f('email','Email','')}${f('ref','Quote no.','')}</div>
    ${f('site','Site address','Flat, building, area, city', true)}
    <div class="co-g">${f('valid','Valid for (days)','15')}<label class="co-f">Quote date<input class="t" data-cu="date" type="date" value="${c.date || new Date().toISOString().slice(0,10)}"></label></div>
    ${f('note','Note for the customer (optional)','e.g. Rates include 18 mm BWP ply for kitchen', true)}
    <div class="co-f">Attach to the quotation</div><div class="cu-inc">${PDF_INC.filter(([k]) => k === 'unit' || k === 'roomTot' || (PLAN().rooms || []).length).map(([k, l]) => `<label><input type="checkbox" data-inc="${k}" ${inc[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" id="cuGo">Make PDF</button></div></div>`);
  $('mcard').classList.add('wide');
  const r = document.querySelector('[data-cu="ref"]'); if (r && !r.value) r.value = $('qn').value;
}
LK.on('click', '#cuCo', e => { e.preventDefault(); companyModal(custModal); }, 'quote');
LK.on('click', '#cuGo', () => {
  const p = P(), c = p.cust; document.querySelectorAll('[data-cu]').forEach(i => c[i.dataset.cu] = i.value.trim());
  document.querySelectorAll('[data-inc]').forEach(i => c.inc[i.dataset.inc] = i.checked);
  if (!c.name){ toast('Add the customer name.'); return; }
  p.client = c.name; $('qc').value = c.name; LK.save(); closeModal(); makeQuotePdf(true);
}, 'quote');
