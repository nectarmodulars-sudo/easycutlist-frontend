/* asm-features.js — shows/hides AI features from the admin switches (Off / Testing / Live).
   Asks GET /asm/features (with the login) and sets classes on <html>:
     feat-<key>-off   feature hidden for this user
     feat-<key>-test  feature is in Testing and this user (a tester) sees it → TEST badge
   plus the older classes the feature files already use: asm-img-off, acal-off, aitem-off.
   Testers get a small "Testing mode" pill (bottom-left) to switch to the normal-user view.
   Everything starts hidden until the answer arrives, so normal users never see a flash of
   testing features. The API checks every route on its own as well.
   Load after asm-calibrate.js. */
(function () {
  var KEYS = ['imageRead', 'calibrate', 'addItem', 'csa', 'csaUpload', 'itemImport', 'csaWb', 'csaAsk', 'tour', 'credits', 'ui3d', 'new3d', 'real3d', 'drilling', 'layoutkaro'];
  var LEGACY = { imageRead: 'asm-img-off', calibrate: 'acal-off', addItem: 'aitem-off' };
  var MODE_KEY = 'asmTestMode';
  var root = document.documentElement, data = null, lastAuth = null, busy = false;

  var css = [
    '.asm-feat-pill{position:fixed;left:12px;bottom:12px;z-index:99999;display:flex;align-items:center;gap:8px;border:0;border-radius:20px;padding:7px 12px;font:600 12px system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.35);color:#fff;background:#E01E5A}',
    '.asm-feat-pill.off{background:#3A3D42;color:#ddd}',
    '@media (max-width:900px){.asm-feat-pill{left:auto;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));padding:4px 9px;font-size:10px;gap:5px;opacity:.88}.asm-feat-pill i{width:20px;height:11px}.asm-feat-pill i::after{width:7px;height:7px}}',
    '.asm-feat-pill i{display:inline-block;width:26px;height:14px;border-radius:7px;background:rgba(255,255,255,.35);position:relative}',
    '.asm-feat-pill i::after{content:"";position:absolute;top:2px;left:2px;width:10px;height:10px;border-radius:50%;background:#fff;transition:transform .15s}',
    '.asm-feat-pill:not(.off) i::after{transform:translateX(12px)}',
    'html.feat-imageRead-test .asm-img-btn::after,html.feat-calibrate-test .acal-btn::after,html.feat-calibrate-test .acal-item-btn::after,html.feat-addItem-test .acal-btn-add::after,html.feat-addItem-test .acal-item-edit::after,html.feat-real3d-test .r3-tab::after,html.feat-layoutkaro-test .lk-tab::after,.feat-test-badge{content:"TEST";margin-left:6px;font:700 9px system-ui,sans-serif;letter-spacing:.03em;background:#E01E5A;color:#fff;border-radius:3px;padding:1px 4px;vertical-align:middle}',
    'html.feat-real3d-off .r3-tab,html.feat-layoutkaro-off .lk-tab{display:none!important}'
  ].join('\n');
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // hidden until we know
  KEYS.forEach(function (k) { root.classList.add('feat-' + k + '-off'); });
  Object.keys(LEGACY).forEach(function (k) { root.classList.add(LEGACY[k]); });

  function M() { return window.ASMModule; }
  function testMode() { try { return localStorage.getItem(MODE_KEY) !== '0'; } catch (e) { return true; } }
  function auth() {
    try { var m = M(); if (m && m.imageCtx) return m.imageCtx().auth || {}; } catch (e) {}
    try { return (typeof authHeader === 'function' && authHeader()) || {}; } catch (e) { return {}; }
  }
  function apiBase() { try { var m = M(); if (m && m.imageCtx) return m.imageCtx().api; } catch (e) {} return null; }

  function isOn(k) {
    var f = data && data.features && data.features[k];
    if (!f || !f.on) return false;
    return !f.testing || testMode();          // tester with Testing mode off = normal-user view
  }
  function apply() {
    KEYS.forEach(function (k) {
      var on = isOn(k), f = data && data.features && data.features[k];
      root.classList.toggle('feat-' + k + '-off', !on);
      root.classList.toggle('feat-' + k + '-test', !!(on && f && f.testing));
      if (LEGACY[k]) root.classList.toggle(LEGACY[k], !on);
    });
    // new 3D layout: one class on <html>; the 3D view lays itself out from it
    var was = root.classList.contains('ui3d');
    root.classList.toggle('ui3d', isOn('ui3d'));
    if (was !== root.classList.contains('ui3d')) setTimeout(function () { try { window.ASM3D && ASM3D.resize(); } catch (e) {} }, 60);
    pill();
    try { window.dispatchEvent(new CustomEvent('asm-features', { detail: { tester: !!(data && data.tester) } })); } catch (e) {}
  }
  function pill() {
    var el = document.getElementById('asm-feat-pill');
    if (!(data && data.tester)) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('button'); el.id = 'asm-feat-pill'; el.type = 'button';
      el.onclick = function () { try { localStorage.setItem(MODE_KEY, testMode() ? '0' : '1'); } catch (e) {} apply(); };
      (document.body || root).appendChild(el);
    }
    var on = testMode();
    el.className = 'asm-feat-pill' + (on ? '' : ' off');
    el.innerHTML = '<i></i>' + (on ? 'Testing mode on' : 'Testing mode off');
    el.title = on ? 'You see features in Testing (marked TEST). Click to see what normal users see.' : 'You see what normal users see. Click to show features in Testing.';
  }

  function refresh() {
    var base = apiBase(); if (!base || busy) return;
    busy = true; lastAuth = JSON.stringify(auth());
    fetch(base + '/features', { headers: auth(), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.success) { data = j; apply(); } })
      .catch(function () {})
      .then(function () { busy = false; });
  }
  // log in / log out changes who we are: re-ask when the login changes (cheap check, no network)
  setInterval(function () { if (JSON.stringify(auth()) !== lastAuth) refresh(); }, 3000);
  // pick up admin changes when the user comes back to the tab
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh); else refresh();

  window.ASMFeatures = { refresh: refresh, on: isOn, testMode: testMode, get: function () { return data; } };
})();
