/* LayoutKaro inside EasyCutList · part 2, loaded after every LayoutKaro feature and just before js/app.js starts it.
   Takes away the parts switched off in the EasyCutList backend (LayoutKaro tab) and what only makes sense on the PC version. */
'use strict';
(function () {
  // key → screens it owns, handler names (LK.on ... 'name'), things to hide, menu entries
  const PARTS = {
    lkRender:    { on: ['ai-render'], hide: '.air-side' },
    lkCameras:   { on: ['cameras'], hide: '.tb-cam,[data-shot],.cam-grid,#camNew' },
    lkElevation: { on: ['elevation'], hide: '#evOpenRoom,#evOpenItem,[data-ctx="elev"]', fn: ['elevOpen'] },
    lkPaint:     { on: ['paint'], hide: '#ptBtn,#ptTray' },
    lkPanels:    { on: ['panels'], hide: '.vtab[data-v="panels"]' },
    lkModels:    { on: ['my models'], hide: '[data-miimport]', menu: ['mymodels'], fn: ['importModelModal'] },
    lkDrawings:  { screens: ['drawings'], on: ['drawings'] },
    lkQuote:     { screens: ['quote'], on: ['quote'], menu: ['newquote', 'company'], hide: '[data-lgo="quote"]' },
    lkSketchup:  { hide: '#exSkpReal,#exSkp', fn: ['exportSkp', 'exportSketchUp'] },
    lkCrm:       { screens: ['crm'], on: ['crm'] },
    lkRates:     { screens: ['admin'], on: ['admin'] },
    lkCredits:   { screens: ['credits'], on: ['credits'], menu: ['credits'], hide: '#credBtn' }
  };
  const off = Object.keys(PARTS).filter(k => !LKE.on(k)), screens = new Set(), names = new Set(), menu = new Set(['signout']), css = ['#resetDemo'];
  off.forEach(k => { const p = PARTS[k]; (p.screens || []).forEach(s => { screens.add(s); css.push('[data-s="' + s + '"]'); }); (p.on || []).forEach(n => names.add(n)); (p.menu || []).forEach(m => menu.add(m)); if (p.hide) css.push(p.hide);
    (p.fn || []).forEach(f => { if (typeof window[f] === 'function') window[f] = () => toast('This is switched off right now.'); }); });
  const st = document.createElement('style'); st.textContent = css.join(',') + '{display:none!important}'; document.head.appendChild(st);
  Object.keys(LK.handlers).forEach(t => { LK.handlers[t] = LK.handlers[t].filter(h => !names.has(h.feature)); });
  for (let i = SIDE_MENU.length - 1; i >= 0; i--) if (menu.has(SIDE_MENU[i].k)) SIDE_MENU.splice(i, 1);
  const go0 = window.go; window.go = LK.go = s => go0(screens.has(s) ? 'projects' : s);

  // the Projects screen points to the CRM for the list; without the CRM it opens "My projects" instead
  if (screens.has('crm')) {
    LK.handlers.click.unshift({ sel: '[data-go-crm]', fn: () => { myProjectsModal(); }, feature: 'projects' });
    const sp = LK.screens.projects, show0 = sp && sp.show; if (show0) sp.show = function () { show0.apply(this, arguments); document.querySelectorAll('[data-go-crm]').forEach(b => { b.textContent = 'My projects →'; }); };
  }

  // save: say "saved" only when the server has it
  window.saveProject = async function () {
    const p = P(); if (!p) return; p.savedAt = Date.now(); p.upd = LK.today(); LK.save();
    if (await LKE.flush()) toast('Saved “' + p.name + '”.');
    pbRefresh(); if (S.screen === 'studio' && typeof renderStPanel === 'function') renderStPanel();
  };
  // rates are kept per project and the built-in ones are only samples: a new project starts with the rates this user typed last
  const keep0 = window.qKeep; window.qKeep = function () { keep0(); const p = P(); if (p && p.qset) { S.myRates = JSON.parse(JSON.stringify(p.qset)); LK.save(); } };
  const start0 = window.startProject; window.startProject = function () { const p = start0.apply(this, arguments); if (p && S.myRates && !p.qset) { p.qset = JSON.parse(JSON.stringify(S.myRates)); LK.save(); } return p; };
  // pictures live on the server, so a download has to fetch them first
  const dl0 = window.download; window.download = function (name, src) {
    if (typeof src !== 'string' || !src.startsWith('http')) return dl0(name, src);
    fetch(src).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => dl0(name, b)).catch(() => toast('Could not download the picture. Try again.'));
  };
  // the share link and "Send" have no page behind them yet
  const ex0 = window.openExport; if (ex0) window.openExport = function () { ex0(); const r = document.getElementById('exShare'), row = r && r.closest('.st-exrow'); if (row) { if (row.previousElementSibling && row.previousElementSibling.tagName === 'H5') row.previousElementSibling.remove(); row.remove(); } const l = document.getElementById('exLinkRow'); if (l) l.remove(); };
  LK.resetDemo = () => {};
  if (!S.profile || !S.profile.email) S.profile = Object.assign({ name: '', phone: '' }, S.profile, { email: LKE.email });
  document.querySelectorAll('a.brand').forEach(a => a.addEventListener('click', e => { e.preventDefault(); go('projects'); }));
})();
