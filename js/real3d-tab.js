/* real3d-tab.js — the "Real 3D" tab. Opens real3d.html (js/real3d/) over the app, so nothing you were doing is lost.
   Shown only when admin → Features → Real 3D is Testing (testers) or Live (everyone): class feat-real3d-off on <html>.
   Real3D.host is what the page inside asks for: who is signed in, where the API is, which catalogue is open.
   Load after app-asm.js and asm-features.js. */
(function () {
  'use strict';
  var VER = '20270101c', el = null, edit = null;
  function asm() { return typeof ASMModule !== 'undefined' ? ASMModule : null; }
  function ctx() { var m = asm(); try { return m && m.imageCtx ? m.imageCtx() : {}; } catch (e) { return {}; } }

  var css = document.createElement('style');
  css.textContent = [
    '#r3-full{position:fixed;inset:0;z-index:2147483000;background:#3F0E40;display:flex;flex-direction:column}',
    '#r3-full iframe{flex:1;border:0;width:100%;min-height:0;display:block;background:#3F0E40}',
    '#r3-full .r3-bar{display:flex;align-items:center;justify-content:space-between;height:44px;padding:0 14px;background:#350d36;color:#fff;font-family:Lato,sans-serif}',
    '#r3-full .r3-bar b{font-size:14px;font-weight:900}#r3-full .r3-l{display:flex;align-items:center;height:100%}',
    '#r3-full .r3-x{background:none;border:0;color:#fff;font-size:18px;cursor:pointer;padding:6px 10px}',
    '@media(max-width:900px){#r3-full .r3-bar{display:none}}',
    '#r3-back{position:fixed;z-index:2147483001;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:8px;font-family:Lato,sans-serif}',
    '#r3-back button{border:0;border-radius:12px;padding:13px 16px;font-size:15px;font-weight:700;cursor:pointer;box-shadow:0 4px 18px #0007;white-space:nowrap}',
    '#r3-back .y{background:#ECB22E;color:#17191c}#r3-back .g{background:#2c3036;color:#fff}'
  ].join('\n');
  document.head.appendChild(css);

  function open() {
    if (el) { if (edit) back(false); return; }
    if (!window.ASMFeatures || !ASMFeatures.on('real3d')) return;
    el = document.createElement('div'); el.id = 'r3-full';
    el.innerHTML = '<div class="r3-bar"><div class="r3-l"><b>Easy<span style="color:#ECB22E">CutList</span></b>' +
      '<nav class="mod-tabs" aria-label="Modules"><button type="button" class="mod-tab" data-go="opt">OPTIMIZER</button>' +
      '<button type="button" class="mod-tab" data-go="asm">CUTLIST BUILDER</button>' +
      '<button type="button" class="mod-tab active" aria-pressed="true">REAL 3D</button>' +
      '<button type="button" class="mod-tab lk-tab" data-go="lk">LAYOUTKARO</button></nav></div>' +
      '<button type="button" class="r3-x" data-go="x" aria-label="Close Real 3D">&#10005;</button></div>' +
      '<iframe title="Real 3D" allow="camera; microphone; gyroscope; accelerometer; magnetometer; xr-spatial-tracking; fullscreen" src="real3d.html?v=' + VER + '"></iframe>';
    el.addEventListener('click', function (e) {
      var go = e.target && e.target.getAttribute && e.target.getAttribute('data-go'); if (!go) return;
      var m = asm(), page = document.getElementById('asm-fullpage'), up = page && page.style.display !== 'none';
      close();
      if (go === 'opt' && up && m) m.requestClose();
      if (go === 'asm' && !up && m) m.openASM();
      if (go === 'lk' && window.LayoutKaro) LayoutKaro.open();
    });
    document.body.appendChild(el);
  }
  function close() { stopEdit(); if (el) { el.remove(); el = null; } }      // removing the page also switches the camera off

  /* Jan 2027 — Edit inside: the Cutlist Builder opens over Real 3D for one item; Real 3D stays alive underneath
     (hidden), so the room does not need its corner set again. When the item leaves the builder (saved or closed)
     Real 3D comes back and reloads the inside from the project. */
  function sbsEl() { return document.querySelector('#asm-sbs-body .asm-sbs-item'); }
  function stopEdit() { if (!edit) return; clearInterval(edit.t); if (edit.bar) edit.bar.remove(); edit = null; }
  function back(changed) {
    var e = edit; stopEdit(); if (!el) return;
    el.style.display = '';
    var f = el.querySelector('iframe'); if (f && f.contentWindow) f.contentWindow.postMessage({ r3: 'edited', id: e && e.rid, changed: !!changed }, '*');
  }
  function editItem(pid, rid) {
    var m = asm(); if (!m || !el || edit) return;
    edit = { pid: pid, rid: rid, inst: '', n: 0 };
    el.style.display = 'none';
    var bar = edit.bar = document.createElement('div'); bar.id = 'r3-back';
    var sv = document.createElement('button'), nb = document.createElement('button');
    sv.className = 'y'; sv.textContent = '✓ Save & back to room'; nb.className = 'g'; nb.textContent = 'Back';
    sv.onclick = function () { if (edit && edit.inst) { edit.saving = true; m.saveToReady(edit.inst); } else back(false); };
    nb.onclick = function () { if (edit && edit.inst && document.getElementById(edit.inst)) m.removeFromSBS(edit.inst); else back(false); };
    bar.append(sv, nb); document.body.appendChild(bar);
    var page = document.getElementById('asm-fullpage'), up = page && page.style.display !== 'none' && page.offsetWidth;
    Promise.resolve(up ? 0 : m.openASM()).then(function () {
      if (!(m.projectId && String(m.projectId()) === String(pid))) (m.openProject || m.loadProject)(pid);
      var asked = false;
      edit.t = setInterval(function () {
        if (!edit) return; edit.n++;
        if (!edit.inst) {
          if (m.projectId && String(m.projectId()) === String(pid)) {
            if (!asked) { asked = true; Promise.resolve(m.reopenReady(rid)).catch(function () {}); return; }
            var it = sbsEl(); if (it) { edit.inst = it.id; try { m.show3DView(it.id); } catch (x) {} }
          }
          if (edit.n > 120 && !edit.inst) back(false);           // 36 s: the item never opened
          return;
        }
        /* saved or closed in the builder: wait for the project to save, then back to the room */
        if (!document.getElementById(edit.inst) && !document.getElementById('asm-close-edit-modal')) {
          var ch = !!edit.saving; clearInterval(edit.t); edit.t = null;
          setTimeout(function () { back(ch || true); }, ch ? 1800 : 300);
        }
      }, 300);
    });
  }

  /* opened from a link (?tab=real3d): wait until we know whether this user may see it */
  function openWhenReady() {
    var n = 0, t = setInterval(function () {
      if (window.ASMFeatures && ASMFeatures.on('real3d')) { clearInterval(t); open(); }
      else if (++n > 40) clearInterval(t);
    }, 250);
  }

  window.Real3D = {
    open: open, close: close, openWhenReady: openWhenReady,
    host: {
      api: function () { return ctx().api; },
      auth: function () { return ctx().auth || {}; },
      uid: function () { try { return (CURRENT_USER && CURRENT_USER.id) || ''; } catch (e) { return ''; } },
      catalogue: function () { return ctx().catalogue || ''; },
      pricing: function () { close(); var m = asm(); if (m && m.showPricing) m.showPricing(); },
      /* Real 3D project saved: if the Cutlist Builder has that project open, it must not save its older copy over it */
      saved: function (id) { var m = asm(); if (m && m.projectId && String(m.projectId()) === String(id)) m.loadProject(id); },
      /* show it in the Cutlist Builder; asks first when there is unsaved work */
      openProject: function (id) {
        var m = asm(); if (!m) return; close();
        var page = document.getElementById('asm-fullpage'), up = page && page.style.display !== 'none' && page.offsetWidth;
        Promise.resolve(up ? 0 : m.openASM()).then(function () { (m.openProject || m.loadProject)(id); });
      },
      editItem: editItem,
      close: close
    }
  };
})();
