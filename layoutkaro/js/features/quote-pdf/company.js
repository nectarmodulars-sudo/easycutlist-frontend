/* LayoutKaro · Quote PDF · company details
   Company name, logo, contacts, GSTIN, bank and terms printed on every quotation (S.company).
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const CO_DEF = {name:'', tag:'', addr:'', phone:'', email:'', web:'', gst:'', logo:'', bank:'',
  terms:'50% advance with order, 40% before dispatch, 10% after installation.\nPrices valid for 15 days from the quote date.\nDelivery 25–30 working days after design sign-off.\nCivil, electrical and plumbing work not included unless listed.\nSizes may change slightly after site measurement.'};
const CO = () => (S.company = Object.assign({}, CO_DEF, S.company || {}));

// ---------- company details ----------
function companyModal(then){
  const c = CO(), f = (k, l, ph, t) => `<label class="co-f">${l}${t === 'ta' ? `<textarea class="t" data-co="${k}" rows="${k === 'terms' ? 5 : 2}" placeholder="${ph||''}">${esc(c[k])}</textarea>` : `<input class="t" data-co="${k}" value="${esc(c[k])}" placeholder="${ph||''}">`}</label>`;
  modal(`<div class="mb co-m"><div class="row" style="justify-content:space-between;align-items:center"><h3>Company details</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <p style="margin:0;color:var(--ink2);font-size:13px">Printed on every quotation PDF. Saved once, used for all projects.</p>
    <div class="co-logo"><div class="co-lp" id="coLogoP">${c.logo ? `<img src="${c.logo}" alt="Logo">` : 'No logo'}</div>
      <div><label class="btn sm">Upload logo<input type="file" accept="image/*" id="coLogo" hidden></label> ${c.logo ? '<button type="button" class="btn sm" id="coLogoX">Remove</button>' : ''}<small>PNG or JPG, wide logos look best.</small></div></div>
    <div class="co-g">${f('name','Company name','e.g. Nectar Modulars')}${f('tag','Tagline','e.g. Modular kitchens & wardrobes')}${f('phone','Phone')}${f('email','Email')}${f('web','Website')}${f('gst','GSTIN')}</div>
    ${f('addr','Address','Office / factory address','ta')}${f('bank','Bank details (optional)','A/c name, number, IFSC, UPI','ta')}${f('terms','Terms & conditions (one per line)','','ta')}
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" id="coSave">${then ? 'Save and make PDF' : 'Save'}</button></div></div>`);
  $('mcard').classList.add('wide');
  companyModal.then = then || null;
}
LK.on('change', '#coLogo', (e, el) => {
  const file = el.files[0]; if (!file) return;
  const img = new Image(), rd = new FileReader();
  rd.onload = () => { img.onload = () => { // shrink to max 600 px wide so the saved file stays small
    const k = Math.min(1, 600 / img.width, 240 / img.height), cv = document.createElement('canvas'); cv.width = Math.round(img.width*k); cv.height = Math.round(img.height*k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); CO().logo = cv.toDataURL('image/png');
    $('coLogoP').innerHTML = `<img src="${S.company.logo}" alt="Logo">`; }; img.src = rd.result; };
  rd.readAsDataURL(file);
}, 'quote');
LK.on('click', '#coLogoX', () => { CO().logo = ''; $('coLogoP').textContent = 'No logo'; }, 'quote');
LK.on('click', '#coSave', () => {
  const c = CO(); document.querySelectorAll('[data-co]').forEach(i => c[i.dataset.co] = i.value.trim());
  if (!c.name){ toast('Add the company name.'); return; }
  LK.save(); closeModal(); toast('Company details saved.'); if (companyModal.then) companyModal.then();
}, 'quote');
LK.on('click', '#qCo', () => companyModal(), 'quote');
LK.on('change', '#qc', (e, el) => { P().client = el.value; LK.save(); }, 'quote');
