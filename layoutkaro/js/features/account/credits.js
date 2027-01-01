/* LayoutKaro · Credits screen
   Balance, credit packs, monthly plans, checkout (Razorpay in "api" mode), credit history.
   Prices come from js/config.js, the same file the website pricing page uses.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const PACKS = LK_CONFIG.packs, PLANS = LK_CONFIG.plans;
function renderCredits(){
  $('packs').innerHTML = PACKS.map((k,i) => `<div class="pk ${k.pop?'pop':''}">${k.pop?'<span class="badge">Most popular</span>':''}${k.bv?'<span class="badge bv">Best value</span>':''}
    <h3>${k.t}</h3><div class="pr">₹${fmt(k.p)} <small>+ GST</small></div><div class="per">₹${fmt(k.p/k.n)} per project</div><ul><li>${k.d}</li><li>Valid 12 months</li><li>Quote, cutting list, PDF, DXF</li></ul>
    <button class="btn ${k.pop?'gold':''}" data-buy="pack:${i}">Buy ${k.n} credit${k.n>1?'s':''}</button></div>`).join('');
  const y = S.bill==='y';
  $('plans').innerHTML = PLANS.map((k,i) => { const pm = y ? Math.round(k.m*0.75) : k.m; return `<div class="pk ${k.pop?'pop':''}">${k.pop?'<span class="badge">Most popular</span>':''}${k.bv?'<span class="badge bv">Best value</span>':''}
    <h3>${k.t}</h3><div class="pr">₹${fmt(pm)} <small>/ month + GST</small></div><div class="per">${y ? '₹' + fmt(pm*12) + ' billed yearly · ' : ''}≈ ₹${Math.round(pm/30)} per day · ₹${fmt(pm/k.n)} per project</div>
    <ul>${k.f.map(f => `<li>${f}</li>`).join('')}</ul><button class="btn ${k.pop?'gold':''}" data-buy="plan:${i}">Start ${k.t}</button></div>`; }).join('');
  $('ledger').innerHTML = `<thead><tr><th>Date</th><th>What</th><th>By</th><th class="n">Credits</th><th class="n">Balance</th></tr></thead><tbody>` + S.ledger.slice().reverse().map(l => `<tr><td>${l.d}</td><td>${esc(l.t)}</td><td style="color:var(--ink2)">${esc(l.by)}</td><td class="n" style="color:${l.n>0?'var(--green)':'var(--red)'}">${l.n>0?'+':''}${l.n}</td><td class="n">${l.bal}</td></tr>`).join('') + '</tbody>';
}
function checkout(kind, i){
  const it = kind==='pack' ? PACKS[i] : PLANS[i], y = S.bill==='y';
  const amt = kind==='pack' ? it.p : (y ? Math.round(it.m*0.75)*12 : it.m), gstA = Math.round(amt*0.18);
  modal(`<div class="mb"><h3>${kind==='pack' ? it.t : it.t + (y?' · yearly':' · monthly')}</h3>
    <div class="kvg"><span>Price</span><b>₹ ${fmt(amt)}</b><span>GST 18%</span><b>₹ ${fmt(gstA)}</b><span>Total</span><b style="color:var(--gold)">₹ ${fmt(amt+gstA)}</b></div>
    <div class="pay" role="radiogroup" aria-label="Pay with"><label><input type="radio" name="pm" checked> UPI · GPay, PhonePe, Paytm</label><label><input type="radio" name="pm"> Card</label><label><input type="radio" name="pm"> Netbanking</label></div>
    <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--ink2)">GSTIN (optional, for tax invoice)<input class="t" placeholder="27ABCDE1234F1Z5"></label>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" data-pay="${kind}:${i}">Pay ₹ ${fmt(amt+gstA)}</button></div>
    <p style="margin:0;font-size:11.5px;color:var(--ink2)">Mock of the Razorpay step. Nothing is charged.</p></div>`);
}

LK.on('click', '[data-buy]', (e, el) => { const [k, i] = el.dataset.buy.split(':'); checkout(k, +i); }, 'credits');
LK.on('click', '[data-pay]', (e, el) => {
  const [k, i] = el.dataset.pay.split(':'), n = k === 'pack' ? PACKS[+i].n : PLANS[+i].n;
  LK.api.createOrder(k, +i, S.bill === 'y').then(o => LK.api.verifyPayment({orderId: o.orderId})).then(() => {
    setCredits(S.credits + n); addLedger(k === 'pack' ? 'Bought ' + PACKS[+i].t : PLANS[+i].t + ' credits', n, LK.api.local ? 'local test payment' : 'Razorpay'); closeModal(); renderCredits(); LK.save(); toast('Payment received. ' + n + ' credits added.');
  }).catch(err => toast('Payment failed: ' + err.message));
}, 'credits');
LK.on('click', '[data-bill]', (e, el) => { S.bill = el.dataset.bill; document.querySelectorAll('[data-bill]').forEach(b => b.setAttribute('aria-pressed', String(b === el))); renderCredits(); }, 'credits');
LK.screen('credits', {show: renderCredits});
