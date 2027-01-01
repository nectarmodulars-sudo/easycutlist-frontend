/* layoutkaro-tab.js — the "LayoutKaro" tab. Opens layoutkaro/app.html over the app, so nothing you were doing is lost.
   Shown only when admin → LayoutKaro → LayoutKaro tab is Testing (testers) or Live (everyone): class feat-layoutkaro-off on <html>.
   Leaving the tab saves and keeps LayoutKaro open behind, so coming back is instant; signing out or changing user closes it.
   layoutkaro/ is made by tools/lk-sync.js from C:\work\LAYOUTKARO. LayoutKaro.host is what the page inside asks for.
   Load after app-asm.js and asm-features.js. */
(function () {
  'use strict';
  var el = null, forUser = '';
  function asm() { try { return typeof ASMModule !== 'undefined' ? ASMModule : null; } catch (e) { return null; } }
  function ctx() { var m = asm(); try { return m && m.imageCtx ? m.imageCtx() : {}; } catch (e) { return {}; } }
  function uid() { try { return (CURRENT_USER && CURRENT_USER.id) || ''; } catch (e) { return ''; } }
  function on(k) { return !!(window.ASMFeatures && ASMFeatures.on(k)); }

  var css = document.createElement('style');
  css.textContent = [
    '#lk-full{position:fixed;inset:0;z-index:2147483000;background:#17161A;display:flex;flex-direction:column}#lk-full[hidden]{display:none}',
    '#lk-full iframe{flex:1;border:0;width:100%;min-height:0;display:block;background:#17161A}',
    '#lk-full .lk-bar{display:flex;align-items:center;justify-content:space-between;height:44px;flex:none;padding:0 14px;background:#350d36;color:#fff;font-family:Lato,sans-serif}',
    '#lk-full .lk-bar b{font-size:14px;font-weight:900}#lk-full .lk-l{display:flex;align-items:center;height:100%;min-width:0}',
    '#lk-full .lk-x{background:none;border:0;color:#fff;font-size:18px;cursor:pointer;min-width:44px;min-height:44px}',
    '@media(max-width:900px){#lk-full .mod-tabs{display:none}}',
    '@media(min-width:901px) and (max-width:1180px){html:not(.feat-layoutkaro-off) .mod-tab,html:not(.feat-layoutkaro-off) .asm-mod-tab{padding:0 8px;font-size:10.5px;letter-spacing:0}}'
  ].join('\n');
  document.head.appendChild(css);

  function inner() { try { return el && el.querySelector('iframe').contentWindow.LKE; } catch (e) { return null; } }
  function destroy() { if (!el) return; var L = inner(); if (L) L.leaving = true; el.remove(); el = null; forUser = ''; }
  function open() {
    if (!on('layoutkaro')) return;
    if (el && forUser !== uid()) destroy();
    if (el) { el.hidden = false; return; }
    forUser = uid();
    el = document.createElement('div'); el.id = 'lk-full';
    el.innerHTML = '<div class="lk-bar"><div class="lk-l"><b>Easy<span style="color:#ECB22E">CutList</span></b>' +
      '<nav class="mod-tabs" aria-label="Modules"><button type="button" class="mod-tab" data-go="opt">OPTIMIZER</button>' +
      '<button type="button" class="mod-tab" data-go="asm">CUTLIST BUILDER</button>' +
      '<button type="button" class="mod-tab r3-tab" data-go="r3">REAL 3D</button>' +
      '<button type="button" class="mod-tab lk-tab active" aria-pressed="true">LAYOUTKARO</button></nav></div>' +
      '<button type="button" class="lk-x" data-go="x" aria-label="Close LayoutKaro">&#10005;</button></div>' +
      '<iframe title="LayoutKaro" allow="fullscreen; clipboard-write" src="layoutkaro/app.html?t=' + Math.floor(Date.now() / 60000) + '"></iframe>';
    el.addEventListener('click', function (e) {
      var go = e.target && e.target.getAttribute && e.target.getAttribute('data-go'); if (!go) return;
      var m = asm(), page = document.getElementById('asm-fullpage'), up = page && page.style.display !== 'none';
      close();
      if (go === 'opt' && up && m) m.requestClose();
      if (go === 'asm' && !up && m) m.openASM();
      if (go === 'r3' && window.Real3D) Real3D.open();
    });
    document.body.appendChild(el);
  }
  function close() { if (!el) return; var L = inner(); if (L && L.flush) L.flush(); el.hidden = true; }

  // signed out, another user, or switched off in the backend: take it away
  window.addEventListener('asm-features', function () { if (el && (forUser !== uid() || !on('layoutkaro'))) destroy(); });

  window.LayoutKaro = {
    open: open, close: close,
    host: {
      api: function () { return ctx().api; },
      auth: function () { return ctx().auth || {}; }
    }
  };
})();
