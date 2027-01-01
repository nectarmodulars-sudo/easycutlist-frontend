/* asm-calibrate.js — "Calibrate catalogue" in the Cutlist Builder.

   A user adjusts the catalogue to their workshop's own standards, behind a PIN:
     • Describe a change   — "keep the back 15 mm from the back instead of 20"
     • From a sample cutlist — upload their own cutlist for one item; the
       formulas are worked out so the catalogue gives the same sizes
   The API proposes formula edits, checks each one with real numbers, and the
   user ticks which to apply. Edits are stored per user (asm_calibrations) and
   swapped in by the API whenever that user calculates — the standard
   catalogue itself is never changed.

   Needs: ASMModule.imageCtx(), ASMModule.recalcAll(), ASMModule.showPricing().
   Styles: reuses the .aim-* classes from asm-image-read.js, plus a few below. */
(function () {
  'use strict';
  var st = null;            // { ctx, status, tab, res, req, list }
  var TOK = { v: null, exp: 0 };
  try { var _t = JSON.parse(sessionStorage.getItem('asm_calib_tok') || 'null'); if (_t && _t.v && _t.exp > Date.now()) TOK = _t; } catch (e) {}
  function setTok(v) { TOK = v ? { v: v, exp: Date.now() + 8 * 3600000 - 60000 } : { v: null, exp: 0 }; try { v ? sessionStorage.setItem('asm_calib_tok', JSON.stringify(TOK)) : sessionStorage.removeItem('asm_calib_tok'); } catch (e) {} }   // PIN once per session (shared with Size Settings)

  var css = [
    '.acal-btn{display:flex;align-items:center;gap:7px;width:calc(100% - 20px);margin:0 10px 8px;padding:8px 10px;background:#222529;border:0.5px dashed #6b7280;border-radius:8px;color:#d1d5db;font:inherit;font-size:13px;cursor:pointer}',
    '.acal-btn:hover{background:#2a2d31;border-color:#ECB22E;color:#ECB22E}',
    '.acal-strip{display:flex;gap:4px;flex-wrap:wrap;margin:-4px 40px 14px 0;border-bottom:1px solid #3A3D42}',
    '.acal-strip button{background:none;border:0;border-bottom:2px solid transparent;color:#9aa0a6;padding:8px 12px;cursor:pointer;font-size:13px;font-weight:600}',
    '.acal-strip button.on{color:#ECB22E;border-bottom-color:#ECB22E}',
    '.acal-strip button:hover{color:#eee}',
    /* Catalogue settings is the one entry point when it is switched on for this user */
    'html:not(.feat-csa-off) .acal-btn:not(.acal-btn-add):not(.acsa-btn){display:none}',
    'html.acal-off .acal-btn{display:none}',
    'html.aitem-off .acal-btn-add,html.aitem-off .acal-item-edit{display:none}',
    '.acal-tabs{display:flex;gap:6px;margin:0 0 14px;flex-wrap:wrap}',
    '.acal-tabs button{background:#222529;border:0.5px solid #3A3D42;color:#c9cdd2;border-radius:8px;padding:7px 12px;font:inherit;font-size:13px;cursor:pointer}',
    '.acal-tabs button.on{background:#ECB22E;color:#1a1d21;border-color:#ECB22E;font-weight:600}',
    '.acal-in{width:100%;box-sizing:border-box;background:#222529;border:0.5px solid #3A3D42;color:#fff;border-radius:8px;padding:8px 10px;font:inherit;font-size:13px}',
    '.acal-pin{font-size:22px;letter-spacing:8px;text-align:center;max-width:220px}',
    '.acal-item{border:0.5px solid #3A3D42;border-radius:8px;margin-bottom:8px;background:#1e2125}',
    '.acal-ih{display:flex;align-items:center;gap:8px;padding:8px 10px;font-weight:600;color:#fff;font-size:13px}',
    '.acal-ih .n{margin-left:auto;color:#9aa0a6;font-weight:400;font-size:12px}',
    '.acal-e{display:grid;grid-template-columns:22px minmax(0,1.2fr) 40px minmax(0,0.9fr) minmax(0,2fr);gap:8px;align-items:center;padding:5px 10px;border-top:0.5px solid #2A2D31;font-size:12px;color:#c9cdd2}',
    '.acal-e .v{color:#fff;white-space:nowrap}',
    '.acal-e .v b{color:#6fd6a0}',
    '.acal-e .r{color:#9aa0a6}',
    '.acal-ce{width:100%;box-sizing:border-box;background:transparent;border:0.5px solid transparent;border-radius:5px;color:#fff;font:inherit;font-size:12px;padding:2px 4px;text-align:right}',
    '.acal-ce:hover{border-color:#3A3D42}.acal-ce:focus{outline:none;border-color:#ECB22E;background:#222529}',
    '.acal-ce.ed{background:#5a4a12;border-color:#ECB22E;color:#ffe08a;font-weight:600}',
    '.acal-q{background:#22252a;border:0.5px solid #3A3D42;border-radius:8px;padding:10px;margin-bottom:8px;font-size:13px}',
    '.acal-q label{display:block;margin:4px 0;color:#c9cdd2;cursor:pointer}',
    '.acal-c{border:0.5px solid #3A3D42;border-radius:8px;padding:10px;margin-bottom:8px;background:#1e2125;font-size:13px}',
    '.acal-c .t{color:#fff;font-weight:600}',
    '.acal-c .m{color:#9aa0a6;font-size:12px;margin-top:3px}',
    '.acal-chat{border:0.5px solid #3A3D42;border-radius:10px;padding:10px;margin-top:12px;background:#1e2125}',
    '.acal-msg{font-size:13px;line-height:1.5;padding:7px 10px;border-radius:8px;margin-bottom:6px;max-width:90%;white-space:pre-wrap}',
    '.acal-msg.u{background:#2d3036;color:#fff;margin-left:auto}',
    '.acal-msg.a{background:#22252a;color:#e2e5e9;border:0.5px solid #3A3D42}',
    '.acal-sz{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}',
    '.acal-item-btn{display:inline-flex;align-items:center;gap:5px;background:#222529;border:0.5px solid #3A3D42;color:#c9cdd2;border-radius:8px;padding:6px 10px;font:inherit;font-size:12px;cursor:pointer;margin-right:6px;white-space:nowrap}',
    '.acal-item-btn:hover{border-color:#ECB22E;color:#ECB22E}',
    '.acal-mine{font-size:9px;font-weight:700;background:#ECB22E;color:#1a1d21;border-radius:6px;padding:0 5px;margin-left:6px;vertical-align:middle}',
    'html.acal-off .acal-item-btn{display:none}',
    '.acal-hand{width:100%;border-collapse:collapse;font-size:12px}',
    '.acal-hand th{text-align:left;color:#9aa0a6;font-weight:500;padding:4px 6px;border-bottom:0.5px solid #3A3D42}',
    '.acal-hand td{padding:4px 6px;border-bottom:0.5px solid #2A2D31;vertical-align:top;color:#c9cdd2}',
    '.acal-hand input{width:100%;box-sizing:border-box;background:#222529;border:0.5px solid #3A3D42;color:#fff;border-radius:6px;padding:4px 6px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px}',
    '.acal-hand input.ch{border-color:#ECB22E}',
    '.acal-hand .val{color:#80868b;font-size:11px;margin-top:2px}',
    '.acal-keys{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 10px}',
    '.acal-keys span{background:#222529;border:0.5px solid #3A3D42;border-radius:6px;padding:2px 6px;font-size:11px;color:#c9cdd2;font-family:ui-monospace,Menlo,Consolas,monospace}'
  ].join('\n');
  (function () { var s = document.createElement('style'); s.id = 'acal-css'; s.textContent = css; document.head.appendChild(s); })();

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function M() { return window.ASMModule; }
  function toast(m, t) { try { if (window.showToast) window.showToast(m, t); } catch (e) {} }
  function fmtN(v) { return v === '' || v == null ? '—' : (Math.round(v * 10) / 10); }
  function FL(f) { return { w: 'W', h: 'H', qty: 'Qty' }[f] || f; }

  function shell(inner) {
    var ov = document.getElementById('asm-img-ov');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'asm-img-ov';
      ov.addEventListener('mousedown', function (e) { if (e.target === ov && !busyWork()) close(); });
      document.body.appendChild(ov);
    }
    ov.innerHTML = '<div id="asm-img-box" role="dialog" aria-label="Calibrate catalogue">' +
      '<button class="x" aria-label="Close" onclick="ASMCalibrate._x()">✕</button>' + strip() + inner + '</div>';
    if (st && !st.inPin) { st.lastHtml = inner; st.view = null; }
  }
  /* the 4 tabs of "Catalogue settings": Settings (asm-csa.js) · Item rules · My catalogues · PIN */
  function strip() {
    if (!st || !st.area || st.inPin || st.after === 'newitem') return '';   // Add a new item: just pick the catalogue, no tabs
    var csa = window.ASMCSA && !document.documentElement.classList.contains('feat-csa-off');
    var wb = window.ASMCSAWB && !document.documentElement.classList.contains('feat-csaWb-off');
    // "Item rules" (describe a change / sample cutlist / edit by hand) is retired: Item calibration replaces it.
    // Calibrations saved there earlier still apply to the cutlist.
    var t = [['cats', 'My catalogues'], ['pin', 'PIN']];      // old Match my Size tab retired (13 Dec): ☰ → Match My Size
    if (!csa) return '';                       // Catalogue settings not switched on: old Calibrate screens as before
    return '<div class="acal-strip" role="tablist">' + t.map(function (x) {
      return '<button type="button" role="tab" class="' + (st.area === x[0] ? 'on' : '') + '" onclick="ASMCalibrate._area(\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('') + '</div>';
  }
  function area(a) {
    if (!st) return;
    if (a === 'settings') { if (busyWork() && !confirm('Leave this screen? Unsaved work here is lost.')) return; close(); if (window.ASMCSA) ASMCSA.open(); return; }
    if (a === 'cats') return catsScreen();
    if (a === 'pin') return changePin();
    // 'wb' and anything else (old 'rules' links) → Item calibration (asm-csa-wb.js), own custom catalogue only
    if (!isMineKey(st.ctx.catalogue)) return catsScreen('Match my Size works on your own custom catalogue. Open one, or create it first.');
    if (!wbOn()) { st.area = 'rules'; return main(); }      // switch off: the old screen stays reachable
    if (busyWork() && !confirm('Leave this screen? Unsaved work here is lost.')) return;
    var k = st.ctx.catalogue, c = (st.ctx.cats || []).find(function (x) { return x.key === k; }), f = st.focus;
    close(); ASMCSAWB.open(k, c ? c.name : 'My catalogue', f ? f.id : null);
  }
  function wbOn() { return !!window.ASMCSAWB && !document.documentElement.classList.contains('feat-csaWb-off'); }
  function busyWork() { return !!(st && (st.it || st.nPhoto || (st.nf && (st.nf.note || st.nf.w)))); }
  function _x() {
    if (st && st.it && !st.it.saved && !confirm('Close without saving this item? (It is kept on this device — you can resume it next time.)')) return;
    close();
  }
  function close() {
    var ov = document.getElementById('asm-img-ov'); if (ov) ov.remove();
    if (st && st.used3d && window.ASM3D && ASM3D.close) { try { ASM3D.close(); } catch (e) {} }
    document.removeEventListener('paste', onItemPaste);
    st = null;
  }
  function fail(msg) {
    var box = document.getElementById('asm-img-box'); if (!box) return;
    var e = box.querySelector('.aim-err'); if (!e) { e = document.createElement('div'); e.className = 'aim-err'; box.appendChild(e); }
    e.textContent = msg;
  }
  // an expired login: refresh the session once and retry, else say so plainly
  function api(path, opts, retried) {
    return api0(path, opts).then(function (o) {
      if (o.s === 401 && o.j && o.j.error === 'Log in first.') {
        if (!retried && typeof supa !== 'undefined' && supa && supa.auth && supa.auth.refreshSession) {
          return supa.auth.refreshSession().then(function (r) {
            if (r && r.data && r.data.session) { try { CURRENT_SESSION = r.data.session; } catch (e) {} return api(path, opts, true); }
            o.j.error = 'Your login has expired. Sign out and sign in again, then retry.'; return o;
          }, function () { o.j.error = 'Your login has expired. Sign out and sign in again, then retry.'; return o; });
        }
        o.j.error = 'Your login has expired. Sign out and sign in again, then retry.';
      }
      return o;
    });
  }
  function api0(path, opts) {
    var ctx = st.ctx;
    var h = Object.assign({ 'Content-Type': 'application/json' }, M().imageCtx().auth);
    if (TOK.v && TOK.exp > Date.now()) h['x-calib-token'] = TOK.v;
    return fetch(ctx.api + path, Object.assign({ headers: h }, opts || {}))
      .then(function (r) {
        var nt = r.headers.get('X-Calib-Token'); if (nt) setTok(nt);   // sliding PIN session
        return r.json().then(function (j) { return { s: r.status, j: j }; });
      })
      .then(function (o) {
        if (o.s === 401 && o.j.error === 'PIN_REQUIRED') {
          setTok(null);
          if (!st) throw new Error('PIN');
          // ask for the PIN, then put the screen back and finish this same request — nothing is lost
          return new Promise(function (res, rej) {
            st.pinWait = { path: path, opts: opts, res: res, rej: rej, view: st.view, html: st.lastHtml };
            pinScreen('You were away a while, so the PIN locked again. Enter it to carry on where you left off.');
          });
        }
        if (o.s === 403 && o.j.error === 'PRO_REQUIRED') { close(); M().showPricing(); throw new Error('PRO'); }
        if (o.s === 400 && o.j.error === 'CUSTOM_REQUIRED') { catsScreen(o.j.message); throw new Error('PRO'); }
        return o;
      });
  }
  function spin(msg) { shell('<h3>Calibrate catalogue</h3><div style="text-align:center;padding:40px 0"><div class="aim-spin"></div>' + esc(msg) + '</div>'); }

  /* ── entry ── */
  function openItem(itemId) {
    open();
    if (!st) return;
    var it = (st.ctx.items || []).find(function (i) { return i.id === itemId; });
    st.focus = { id: itemId, name: it ? it.name : itemId };
    st.sItem = itemId; st.hItem = itemId;
  }
  // start: 'rules' (default) · 'cats' (My catalogues) · 'pin' (change PIN) — tabs of Catalogue settings
  function open(start) {
    var m = M(); if (!m || !m.imageCtx) return;
    var ctx = m.imageCtx();
    if (ctx.plan !== 'pro') { m.showPricing(); return; }
    start = typeof start === 'string' && start !== 'rules' && start !== 'wb' ? start : 'cats';   // old Match my Size retired: My catalogues
    st = { ctx: ctx, tab: 'rule', area: start, start: start !== 'rules' ? start : null };
    spin('Opening…');
    api('/calibrate/status').then(function (o) {
      if (!st) return;
      st.status = o.j;
      if (!o.j.on) { close(); toast('Calibration is not available right now', 'error'); return; }
      if (TOK.v && TOK.exp > Date.now()) enter(); else pinScreen();
    }).catch(function (e) { if (st && e.message !== 'PIN' && e.message !== 'PRO') { shell('<h3>Calibrate catalogue</h3>'); fail('Could not reach the server.'); } });
  }

  /* ── PIN ── */
  function pinScreen(note) {
    var has = st.status && st.status.hasPin;
    st.inPin = true; shell('<h3>' + (has ? 'Enter your PIN' : 'Set your PIN') + '</h3><p class="sub" style="margin:-4px 0 6px">PIN = your password for changing settings.</p>' +
      '<p class="sub">' + (has ? 'Calibration changes the sizes in every cutlist on this account, so it is protected by a PIN.'
        : 'Calibration changes the sizes in every cutlist on this account. Choose a 4–8 digit PIN so only you can change it.') + '</p>' +
      (note ? '<div class="aim-note">' + esc(note) + '</div>' : '') +
      '<div style="display:flex;flex-direction:column;gap:10px;align-items:center;margin:14px 0">' +
      '<input id="acal-p1" class="acal-in acal-pin" type="password" inputmode="numeric" maxlength="8" autocomplete="one-time-code" data-lpignore="true" data-1p-ignore placeholder="PIN" aria-label="PIN">' +
      (has ? '' : '<input id="acal-p2" class="acal-in acal-pin" type="password" inputmode="numeric" maxlength="8" autocomplete="one-time-code" data-lpignore="true" data-1p-ignore placeholder="Again" aria-label="Repeat PIN">') +
      '<button class="aim-btn pri" id="acal-pgo">' + (has ? 'Unlock' : 'Set PIN') + '</button></div>' +
      (has ? '<p class="aim-foot">Forgot your PIN? Contact EasyCutList support to reset it.</p>' : ''));
    st.inPin = false;
    var p1 = document.getElementById('acal-p1'); p1.focus();
    var go = function () {
      var a = p1.value.trim();
      if (!/^\d{4,8}$/.test(a)) return fail('PIN must be 4 to 8 digits.');
      if (!has) { var b = document.getElementById('acal-p2').value.trim(); if (a !== b) return fail('The two PINs don\'t match.'); }
      api(has ? '/calibrate/unlock' : '/calibrate/pin', { method: 'POST', body: JSON.stringify({ pin: a }) }).then(function (o) {
        if (!o.j.success) { fail(o.j.error === 'NO_PIN' ? 'Set a PIN first.' : (o.j.error || 'Wrong PIN.')); return; }
        setTok(o.j.token);
        st.status.hasPin = true;
        var w = st.pinWait; st.pinWait = null;
        if (!w) return enter();
        if (w.view) w.view(); else if (w.html) shell(w.html);
        api0(w.path, w.opts).then(w.res, w.rej);
      }).catch(function () {});
    };
    document.getElementById('acal-pgo').onclick = go;
    document.getElementById('asm-img-box').addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  }
  function changePin() {
    if (st) st.area = 'pin';
    shell('<h3>Change your PIN</h3><p class="sub" style="margin:-4px 0 6px">PIN = your password for changing settings.</p>' +
      '<div style="display:flex;flex-direction:column;gap:10px;align-items:center;margin:14px 0">' +
      '<input id="acal-o" class="acal-in acal-pin" type="password" inputmode="numeric" maxlength="8" autocomplete="one-time-code" data-lpignore="true" placeholder="Current" aria-label="Current PIN">' +
      '<input id="acal-n1" class="acal-in acal-pin" type="password" inputmode="numeric" maxlength="8" autocomplete="one-time-code" data-lpignore="true" placeholder="New" aria-label="New PIN">' +
      '<input id="acal-n2" class="acal-in acal-pin" type="password" inputmode="numeric" maxlength="8" autocomplete="one-time-code" data-lpignore="true" placeholder="New again" aria-label="Repeat new PIN">' +
      '<div style="display:flex;gap:8px"><button class="aim-btn" onclick="ASMCalibrate._main()">Back</button><button class="aim-btn pri" id="acal-cgo">Change PIN</button></div></div>');
    document.getElementById('acal-cgo').onclick = function () {
      var o = document.getElementById('acal-o').value.trim(), n = document.getElementById('acal-n1').value.trim();
      if (!/^\d{4,8}$/.test(n)) return fail('PIN must be 4 to 8 digits.');
      if (n !== document.getElementById('acal-n2').value.trim()) return fail('The two new PINs don\'t match.');
      api('/calibrate/pin', { method: 'POST', body: JSON.stringify({ pin: n, oldPin: o }) }).then(function (r) {
        if (!r.j.success) return fail(r.j.error || 'Could not change the PIN.');
        setTok(r.j.token); toast('PIN changed', 'success'); enter();
      }).catch(function () {});
    };
  }

  /* ── main: tabs ── */
  function cats() {
    var seen = {}, out = [];
    (st.ctx.items || []).forEach(function (i) { var c = i.category || ''; if (c && !seen[c]) { seen[c] = 1; out.push(c); } });
    return out;
  }
  function tabs() {
    var t = st.tab;
    return '<div class="acal-tabs">' +
      '<button class="' + (t === 'rule' ? 'on' : '') + '" onclick="ASMCalibrate._tab(\'rule\')">Describe a change</button>' +
      '<button class="' + (t === 'sample' ? 'on' : '') + '" onclick="ASMCalibrate._tab(\'sample\')">From a sample cutlist</button>' +
      '<button class="' + (t === 'hand' ? 'on' : '') + '" onclick="ASMCalibrate._tab(\'hand\')">Edit by hand</button>' +
      '<button class="' + (t === 'list' ? 'on' : '') + '" onclick="ASMCalibrate._tab(\'list\')">My calibrations</button>' +
      (strip() ? '' : '<span style="margin-left:auto;align-self:center;font-size:12px"><a href="#" style="color:#9aa0a6" onclick="ASMCalibrate._cats();return false">Your catalogues</a> · <a href="#" style="color:#9aa0a6" onclick="ASMCalibrate._changePin();return false">Change PIN</a></span>') + '</div>';
  }
  function main() {
    if (st && st.area) st.area = 'rules';
    if (st.tab === 'list') return listTab();
    if (st.tab === 'sample') return sampleTab();
    if (st.tab === 'hand') return handTab();
    var c = cats();
    var fv = st.req && st.req.scopeVal !== undefined ? st.req.scopeVal : (st.focus ? 'item:' + st.focus.id : '');
    shell('<h3>' + title() + '</h3><p class="sub">Adjust this custom catalogue to your workshop standards. You see every change with real sizes before anything is saved.</p>' + tabs() +
      '<div class="aim-sec" style="margin-top:0">What should change?</div>' +
      '<textarea id="acal-rule" class="acal-in" rows="3" maxlength="800" placeholder="e.g. keep the back 15 mm from the back instead of 20 mm&#10;e.g. drawer packing in open wardrobes is one 18 mm layer, not 18+18">' + esc(st.ruleDraft || '') + '</textarea>' +
      '<div class="aim-sec">Apply to</div>' +
      '<select id="acal-scope" class="acal-in" style="max-width:360px"><option value="">All items</option>' +
      c.map(function (x) { return '<option value="cat:' + esc(x) + '"' + (fv === 'cat:' + x ? ' selected' : '') + '>All ' + esc(x) + '</option>'; }).join('') +
      '<optgroup label="One item">' + (st.ctx.items || []).map(function (i) { return '<option value="item:' + esc(i.id) + '"' + (fv === 'item:' + i.id ? ' selected' : '') + '>' + esc(i.name) + '</option>'; }).join('') + '</optgroup></select>' +
      '<div class="aim-act"><span class="left">Takes 20–60 seconds · uses 1 calibration run</span><button class="aim-btn pri" onclick="ASMCalibrate._runRule()">Find changes</button></div>');
  }
  function _runRule(answers) {
    var el = document.getElementById('acal-rule');
    var rule = el ? el.value.trim() : (st.req && st.req.rule) || '';
    if (!rule) return fail('Describe the change first.');
    st.ruleDraft = rule;
    var sc = document.getElementById('acal-scope'), v = sc ? sc.value : (st.req && st.req.scopeVal) || '';
    var scope = v.indexOf('cat:') === 0 ? { category: v.slice(4) } : v.indexOf('item:') === 0 ? { itemIds: [v.slice(5)] } : null;
    st.req = { rule: rule, scope: scope, scopeVal: v, answers: answers || [] };
    propose({ catalogue: st.ctx.catalogue, rule: rule, scope: scope, answers: answers || [] });
  }

  /* ── sample tab: step 1 read the cutlist, step 2 check sizes and compare ── */
  function sampleTab() {
    var its = st.ctx.items || [];
    var step2 = !!st.sJob;
    shell('<h3>' + title() + '</h3><p class="sub">Upload your own cutlist for one job of one item. The formulas are adjusted so the catalogue gives the same sizes — you check every change first.</p>' + tabs() +
      '<div class="aim-sec" style="margin-top:0">Which item is the sample for?</div>' +
      '<select id="acal-sitem" class="acal-in" style="max-width:360px" onchange="ASMCalibrate._sampleItem(this.value)"><option value="">Choose an item…</option>' +
      its.map(function (i) { return '<option value="' + esc(i.id) + '"' + (st.sItem === i.id ? ' selected' : '') + '>' + esc(i.name) + '</option>'; }).join('') + '</select>' +
      '<div class="aim-sec">Your cutlist</div>' +
      '<input type="file" id="acal-sfile" class="acal-in" accept=".xlsx,.xls,.csv,application/pdf,image/jpeg,image/png,image/webp" onchange="ASMCalibrate._sFileChanged()">' +
      (st.sFile && st.sFile.name ? '<div class="aim-foot" style="text-align:left">Using <b>' + esc(st.sFile.name) + '</b> — choose another file to replace it.</div>' : '') +
      '<div class="aim-sec">Anything else? (optional)</div>' +
      '<input id="acal-snote" class="acal-in" maxlength="300" value="' + esc(st.sNote || '') + '" placeholder="e.g. 18 mm ply, back in a 10 mm groove">' +
      (step2
        ? '<div class="aim-sec">Job sizes read from your cutlist — check them</div>' +
          '<div class="aim-note" style="margin-top:0">Check W, H and D especially. Depth can\'t always be worked out exactly from the parts — and the deductions are exactly what we\'re calibrating.</div>' +
          '<div id="acal-ssz"></div>' +
          '<div class="aim-act"><span class="left"><a href="#" style="color:#9aa0a6" onclick="ASMCalibrate._sReset();return false">Read again</a></span><button class="aim-btn pri" onclick="ASMCalibrate._runSample()">Compare and find changes</button></div>'
        : '<div class="aim-act"><span class="left">Step 1 of 2 · reads the job sizes from your file · <a href="#" style="color:#9aa0a6" onclick="ASMCalibrate._sManual();return false">enter them myself</a></span>' +
          '<button class="aim-btn pri" onclick="ASMCalibrate._readSample()">Read my cutlist</button></div>'));
    if (step2) sizeGrid();
  }
  function schemaOf(id) {
    return fetch(st.ctx.api + '/item/' + encodeURIComponent(id) + '?catalogue=' + encodeURIComponent(st.ctx.catalogue || ''), { headers: M().imageCtx().auth })
      .then(function (r) { return r.json(); });
  }
  function _sampleItem(id) { st.sItem = id; st.sJob = null; st.sSchema = null; keepNote(); sampleTab(); }
  function _sFileChanged() { st.sJob = null; var f = document.getElementById('acal-sfile'); keepNote(); readFile(f && f.files && f.files[0], function () { sampleTab(); }); }
  function _sReset() { st.sJob = null; keepNote(); sampleTab(); }
  function keepNote() { var n = document.getElementById('acal-snote'); if (n) st.sNote = n.value.trim(); }
  function readFile(file, done) {
    if (!file) return done && done();
    if (file.size > 6 * 1024 * 1024) { fail('That file is larger than 6 MB.'); return; }
    var r = new FileReader();
    r.onload = function () {
      var mt = file.type || (/\.csv$/i.test(file.name) ? 'text/csv' : /\.xlsx?$/i.test(file.name) ? 'application/vnd.ms-excel' : '');
      st.sFile = { name: file.name, mediaType: mt, data: String(r.result).split(',')[1] };
      done && done();
    };
    r.readAsDataURL(file);
  }
  function needBasics() {
    keepNote();
    if (!st.sItem) { fail('Choose the item first.'); return false; }
    if (!st.sFile) { fail('Upload your cutlist (Excel, CSV, PDF or a photo).'); return false; }
    return true;
  }
  function _sManual() {
    keepNote();
    if (!st.sItem) return fail('Choose the item first.');
    st.sJob = { values: {}, read: [] }; sampleTab();
  }
  function _readSample() {
    if (!needBasics()) return;
    spin('Reading the job sizes from your cutlist…');
    api('/calibrate/propose', { method: 'POST', body: JSON.stringify({ catalogue: st.ctx.catalogue, rule: st.sNote || '',
      sample: { itemId: st.sItem, inputs: {}, readInputs: true, extractOnly: true, file: st.sFile } }) }).then(function (o) {
      if (!st) return;
      if (o.s >= 400 || !o.j.success) { sampleTab(); fail(o.j.error || 'Could not read the cutlist.'); return; }
      var v = {}, rd = [];
      (o.j.jobInputs || []).forEach(function (x) { v[x.key] = x.value; rd.push(x.key); });
      st.sJob = { values: v, read: rd }; sampleTab();
    }).catch(function (e) { if (st && e.message !== 'PIN' && e.message !== 'PRO') { sampleTab(); fail('Network problem — try again.'); } });
  }
  function sizeGrid() {
    var box = document.getElementById('acal-ssz'); if (!box) return;
    box.innerHTML = '<div class="aim-foot" style="text-align:left">Loading…</div>';
    var go = function (sc) {
      if (!st || !sc || !sc.success) return;
      st.sSchema = sc;
      var J = st.sJob, MAIN = /^(w|h|d|width|height|ht|depth)$/;
      var ins = (sc.inputs || []).filter(function (i) { return i.type === 'number' || i.type === 'select'; });
      box.innerHTML = '<div class="acal-sz">' + ins.map(function (i) {
        var has = J.values[i.key] !== undefined, v = has ? J.values[i.key] : i.default;
        var tag = has ? '<span class="aim-tag r">read</span>' : '<span class="aim-tag g">default</span>';
        var hot = MAIN.test(i.key) ? ' g' : '';
        var ctl = i.type === 'select'
          ? '<select class="acal-in" data-sk="' + esc(i.key) + '">' + (i.options || []).map(function (o) { return '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>'
          : '<input class="acal-in" type="number" data-sk="' + esc(i.key) + '" value="' + esc(v) + '">';
        return '<label class="aim-f' + hot + '"><span class="lb">' + esc(i.label) + ' ' + tag + '</span>' + ctl + '</label>';
      }).join('') + '</div>';
    };
    if (st.sSchema && st.sSchema.id === st.sItem) go(st.sSchema); else schemaOf(st.sItem).then(function (sc) { if (sc && sc.success) sc.id = sc.id || st.sItem; go(sc); });
  }
  function _runSample(answers) {
    if (!answers) { if (!needBasics()) return; }
    var inputs = {};
    if (!answers) {
      document.querySelectorAll('[data-sk]').forEach(function (el) {
        var i = (st.sSchema.inputs || []).find(function (x) { return x.key === el.getAttribute('data-sk'); });
        if (i) inputs[i.key] = i.type === 'number' ? (parseFloat(el.value) || 0) : el.value;
      });
    } else inputs = st.req.sample.inputs;
    st.req = { rule: st.sNote || '', sample: { itemId: st.sItem, inputs: inputs, readInputs: false, file: st.sFile } };
    propose({ catalogue: st.ctx.catalogue, rule: st.req.rule, answers: answers || [], sample: st.req.sample });
  }

  function curCat() { return (st.ctx.cats || []).find(function (c) { return c.key === st.ctx.catalogue; }) || null; }
  function isMineKey(k) { return typeof k === 'string' && k.indexOf('my:') === 0; }
  function title() {
    var c = curCat();
    return (st.focus ? 'Calibrate: ' + esc(st.focus.name) : 'Calibrate catalogue') +
      (c ? ' <span style="font-size:12px;font-weight:500;color:#ECB22E;margin-left:6px">in ' + esc(c.name) + '</span>' : '');
  }

  /* ── custom catalogues: standard ones are never changed ── */
  function enter() {
    if (st.start) { var s0 = st.start; st.start = null; if (s0 === 'cats') return catsScreen(); if (s0 === 'create') return createScreen(); if (s0 === 'pin') return changePin(); }
    if (isMineKey(st.ctx.catalogue)) return st.after === 'newitem' ? newItemScreen() : st.after === 'edititem' ? loadItemDraft() : area('wb');
    catsScreen(st.after === 'newitem' ? 'New items go into your own custom catalogue. Open one, or create it first.' : '');
  }
  function catsScreen(note) {
    if (st && !st.after) st.area = 'cats';
    var cats = st.ctx.cats || [], mine = cats.filter(function (c) { return c.mine; });
    var bases = cats.filter(function (c) { return !c.mine; });
    var cur = curCat();
    var defBase = cur && !cur.mine ? cur.key : (bases[0] && bases[0].key);
    var defName = ((cur && !cur.mine ? cur.name : (bases[0] && bases[0].name)) || 'My catalogue') + ' – my standards';
    var taken = function (n) { return mine.some(function (c) { return c.name === n; }); }, n0 = defName, k = 2;
    while (taken(defName)) defName = n0 + ' ' + (k++);
    if (st.after === 'newitem') setTimeout(credLine, 0);
    shell('<h3>' + (st.after === 'newitem' ? 'Add a new item — pick your catalogue<span id="acal-cred" style="font-size:13px;font-weight:600;color:#9fd39f;margin-left:14px"></span>' : 'Your custom catalogues') + '</h3>' +
      '<p class="sub">' + esc(note || 'Standard catalogues can\'t be changed. Make your own copy, calibrate it to your workshop standards, and use it like any catalogue. You can have several.') + '</p>' +
      (st.focus ? '<div class="aim-note" style="margin-top:0">You\'ll go straight to calibrating <b>' + esc(st.focus.name) + '</b> in the catalogue you open.</div>' : '') +
      (mine.length ? mine.map(function (c) {
        return '<div class="acal-c" style="display:flex;gap:8px;align-items:center"><div style="flex:1;min-width:0"><div class="t" id="acal-cn-' + esc(c.key.slice(3)) + '">' + esc(c.name) + '</div>' +
          '<div class="m">' + esc(c.description || '') + (c.key === st.ctx.catalogue ? ' · open now' : '') + '</div></div>' +
          '<button class="aim-btn" style="padding:5px 10px" onclick="ASMCalibrate._renameCat(\'' + esc(c.key) + '\')">Rename</button>' +
          '<button class="aim-btn" style="padding:5px 10px" onclick="ASMCalibrate._copyCat(\'' + esc(c.key) + '\')">Copy</button>' +
          '<button class="aim-btn" style="padding:5px 10px" id="acal-cd-' + esc(c.key.slice(3)) + '" onclick="ASMCalibrate._delCat(\'' + esc(c.key) + '\')">Delete</button>' +
          '<button class="aim-btn pri" style="padding:5px 12px" onclick="ASMCalibrate._openCat(\'' + esc(c.key) + '\')">' + (st.after === 'newitem' ? 'Open and add item' : 'Open and calibrate') + '</button></div>';
      }).join('') : '<p class="sub" style="margin:0 0 8px">You don\'t have a custom catalogue yet.</p>') +
      '<div class="aim-sec">Create a new custom catalogue</div>' +
      '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:8px;align-items:center">' +
      '<input id="acal-newname" class="acal-in" maxlength="60" value="' + esc(defName) + '" aria-label="Name">' +
      '<select id="acal-newbase" class="acal-in" aria-label="Copy of">' + bases.map(function (c) { return '<option value="' + esc(c.key) + '"' + (c.key === defBase ? ' selected' : '') + '>Copy of ' + esc(c.name) + '</option>'; }).join('') + '</select>' +
      '<button class="aim-btn pri" onclick="ASMCalibrate._createCat()">' + (st.after === 'newitem' ? 'Create and add item' : 'Create') + '</button></div>' +
      '<p class="aim-foot" style="text-align:left">A copy starts with exactly the same items and sizes. It keeps getting new items and fixes from the catalogue it\'s copied from; only your calibrations are different.</p>');
  }
  function refreshCtx(key) {
    return Promise.resolve(M().useCatalogue(key)).then(function () { if (st) st.ctx = M().imageCtx(); });
  }
  function _openCat(key) {
    spin('Opening your catalogue…');
    refreshCtx(key).then(function () {
      if (!st) return;
      if (st.ctx.catalogue !== key) { catsScreen(); fail('Could not open that catalogue.'); return; }
      st.req = null; st.res = null; st.tab = st.focus ? 'rule' : (st.tab || 'rule');
      if (st.after === 'newitem') newItemScreen(); else area('wb');
    });
  }
  function createCat(name, from) {
    spin('Creating your catalogue…');
    api('/calibrate/catalogues', { method: 'POST', body: JSON.stringify({ name: name, from: from }) }).then(function (o) {
      if (!st) return;
      if (!o.j.success) { catsScreen(); fail(o.j.error || 'Could not create it.'); return; }
      toast('Created "' + o.j.name + '"' + (o.j.copied ? ' with ' + o.j.copied + ' calibration' + (o.j.copied > 1 ? 's' : '') : ''), 'success');
      _openCat(o.j.key);
    }).catch(function () {});
  }
  // the catalogue dropdown's "+ Create catalogue" (22 Dec): a copy of any catalogue, opened at once
  function createScreen(from, name, err) {
    st.area = null;
    var cats = st.ctx.cats || [];
    function nm(k) { var c = cats.find(function (x) { return x.key === k; }), n0 = (((c && c.name) || 'My catalogue') + ' (copy)').slice(0, 56), n = n0, i = 2; while (cats.some(function (x) { return x.name === n; })) n = n0 + ' ' + (i++); return n; }
    var f = from || (curCat() || cats[0] || {}).key;
    shell('<h3>Create catalogue</h3>' +
      '<label class="sub" for="acal-cf" style="display:block;margin:0 0 4px">Copy of</label>' +
      '<select id="acal-cf" class="acal-in" style="width:100%;margin-bottom:12px">' + cats.map(function (c) { return '<option value="' + esc(c.key) + '"' + (c.key === f ? ' selected' : '') + '>' + esc(c.name) + (c.mine ? ' (my calibrated)' : '') + '</option>'; }).join('') + '</select>' +
      '<label class="sub" for="acal-cn" style="display:block;margin:0 0 4px">New catalogue name</label>' +
      '<input id="acal-cn" class="acal-in" maxlength="60" style="width:100%;box-sizing:border-box;margin-bottom:8px" value="' + esc(name || nm(f)) + '">' +
      '<p class="sub" style="margin:0 0 12px">Copies all items, plus your sizes and own items from that catalogue.</p>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="aim-btn" onclick="ASMCalibrate.close()">Cancel</button><button class="aim-btn pri" id="acal-cgo2">Create and open</button></div>');
    if (err) fail(err);
    var cf = document.getElementById('acal-cf'), cn = document.getElementById('acal-cn'), auto = !name;
    cn.oninput = function () { auto = false; };
    cf.onchange = function () { if (auto) cn.value = nm(cf.value); };
    function go() {
      var n = cn.value.trim(), k = cf.value; if (!n) return fail('Give it a name.');
      spin('Creating your catalogue…');
      api('/calibrate/catalogues', { method: 'POST', body: JSON.stringify({ name: n, from: k }) }).then(function (o) {
        if (!st) return;
        if (!o.j.success) return createScreen(k, n, o.j.error || 'Could not create it.');
        return refreshCtx(o.j.key).then(function () { close(); toast('Created and opened "' + o.j.name + '"', 'success'); });
      }).catch(function (e) { if (st && e && e.message !== 'PIN' && e.message !== 'PRO') createScreen(k, n, 'Could not reach the server.'); });
    }
    document.getElementById('acal-cgo2').onclick = go;
    cn.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  }
  function _createCat() {
    var n = document.getElementById('acal-newname').value.trim(), b = document.getElementById('acal-newbase').value;
    if (!n) return fail('Give it a name.');
    createCat(n, b);
  }
  function _copyCat(key) {
    var c = (st.ctx.cats || []).find(function (x) { return x.key === key; });
    createCat(((c && c.name) || 'My catalogue') + ' (copy)', key);
  }
  function _renameCat(key) {
    var id = key.slice(3), el = document.getElementById('acal-cn-' + id); if (!el) return;
    var cur = el.textContent;
    el.innerHTML = '<div style="display:flex;gap:6px"><input id="acal-rn-' + id + '" class="acal-in" maxlength="60" value="' + esc(cur) + '"><button class="aim-btn" id="acal-rns-' + id + '">Save</button></div>';
    document.getElementById('acal-rns-' + id).onclick = function () {
      var n = document.getElementById('acal-rn-' + id).value.trim(); if (!n) return;
      api('/calibrate/catalogues/rename', { method: 'POST', body: JSON.stringify({ key: key, name: n }) }).then(function (o) {
        if (!o.j.success) return fail(o.j.error || 'Could not rename.');
        refreshCtx(st.ctx.catalogue).then(function () { catsScreen(); });
      }).catch(function () {});
    };
  }
  function _delCat(key) {
    var b = document.getElementById('acal-cd-' + key.slice(3));
    if (b && b.getAttribute('data-sure') !== '1') { b.setAttribute('data-sure', '1'); b.textContent = 'Sure? Delete it and its calibrations'; b.style.borderColor = '#E01E5A'; return; }
    api('/calibrate/catalogues/delete', { method: 'POST', body: JSON.stringify({ key: key }) }).then(function (o) {
      if (!o.j.success) return fail(o.j.error || o.j.message || ('Could not delete (server answered ' + o.s + ').'));
      toast('Catalogue deleted', 'success');
      refreshCtx(st.ctx.catalogue === key ? null : st.ctx.catalogue).then(function () { catsScreen(); });
    }).catch(function (e) { fail('Could not delete: ' + ((e && e.message) || 'no answer from the server')); });
  }

  /* ── edit by hand: the item's formulas, edited directly (no AI) ── */
  function handTab() {
    var its = st.ctx.items || [];
    shell('<h3>' + title() + '</h3><p class="sub">Change a part\'s width, height or quantity formula directly. Formulas use the item\'s inputs (listed below) and + − × ÷. Every change is checked and shown with real sizes before it is saved.</p>' + tabs() +
      '<select id="acal-hitem" class="acal-in" style="max-width:360px" onchange="ASMCalibrate._handItem(this.value)"><option value="">Choose an item…</option>' +
      its.map(function (i) { return '<option value="' + esc(i.id) + '"' + (st.hItem === i.id ? ' selected' : '') + '>' + esc(i.name) + '</option>'; }).join('') + '</select>' +
      '<div id="acal-hbody"></div>');
    if (st.hItem) _handItem(st.hItem);
  }
  function _handItem(id) {
    st.hItem = id; var box = document.getElementById('acal-hbody'); if (!box) return;
    if (!id) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="aim-foot" style="text-align:left">Loading…</div>';
    api('/calibrate/item?catalogue=' + encodeURIComponent(st.ctx.catalogue || '') + '&itemId=' + encodeURIComponent(id)).then(function (o) {
      if (!st || st.hItem !== id) return;
      if (!o.j.success) { box.innerHTML = ''; fail(o.j.error || 'Could not load the item.'); return; }
      var it = o.j.item; st.hData = it;
      var cell = function (r, f) {
        var v = r.at_defaults[f];
        return '<td><input data-hr="' + r.row + '" data-hf="' + f + '" value="' + esc(r[f] || '') + '" spellcheck="false" aria-label="' + esc(r.part) + ' ' + FL(f) + ' formula">' +
          '<div class="val">= ' + fmtN(v) + '</div></td>';
      };
      box.innerHTML = '<div class="aim-sec">Inputs you can use (at their default values)</div><div class="acal-keys">' +
        it.inputs.map(function (i) { return '<span title="' + esc(i.label) + '">' + esc(i.key) + ' = ' + esc(i.default) + '</span>'; }).join('') + '</div>' +
        '<div style="max-height:46vh;overflow:auto;border:0.5px solid #2A2D31;border-radius:8px"><table class="acal-hand"><thead><tr><th style="width:22%">Part</th><th>W</th><th>H</th><th style="width:20%">Qty</th></tr></thead><tbody>' +
        it.rows.map(function (r) {
          return '<tr><td>' + esc(r.part) + (r.calibrated ? ' <span class="aim-tag g" title="Already calibrated">cal</span>' : '') + '</td>' + cell(r, 'w') + cell(r, 'h') + cell(r, 'qty') + '</tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="aim-act"><span class="left" id="acal-hn">No changes yet</span><button class="aim-btn pri" onclick="ASMCalibrate._handCheck()">Check changes</button></div>';
      box.querySelectorAll('[data-hr]').forEach(function (el) {
        el.addEventListener('input', function () {
          var r = it.rows[+el.getAttribute('data-hr')], f = el.getAttribute('data-hf');
          el.classList.toggle('ch', el.value.trim() !== String(r[f] || ''));
          var n = box.querySelectorAll('input.ch').length;
          document.getElementById('acal-hn').textContent = n ? n + ' formula' + (n > 1 ? 's' : '') + ' changed' : 'No changes yet';
        });
      });
    }).catch(function () {});
  }
  function _handCheck() {
    var it = st.hData; if (!it) return;
    var edits = [];
    document.querySelectorAll('#acal-hbody input.ch').forEach(function (el) {
      edits.push({ itemId: it.id, row: +el.getAttribute('data-hr'), field: el.getAttribute('data-hf'), new: el.value.trim() });
    });
    if (!edits.length) return fail('Change at least one formula first.');
    st.req = { rule: 'Edited by hand: ' + it.name };
    spin('Checking your formulas…');
    api('/calibrate/check', { method: 'POST', body: JSON.stringify({ catalogue: st.ctx.catalogue, edits: edits }) }).then(function (o) {
      if (!st) return;
      if (!o.j.success) { handTab(); fail(o.j.error || 'Could not check.'); return; }
      st.res = o.j; st.chat = []; st.sel = {}; (o.j.edits || []).forEach(function (e, i) { st.sel[i] = true; });
      review();
    }).catch(function () {});
  }


  /* ═══════════════ Add a new item (designed from a photo + outer size) ═══════════════ */
  function newItem() {
    if (document.documentElement.classList.contains('aitem-off')) { toast('Adding new items is not available right now', 'error'); return; }
    open(); if (st) st.after = 'newitem';
  }
  function editItem(itemId) { open(); if (st) { st.after = 'edititem'; st.editId = itemId; } }
  function loadItemDraft() {
    spin('Loading your item…');
    api('/user-items/draft?catalogue=' + encodeURIComponent(st.ctx.catalogue) + '&itemId=' + encodeURIComponent(st.editId)).then(function (o) {
      if (!st) return;
      if (o.j.success && !o.j.draft) { close(); toast('This item was set up by EasyCutList for you — change its sizes in ☰ Menu → Match My Size.', 'info'); return; }
      if (!o.j.success || !o.j.draft) { newItemScreen(); fail(o.j.error || 'Could not load the item.'); return; }
      st.it = { itemId: o.j.itemId, draft: o.j.draft, errors: [], warnings: [], vals: null, photo: null };
      reviewItem();
    }).catch(function () {});
  }
  function onItemPaste(e) {
    if (!st || st.after !== 'newitem' || !document.getElementById('acal-nphoto')) return;
    var it = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < it.length; i++) if (/^image\//.test(it[i].type)) { takePhoto(it[i].getAsFile()); return; }
  }
  /* AI language for Add a new item — the same choice as Match my Size (kept in this browser) */
  var AI_LANGS = ['English', 'Hinglish', 'Hindi', 'Marathi', 'Gujarati', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Bengali', 'Punjabi', 'Odia', 'Assamese', 'Urdu',
    'Konkani', 'Maithili', 'Nepali', 'Sindhi', 'Kashmiri', 'Dogri', 'Manipuri', 'Bodo', 'Santali', 'Sanskrit'];   // English, Hinglish + the 22 scheduled languages
  function aiLang() { try { var v = localStorage.getItem('asm_ai_lang'); return AI_LANGS.indexOf(v) >= 0 ? v : 'English'; } catch (e) { return 'English'; } }
  function langPick(redo) {      // type-to-search box (datalist)
    return '<span style="display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:600;color:#e6e6e6;margin-left:16px;white-space:nowrap;vertical-align:middle">Language ' +
      '<input list="acal-langs" value="' + aiLang() + '" title="Language for questions and answers — type to search" onfocus="this.select()" autocomplete="off" onchange="ASMCalibrate._lang(this.value,' + (redo ? 1 : 0) + ')" ' +
      'style="width:130px;font-size:14px;font-weight:600;padding:4px 8px;border:1px solid #8a7330;border-radius:6px;background:#2a2410;color:#ECB22E">' +
      '<datalist id="acal-langs">' + AI_LANGS.map(function (l) { return '<option value="' + l + '">'; }).join('') + '</datalist></span>';
  }
  function _lang(v, redo) {
    var m = AI_LANGS.filter(function (l) { return l.toLowerCase() === String(v || '').trim().toLowerCase(); })[0];
    if (!m) { toast('Pick a language from the list', 'error'); if (st.und && redo) understandScreen(); else { keepNF(); newItemScreen(); } return; }
    v = m;
    try { localStorage.setItem('asm_ai_lang', v); } catch (e) {}
    if (redo && st.und) _design();      // ask again so the summary and questions come in the new language
    else toast('Replies will be in ' + v, 'success');
  }
  function newItemScreen() {
    var f = st.nf || { w: '', h: '', d: '', note: '' }, lx = readLocal();
    shell((lx ? '<div class="aim-note" style="margin:0 0 10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="flex:1">You have an unsaved item <b>' + esc(lx.it.draft.name || '') + '</b> from ' + new Date(lx.at).toLocaleString() + '.</span>' +
        '<button class="aim-btn" onclick="ASMCalibrate._discard()">Discard</button><button class="aim-btn pri" onclick="ASMCalibrate._resume()">Resume it</button></div>' : '') +
      '<h3>Add a new item <span style="font-size:12px;font-weight:500;color:#ECB22E;margin-left:6px">to ' + esc((curCat() || {}).name || '') + '</span>' + langPick(false) + '<span id="acal-cred" style="font-size:13px;font-weight:600;color:#9fd39f;margin-left:14px"></span></h3>' +
      '<p class="sub">Drop a photo of the design and give its outer size. The item is built with your catalogue\'s own standards — you check the 3D, front view and cutlist before saving. It stays in your catalogue for future jobs.</p>' +
      '<div class="aim-drop" id="acal-ndrop" style="padding:18px">' + (st.nPhoto ? '<img src="' + st.nPhoto.url + '" style="max-height:160px;max-width:100%;border-radius:6px">' :
        '<b>Drop a photo here</b><span>JPG or PNG · or paste a screenshot (Ctrl+V)</span>') +
      '<div class="aim-row"><button class="aim-btn" type="button" onclick="document.getElementById(\'acal-nphoto\').click()">' + (st.nPhoto ? 'Change photo' : 'Choose photo') + '</button></div>' +
      '<input type="file" id="acal-nphoto" accept="image/jpeg,image/png,image/webp" style="display:none"></div>' +
      (st.nOnly ? '<div class="aim-note" style="margin-top:10px;display:flex;gap:8px;align-items:center"><span style="flex:1">Making only the <b>' + esc(st.nOnly) + '</b> from this photo — enter <b>its</b> outer size.</span><button class="aim-btn" onclick="ASMCalibrate._onlyOff()">✕</button></div>' : '') +
      '<div class="aim-sec">Outer size (mm)' + (st.nOnly ? ' of the ' + esc(st.nOnly) : '') + '</div><div class="acal-sz" style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
      ['w', 'h', 'd'].map(function (k, i) { return '<label class="aim-f"><span class="lb">' + ['Width W', 'Height H', 'Depth D'][i] + '</span><input class="acal-in" type="number" id="acal-n' + k + '" value="' + esc(f[k]) + '"></label>'; }).join('') + '</div>' +
      '<div class="aim-sec">Describe it (optional, but it helps)</div>' +
      '<textarea id="acal-nnote" class="acal-in" rows="2" maxlength="800" placeholder="e.g. study table, 2 drawers on the right with lock, modesty panel at the back">' + esc(f.note) + '</textarea>' +
      '<div class="aim-act"><span class="left">I\'ll read it first and check with you before building</span><button class="aim-btn pri" onclick="ASMCalibrate._start()">Start</button></div>');
    credLine();
    var dz = document.getElementById('acal-ndrop');
    dz.addEventListener('dragover', function (e) { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', function () { dz.classList.remove('over'); });
    dz.addEventListener('drop', function (e) { e.preventDefault(); dz.classList.remove('over'); var x = e.dataTransfer.files && e.dataTransfer.files[0]; if (x) takePhoto(x); });
    document.getElementById('acal-nphoto').addEventListener('change', function (e) { var x = e.target.files[0]; if (x) takePhoto(x); });
    document.removeEventListener('paste', onItemPaste); document.addEventListener('paste', onItemPaste);
    st.view = function () { keepNF(); newItemScreen(); };
  }
  function keepNF() {
    var g = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
    if (document.getElementById('acal-nw')) st.nf = { w: g('acal-nw'), h: g('acal-nh'), d: g('acal-nd'), note: g('acal-nnote') };
  }
  function takePhoto(file) {
    keepNF();
    if (!/^image\//.test(file.type)) return fail('Use a JPG or PNG photo.');
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var k = Math.min(1, 1600 / Math.max(im.width, im.height));
      var c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      var d = c.toDataURL('image/jpeg', 0.86);
      st.nPhoto = { url: d, mediaType: 'image/jpeg', data: d.split(',')[1] }; st.nOnly = null;
      newItemScreen();
    };
    im.src = url;
  }
  /* ── Build Credits: 1 credit = 1 new item, used when Start is pressed ── */
  function credOn() { return !!(window.ASMFeatures && window.ASMFeatures.on && window.ASMFeatures.on('credits')); }
  function credOpen() { try { return localStorage.getItem('asm_credit_open') || null; } catch (e) { return null; } }   // a started item not saved yet
  function credSet(v) { try { if (v) localStorage.setItem('asm_credit_open', v); else localStorage.removeItem('asm_credit_open'); } catch (e) {} }
  function credLine() {
    var el = document.getElementById('acal-cred'); if (!el || !credOn()) return;
    api('/credits').then(function (o) {
      if (!o.j || !o.j.enabled) return; st.cred = o.j;
      var e2 = document.getElementById('acal-cred'); if (e2) e2.innerHTML = o.j.balance + ' credit' + (o.j.balance === 1 ? '' : 's') + ' left' + (credOpen() ? ' · 1 in use' : '') +
        ' · <a href="#" style="color:#ECB22E" onclick="ASMCalibrate.credits(true);return false">Buy more</a>';
    }).catch(function () {});
  }
  function _start() {
    keepNF();
    var f = st.nf || {};
    if (!(+f.w > 0 && +f.h > 0 && +f.d > 0)) return fail('Enter the outer W, H and D.');
    if (!st.nPhoto && !String(f.note || '').trim()) return fail('Add a photo or describe the item.');
    if (!credOn() || credOpen()) return _design();                  // switch off, or this item already has its credit
    spin('Checking your credits…');
    api('/credits').then(function (o) {
      if (!st) return;
      if (!o.j || !o.j.enabled) return _design();
      st.cred = o.j;
      if (o.j.balance > 0) creditAsk(o.j.balance); else packsScreen();
    }).catch(function () { if (st) { newItemScreen(); fail('Network problem — try again.'); } });
  }
  function creditAsk(n) {
    shell('<h3>Use 1 credit?</h3><p class="sub">Starting this item uses <b>1 credit</b>. You have <b>' + n + '</b>.</p>' +
      '<div class="aim-note" style="margin:10px 0">Questions, changes and saving this item are all included. If something goes wrong on our side, the credit comes back.</div>' +
      '<div class="aim-act"><button class="aim-btn" onclick="ASMCalibrate._newBack()">Cancel</button><button class="aim-btn pri" onclick="ASMCalibrate._credGo()">Use 1 credit &amp; start</button></div>');
  }
  function _credGo() {
    spin('Starting…');
    api('/credits/start', { method: 'POST', body: '{}' }).then(function (o) {
      if (!st) return;
      if (o.s === 402) { st.cred = Object.assign({}, st.cred || {}, { balance: 0, packs: o.j.packs || (st.cred || {}).packs }); return packsScreen(); }
      if (o.s >= 400 || !o.j.success) { newItemScreen(); fail(o.j.error || 'Could not start.'); return; }
      if (o.j.session) credSet(o.j.session);
      _design();
    }).catch(function () { if (st) { newItemScreen(); fail('Network problem — try again.'); } });
  }
  function packsScreen() {
    var c = st.cred || {}, packs = c.packs || [];
    var solo = st.after === 'credits' || !!st.credBack, bal = +(c.balance || 0);
    shell('<h3>' + (solo ? 'Build credits — <span style="color:#9fd39f">' + bal + ' left</span>' : 'Buy credits') + '</h3><p class="sub">' +
      (solo ? '' : bal > 0 ? 'You have ' + bal + ' credit' + (bal === 1 ? '' : 's') + '. ' : 'You have used your free credits. ') +
      '1 credit = 1 new item in your catalogue (Add a new item). Credits never expire.</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:12px;margin:14px 0">' + packs.map(function (p, i) {
        var per = Math.round(p.price / p.credits);
        return '<div style="flex:1;min-width:150px;border:1px solid #8a7330;border-radius:10px;padding:14px;background:#211d10;text-align:center">' +
          '<div style="font-size:15px;font-weight:700;color:#fff">' + esc(p.name) + '</div>' +
          '<div style="font-size:24px;font-weight:700;color:#ECB22E;margin:6px 0">₹' + p.price + '</div>' +
          '<div style="font-size:12px;color:#aaa;margin-bottom:10px">₹' + per + ' per item</div>' +
          '<button class="aim-btn pri" onclick="ASMCalibrate._buy(' + i + ')"' + (c.payments === false ? ' disabled title="Payments are not set up yet"' : '') + '>Buy</button></div>';
      }).join('') + '</div>' +
      '<div class="aim-act"><button class="aim-btn" onclick="' + (st.credBack ? 'ASMCalibrate._credBack()">Back' : solo ? 'ASMCalibrate.close()">Close' : 'ASMCalibrate._newBack()">Back') + '</button></div>');
  }
  /* credits on their own (☰ menu, or "Buy more"): balance + packs, no PIN needed */
  function credits(fromItem) {
    var m = M(); if (!m || !m.imageCtx) return;
    if (fromItem && st) {                    // "Buy more" inside Add a new item: Back returns to where they were
      var onForm = !!document.getElementById('acal-nphoto');
      if (onForm) keepNF();
      st.credBack = onForm ? 'form' : 'cats';
    } else st = { ctx: m.imageCtx(), after: 'credits' };
    spin('Loading your credits…');
    api('/credits').then(function (o) {
      if (!st) return;
      if (!o.j || !o.j.enabled) { close(); toast('Build credits are not switched on for your account yet', 'info'); return; }
      st.cred = o.j; packsScreen();
    }).catch(function () { if (st) { close(); toast('Network problem — try again', 'error'); } });
  }
  function _credBack() {
    var b = st && st.credBack; if (!b) return; st.credBack = null;
    if (b === 'form') newItemScreen(); else catsScreen();
  }
  function creditCount(cb) {             // for the ☰ menu badge
    if (!credOn()) return;
    api('/credits').then(function (o) { if (o.j && o.j.enabled) cb(o.j.balance); }).catch(function () {});
  }
  function _buy(i) {
    if (!window.Razorpay) return fail('Payment window could not load. Reload the page and try again.');
    spin('Opening payment…');
    api('/credits/order', { method: 'POST', body: JSON.stringify({ pack: i }) }).then(function (o) {
      if (!st) return;
      if (o.s >= 400 || !o.j.success) { packsScreen(); fail(o.j.error || 'Could not start the payment.'); return; }
      var u = (typeof CURRENT_USER !== 'undefined' && CURRENT_USER) || {}, r = new window.Razorpay({
        key: o.j.keyId, amount: o.j.amount, currency: o.j.currency, order_id: o.j.orderId, name: 'EasyCutList', description: o.j.pack.name + ' — Build Credits',
        prefill: { email: u.email || '' }, theme: { color: '#ECB22E' },
        handler: function (p) {
          spin('Adding your credits…');
          api('/credits/verify', { method: 'POST', body: JSON.stringify(p) }).then(function (v) {
            if (!st) return;
            if (v.s >= 400 || !v.j.success) { packsScreen(); fail(v.j.error || 'Could not add the credits.'); return; }
            st.cred = Object.assign({}, st.cred, { balance: v.j.balance });
            toast((v.j.added || 0) + ' credits added', 'success');
            if (st.after === 'credits' || st.credBack) packsScreen(); else creditAsk(v.j.balance);
          }).catch(function () { if (st) { packsScreen(); fail('Network problem — if money was taken, contact support with your payment id ' + (p.razorpay_payment_id || '') + '.'); } });
        },
        modal: { ondismiss: function () { if (st) packsScreen(); } }
      });
      r.open();
    }).catch(function () { if (st) { packsScreen(); fail('Network problem — try again.'); } });
  }
  function _design() {
    keepNF();
    var f = st.nf || {};
    if (!(+f.w > 0 && +f.h > 0 && +f.d > 0)) return fail('Enter the outer W, H and D.');
    if (!st.nPhoto && !String(f.note || '').trim()) return fail('Add a photo or describe the item.');
    var body = { catalogue: st.ctx.catalogue, lang: aiLang(), dims: { w: +f.w, h: +f.h, d: +f.d }, note: f.note, only: st.nOnly || undefined, creditSession: credOpen() || undefined, image: st.nPhoto ? { mediaType: st.nPhoto.mediaType, data: st.nPhoto.data } : null };
    spin('Reading your design…');
    api('/user-items/understand', { method: 'POST', body: JSON.stringify(body) }).then(function (o) {
      if (!st) return;
      if (o.s === 402 || (o.j && o.j.refunded)) credSet(null);          // credit returned / not valid → Start asks again
      if (o.s >= 400 || !o.j.success) { newItemScreen(); fail(o.j.error || 'Could not read the design.'); return; }
      if (o.j.group) { groupScreen(o.j.items || []); return; }
      st.und = { body: body, summary: o.j.summary || [], questions: o.j.questions || [] };
      understandScreen();
    }).catch(function (e) { if (st && e.message !== 'PIN' && e.message !== 'PRO') { newItemScreen(); fail('Network problem — try again.'); } });
  }
  /* one photo = one item: a photo with several items (wardrobe + loft + dressing unit) is not built */
  function groupScreen(items) {
    st.nItems = items;
    shell('<h3>This photo has ' + items.length + ' items</h3>' +
      '<p class="sub">' + items.map(esc).join(' · ') + '</p>' +
      '<div class="aim-note" style="margin:10px 0">Add <b>one item at a time</b> — crop the photo to one item, or pick the item to make below and enter its own outer size.</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">' + items.map(function (x, i) {
        return '<button class="aim-btn pri" onclick="ASMCalibrate._only(' + i + ')">Make only the ' + esc(x) + '</button>'; }).join('') + '</div>' +
      '<div class="aim-act"><span class="left">Your credit is kept for this item — no new charge</span><button class="aim-btn" onclick="ASMCalibrate._newBack()">Change photo</button></div>');
  }
  function _only(i) {
    var x = (st.nItems || [])[i]; if (!x) return;
    st.nOnly = x;
    st.nf = Object.assign({}, st.nf || {}, { w: '', h: '', d: '' });                // the size typed was for the whole group
    newItemScreen();
    var e = document.getElementById('acal-nw'); if (e) e.focus();
  }
  function _onlyOff() { keepNF(); st.nOnly = null; newItemScreen(); }
  // what the AI understood + its questions — the user confirms before anything is built
  function understandScreen() {
    var u = st.und;
    shell('<h3>Before I build it' + langPick(true) + '</h3><p class="sub">Here\'s what I understood from your ' + (u.body.image ? 'drawing' : 'description') + '. Correct anything, answer the questions, then build.</p>' +
      '<div class="aim-grid" style="grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr)"><div>' + (st.nPhoto ? '<div class="aim-prev"><img src="' + st.nPhoto.url + '" alt="Your design"></div>' : '') +
      '<div class="aim-foot" style="text-align:left">Outer ' + u.body.dims.w + ' × ' + u.body.dims.h + ' × ' + u.body.dims.d + ' mm</div></div><div>' +
      '<div class="aim-sec" style="margin-top:0">I will build</div><div class="acal-c">' + u.summary.map(function (x) { return '<div style="font-size:13px;margin:2px 0">• ' + esc(x) + '</div>'; }).join('') + '</div>' +
      (u.questions.length ? '<div class="aim-sec">Questions</div>' + u.questions.map(function (q, qi) {
        return '<div class="acal-q"><div style="color:#fff;margin-bottom:4px">' + esc(q.question) + '</div>' +
          (q.options || []).map(function (op, oi) { return '<label><input type="radio" name="aiq' + qi + '" value="' + esc(op) + '"' + (oi === 0 ? ' checked' : '') + '> ' + esc(op) + '</label>'; }).join('') +
          '<input class="acal-in" data-aiq="' + qi + '" placeholder="Or type your answer" style="margin-top:4px"></div>';
      }).join('') : '<div class="aim-note">No questions — the drawing is clear.</div>') +
      '<div class="aim-sec">Anything to correct? (optional)</div>' +
      '<input id="acal-ucorr" class="acal-in" maxlength="400" placeholder="e.g. the drawers are on the left, not the right">' +
      '</div></div>' +
      '<div class="aim-act"><span class="left">Building takes about a minute · uses 1 run</span><button class="aim-btn" onclick="ASMCalibrate._newBack()">Back</button><button class="aim-btn pri" onclick="ASMCalibrate._build()">Build it</button></div>');    st.view = understandScreen;
  }
  function _newBack() { newItemScreen(); }
  function _build() {
    var u = st.und; if (!u) return;
    var ans = u.questions.map(function (q, qi) {
      var t = document.querySelector('[data-aiq="' + qi + '"]'), r = document.querySelector('input[name="aiq' + qi + '"]:checked');
      return { question: q.question, answer: (t && t.value.trim()) || (r && r.value) || '' };
    }).filter(function (a) { return a.answer; });
    var corr = document.getElementById('acal-ucorr'); corr = corr ? corr.value.trim() : '';
    // knowledge base: keep what the user answered — typed answers show what the AI should have asked
    st.imgLearn = { note: String((u.body && u.body.note) || ''), correction: corr, qa: u.questions.map(function (q, qi) {
      var t = document.querySelector('[data-aiq="' + qi + '"]'), r = document.querySelector('input[name="aiq' + qi + '"]:checked');
      var typed = !!(t && t.value.trim());
      return { q: q.question, a: typed ? t.value.trim() : (r ? r.value : ''), typed: typed };
    }).filter(function (h) { return h.a; }) };
    if (u.summary.length) ans.unshift({ question: 'You understood the design as', answer: u.summary.join(' / ') + (corr ? ' — CORRECTION from the user: ' + corr : '') });
    else if (corr) ans.push({ question: 'Correction', answer: corr });
    var b = Object.assign({}, u.body, { answers: ans });
    designCall(b, 'Designing your item with your catalogue\'s standards…');
  }
  function designCall(body, msg) {
    body.catalogue = st.ctx.catalogue;
    if (st.it && st.it.itemId) body.itemId = st.it.itemId;          // editing a saved item: no credit
    else body.creditSession = credOpen() || undefined;
    spin(msg);
    api('/user-items/design', { method: 'POST', body: JSON.stringify(body) }).then(function (o) {
      if (!st) return;
      if (o.s === 402) credSet(null);
      if (o.s >= 400 || !o.j.success) { if (st.it) reviewItem(); else newItemScreen(); fail(o.j.error || 'Could not design it.'); return; }
      var prev = st.it || {};
      st.it = { itemId: prev.itemId || null, draft: o.j.draft, errors: o.j.errors || [], warnings: o.j.warnings || [], refs: o.j.refs || prev.refs || [], vals: null, left: o.j.left, chat: prev.chat || [] };
      if (body.instruction) { st.it.chat.push({ role: 'done', text: body.instruction }); st._chatScroll = true; }
      reviewItem();
    }).catch(function (e) { if (st && e.message !== 'PIN' && e.message !== 'PRO') { if (st.it) reviewItem(); else newItemScreen(); fail('Network problem — try again.'); } });
  }

  // evaluate the draft locally (formulas were checked on the server)
  function vals0(d) { var v = {}; (d.inputs || []).forEach(function (i) { v[i.key] = i.default; }); return v; }
  function evalItem(d, v) {
    var keys = Object.keys(v), args = keys.map(function (k) { return v[k]; });
    var ev = function (f) { try { var r = new Function(keys.join(','), 'return (' + f + ');').apply(null, args); r = Number(r); return isFinite(r) ? r : 0; } catch (e) { return 0; } };
    var rows = [], boxes = [];
    (d.parts || []).forEach(function (p) {
      var q = ev(p.qty), w = ev(p.w), h = ev(p.h);
      rows.push({ part: p.part, w: Math.round(w), h: Math.round(h), qty: q, mat: p.material ? String(v[p.material] != null && v[p.material] !== '' ? v[p.material] : p.material) : '' });
      var x = ev(p.x), y = ev(p.y), z = ev(p.z), sx = ev(p.sx), sy = ev(p.sy), sz = ev(p.sz);
      var n = 1, dx = 0, dy = 0, dz = 0;
      if (p.repeat) { n = Math.max(0, Math.min(60, Math.round(ev(p.repeat.n)))); dx = ev(p.repeat.dx); dy = ev(p.repeat.dy); dz = ev(p.repeat.dz); }
      if (sx > 0 && sy > 0 && sz > 0) for (var i = 0; i < n; i++) boxes.push({ role: p.role, part: p.part, x: x + i * dx, y: y + i * dy, z: z + i * dz, sx: sx, sy: sy, sz: sz });
    });
    return { rows: rows, boxes: boxes };
  }
  var FILL = { door: '#7cc4ff', drawer: '#b59ae8', back: '#6b5a44', shelf: '#e0c48f', top: '#c9a26b', panel: '#c9a26b', leg: '#be9257', rail: '#8a6a3e', other: '#CBAE7C' };
  function frontSVG(d, v, ev) {
    var W = +v.w || 1, Hh = +v.h || 1, pad = 40, sc = Math.min(520 / W, 300 / Hh);
    var bx = ev.boxes.slice().sort(function (a, b) { return (a.z + a.sz) - (b.z + b.sz); });   // back first, front last
    var r = bx.map(function (b) {
      var x = pad + b.x * sc, y = pad + (Hh - b.y - b.sy) * sc, w = b.sx * sc, h = b.sy * sc;
      var door = b.role === 'door';
      return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(w, 0.8).toFixed(1) + '" height="' + Math.max(h, 0.8).toFixed(1) +
        '" fill="' + (FILL[b.role] || '#c9a26b') + '" fill-opacity="' + (door ? 0.35 : 0.85) + '" stroke="#1a1d21" stroke-width="0.8"><title>' + esc(b.part) + '</title></rect>';
    }).join('');
    var vw = W * sc + pad * 2, vh = Hh * sc + pad * 2;
    return '<svg viewBox="0 0 ' + vw.toFixed(0) + ' ' + vh.toFixed(0) + '" style="width:100%;max-height:300px;background:#f4f1ea;border-radius:8px">' + r +
      '<g stroke="#378ADD" stroke-width="1" fill="#378ADD" font-size="12" font-family="sans-serif" text-anchor="middle">' +
      '<line x1="' + pad + '" y1="' + (pad - 14) + '" x2="' + (pad + W * sc) + '" y2="' + (pad - 14) + '"/><text stroke="none" x="' + (pad + W * sc / 2) + '" y="' + (pad - 18) + '">' + Math.round(W) + '</text>' +
      '<line x1="' + (pad - 14) + '" y1="' + pad + '" x2="' + (pad - 14) + '" y2="' + (pad + Hh * sc) + '"/><text stroke="none" x="' + (pad - 20) + '" y="' + (pad + Hh * sc / 2) + '" transform="rotate(-90 ' + (pad - 20) + ' ' + (pad + Hh * sc / 2) + ')">' + Math.round(Hh) + '</text></g></svg>';
  }
  function reviewItem() {
    var it = st.it, d = it.draft;
    if (!it.vals) it.vals = vals0(d);
    var ev = evalItem(d, it.vals);
    var ins = (d.inputs || []).filter(function (i) { return i.type !== 'text'; });
    var mats = (d.inputs || []).filter(function (i) { return i.type === 'text'; });
    var cats = Array.from(new Set((st.ctx.items || []).map(function (i) { return i.category; }).filter(Boolean).concat([d.category])));
    it.edits = it.edits || {};
    var cell = function (i, f, val) {
      var e = it.edits[i + ':' + f];
      return '<input class="acal-ce' + (e ? ' ed' : '') + '" data-ce="' + i + ':' + f + '" data-v="' + val + '" value="' + esc(e ? e.to : val) + '" inputmode="decimal"' + (e ? ' title="Was ' + val + '"' : '') + '>';
    };
    var row = function (r, i) { return '<div class="acal-e" style="grid-template-columns:minmax(0,2fr) 66px 66px 48px minmax(0,1fr)"><span>' + esc(r.part) + '</span><span>' + cell(i, 'w', r.w) + '</span><span>' + cell(i, 'h', r.h) + '</span><span>' + cell(i, 'qty', r.qty) + '</span><span class="r">' + esc(r.mat.replace(/_/g, ' ')) + '</span></div>'; };
    var HEAD = '<div class="acal-e" style="grid-template-columns:minmax(0,2fr) 66px 66px 48px minmax(0,1fr);color:#9aa0a6"><span>Part</span><span>W</span><span>H</span><span>Qty</span><span>Material</span></div>';
    shell('<h3>' + (it.itemId ? 'Edit your item' : 'New item') + ': <input id="acal-iname" class="acal-in" style="display:inline-block;width:auto;min-width:280px;font-size:15px;padding:4px 8px" maxlength="80" value="' + esc(d.name) + '"></h3>' +
      '<p class="sub">Into "' + esc((curCat() || {}).name || '') + '" · category <select id="acal-icat" class="acal-in" style="display:inline-block;width:auto;padding:3px 6px">' +
      cats.map(function (c) { return '<option' + (c === d.category ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
      (it.refs && it.refs.length ? ' · built with your standards from: ' + it.refs.map(function (r) { return esc(r.name); }).join(', ') : '') + '</p>' +
      (it.errors.length ? '<div class="aim-err" style="margin-top:0">Needs fixing: ' + it.errors.map(esc).join(' · ') + '</div>' : '') +
      (it.warnings.length ? '<div class="aim-note" style="margin-top:0">Check: ' + it.warnings.map(esc).join(' · ') + ' <a href="#" style="color:#ECB22E" onclick="ASMCalibrate._fixWarn();return false">Ask to fix these</a></div>' : '') +
      (!it.errors.length && !it.warnings.length ? '<div style="font-size:12px;color:#6fd6a0;margin-bottom:8px">✓ Checked at 3 sizes · every panel fits · cutlist matches 3D · no overlaps</div>' : '') +
      '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px">' +
      '<div><div class="aim-sec" style="margin-top:0">3D</div><div id="acal-i3d" style="height:300px;border-radius:8px;overflow:hidden;background:#111318"></div></div>' +
      '<div><div class="aim-sec" style="margin-top:0">Front view</div><div id="acal-i2d">' + frontSVG(d, it.vals, ev) + '</div></div></div>' +
      '<div class="aim-sec">Inputs</div><div class="acal-sz">' + ins.map(function (i) {
        var v = it.vals[i.key];
        var ctl = i.type === 'select' ? '<select class="acal-in" data-ik="' + esc(i.key) + '">' + (i.options || []).map(function (o) { return '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>'
          : '<input class="acal-in" type="number" data-ik="' + esc(i.key) + '" value="' + esc(v) + '">';
        return '<label class="aim-f"><span class="lb">' + esc(i.label) + '</span>' + ctl + '</label>';
      }).join('') + '</div>' +
      (mats.length ? '<div class="aim-sec">Materials <span style="font-weight:400;text-transform:none;letter-spacing:0;color:#9aa0a6">— one for each visible part; hidden parts use the carcass material</span></div><div class="acal-sz">' + mats.map(function (m) {
        var v = it.vals[m.key] != null ? it.vals[m.key] : m.default;
        return '<label class="aim-f"><span class="lb">' + esc(m.label) + '</span><input class="acal-in" type="text" data-ik="' + esc(m.key) + '" value="' + esc(v) + '" placeholder="e.g. Off White, MATERIAL" data-lam="1" autocomplete="off"></label>';
      }).join('') + '</div>' : '') +
      '<div class="aim-sec">Cutlist</div><div class="aim-note" style="margin:0 0 6px">✎ Manually change whatever is incorrect — type the right W, H or Qty. Changed cells turn yellow; then press <b>Fix formulas</b>.</div>' +
      '<div class="acal-item" id="acal-irows">' + HEAD + ev.rows.map(row).join('') + '</div><div id="acal-learn">' + learnHTML(it) + '</div>' +
      ((d.drawingDims || []).length || (d.requests || []).length ? '<div class="acal-c" style="margin-top:10px">' +
        ((d.drawingDims || []).length ? '<div class="m" style="margin:0 0 4px">Read from your drawing:</div>' + d.drawingDims.map(function (x) {
          return '<div style="font-size:12px">• <b>' + esc(x.value) + '</b> = ' + esc(x.meaning) + (x.used_in ? ' <span style="color:#9aa0a6">(' + esc(x.used_in) + ')</span>' : '') + '</div>'; }).join('') : '') +
        ((d.requests || []).length ? '<div class="m" style="margin:6px 0 4px">What you asked for:</div>' + d.requests.map(function (x) {
          return '<div style="font-size:12px;color:' + (x.done ? '#9fe5c0' : '#ff9b9b') + '">' + (x.done ? '✓ ' : '✗ ') + esc(x.request) + (x.how ? ' <span style="color:#9aa0a6">— ' + esc(x.how) + '</span>' : '') + '</div>'; }).join('') : '') +
        '<div class="m" style="margin-top:6px">Wrong? Say what to change below.</div></div>' : '') +
      (d.notes ? '<div class="aim-note">' + esc(d.notes) + '</div>' : '') +
      itemChatHTML(it) +
      '<div class="aim-act"><span class="left">' + (it.left != null ? it.left + ' runs left today' : '') + '</span>' +
      (it.itemId ? '<button class="aim-btn" id="acal-idel" onclick="ASMCalibrate._delItem()">Delete item</button>' : '<button class="aim-btn" onclick="ASMCalibrate._newAgain()">Start again</button>') +
      '<button class="aim-btn pri" onclick="ASMCalibrate._saveItem()"' + (it.errors.length ? ' disabled title="Fix the problems first"' : '') + '>' + (it.itemId ? 'Save changes' : 'Save to my catalogue') + '</button></div>');
    st.view = reviewItem; saveLocal();
    var box = document.getElementById('asm-img-box');
    box.querySelectorAll('[data-ik]').forEach(function (el) {
      el.addEventListener('change', function () {
        var i = (d.inputs || []).find(function (x) { return x.key === el.getAttribute('data-ik'); });
        it.vals[i.key] = i.type === 'number' ? (parseFloat(el.value) || 0) : el.value;
        if (i.type === 'text') i.default = el.value;                 // a material typed here becomes the item's default
        var e2 = evalItem(d, it.vals);
        document.getElementById('acal-i2d').innerHTML = frontSVG(d, it.vals, e2);
        it.edits = {}; it.learn = null;   // hand edits belong to the old sizes
        document.getElementById('acal-irows').innerHTML = HEAD + e2.rows.map(row).join('');
        document.getElementById('acal-learn').innerHTML = learnHTML(it); bindCells();
        if (window.ASM3D && st.used3d) try { ASM3D.update(Object.assign({}, it.vals)); } catch (x) {}
      });
    });
    function bindCells() {
      box.querySelectorAll('[data-ce]').forEach(function (el) {
        el.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
        el.addEventListener('change', function () {
          var k = el.getAttribute('data-ce'), was = +el.getAttribute('data-v'), to = parseFloat(el.value);
          var i = +k.split(':')[0], f = k.split(':')[1];
          if (!isFinite(to) || to === was) { delete it.edits[k]; el.value = was; el.classList.remove('ed'); el.removeAttribute('title'); }
          else { it.edits[k] = { index: i, field: f, part: d.parts[i].part, from: was, to: to }; el.classList.add('ed'); el.title = 'Was ' + was; }
          if (it.learn && it.learn.plan) it.learn = null;
          document.getElementById('acal-learn').innerHTML = learnHTML(it);
        });
      });
    }
    bindCells();
    var ai = document.getElementById('acal-iadj');
    if (ai) ai.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); _itemAsk(); } });
    if (st._learnScroll) { var lb = document.getElementById('acal-learn'); if (lb) box.scrollTop = lb.offsetTop - 120; st._learnScroll = false; }
    if (st._chatScroll) { var bx = document.getElementById('asm-img-box'), ch = document.getElementById('acal-ichat'); if (bx && ch) bx.scrollTop = ch.offsetTop - 60; st._chatScroll = false; if (ai) ai.focus(); }
    // 3D through the same "gen" engine the saved item will use
    if (window.ASMGen && window.ASM3D) {
      ASMGen.set('draft', { parts: d.parts });
      st.used3d = true;
      try { ASM3D.open(document.getElementById('acal-i3d'), { ruleCode: 'gen:draft', inputs: Object.assign({}, it.vals), item: d.name }); } catch (e) {}
    }
  }
  function keepIt() {
    var n = document.getElementById('acal-iname'), c = document.getElementById('acal-icat');
    if (n && st.it) st.it.draft.name = n.value.trim() || st.it.draft.name;
    if (c && st.it) st.it.draft.category = c.value;
  }
  function _adjust(text) {
    keepIt();
    var el = document.getElementById('acal-iadj'); var t = text || (el ? el.value.trim() : '');
    if (!t) return fail('Say what to change.');
    var v = st.it.vals || {};
    designCall({ lang: aiLang(), dims: { w: v.w, h: v.h, d: v.d }, draft: st.it.draft, instruction: t, refIds: (st.it.refs || []).map(function (r) { return r.id; }) }, 'Updating the design…');
  }


  /* ── hand-edited cutlist cells → AI asks or proposes formula changes → user approves ── */
  function learnHTML(it) {
    var E = Object.keys(it.edits || {}).map(function (k) { return it.edits[k]; }), L = it.learn;
    if (!E.length && !L) return '';
    var h = '<div class="acal-c" style="margin-top:10px;border:1px solid #6b5a1e">';
    if (L && L.busy) return h + '<div style="color:#9aa0a6">Working out the logic behind your ' + E.length + ' change' + (E.length > 1 ? 's' : '') + '…</div></div>';
    h += '<div class="m" style="margin:0 0 4px">Your changes:</div>' + E.map(function (e) {
      return '<div style="font-size:12px">• ' + esc(e.part) + ' ' + ({ w: 'W', h: 'H', qty: 'Qty' })[e.field] + ': ' + e.from + ' → <b style="color:#ECB22E">' + e.to + '</b></div>'; }).join('');
    if (L && L.error) h += '<div class="aim-err" style="margin:8px 0 0">' + esc(L.error) + '</div>';
    if (L && L.questions) {
      h += (L.summary ? '<div style="font-size:12px;margin-top:8px;color:#cfd3d8">' + esc(L.summary) + '</div>' : '') +
        '<div class="m" style="margin:8px 0 4px">I need to know before I change the formulas:</div>' + L.questions.map(function (q, qi) {
          return '<div style="margin:6px 0"><div style="font-size:13px">' + esc(q.question) + '</div>' + (q.options || []).map(function (o, oi) {
            return '<label style="display:block;font-size:12px;margin:3px 0 0 6px;cursor:pointer"><input type="radio" name="acal-lq' + qi + '" value="' + esc(o) + '"' + (oi ? '' : '') + '> ' + esc(o) + '</label>'; }).join('') +
            '<input class="acal-in" data-lq="' + qi + '" placeholder="Or type your answer" style="margin-top:4px"></div>'; }).join('') +
        '<div class="aim-act" style="margin-top:8px"><button class="aim-btn" onclick="ASMCalibrate._learnClear()">Undo my changes</button><button class="aim-btn pri" onclick="ASMCalibrate._learnAnswer()">Send answers</button></div>';
    } else if (L && L.plan) {
      var P = L.plan, bad = (P.results || []).filter(function (r) { return !r.ok; });
      h += '<div class="m" style="margin:8px 0 4px">What I understood:</div><div style="font-size:13px">' + esc(P.summary) + '</div>' +
        '<div class="m" style="margin:8px 0 4px">I will change these formulas:</div>' + (P.changes || []).map(function (c) {
          return '<div style="font-size:12px;margin:3px 0">• <b>' + esc(c.part) + '</b> ' + esc(c.field) + ': <code>' + esc(c.from) + '</code> → <code style="color:#9fe5c0">' + esc(c.to) + '</code>' + (c.why ? ' <span style="color:#9aa0a6">— ' + esc(c.why) + '</span>' : '') + '</div>'; }).join('') +
        '<div class="m" style="margin:8px 0 4px">Result:</div>' + (P.results || []).map(function (r) {
          return '<div style="font-size:12px;color:' + (r.ok ? '#9fe5c0' : '#ff9b9b') + '">' + (r.ok ? '✓ ' : '✗ ') + esc(r.part) + ' ' + esc(r.field) + ' = ' + r.got + (r.ok ? '' : ' (you wanted ' + r.wanted + ')') + '</div>'; }).join('') +
        ((P.problems || []).length ? '<div class="aim-err" style="margin:6px 0 0">' + P.problems.map(esc).join(' · ') + '</div>' : '') +
        '<input class="acal-in" id="acal-lfb" placeholder="Not right? Tell me what\'s wrong" style="margin-top:8px">' +
        '<div class="aim-act" style="margin-top:8px"><button class="aim-btn" onclick="ASMCalibrate._learnClear()">Undo my changes</button><button class="aim-btn" onclick="ASMCalibrate._learnAnswer(true)">Not right — retry</button>' +
        '<button class="aim-btn pri" onclick="ASMCalibrate._learnApprove()"' + ((P.problems || []).length ? ' disabled title="Has problems — retry with a note"' : '') + '>Approve' + (bad.length ? ' anyway' : '') + '</button></div>';
    } else {
      h += '<div class="aim-act" style="margin-top:8px"><span class="left" style="font-size:12px">I\'ll work out the rule behind your numbers, ask if unsure, and show you before changing anything.</span>' +
        '<button class="aim-btn" onclick="ASMCalibrate._learnClear()">Undo</button><button class="aim-btn pri" onclick="ASMCalibrate._learnGo()">Fix formulas</button></div>';
    }
    return h + '</div>';
  }
  function learnPaint() { var el = document.getElementById('acal-learn'); if (el) el.innerHTML = learnHTML(st.it); }
  function _learnGo() {
    var it = st.it; if (!it) return;
    var E = Object.keys(it.edits || {}).map(function (k) { return it.edits[k]; });
    if (!E.length) return;
    it.learnQA = it.learnQA || [];
    it.learn = { busy: true }; learnPaint();
    api('/user-items/learn', { method: 'POST', body: JSON.stringify({ catalogue: st.ctx.catalogue, draft: it.draft, vals: it.vals,
      edits: E.map(function (e) { return { index: e.index, field: e.field, to: e.to }; }), history: it.learnQA }) }).then(function (o) {
      if (!st || st.it !== it) return;
      if (!o.j.success) it.learn = { error: o.j.error || 'Could not work it out.' };
      else if (!o.j.understood) it.learn = { questions: o.j.questions || [], summary: o.j.summary || '' };
      else it.learn = { plan: o.j };
      learnPaint();
    }).catch(function (e) { if (st && st.it === it) { it.learn = e.message === 'PIN' || e.message === 'PRO' ? null : { error: 'Network problem — try again.' }; learnPaint(); } });
  }
  function _learnAnswer(retry) {
    var it = st.it, L = it.learn || {}; it.learnQA = it.learnQA || [];
    if (retry) {
      var fb = (document.getElementById('acal-lfb') || {}).value || '';
      it.learnQA.push('You proposed: ' + (L.plan ? L.plan.summary + ' ' + JSON.stringify((L.plan.changes || []).map(function (c) { return c.part + ' ' + c.field + ' = ' + c.to; })) : '') +
        '\nUser said this is NOT right' + (fb.trim() ? ': ' + fb.trim() : '.'));
    } else {
      var any = false;
      (L.questions || []).forEach(function (q, qi) {
        var t = document.querySelector('[data-lq="' + qi + '"]'), r = document.querySelector('input[name="acal-lq' + qi + '"]:checked');
        var a = (t && t.value.trim()) || (r && r.value) || '';
        if (a) { any = true; it.learnQA.push('Q: ' + q.question + '\nA: ' + a); }
      });
      if (!any) return alert('Answer at least one question.');
    }
    _learnGo();
  }
  function _learnClear() { var it = st.it; it.edits = {}; it.learn = null; it.learnQA = []; reviewItem(); }
  function _learnApprove() {
    var it = st.it, P = it.learn && it.learn.plan; if (!P || !P.draft) return;
    it.learn = { busy: true }; learnPaint();
    api('/user-items/check', { method: 'POST', body: JSON.stringify({ draft: P.draft, dims: it.vals }) }).then(function (o) {
      if (!st || st.it !== it) return;
      if (!o.j.success) { it.learn = { plan: P, error: o.j.error || 'Could not check.' }; return learnPaint(); }
      it.draft = o.j.draft; it.errors = o.j.errors || []; it.warnings = o.j.warnings || [];
      it.chat = it.chat || []; it.chat.push({ role: 'done', text: 'Formulas fixed from your cutlist edits — ' + P.summary });
      it.edits = {}; it.learn = null; it.learnQA = [];
      st._learnScroll = true; reviewItem();
    }).catch(function () { if (st && st.it === it) { it.learn = { plan: P, error: 'Network problem — try again.' }; learnPaint(); } });
  }
  /* ── chat about the designed item: ask, then Change ── */
  function itemChatHTML(it) {
    var c = it.chat || [];
    return '<div class="acal-chat" id="acal-ichat"><div class="aim-sec" style="margin-top:0">Ask or change</div>' +
      (c.length ? '' : '<div class="aim-foot" style="text-align:left;margin:0 0 8px">Ask: "How is the back width calculated?" · or say a change: "make the back one full piece"</div>') +
      c.map(function (m, i) {
        if (m.role === 'done') return '<div class="acal-msg a" style="color:#6fd6a0">✓ Changed: ' + esc(m.text) + '</div>';
        return '<div class="acal-msg ' + (m.role === 'user' ? 'u' : 'a') + '">' + esc(m.text) + '</div>' +
          (m.change ? '<div style="margin:-2px 0 8px"><div class="aim-foot" style="text-align:left;margin:0 0 4px">Change: “' + esc(m.change) + '”</div>' +
            (m.used ? '' : '<button class="aim-btn pri" onclick="ASMCalibrate._itemChange(' + i + ')">Change</button>') + '</div>' : '');
      }).join('') +
      (st.asking ? '<div class="acal-msg a" style="color:#9aa0a6">Thinking…</div>' : '') +
      '<div style="display:flex;gap:8px"><input id="acal-iadj" class="acal-in" maxlength="600" placeholder="Ask a doubt, or describe a change" ' + (st.asking ? 'disabled' : '') + '>' +
      '<button class="aim-btn" onclick="ASMCalibrate._itemAsk()"' + (st.asking ? ' disabled' : '') + '>Send</button></div>' +
      '<div class="aim-foot" style="text-align:left;margin:6px 0 0">Questions don\'t use your build runs. The design changes only when you press <b>Change</b>.</div></div>';
  }
  function _itemAsk() {
    keepIt();
    var el = document.getElementById('acal-iadj'); var q = el ? el.value.trim() : '';
    if (!q || st.asking) return;
    var it = st.it; it.chat = it.chat || []; it.chat.push({ role: 'user', text: q });
    st.asking = true; st._chatScroll = true; reviewItem();
    api('/user-items/ask', { method: 'POST', body: JSON.stringify({ catalogue: st.ctx.catalogue, draft: it.draft, vals: it.vals,
      question: q, history: it.chat.slice(0, -1).map(function (m) { return { role: m.role, text: m.text + (m.change ? ' (suggested change: ' + m.change + ')' : '') }; }) }) }).then(function (o) {
      if (!st) return; st.asking = false;
      it.chat.push(o.j.success ? { role: 'ai', text: o.j.answer, change: o.j.change || '' } : { role: 'ai', text: o.j.error || 'Could not answer.' });
      st._chatScroll = true; if (st.it === it) reviewItem();
    }).catch(function (e) { if (st) { st.asking = false; if (e.message !== 'PIN' && e.message !== 'PRO') { it.chat.push({ role: 'ai', text: 'Network problem — try again.' }); st._chatScroll = true; reviewItem(); } } });
  }
  function _itemChange(i) {
    var m = st.it.chat[i]; if (!m || !m.change) return;
    m.used = true; _adjust(m.change);
  }
  function _fixWarn() { _adjust('Fix these: ' + st.it.warnings.join('; ')); }
  function _newAgain() { dropLocal(); st.it = null; newItemScreen(); }
  /* unsaved new item kept on this device (survives a reload / closed tab) */
  function lkey() { return 'acal-item:' + (st && st.ctx.catalogue); }
  function saveLocal() {
    try { var it = st.it; if (!it || it.itemId || it.saved) return;
      localStorage.setItem(lkey(), JSON.stringify({ at: Date.now(), it: { draft: it.draft, vals: it.vals, errors: it.errors, warnings: it.warnings, refs: it.refs, chat: it.chat, edits: it.edits, learnQA: it.learnQA } })); } catch (e) {}
  }
  function dropLocal() { try { localStorage.removeItem(lkey()); } catch (e) {} }
  function readLocal() {
    try { var x = JSON.parse(localStorage.getItem(lkey()) || 'null');
      if (!x || !x.it || !x.it.draft || Date.now() - x.at > 14 * 864e5) return null; return x; } catch (e) { return null; }
  }
  function _resume() { var x = readLocal(); if (!x) return newItemScreen(); st.it = x.it; reviewItem(); }
  function _discard() { dropLocal(); newItemScreen(); }
  function _saveItem() {
    keepIt();
    var it = st.it;
    // the sizes the user tried become the new defaults
    var d = JSON.parse(JSON.stringify(it.draft));
    (d.inputs || []).forEach(function (i) { if (it.vals[i.key] !== undefined) i.default = it.vals[i.key]; });
    spin('Saving…');
    api('/user-items/save', { method: 'POST', body: JSON.stringify({ catalogue: st.ctx.catalogue, draft: d, itemId: it.itemId || null, creditSession: it.itemId ? undefined : (credOpen() || undefined), learnImg: !it.itemId && st.imgLearn ? st.imgLearn : undefined }) }).then(function (o) {
      if (o.s < 400 && o.j && o.j.success) st.imgLearn = null;
      if (!st) return;
      if (!o.j.success) { reviewItem(); fail(o.j.error || 'Could not save.'); return; }
      var key = st.ctx.catalogue, id = o.j.itemId, nm = o.j.name;
      if (!it.itemId) credSet(null);                                 // the credit is spent on this item
      dropLocal(); it.saved = true; st.it = null; st.nPhoto = null; st.nf = null;
      Promise.resolve(M().useCatalogue(key, true)).then(function () {
        if (!st) return;
        st.ctx = M().imageCtx();
        shell('<h3>Saved: ' + esc(nm) + '</h3><p class="sub">It\'s in your catalogue under "' + esc(o.j.category) + '" and works like any item — cutlist, 3D, elevations, presets, calibration.</p>' +
          '<div class="aim-act"><button class="aim-btn" onclick="ASMCalibrate._newAgain()">Add another item</button>' +
          '<button class="aim-btn pri" onclick="ASMCalibrate.close();ASMModule.addToSBS(\'' + esc(id) + '\')">Add it to the Size Builder</button></div>');
        toast('Saved to your catalogue', 'success');
      });
    }).catch(function () {});
  }
  function _delItem() {
    var b = document.getElementById('acal-idel');
    if (b && b.getAttribute('data-sure') !== '1') { b.setAttribute('data-sure', '1'); b.textContent = 'Sure? Delete it'; b.style.borderColor = '#E01E5A'; return; }
    api('/user-items/delete', { method: 'POST', body: JSON.stringify({ catalogue: st.ctx.catalogue, itemId: st.it.itemId }) }).then(function (o) {
      if (!o.j.success) return fail(o.j.error || 'Could not delete.');
      Promise.resolve(M().useCatalogue(st.ctx.catalogue, true)).then(function () { toast('Item deleted', 'success'); close(); });
    }).catch(function () {});
  }

  /* ── propose → review ── */
  function propose(body) {
    spin(body.sample ? 'Comparing your cutlist with the catalogue…' : 'Finding every part this change affects…');
    api('/calibrate/propose', { method: 'POST', body: JSON.stringify(body) }).then(function (o) {
      if (!st) return;
      if (o.s >= 400 || !o.j.success) { main(); fail(o.j.error || 'Could not work out the changes.'); return; }
      st.res = o.j; st.chat = []; st.sel = {}; (o.j.edits || []).forEach(function (e, i) { st.sel[i] = true; });
      review();
    }).catch(function (e) { if (st && e.message !== 'PIN' && e.message !== 'PRO') { main(); fail('Network problem — try again.'); } });
  }
  function review() {
    var r = st.res, ed = r.edits || [];
    var groups = {}, order = [];
    ed.forEach(function (e, i) { if (!groups[e.itemId]) { groups[e.itemId] = []; order.push(e.itemId); } groups[e.itemId].push(i); });
    var n = ed.filter(function (e, i) { return st.sel[i]; }).length;
    var isS = r.mode === 'sample';
    var html = '<h3>' + (ed.length ? ed.length + ' change' + (ed.length > 1 ? 's' : '') + ' found' : 'No changes to make') + '</h3>' +
      '<p class="sub">' + esc(r.summary || '') + '</p>';
    if ((r.questions || []).length) {
      html += '<div class="aim-sec">A few questions first</div>' + r.questions.map(function (q, qi) {
        return '<div class="acal-q"><div style="color:#fff;margin-bottom:4px">' + esc(q.question) + '</div>' +
          (q.options || []).map(function (op, oi) { return '<label><input type="radio" name="acq' + qi + '" value="' + esc(op) + '"' + (oi === 0 ? '' : '') + '> ' + esc(op) + '</label>'; }).join('') +
          '<input class="acal-in" data-q="' + qi + '" placeholder="Or type your answer" style="margin-top:4px"></div>';
      }).join('') + '<div style="display:flex;justify-content:flex-end;margin-bottom:10px"><button class="aim-btn" onclick="ASMCalibrate._answer()">Answer and find changes again</button></div>';
    }
    if (isS && (r.jobInputs || []).length) {
      html += '<div class="aim-sec">Job sizes used</div><div class="acal-keys">' +
        r.jobInputs.map(function (x) { return '<span>' + esc(x.label) + ' ' + esc(x.value) + '</span>'; }).join('') + '</div>';
    }
    if (isS && (r.rules || []).length) {
      html += '<div class="aim-sec">What we learned from your cutlist</div><div class="acal-c">' + r.rules.map(function (x) { return '<div>• ' + esc(x) + '</div>'; }).join('') +
        '<div style="margin-top:8px"><button class="aim-btn" onclick="ASMCalibrate._spread()">Apply these rules to other items…</button></div></div>';
    }
    if (isS && ((r.newParts || []).length || (r.missingParts || []).length)) {
      html += '<div class="aim-note">' +
        ((r.newParts || []).length ? 'In your cutlist but not in the catalogue: ' + r.newParts.map(function (p) { return esc(p.part); }).join(', ') + '. ' : '') +
        ((r.missingParts || []).length ? 'In the catalogue but not in your cutlist: ' + r.missingParts.map(esc).join(', ') + '. ' : '') +
        'These are not changed — tell support if the item should get or lose parts.</div>';
    }
    if (ed.length) {
      html += '<div class="aim-sec">Changes — sizes at the item\'s default size' + (isS ? ', and at your job size' : '') + '</div>' +
        order.map(function (id) {
          var ix = groups[id], all = ix.every(function (i) { return st.sel[i]; });
          return '<div class="acal-item"><div class="acal-ih"><input type="checkbox" ' + (all ? 'checked' : '') + ' onchange="ASMCalibrate._selItem(\'' + esc(id) + '\',this.checked)" aria-label="All changes in this item">' +
            esc(ed[ix[0]].itemName) + '<span class="n">' + ix.length + ' change' + (ix.length > 1 ? 's' : '') + '</span></div>' +
            ix.map(function (i) {
              var e = ed[i];
              return '<div class="acal-e" title="' + esc(e.old) + '  →  ' + esc(e.new) + '"><input type="checkbox" ' + (st.sel[i] ? 'checked' : '') + ' onchange="ASMCalibrate._sel(' + i + ',this.checked)" aria-label="Apply this change">' +
                '<span>' + esc(e.component) + '</span><span>' + FL(e.field) + '</span>' +
                '<span class="v">' + fmtN(e.before) + ' → <b>' + fmtN(e.after) + '</b>' + (e.target !== undefined ? ' <span style="color:#9aa0a6">(job ' + fmtN(e.sampleAfter) + ')</span>' : '') + '</span>' +
                '<span class="r">' + esc(e.reason) + '</span></div>';
            }).join('') + '</div>';
        }).join('');
    }
    if (r.mode === 'manual' && (r.droppedWhy || []).length) {
      html += '<div class="aim-err">Not accepted: ' + r.droppedWhy.map(function (d) {
        var p = st.hData && st.hData.rows[d.row]; return esc((p ? p.part : 'row ' + d.row) + ' ' + FL(d.field) + ' — ' + ({ 'formula not allowed': 'uses something other than the item\'s inputs and + − × ÷', 'formula error': 'the formula has an error', 'negative size': 'gives a negative size' }[d.why] || d.why));
      }).join('; ') + '</div>';
    } else if (r.dropped) html += '<p class="aim-foot" style="text-align:left">' + r.dropped + ' suggested change' + (r.dropped > 1 ? 's were' : ' was') + ' left out because ' + (r.dropped > 1 ? 'they' : 'it') + ' failed our size checks.</p>';
    if (ed.length) html += chatHTML();
    html += '<div class="aim-act"><span class="left">' + (r.left != null ? r.left + ' calibration runs left today' : '') + '</span>' +
      '<button class="aim-btn" onclick="ASMCalibrate._back()">Back</button>' +
      (ed.length ? '<button class="aim-btn pri" onclick="ASMCalibrate._apply()"' + (n ? '' : ' disabled') + '>Apply ' + n + ' change' + (n === 1 ? '' : 's') + '</button>' : '') + '</div>';
    var sc = document.getElementById('asm-img-box'), keepY = st._chatScroll;
    shell(html);
    var nb = document.getElementById('asm-img-box');
    if (keepY && nb) { nb.scrollTop = nb.scrollHeight; st._chatScroll = false; }
    var qi = document.getElementById('acal-ask');
    if (qi) qi.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); _ask(); } });
  }

  /* ── questions about the proposal, before applying ── */
  function chatHTML() {
    var c = st.chat || [];
    return '<div class="acal-chat"><div class="aim-sec" style="margin-top:0">Questions about these changes?</div>' +
      (c.length ? '' : '<div class="aim-foot" style="text-align:left;margin:0 0 8px">e.g. "Did this also change the shelves?" · "Why is the back 600 and not 580?"</div>') +
      c.map(function (m) {
        return '<div class="acal-msg ' + (m.role === 'user' ? 'u' : 'a') + '">' + esc(m.text) + '</div>' +
          (m.rerun ? '<div style="margin:-2px 0 8px"><button class="aim-btn" onclick="ASMCalibrate._rerun(' + c.indexOf(m) + ')">Find changes again, adding: “' + esc(m.rerun) + '”</button></div>' : '');
      }).join('') +
      (st.asking ? '<div class="acal-msg a" style="color:#9aa0a6">Thinking…</div>' : '') +
      '<div style="display:flex;gap:8px"><input id="acal-ask" class="acal-in" maxlength="600" placeholder="Ask about these changes" ' + (st.asking ? 'disabled' : '') + '>' +
      '<button class="aim-btn" onclick="ASMCalibrate._ask()"' + (st.asking ? ' disabled' : '') + '>Ask</button></div></div>';
  }
  function _ask() {
    var el = document.getElementById('acal-ask'); var q = el ? el.value.trim() : '';
    if (!q || st.asking) return;
    st.chat = st.chat || []; st.chat.push({ role: 'user', text: q });
    st.asking = true; st._chatScroll = true; review();
    var ed = (st.res.edits || []).map(function (e) { return { itemId: e.itemId, itemName: e.itemName, component: e.component, field: e.field, old: e.old, new: e.new, before: e.before, after: e.after }; });
    api('/calibrate/ask', { method: 'POST', body: JSON.stringify({ catalogue: st.ctx.catalogue, rule: (st.req && st.req.rule) || '', edits: ed,
      question: q, history: st.chat.slice(0, -1) }) }).then(function (o) {
      st.asking = false;
      if (!st) return;
      st.chat.push(o.j.success ? { role: 'ai', text: o.j.answer, rerun: o.j.rerunNote || '' } : { role: 'ai', text: o.j.error || 'Could not answer.' });
      st._chatScroll = true; review();
    }).catch(function (e) { if (st) { st.asking = false; if (e.message !== 'PIN' && e.message !== 'PRO') { st.chat.push({ role: 'ai', text: 'Network problem — try again.' }); st._chatScroll = true; review(); } } });
  }
  function _rerun(i) {
    var m = st.chat[i]; if (!m || !m.rerun) return;
    var q = (st.chat[i - 1] && st.chat[i - 1].text) || 'Clarification';
    if (st.req && st.req.sample) propose({ catalogue: st.ctx.catalogue, rule: st.req.rule, answers: [{ question: q, answer: m.rerun }], sample: st.req.sample });
    else if (st.res && st.res.mode === 'manual') { st.tab = 'rule'; st.ruleDraft = m.rerun; main(); }
    else {
      st.req.rule = (st.req.rule + '\n' + m.rerun).slice(0, 800); st.ruleDraft = st.req.rule;
      propose({ catalogue: st.ctx.catalogue, rule: st.req.rule, scope: st.req.scope, answers: [] });
    }
  }
  function _sel(i, on) { st.sel[i] = on; review(); }
  function _selItem(id, on) { (st.res.edits || []).forEach(function (e, i) { if (e.itemId === id) st.sel[i] = on; }); review(); }
  function _answer() {
    var ans = [];
    (st.res.questions || []).forEach(function (q, qi) {
      var t = document.querySelector('[data-q="' + qi + '"]'), r = document.querySelector('input[name="acq' + qi + '"]:checked');
      var a = (t && t.value.trim()) || (r && r.value) || '';
      if (a) ans.push({ question: q.question, answer: a });
    });
    if (!ans.length) return fail('Answer at least one question.');
    if (st.req && st.req.sample) propose({ catalogue: st.ctx.catalogue, rule: st.req.rule, answers: ans, sample: st.req.sample });
    else propose({ catalogue: st.ctx.catalogue, rule: st.req.rule, scope: st.req.scope, answers: ans });
  }
  function _spread() {
    st.ruleDraft = (st.res.rules || []).join('\n');
    st.tab = 'rule'; main();
  }
  function _apply() {
    var ed = (st.res.edits || []).filter(function (e, i) { return st.sel[i]; });
    if (!ed.length) return;
    spin('Saving…');
    api('/calibrate/apply', { method: 'POST', body: JSON.stringify({ catalogue: st.ctx.catalogue, rule: st.req.rule || '',
      source: st.res.mode === 'sample' ? 'sample' : st.res.mode === 'manual' ? 'manual' : 'rule', edits: ed }) }).then(function (o) {
      if (!st) return;
      if (!o.j.success) { review(); fail(o.j.error || 'Could not save.'); return; }
      toast(o.j.applied + ' change' + (o.j.applied > 1 ? 's' : '') + ' applied — your cutlists now use them', 'success');
      try { M().recalcAll(); } catch (e) {}
      st.tab = 'list'; st.ruleDraft = ''; listTab();
    }).catch(function () {});
  }

  /* ── my calibrations ── */
  function listTab() {
    shell('<h3>' + title() + '</h3>' + tabs() + '<div id="acal-list"><div class="aim-foot">Loading…</div></div>');
    api('/calibrate/list?catalogue=' + encodeURIComponent(st.ctx.catalogue || '')).then(function (o) {
      if (!st || st.tab !== 'list') return;
      var box = document.getElementById('acal-list'); if (!box) return;
      if (!o.j.success) { box.innerHTML = ''; fail(o.j.error || 'Could not load.'); return; }
      var L = o.j.calibrations || [];
      st.list = L;
      if (!L.length) { box.innerHTML = '<p class="sub">No calibrations yet. Describe a change or upload a sample cutlist to start.</p>'; return; }
      box.innerHTML = L.map(function (c) {
        var d = new Date(c.created_at);
        return '<div class="acal-c" style="' + (c.active ? '' : 'opacity:.55') + '"><div style="display:flex;gap:8px;align-items:flex-start">' +
          '<div style="flex:1;min-width:0"><div class="t">' + esc(c.rule || (c.source === 'sample' ? 'From a sample cutlist' : 'Calibration')) + '</div>' +
          '<div class="m">' + (c.source === 'sample' ? 'Sample cutlist · ' : c.source === 'manual' ? 'Edited by hand · ' : '') + c.count + ' change' + (c.count > 1 ? 's' : '') + ' · ' + esc(c.items.join(', ')) + ' · ' +
          (isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })) + '</div>' +
          (c.stale ? '<div class="m" style="color:#ECB22E">' + c.stale + ' change' + (c.stale > 1 ? 's' : '') + ' no longer match the catalogue (it was updated) and are skipped — run it again to re-check.</div>' : '') +
          '</div><label style="display:flex;gap:6px;align-items:center;font-size:12px;color:#c9cdd2;white-space:nowrap"><input type="checkbox" ' + (c.active ? 'checked' : '') + ' onchange="ASMCalibrate._active(' + c.id + ',this.checked)"> On</label>' +
          '<button class="aim-btn" style="padding:4px 10px" id="acal-del-' + c.id + '" onclick="ASMCalibrate._del(' + c.id + ')">Delete</button></div></div>';
      }).join('');
    }).catch(function () {});
  }
  function _active(id, on) {
    api('/calibrate/' + id + '/active', { method: 'POST', body: JSON.stringify({ active: on }) }).then(function (o) {
      if (!o.j.success) return fail(o.j.error || 'Could not update.');
      toast(on ? 'Calibration on' : 'Calibration off', 'success');
      try { M().recalcAll(); } catch (e) {}
      listTab();
    }).catch(function () {});
  }
  function _del(id) {
    var b = document.getElementById('acal-del-' + id);
    if (b && b.getAttribute('data-sure') !== '1') { b.setAttribute('data-sure', '1'); b.textContent = 'Sure? Delete'; b.style.borderColor = '#E01E5A'; return; }
    api('/calibrate/' + id + '/delete', { method: 'POST', body: '{}' }).then(function (o) {
      if (!o.j.success) return fail(o.j.error || 'Could not delete.');
      toast('Calibration deleted', 'success');
      try { M().recalcAll(); } catch (e) {}
      listTab();
    }).catch(function () {});
  }

  function _tab(t) {
    var el = document.getElementById('acal-rule'); if (el) st.ruleDraft = el.value;
    st.tab = t; main();
  }

  /* show/hide the buttons: asm-features.js (admin Off / Testing / Live) sets html.acal-off / html.aitem-off */
  function checkAll() { if (window.ASMFeatures) window.ASMFeatures.refresh(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checkAll); else checkAll();

  window.ASMCalibrate = { open: open, openItem: openItem, _area: area, close: close, newItem: newItem, _build: _build, _lang: _lang, _only: _only, _onlyOff: _onlyOff, _newBack: _newBack, editItem: editItem, _design: _design, _start: _start, _credGo: _credGo, _buy: _buy, credits: credits, creditCount: creditCount, _credBack: _credBack,
    _adjust: function () { _adjust(); }, _fixWarn: _fixWarn, _itemAsk: _itemAsk, _itemChange: _itemChange, _learnGo: _learnGo, _learnAnswer: _learnAnswer, _learnClear: _learnClear, _learnApprove: _learnApprove, _x: _x, _resume: _resume, _discard: _discard, _newAgain: _newAgain, _saveItem: _saveItem, _delItem: _delItem, _cats: function () { catsScreen(); }, _openCat: _openCat,
    _createCat: _createCat, _copyCat: _copyCat, _renameCat: _renameCat, _delCat: _delCat, _ask: _ask, _rerun: _rerun, _sFileChanged: _sFileChanged, _sReset: _sReset,
    _sManual: _sManual, _readSample: _readSample, _handItem: _handItem, _handCheck: _handCheck,
    _back: function () { if (st.res && st.res.mode === 'manual') { st.tab = 'hand'; } main(); }, _main: function () { main(); }, _tab: _tab, _runRule: function () { _runRule(); },
    _runSample: function () { _runSample(); }, _sampleItem: _sampleItem, _sel: _sel, _selItem: _selItem, _answer: _answer,
    _spread: _spread, _apply: _apply, _active: _active, _del: _del, _changePin: changePin };
})();
