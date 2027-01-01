/* LayoutKaro · registry + router + hooks
   Every feature registers its own screen and its own event handlers here, and extends other features
   only through hooks (LK.hook / LK.emit / LK.pipe), never by replacing their functions.
   Each handler and each screen runs inside try/catch, so a bug in one feature shows an error there
   and the rest of the app keeps working.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const LK = window.LK = { screens:{}, handlers:{click:[], change:[], input:[], keydown:[]}, beforeGo:[] };
// ---- hooks: how features extend each other without patching each other's functions ----
// LK.hook(name, fn)          add a listener
// LK.emit(name, ...args)     call every listener (errors are logged, never thrown)
// LK.pipe(name, value, ...)  pass `value` through every listener; each returns the new value
LK.hooks = {};
LK.hook = (name, fn) => { (LK.hooks[name] = LK.hooks[name] || []).push(fn); };
LK.emit = (name, ...args) => { (LK.hooks[name] || []).forEach(fn => { try { fn(...args); } catch (e) { console.error('[hook ' + name + ']', e); } }); };
LK.pipe = (name, value, ...args) => { for (const fn of LK.hooks[name] || []){ try { value = fn(value, ...args); } catch (e) { console.error('[hook ' + name + ']', e); } } return value; };
LK.today = () => new Date().toLocaleDateString('en-IN', {day:'2-digit', month:'short'});
// LK.on(type, selector, fn, feature): fn(event, matchedElement). Return false to let the next handler try.
LK.on = (type, sel, fn, feature) => { LK.handlers[type].push({sel, fn, feature: feature || 'app'}); };
LK.fail = function(feature, err, where){
  console.error('[LayoutKaro] ' + feature + ' failed:', err);
  if (where){ const box = document.createElement('div'); box.className = 'failbox'; box.textContent = 'This part (' + feature + ') hit an error: ' + (err && err.message || err) + '. The other screens still work.'; where.prepend(box); }
  else if (typeof toast === 'function') toast('Something went wrong in ' + feature + '. Other parts still work.');
};
['click', 'change', 'input', 'keydown'].forEach(type => document.addEventListener(type, e => {
  for (const h of LK.handlers[type]){
    const el = h.sel ? (e.target.closest ? e.target.closest(h.sel) : null) : e.target;
    if (h.sel && !el) continue;
    let r;
    try { r = h.fn(e, el); } catch (err) { LK.fail(h.feature, err); return; }
    if (r === false) continue;
    if (LK.save) LK.save();
    return;
  }
}));
// LK.screen(name, {show}) registers a screen; LK.go(name) shows it.
LK.screen = (name, def) => { LK.screens[name] = def; };
LK.needsPlan = ['studio', 'layouts', 'three', 'drawings', 'editor', 'quote'];
function go(s){
  if (LK.needsPlan.includes(s) && !(P() && P().read)){ toast('Upload and confirm a plan first.'); s = 'plan'; }
  LK.beforeGo.forEach(f => { try { f(s); } catch (e) { console.error(e); } });
  if (S.screen !== s) S.lastScreen = S.screen;
  S.screen = s;
  document.body.classList.toggle('st-on', s === 'studio' || s === 'generate');
  const hd = document.querySelector('.top'); if (hd) document.documentElement.style.setProperty('--hdr', hd.offsetHeight + 'px');
  document.querySelectorAll('[data-screen]').forEach(x => x.hidden = x.dataset.screen !== s);
  document.querySelectorAll('.tab').forEach(t => t.removeAttribute('aria-current'));
  const tb = document.querySelector('.tab[data-s="' + s + '"]'); if (tb){ tb.setAttribute('aria-current', 'page'); tb.scrollIntoView({block:'nearest', inline:'nearest'}); }
  const sec = document.querySelector('[data-screen="' + s + '"]');
  if (sec) sec.querySelectorAll(':scope > .failbox').forEach(b => b.remove());
  const def = LK.screens[s];
  if (def && def.show){ try { def.show(); } catch (err) { LK.fail(s, err, sec); } }
  try { history.replaceState(null, '', '#' + s); } catch (e) {}
  if (s !== 'studio') window.scrollTo(0, 0);
}
LK.go = go;
