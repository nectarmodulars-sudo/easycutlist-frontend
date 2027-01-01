/* LayoutKaro · Account · side bar (☰ top right)
   Add a menu entry by pushing to SIDE_MENU: {k, icon, label, run()} — or {sep:'Heading'} for a group title. */
'use strict';
const PROFILE = () => (S.profile = Object.assign({name:'', email:'', phone:''}, S.profile || {}));
const SIDE_MENU = [
  {sep:'Account'},
  {k:'profile', icon:'👤', label:'My profile', run: () => profileModal()},
  {k:'projects', icon:'📁', label:'My projects', run: () => go('projects')},
  {k:'company', icon:'🏢', label:'Company details', run: () => companyModal()},
  {k:'credits', icon:'🪙', label:'Credits & billing', run: () => go('credits')},
  {sep:'Create'},
  {k:'newquote', icon:'🧾', label:'New quotation', run: () => { go(P() && P().read ? 'quote' : 'projects'); setTimeout(() => $('qNew') && $('qNew').click(), 60); }},
  {k:'newplan', icon:'＋', label:'New project from a plan', run: () => go('projects')},
  {sep:''},
  {k:'signout', icon:'⎋', label:'Sign out', run: () => signOut()}
];
function sideRender(){
  const pr = PROFILE(), ini = (pr.name || 'You').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  $('sideBar').innerHTML = `<div class="sb-h"><div class="sb-av">${esc(ini)}</div><div class="sb-u"><b>${esc(pr.name || 'Your name')}</b><span>${esc(pr.email || 'Add your email in My profile')}</span></div>
      <button type="button" class="qib" id="sbClose" aria-label="Close menu">✕</button></div>
    <nav class="sb-n">${SIDE_MENU.map(m => m.sep !== undefined ? (m.sep ? `<h6>${esc(m.sep)}</h6>` : '<hr>') : `<button type="button" data-sb="${m.k}"><span class="i">${m.icon}</span>${esc(m.label)}</button>`).join('')}</nav>
    <div class="sb-f">LayoutKaro · saving to your account</div>`;
}
function sideOpen(){ sideRender(); $('sideBar').hidden = false; $('sideDim').hidden = false; $('sbOpen').setAttribute('aria-expanded', 'true'); requestAnimationFrame(() => $('sideBar').classList.add('on')); }
function sideClose(){ const b = $('sideBar'); b.classList.remove('on'); $('sideDim').hidden = true; $('sbOpen').setAttribute('aria-expanded', 'false'); setTimeout(() => { if (!b.classList.contains('on')) b.hidden = true; }, 200); }
LK.on('click', '#sbOpen', () => $('sideBar').hidden ? sideOpen() : sideClose(), 'menu');
LK.on('click', '#sbClose, #sideDim', sideClose, 'menu');
LK.on('click', '[data-sb]', (e, el) => { const m = SIDE_MENU.find(x => x.k === el.dataset.sb); sideClose(); if (m) m.run(); }, 'menu');
LK.on('keydown', null, e => { if (e.key !== 'Escape' || $('sideBar').hidden) return false; sideClose(); }, 'menu');

function profileModal(){
  const p = PROFILE();
  modal(`<div class="mb co-m"><div class="row" style="justify-content:space-between;align-items:center"><h3>My profile</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <label class="co-f">Name<input class="t" data-pf="name" value="${esc(p.name)}"></label>
    <div class="co-g"><label class="co-f">Email<input class="t" data-pf="email" type="email" value="${esc(p.email)}"></label><label class="co-f">Phone<input class="t" data-pf="phone" value="${esc(p.phone)}"></label></div>
    <p style="margin:0;color:var(--ink2);font-size:12.5px">You are signed in with your EasyCutList login. Company name and logo for quotations are in <a href="#" id="pfCo" style="color:var(--gold)">Company details</a>.</p>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" id="pfSave">Save</button></div></div>`);
}
LK.on('click', '#pfSave', () => { const p = PROFILE(); document.querySelectorAll('[data-pf]').forEach(i => p[i.dataset.pf] = i.value.trim()); LK.save(); closeModal(); toast('Profile saved.'); }, 'menu');
LK.on('click', '#pfCo', e => { e.preventDefault(); companyModal(); }, 'menu');
function signOut(){
  modal(`<div class="mb"><h3>Sign out</h3><p style="color:var(--ink2)">Sign out from EasyCutList.</p>
    <div class="row"><button class="btn gold" data-close>OK</button></div></div>`);
}
