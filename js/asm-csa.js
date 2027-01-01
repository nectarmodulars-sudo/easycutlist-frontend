/* asm-csa.js — "Catalogue settings" (Catalogue Setting Area) in the Cutlist Builder.
   The user sets workshop values (back deduction, chavi, packing…) once for their custom
   catalogue; every item in it follows. Server: easycutlist-api/asm-csa.js.

   Screen: settings cards (left) · What changes / Check an item / History (right) · Save (PIN).
   Check an item: the full cutlist of one item; type the right number into a W or H cell and
   it suggests which setting gives it.
   Shown only when admin → Features lets this user see 'csa' (html.feat-csa-off hides it).
   Load after asm-calibrate.js and before asm-features.js. */
(function () {
  'use strict';
  var TOK = { v: null, exp: 0 };
  try { var _t = JSON.parse(sessionStorage.getItem('asm_calib_tok') || 'null'); if (_t && _t.v && _t.exp > Date.now()) TOK = _t; } catch (e) {}
  function setTok(v) { TOK = { v: v, exp: Date.now() + 8 * 3600000 - 60000 }; try { sessionStorage.setItem('asm_calib_tok', JSON.stringify(TOK)); } catch (e) {} }   // PIN once per session
  var st = null;
  function M() { return window.ASMModule; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(m, t) {               // never alert(): a blocking dialog freezes the page
    try { if (M() && M().showToast) return M().showToast(m, t); if (window.showToast) return window.showToast(m, t); } catch (e) {}
    var box = document.getElementById('acwb-toast');
    if (!box) { box = document.createElement('div'); box.id = 'acwb-toast'; box.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10100;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none'; document.body.appendChild(box); }
    var d = document.createElement('div');
    d.style.cssText = 'background:' + (t === 'error' ? '#5c1f24' : t === 'success' ? '#1f3a29' : '#2a313a') + ';color:#e6e9ee;border:1px solid #444c56;border-radius:8px;padding:8px 14px;font:13px system-ui,sans-serif;max-width:80vw';
    d.textContent = m; box.appendChild(d); setTimeout(function () { d.remove(); }, t === 'error' ? 6000 : 3000);
  }
  function n(v) { return v === '' || v == null ? '' : (Math.round(v * 10) / 10); }

  /* ── styles ── */
  var css = [
    '.acsa-btn{}',
    'html.feat-csa-off .acsa-btn{display:none!important}',
    'html.feat-csaWb-off .acsa-wbtab{display:none!important}',
    'html.feat-csa-test .acsa-btn::after{content:"TEST";margin-left:6px;font:700 9px system-ui,sans-serif;background:#E01E5A;color:#fff;border-radius:3px;padding:1px 4px}',
    '#acsa-ov{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:14px}',
    '#acsa-box{background:#1A1D21;color:#E8E8E8;border:1px solid #3A3D42;border-radius:10px;width:min(1280px,100%);height:min(860px,100%);display:flex;flex-direction:column;overflow:hidden;font:14px/1.45 system-ui,-apple-system,Segoe UI,sans-serif}',
    '#acsa-box .hd{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid #2A2D31}',
    '#acsa-box .hd h3{margin:0;font-size:17px;font-weight:700;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#acsa-box .x{background:none;border:0;color:#ABABAD;font-size:22px;cursor:pointer;width:40px;height:40px}',
    '#acsa-box .strip{display:flex;gap:4px;padding:0 12px;border-bottom:1px solid #2A2D31;flex-wrap:wrap}',
    '#acsa-box .strip button{background:none;border:0;border-bottom:2px solid transparent;color:#9aa0a6;padding:9px 12px;cursor:pointer;font-size:13px;font-weight:600}',
    '#acsa-box .strip button.on{color:#ECB22E;border-bottom-color:#ECB22E}',
    '#acsa-box .strip button:hover{color:#eee}',
    '#acsa-box .bd{flex:1;display:grid;grid-template-columns:minmax(300px,420px) minmax(0,1fr);min-height:0}',
    '#acsa-box .lft{overflow:auto;border-right:1px solid #2A2D31;padding:10px 12px}',
    '#acsa-box .rgt{display:flex;flex-direction:column;min-height:0}',
    '#acsa-box .tabs{display:flex;gap:6px;padding:10px 12px;border-bottom:1px solid #2A2D31;flex-wrap:wrap}',
    '#acsa-box .tabs button{background:#26282C;border:1px solid #3A3D42;color:#ccc;border-radius:6px;padding:7px 12px;cursor:pointer;font-size:13px}',
    '#acsa-box .tabs button.on{background:#ECB22E;color:#1A1D21;border-color:#ECB22E;font-weight:700}',
    '#acsa-box .pane{flex:1;overflow:auto;padding:12px 14px}',
    '#acsa-box .sec{margin-bottom:10px;border:1px solid #2A2D31;border-radius:8px;background:#1F2226}',
    '#acsa-box .sec>summary{padding:9px 12px;cursor:pointer;font-weight:700;display:flex;justify-content:space-between}',
    '#acsa-box .sec>summary span{font-weight:400;color:#9A9DA2;font-size:12px}',
    '#acsa-box .card{padding:9px 12px;border-top:1px solid #2A2D31;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 10px;align-items:center}',
    '#acsa-box .card.chg{background:#2c2510}',
    '#acsa-box .card b{font-weight:600}',
    '#acsa-box .card small{grid-column:1/-1;color:#9A9DA2;font-size:12px}',
    '#acsa-box .card small i{color:#ECB22E;font-style:normal}',
    '#acsa-box input[type=number],#acsa-box input[type=password],#acsa-box select{background:#26282C;border:1px solid #3A3D42;color:#eee;border-radius:6px;padding:6px 8px;font-size:14px}',
    '#acsa-box .card input{width:86px;text-align:right}',
    '#acsa-box .rs{background:none;border:0;color:#E01E5A;cursor:pointer;font-size:12px;padding:0 0 0 6px}',
    '#acsa-box table{width:100%;border-collapse:collapse;font-size:13px}',
    '#acsa-box th,#acsa-box td{padding:5px 8px;border-bottom:1px solid #2A2D31;text-align:left}',
    '#acsa-box th{color:#9A9DA2;font-weight:500}','#acsa-box th.n{text-align:right}',
    '#acsa-box td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '#acsa-box td.c{background:#3a3010;font-weight:700}',
    '#acsa-box td.n input{width:78px;text-align:right;padding:3px 6px}',
    '#acsa-box td.ed input{border-color:#E01E5A;background:#3a1a22}',
    '#acsa-box .grp{margin:12px 0 4px;font-weight:700;color:#ECB22E}',
    '#acsa-box .muted{color:#9A9DA2}',
    '#acsa-box .sug{border:1px solid #E01E5A;border-radius:8px;padding:10px 12px;margin:10px 0;background:#241519}',
    '#acsa-box .sug li{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:6px 0;border-top:1px solid #3A3D42}',
    '#acsa-box .sug ul{list-style:none;margin:6px 0 0;padding:0}',
    '#acsa-box .ft{display:flex;align-items:center;gap:10px;padding:10px 16px;border-top:1px solid #2A2D31;flex-wrap:wrap}',
    '#acsa-box .ft .grow{flex:1;color:#9A9DA2;font-size:13px}',
    '#acsa-box .b{background:#26282C;border:1px solid #3A3D42;color:#eee;border-radius:6px;padding:8px 14px;cursor:pointer;font-size:13px}',
    '#acsa-box .b.p{background:#ECB22E;color:#1A1D21;border-color:#ECB22E;font-weight:700}',
    '#acsa-box .b:disabled{opacity:.5;cursor:default}',
    '#acsa-box .inp{display:flex;flex-wrap:wrap;gap:8px 12px;margin:8px 0 10px}',
    '#acsa-box .inp label{display:grid;font-size:11px;color:#9A9DA2;gap:2px}',
    '#acsa-box .inp input{width:84px}',
    '#acsa-box .vbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px}',
    '#acsa-box .vbar button{background:#26282C;border:1px solid #3A3D42;color:#ccc;border-radius:6px;padding:5px 10px;cursor:pointer;font-size:12px}',
    '#acsa-box .vbar button.on{background:#E8E8E8;color:#1A1D21}',
    '#acsa-box .vbar label{margin-left:auto;font-size:12px;color:#9A9DA2;display:flex;gap:6px;align-items:center}',
    '#acsa-box .fig{position:relative;height:calc(100% - 92px);min-height:360px;background:#141618;border-radius:8px}',
    '#acsa-box .fig svg{position:absolute;inset:0;width:100%;height:100%;color:#cfcfcf}',
    '#acsa-box .p{fill:#26292d;stroke:#d8d8d8;stroke-width:var(--sw)}',
    '#acsa-box .p.dash{fill:none;stroke-dasharray:calc(var(--sw)*5) calc(var(--sw)*3)}',
    '#acsa-box .p.door{fill:rgba(220,210,190,.10)}',
    '#acsa-box .p.pack{fill:url(#hatch)}',
    '#acsa-box .p.hot{stroke:#E01E5A;stroke-width:calc(var(--sw)*2.4);fill:#4a1d29}',
    '#acsa-box .p.pack.hot{fill:url(#hatchHot)}',
    '#acsa-box .dim line{stroke:#8d9196;stroke-width:var(--sw)}',
    '#acsa-box .dim text,#acsa-box .lbl{fill:#9A9DA2;font-size:var(--fs);font-family:system-ui,sans-serif}',
    '#acsa-box .dim.opt{display:none}#acsa-box .dim.hot{display:inline}',
    '#acsa-box .dim.hot line{stroke:#E01E5A}#acsa-box .dim.hot text{fill:#ff6b8f;font-weight:700}',
    '#acsa-box .card.foc{box-shadow:inset 3px 0 #E01E5A}',
    '@media(max-width:820px){#acsa-box .bd{grid-template-columns:minmax(0,1fr);overflow:auto}#acsa-box .lft{border-right:0;overflow:visible}#acsa-box .rgt{min-height:480px}}'
  ].join('\n');
  var sEl = document.createElement('style'); sEl.textContent = css; document.head.appendChild(sEl);

  /* ── button next to "Calibrate catalogue" (the bar re-renders, so keep it there) ── */
  function addBtn() {
    return;                                  // Match My Size now lives in the ☰ menu (asm-laminates.js)
    var cal = document.querySelector('.acal-btn:not(.acal-btn-add)');
    if (!cal || (cal.parentNode && cal.parentNode.querySelector('.acsa-btn'))) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = cal.className.replace('acal-btn', 'acal-btn acsa-btn');
    b.title = 'Set your workshop standards once — every item follows';
    b.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>Match My Size';
    b.onclick = open;
    cal.parentNode.insertBefore(b, cal.nextSibling);
  }
  var _q = false;
  new MutationObserver(function () { if (_q) return; _q = true; requestAnimationFrame(function () { _q = false; addBtn(); }); })
    .observe(document.documentElement, { childList: true, subtree: true });

  /* ── API ── */
  function ctx() { return M().imageCtx(); }
  function api(path, body) {
    var c = ctx(), h = Object.assign({}, c.auth || {});
    if (body) h['Content-Type'] = 'application/json';
    if (TOK.v && TOK.exp > Date.now()) h['x-calib-token'] = TOK.v;
    return fetch(c.api + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) {
        var t = r.headers.get('X-Calib-Token'); if (t) setTok(t);
        return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j }; });
      });
  }

  /* ── open / close ── */
  function open() {
    var m = M(); if (!m || !m.imageCtx) return;
    var c = ctx();
    if (c.plan !== 'pro') { m.showPricing && m.showPricing(); return; }
    var cat = (c.cats || []).find(function (x) { return x.key === c.catalogue; });
    if (!cat || !cat.mine) {                 // standard catalogue: go to My catalogues to create / open a custom one
      toast('Match My Size works on your own custom catalogue — open or create one', 'info');
      if (window.ASMCalibrate) ASMCalibrate.open('cats');
      return;
    }
    // The catalogue-wide Settings screen is retired: "Catalogue settings" opens Item calibration.
    // (Values saved there earlier still apply; Item calibration shows them in its options and can override them per item.)
    if (window.ASMMMS2) { ASMMMS2.open(); return; }   // old Match my Size (asm-csa-wb.js) removed 15 Dec: new screen only
    st = { key: c.catalogue, name: cat.name, settings: [], items: [], saved: {}, draft: {}, tab: 'changes', prev: null, prevAt: 0,
           check: null, sug: null, hist: null, pinAsk: false, focus: null, view: 'front', doors: false };
    st.tab = window.ASMCSADraw ? 'draw' : 'changes';
    shell('<div class="pane muted" style="padding:40px;text-align:center">Loading your settings…</div>');
    api('/csa/settings?catalogue=' + encodeURIComponent(st.key)).then(function (o) {
      if (!st) return;
      if (o.s !== 200) { close(); toast(o.j.message || o.j.error || 'Not available', 'error'); return; }
      st.settings = o.j.settings || []; st.items = o.j.items || [];
      st.saved = o.j.values || {}; st.draft = Object.assign({}, st.saved);
      render(); preview();
    }).catch(function () { close(); toast('Could not reach the server.', 'error'); });
  }
  function close() {
    if (st && dirty() && !confirm('Discard the changes you have not saved?')) return;
    var o = document.getElementById('acsa-ov'); if (o) o.remove(); st = null;
  }
  function shell(inner) {
    var o = document.getElementById('acsa-ov');
    if (!o) {
      o = document.createElement('div'); o.id = 'acsa-ov';
      o.innerHTML = '<div id="acsa-box" role="dialog" aria-label="Match My Size"></div>';
      document.body.appendChild(o);
      o.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    }
    document.getElementById('acsa-box').innerHTML = inner;
  }

  /* ── state helpers ── */
  function same(a, b) { return (a == null || a === '' ? null : +a) === (b == null || b === '' ? null : +b); }
  function changedKeys() {
    var k = {}; Object.keys(st.draft).concat(Object.keys(st.saved)).forEach(function (x) { if (!same(st.draft[x], st.saved[x])) k[x] = 1; });
    return Object.keys(k);
  }
  function dirty() { return st && changedKeys().length > 0; }
  function cleanDraft() { var o = {}; Object.keys(st.draft).forEach(function (k) { if (st.draft[k] !== '' && st.draft[k] != null) o[k] = +st.draft[k]; }); return o; }

  /* ── render ── */
  var ORDER = ['Board', 'Back', 'Carcass', 'Shelves', 'Verticals', 'Doors', 'Drawers', 'Sliding'];
  function render() {
    var used = st.settings.filter(function (s) { return s.items > 0; }), unused = st.settings.filter(function (s) { return !s.items; });
    var secs = {};
    used.forEach(function (s) { (secs[s.section] = secs[s.section] || []).push(s); });
    var left = Object.keys(secs).sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); }).map(function (sec) {
      var nCh = secs[sec].filter(function (s) { return st.draft[s.key] != null && st.draft[s.key] !== ''; }).length;
      return '<details class="sec" open><summary>' + esc(sec) + '<span>' + (nCh ? nCh + ' set' : '') + '</span></summary>' +
        secs[sec].map(card).join('') + '</details>';
    }).join('') + (unused.length ? '<p class="muted" style="font-size:12px;margin:10px 2px">Not used in this catalogue: ' + unused.map(function (s) { return esc(s.label); }).join(', ') + '.</p>' : '') +
      '<p class="muted" style="font-size:12px;margin:10px 2px">Empty box = your catalogue keeps the number from the standard sheet. All items are covered: Wardrobes by the checked map, other items by general rules.</p>';
    var ch = changedKeys();
    shell('<div class="hd"><h3>Match My Size · ' + esc(st.name) + '</h3><button class="x" aria-label="Close" onclick="ASMCSA._close()">×</button></div>' +
      '<div class="strip" role="tablist"><button type="button" role="tab" class="on">Settings</button>' +
      (window.ASMMMS2 ? '<button type="button" role="tab" class="acsa-wbtab" onclick="ASMCSA._wb()">Match my Size</button>' : '') +
      '<button type="button" role="tab" onclick="ASMCSA._go(\'cats\')">My catalogues</button>' +
      '<button type="button" role="tab" onclick="ASMCSA._go(\'pin\')">PIN</button></div>' +
      '<div class="bd"><div class="lft" id="acsa-left">' + left + '</div>' +
      '<div class="rgt"><div class="tabs">' + [['draw', 'Drawing'], ['changes', 'What changes'], ['check', 'Check an item'], ['hist', 'History']].map(function (t) {
        return '<button type="button" class="' + (st.tab === t[0] ? 'on' : '') + '" onclick="ASMCSA._tab(\'' + t[0] + '\')">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="pane" id="acsa-pane"></div></div></div>' +
      '<div class="ft"><span class="grow" id="acsa-status">' + (ch.length ? ch.length + ' setting' + (ch.length > 1 ? 's' : '') + ' changed — not saved yet' : 'No unsaved changes') + '</span>' +
      (st.pinAsk ? '<input type="password" id="acsa-pin" inputmode="numeric" maxlength="8" placeholder="PIN (your password for settings)" style="width:150px" onkeydown="if(event.key===\'Enter\')ASMCSA._pin()"><button class="b p" onclick="ASMCSA._pin()">Unlock &amp; save</button>' :
        '<button class="b" onclick="ASMCSA._discard()"' + (ch.length ? '' : ' disabled') + '>Discard</button><button class="b p" onclick="ASMCSA._save()"' + (ch.length ? '' : ' disabled') + '>Save</button>') + '</div>');
    var l = document.getElementById('acsa-left');
    l.querySelectorAll('input[data-k]').forEach(function (inp) {
      inp.addEventListener('input', function () { st.draft[inp.dataset.k] = inp.value === '' ? null : +inp.value; status(); schedule(); markCard(inp); if (st.tab === 'draw') drawNow(); });
      inp.addEventListener('focus', function () { focusKey(inp.dataset.k); });
      var cd = document.getElementById('acsa-c-' + inp.dataset.k);
      if (cd) cd.addEventListener('mouseenter', function () { focusKey(inp.dataset.k); });
    });
    pane();
    if (st.pinAsk) { var p = document.getElementById('acsa-pin'); if (p) p.focus(); }
  }
  function card(s) {
    var v = st.draft[s.key], set = v != null && v !== '', changed = !same(v, st.saved[s.key]);
    return '<div class="card' + (changed ? ' chg' : '') + '" id="acsa-c-' + s.key + '"><b>' + esc(s.label) + '</b>' +
      '<span><input type="number" step="0.5" data-k="' + s.key + '" value="' + (set ? v : '') + '" placeholder="' + esc(s.std.join(' / ')) + '" aria-label="' + esc(s.label) + '">' +
      (set ? '<button class="rs" title="Back to standard" onclick="ASMCSA._reset(\'' + s.key + '\')">reset</button>' : '') + '</span>' +
      '<small>Standard: ' + esc(s.std.join(' / ') || '—') + ' · used in <span title="' + esc(s.itemNames.join(', ')) + '">' + s.items + ' item' + (s.items > 1 ? 's' : '') + '</span>' +
      (s.std.length > 1 ? ' · <i>items differ today — your value makes them all the same</i>' : '') + '</small></div>';
  }
  function focusKey(k) {
    if (!st || st.focus === k) return;
    var old = st.focus && document.getElementById('acsa-c-' + st.focus); if (old) old.classList.remove('foc');
    st.focus = k;
    var c = document.getElementById('acsa-c-' + k); if (c) c.classList.add('foc');
    var D = window.ASMCSADraw, v = D && D.viewFor(k);
    if (v) st.view = v;
    if (k === 'doorGap') st.doors = true;
    if (st.tab === 'draw') pane();
  }
  function markCard(inp) {
    var k = inp.dataset.k, c = document.getElementById('acsa-c-' + k);
    if (c) c.classList.toggle('chg', !same(st.draft[k], st.saved[k]));
  }
  function status() {
    var ch = changedKeys(), el = document.getElementById('acsa-status');
    if (el) el.textContent = ch.length ? ch.length + ' setting' + (ch.length > 1 ? 's' : '') + ' changed — not saved yet' : 'No unsaved changes';
    document.querySelectorAll('#acsa-box .ft .b').forEach(function (b) { b.disabled = !ch.length; });
  }

  /* ── right pane ── */
  function pane() {
    var p = document.getElementById('acsa-pane'); if (!p) return;
    if (st.tab === 'draw') { p.innerHTML = drawHtml(); bindDraw(); drawNow(); }
    else if (st.tab === 'changes') p.innerHTML = changesHtml();
    else if (st.tab === 'check') { p.innerHTML = checkHtml(); bindCheck(); }
    else p.innerHTML = histHtml();
  }
  var tmr = null;
  function schedule() { clearTimeout(tmr); tmr = setTimeout(function () { preview(); if (st && st.check) loadCheck(); }, 450); }
  function preview() {
    if (!st) return;
    var at = ++st.prevAt;
    api('/csa/preview', { catalogue: st.key, values: cleanDraft() }).then(function (o) {
      if (!st || at !== st.prevAt) return;
      st.prev = o.s === 200 ? o.j : { error: o.j.error || 'Could not preview' };
      if (st.tab === 'changes') pane();
    });
  }
  function changesHtml() {
    var p = st.prev;
    if (!p) return '<p class="muted">Working out what changes…</p>';
    if (p.error) return '<p style="color:#E01E5A">' + esc(p.error) + '</p>';
    if (!dirty()) return '<p class="muted">Change a value on the left. Every cut size it changes shows here, old → new, before you save.</p>' +
      (Object.keys(st.saved).length ? '<p class="muted">Saved now: ' + Object.keys(st.saved).map(function (k) { var s = st.settings.find(function (x) { return x.key === k; }); return esc(s ? s.label : k) + ' = ' + st.saved[k]; }).join(' · ') + '</p>' : '');
    if (!p.changes.length) return '<p class="muted">These values change no cut size at each item\'s default size.</p>';
    var by = {}; p.changes.forEach(function (c) { (by[c.item] = by[c.item] || []).push(c); });
    return '<p><b>' + p.changes.length + '</b> cut size' + (p.changes.length > 1 ? 's' : '') + ' change in <b>' + p.items + '</b> item' + (p.items > 1 ? 's' : '') + ' (at each item\'s default size)' + (p.truncated ? ' — first 600 shown' : '') + '.</p>' +
      Object.keys(by).map(function (it) {
        return '<div class="grp">' + esc(it) + '</div><table style="table-layout:fixed"><colgroup><col style="width:46%"><col style="width:14%"><col style="width:20%"><col style="width:20%"></colgroup><tr><th>Part</th><th>Size</th><th class="n">Now</th><th class="n">New</th></tr>' +
          by[it].map(function (c) { return '<tr><td>' + esc(c.part) + '</td><td>' + ({ w: 'W', h: 'H', qty: 'Qty' })[c.field] + '</td><td class="n">' + n(c.old) + '</td><td class="n c">' + n(c.new) + '</td></tr>'; }).join('') + '</table>';
      }).join('');
  }

  /* Drawing: illustration of the 4-door wardrobe with the typed values (asm-csa-draw.js) */
  var VIEWS = [['front', 'Front'], ['side', 'Side section'], ['plan', 'Drawer plan'], ['back', 'Back']];
  function drawHtml() {
    var D = window.ASMCSADraw, k = st.focus;
    var msg = !k ? 'Click a setting on the left: it turns red here, with its size.' :
      (D.drawn(k) ? lab(k) + ' — shown in red.' : lab(k) + ' is not part of this drawing (4-door wardrobe). See What changes.');
    return '<div class="vbar">' + VIEWS.map(function (v) {
      return '<button type="button" data-v="' + v[0] + '" class="' + (st.view === v[0] ? 'on' : '') + '">' + v[1] + '</button>'; }).join('') +
      '<label><input type="checkbox" id="acsa-doors"' + (st.doors ? ' checked' : '') + '> Doors</label></div>' +
      '<div class="fig"><svg id="acsa-svg" role="img" aria-label="Drawing of the 4-door wardrobe with your values"></svg></div>' +
      '<p class="muted" style="font-size:12px;margin:8px 0 0"><span id="acsa-vnote"></span> ' + esc(msg) +
      ' Illustration: 4-door open wardrobe 1940 × 2200 × 520. Exact cut sizes: What changes / Check an item.</p>';
  }
  function bindDraw() {
    document.querySelectorAll('#acsa-pane .vbar button').forEach(function (b) { b.onclick = function () { st.view = b.dataset.v; pane(); }; });
    var d = document.getElementById('acsa-doors'); if (d) d.onchange = function () { st.doors = d.checked; drawNow(); };
  }
  function drawNow() {
    var svg = document.getElementById('acsa-svg'); if (!svg || !window.ASMCSADraw) return;
    try { ASMCSADraw.render(svg, document.getElementById('acsa-vnote'), { values: st.draft, view: st.view, focus: st.focus, doors: st.doors }); } catch (e) { console.warn('[csa draw]', e); }
  }

  /* Check an item: full cutlist, editable W / H → suggestion */
  function checkHtml() {
    var sel = '<select id="acsa-item" aria-label="Item">' + '<option value="">Choose an item…</option>' + st.items.map(function (i) {
      return '<option value="' + esc(i.id) + '"' + (st.check && st.check.id === i.id ? ' selected' : '') + '>' + esc(i.name) + '</option>'; }).join('') + '</select>';
    var c = st.check;
    if (!c) return '<p class="muted">Pick an item. You see its full cutlist with your values. Wrong number? Type the right one in the W or H cell and press Enter — it finds the setting that gives it.</p>' + sel;
    if (!c.data) return sel + '<p class="muted">Loading…</p>';
    var d = c.data;
    return sel + '<div class="inp">' + d.inputs.slice(0, 12).map(function (i) {
      return '<label>' + esc(i.label || i.key) + '<input type="number" data-in="' + esc(i.key) + '" value="' + esc(i.value) + '"></label>'; }).join('') + '</div>' +
      sugHtml() +
      '<table><tr><th>Part</th><th class="n">W</th><th class="n">H</th><th class="n">Qty</th><th>Settings in it</th></tr>' + d.rows.map(function (r) {
        function cell(f) {
          var ch = r.old[f] !== r.new[f], ed = st.sug && st.sug.row === r.row && st.sug.field === f;
          if (f === 'qty') return '<td class="n' + (ch ? ' c' : '') + '">' + n(r.new[f]) + '</td>';
          return '<td class="n' + (ch ? ' c' : '') + (ed ? ' ed' : '') + '"' + (ch ? ' title="Saved now: ' + n(r.old[f]) + '"' : '') + '><input type="number" step="0.5" data-row="' + r.row + '" data-f="' + f + '" value="' + (ed ? st.sug.target : n(r.new[f])) + '" aria-label="' + esc(r.part) + ' ' + f.toUpperCase() + '"></td>';
        }
        return '<tr><td>' + esc(r.part) + '</td>' + cell('w') + cell('h') + cell('qty') + '<td class="muted" style="font-size:12px">' + esc(r.keys.map(lab).join(', ')) + '</td></tr>';
      }).join('') + '</table>';
  }
  function lab(k) { var s = st.settings.find(function (x) { return x.key === k; }); return s ? s.label : k; }
  function sugHtml() {
    var s = st.sug; if (!s) return '';
    if (!s.res) return '<div class="sug">Working out which setting gives ' + esc(s.target) + '…</div>';
    if (!s.res.suggestions || !s.res.suggestions.length) return '<div class="sug">' + esc(s.res.reason || s.res.error || 'No single setting gives this number.') + ' <button class="b" onclick="ASMCSA._sugX()">OK</button></div>';
    return '<div class="sug"><b>' + esc(s.part) + ' ' + s.field.toUpperCase() + ': ' + n(s.res.current) + ' → ' + esc(s.target) + '</b><ul>' + s.res.suggestions.map(function (x, i) {
      return '<li><span>' + esc(x.label) + ': <b>' + x.from + ' → ' + x.to + '</b><br><span class="muted" style="font-size:12px">' +
        (x.otherCells ? 'also changes ' + x.otherCells + ' other cell' + (x.otherCells > 1 ? 's' : '') + ' in this item' : 'changes only this cell in this item') + ' · applies to every item that uses it</span></span>' +
        '<button class="b p" onclick="ASMCSA._sugUse(' + i + ')">Use this</button></li>'; }).join('') + '</ul><button class="b" style="margin-top:8px" onclick="ASMCSA._sugX()">Cancel</button></div>';
  }
  function bindCheck() {
    var s = document.getElementById('acsa-item');
    if (s) s.onchange = function () { st.sug = null; st.check = s.value ? { id: s.value, inputs: null, data: null } : null; pane(); if (st.check) loadCheck(); };
    document.querySelectorAll('#acsa-pane input[data-in]').forEach(function (i) {
      i.onchange = function () { st.check.inputs = st.check.inputs || {}; st.check.inputs[i.dataset.in] = +i.value; st.sug = null; loadCheck(); };
    });
    document.querySelectorAll('#acsa-pane input[data-row]').forEach(function (i) {
      i.onchange = function () {
        var r = st.check.data.rows.find(function (x) { return x.row === +i.dataset.row; }), f = i.dataset.f;
        if (+i.value === r.new[f]) return;
        st.sug = { row: r.row, field: f, part: r.part, target: +i.value, res: null }; pane();
        api('/csa/suggest', { catalogue: st.key, itemId: st.check.id, inputs: st.check.inputs || {}, values: cleanDraft(), row: r.row, field: f, target: +i.value })
          .then(function (o) { if (!st || !st.sug) return; st.sug.res = o.s === 200 ? o.j : { error: o.j.error }; pane(); });
      };
    });
  }
  function loadCheck() {
    if (!st || !st.check) return;
    var c = st.check;
    api('/csa/item', { catalogue: st.key, itemId: c.id, inputs: c.inputs || {}, values: cleanDraft() }).then(function (o) {
      if (!st || st.check !== c) return;
      c.data = o.s === 200 ? o.j : null;
      if (!c.data) toast(o.j.error || 'Could not load the item', 'error');
      if (st.tab === 'check') pane();
    });
  }

  function histHtml() {
    if (!st.hist) {
      api('/csa/history?catalogue=' + encodeURIComponent(st.key)).then(function (o) { if (!st) return; st.hist = o.s === 200 ? o.j.history : []; if (st.tab === 'hist') pane(); });
      return '<p class="muted">Loading…</p>';
    }
    if (!st.hist.length) return '<p class="muted">Nothing saved yet.</p>';
    return '<p class="muted">Load an old version into the boxes, check What changes, then Save.</p><table><tr><th>Saved</th><th>Values</th><th></th></tr>' + st.hist.map(function (h, i) {
      var v = h.values || {}, keys = Object.keys(v);
      return '<tr><td style="white-space:nowrap">' + esc(new Date(h.created_at).toLocaleString()) + '</td><td>' + (keys.length ? keys.map(function (k) { return esc(lab(k)) + ' ' + v[k]; }).join(' · ') : '<span class="muted">all standard</span>') +
        (h.note ? '<br><span class="muted">' + esc(h.note) + '</span>' : '') + '</td><td><button class="b" onclick="ASMCSA._load(' + i + ')">Load</button></td></tr>'; }).join('') + '</table>';
  }

  /* ── save (PIN) ── */
  function save() {
    if (!st || !dirty()) return;
    var ch = changedKeys();
    api('/csa/settings', { catalogue: st.key, values: cleanDraft(), note: ch.map(function (k) { return lab(k) + ' ' + (st.saved[k] == null ? 'std' : st.saved[k]) + '→' + (st.draft[k] == null ? 'std' : st.draft[k]); }).join(', ').slice(0, 290) })
      .then(function (o) {
        if (!st) return;
        if (o.s === 401 && o.j.error === 'PIN_REQUIRED') { st.pinAsk = true; render(); return; }
        if (o.s !== 200) { toast(o.j.message || o.j.error || 'Could not save', 'error'); return; }
        st.saved = o.j.values || {}; st.draft = Object.assign({}, st.saved); st.pinAsk = false; st.hist = null;
        toast('Settings saved — every item in this catalogue now follows them', 'success');
        try { M().recalcAll && M().recalcAll(); } catch (e) {}
        render(); preview();
      }).catch(function () { toast('Network problem — try again', 'error'); });
  }
  function pin() {
    var el = document.getElementById('acsa-pin'), v = el ? el.value.trim() : '';
    if (!/^\d{4,8}$/.test(v)) { toast('Enter your 4–8 digit PIN (your password for changing settings)', 'error'); return; }
    api('/calibrate/unlock', { pin: v }).then(function (o) {
      if (o.s === 200 && o.j.token) { setTok(o.j.token); st.pinAsk = false; save(); return; }
      if (o.j.error === 'NO_PIN') { toast('Set a calibration PIN first: open Calibrate catalogue once', 'error'); return; }
      toast(o.j.error || 'Wrong PIN', 'error');
    });
  }

  window.ASMCSA = {
    open: open,
    _close: close,
    _go: function (a) {               // Item rules / My catalogues / PIN live in asm-calibrate.js
      if (dirty() && !confirm('Discard the settings you have not saved?')) return;
      var o = document.getElementById('acsa-ov'); if (o) o.remove(); st = null;
      if (window.ASMCalibrate) ASMCalibrate.open(a);
    },
    _tab: function (t) { st.tab = t; render(); },
    _wb: function () {                // Item workbench (asm-csa-wb.js)
      if (dirty() && !confirm('Discard the settings you have not saved?')) return;
      var k = st.key, nm = st.name, o = document.getElementById('acsa-ov'); if (o) o.remove(); st = null;
      if (window.ASMMMS2) ASMMMS2.open();   // new Match my Size screen
    },
    _api: api,                        // shared with asm-csa-wb.js (same PIN token)
    _unlock: function (pinV) {
      return api('/calibrate/unlock', { pin: pinV }).then(function (o) {
        if (o.s === 200 && o.j.token) { setTok(o.j.token); return true; }
        toast(o.j.error === 'NO_PIN' ? 'Set a calibration PIN first: open the PIN tab once' : (o.j.error || 'Wrong PIN'), 'error'); return false;
      });
    },
    _reset: function (k) { st.draft[k] = null; render(); schedule(); },
    _discard: function () { st.draft = Object.assign({}, st.saved); st.sug = null; render(); preview(); if (st.check) loadCheck(); },
    _save: save, _pin: pin,
    _sugX: function () { st.sug = null; pane(); },
    _sugUse: function (i) {
      var x = st.sug && st.sug.res && st.sug.res.suggestions[i]; if (!x) return;
      st.draft[x.key] = x.to; st.sug = null; render(); preview(); loadCheck();
      toast(lab(x.key) + ' set to ' + x.to + ' — not saved yet', 'success');
    },
    _load: function (i) { var h = st.hist[i]; st.draft = Object.assign({}, h.values || {}); st.tab = 'changes'; render(); preview(); }
  };
})();
