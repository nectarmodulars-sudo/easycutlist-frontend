/* LayoutKaro · boot
   Shared handlers (navigation, open item in editor, copy link) and start-up. Load last.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';

LK.on('click', '[data-s]', (e, el) => go(el.dataset.s), 'navigation');
LK.on('click', '[data-edit]', (e, el) => { selId = el.dataset.edit; go('editor'); }, 'navigation');
LK.on('keydown', 'tr[data-edit]', (e, el) => { if (e.key !== 'Enter') return false; selId = el.dataset.edit; go('editor'); }, 'navigation');
LK.on('click', '#copyLink', () => { const v = $('shareLink').value; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(() => toast('Link copied.')).catch(() => { $('shareLink').select(); toast('Select and copy the link.'); }); }, 'share');
LK.on('click', '[data-toast]', (e, el) => toast(el.dataset.toast), 'app');
LK.on('click', '#resetDemo', () => LK.resetDemo(), 'app');
(function boot(){
  if (!P()) S.cur = S.projects[0].id;
  setCredits(S.credits);
  const pill = $('modePill'); 
  const start = (location.hash || '').slice(1);
  go(LK.screens[start] ? start : 'projects');
})();
