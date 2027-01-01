/* LayoutKaro · Admin screen
   Find a user, add or take back credits with a payment reference. Log of every change.
   In "api" mode only admin accounts can open this (checked on the server).
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const USERS = [{n:'Rahul Shinde', e:'rahul.interiors@gmail.com', ph:'98220 41xxx', c:0, plan:'—'},{n:'Ameya Joshi', e:'ameya@woodcraftpune.in', ph:'90110 73xxx', c:4, plan:'Layout Pro'},{n:'Sneha Patil', e:'sneha.designs@gmail.com', ph:'99700 12xxx', c:1, plan:'5-pack'},{n:'Imran Shaikh', e:'imran.modular@gmail.com', ph:'97640 88xxx', c:0, plan:'—'}];
let aSel = 0; const ALOG = [{d:'12 Nov', u:'Ameya Joshi', n:+10, why:'Layout Pro renewal · UPI ref 4318…', by:'admin'}];
function renderAdmin(){
  const q = ($('aq').value||'').toLowerCase();
  $('aus').innerHTML = `<thead><tr><th>User</th><th>Plan</th><th class="n">Credits</th><th></th></tr></thead><tbody>` + USERS.map((u,i) => ({u,i})).filter(({u}) => !q || (u.n+u.e+u.ph).toLowerCase().includes(q)).map(({u,i}) => `<tr><td>${esc(u.n)}<span class="sub">${esc(u.e)} · ${u.ph}</span></td><td>${u.plan}</td><td class="n">${u.c}</td><td><button class="btn sm ${i===aSel?'gold':''}" data-auser="${i}">${i===aSel?'Selected':'Select'}</button></td></tr>`).join('') + '</tbody>';
  const u = USERS[aSel];
  $('aform').innerHTML = `<div class="kvg"><span>User</span><b>${esc(u.n)}</b><span>Balance</span><b>${u.c} credits</b></div>
    <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--ink2)">Credits to add<input class="t" id="aN" type="number" value="5" min="-50" max="500"></label>
    <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--ink2)">Reason / payment reference<input class="t" id="aWhy" placeholder="e.g. 5-pack via WhatsApp · UPI ref 4318…"></label>
    <button class="btn gold" id="aAdd">Add credits</button><p style="margin:0;font-size:12px;color:var(--ink2)">Use a negative number to take credits back (refund).</p>`;
  $('alog').innerHTML = `<thead><tr><th>Date</th><th>User</th><th>Reason</th><th>By</th><th class="n">Credits</th></tr></thead><tbody>` + ALOG.slice().reverse().map(l => `<tr><td>${l.d}</td><td>${esc(l.u)}</td><td>${esc(l.why)}</td><td>${l.by}</td><td class="n" style="color:${l.n>0?'var(--green)':'var(--red)'}">${l.n>0?'+':''}${l.n}</td></tr>`).join('') + '</tbody>';
}
LK.on('input', '#aq', () => renderAdmin(), 'admin');
LK.on('click', '[data-auser]', (e, el) => { aSel = +el.dataset.auser; renderAdmin(); }, 'admin');
LK.on('click', '#aAdd', () => {
  const n = Math.round(+$('aN').value || 0), why = $('aWhy').value.trim();
  if (!n){ toast('Enter how many credits.'); return; }
  if (!why){ $('aWhy').focus(); toast('Add a reason or payment reference.'); return; }
  LK.api.adminAddCredits(USERS[aSel].n, n, why).then(() => { USERS[aSel].c = Math.max(0, USERS[aSel].c + n); ALOG.push({d:LK.today(), u:USERS[aSel].n, n, why, by:'admin'}); renderAdmin(); toast((n > 0 ? 'Added ' : 'Removed ') + Math.abs(n) + ' credits for ' + USERS[aSel].n + '.'); });
}, 'admin');
LK.screen('admin', {show(){ renderAdmin(); LK.emit('admin.shown'); }});
