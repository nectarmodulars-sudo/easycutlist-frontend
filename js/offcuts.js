/* offcuts.js: saved leftover pieces. Signed in: kept in the account. Otherwise: in this browser.
   Needs layout-geom.js, app-premium.js, app-engine.js. */
(function () {
  'use strict';
  var list = [], loadedFor = null, failed = false;
  function user() { return (typeof CURRENT_USER !== 'undefined' && CURRENT_USER && CURRENT_USER.id) || ''; }
  function key() { return 'opt_offcuts' + (user() ? '_' + user() : ''); }
  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function on() { return get('opt_offcuts_on', true) !== false; }
  function min() { var m = get('opt_offcuts_min', [150, 400]); return Array.isArray(m) && +m[0] > 0 && +m[1] > 0 ? [+m[0], +m[1]] : [150, 400]; }
  function mapMat(m) { return typeof MatConsolidate !== 'undefined' ? MatConsolidate.mapMaterial(m) : m; }
  function norm(m) { return String(m || '').trim().toUpperCase(); }
  // Unticked offcuts stay in stock but RUN does not use them. A new offcut is ticked.
  function skipped() { var v = get(key() + '_skip', []); return Array.isArray(v) ? v : []; }
  function picked() { var k = skipped(); return list.filter(function (o) { return k.indexOf(o.id) < 0; }); }
  function pick(ids, yes) { var k = skipped().filter(function (i) { return ids.indexOf(i) < 0 && list.some(function (o) { return o.id === i; }); }); put(key() + '_skip', yes ? k : k.concat(ids)); }
  function newId() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
  function dim(o) { return _dimP(o.w, o.h) + ' ' + _uSuffix(); }

  async function load() {
    var u = user(); list = get(key(), []); failed = false; paint();
    if (!u) { loadedFor = u; return; }
    try {
      var r = await fetch(API_URL + '/opt/offcuts', { headers: authHeader(), cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
      var j = await r.json(); if (user() !== u) return;
      list = j.offcuts || []; put(key(), list); loadedFor = u;
    } catch (e) { if (user() === u) failed = true; }
    paint();
  }
  // Add and remove together. Nothing changes on screen until it is really saved.
  async function save(add, remove) {
    var u = user();
    if (u) {
      var r = await fetch(API_URL + '/opt/offcuts', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, authHeader()), body: JSON.stringify({ add: add, remove: remove }) });
      var j = await r.json().catch(function () { return {}; }); if (!r.ok) throw new Error(j.error || 'Offcut stock could not be saved.');
      list = j.offcuts; failed = false;
    } else list = add.concat(list.filter(function (o) { return remove.indexOf(o.id) < 0; }));
    put(key(), list); paint();
  }
  function errText(e) { return e.message === 'Failed to fetch' ? 'The server cannot be reached. Please try again.' : e.message; }

  // ── For RUN ──
  function forRun() {
    if (!on() || !hasFeature('offcuts')) return [];
    var mats = {}; panelRows.forEach(function (p) { mats[norm(mapMat(p.material))] = 1; });
    return picked().filter(function (o) { return mats[norm(mapMat(o.material))]; }).map(function (o) { return { id: o.id, material: mapMat(o.material), w: o.w, h: o.h }; });
  }

  // ── Leftovers of a result ──
  function keepers(s) {
    var m = min();
    return LayoutGeom.leftovers({ L: s.L, W: s.W, kerf: s.kerf || 0, placed: s.placed }).map(function (r) { return { x: r.x, y: r.y, w: Math.floor(r.w), h: Math.floor(r.h) }; })
      .filter(function (r) { return Math.min(r.w, r.h) >= Math.min(m[0], m[1]) && Math.max(r.w, r.h) >= Math.max(m[0], m[1]); });
  }
  // Pieces plus the leftovers to keep, so that the cutting order never cuts through a leftover
  function forCuts(s) {
    return hasFeature('offcuts') ? Object.assign({}, s, { placed: s.placed.concat(keepers(s).map(function (r) { return { x: r.x, y: r.y, pw: r.w, ph: r.h }; })) }) : s;
  }
  // "Keep" boxes on the sheet drawing (screen and PDF)
  function svg(sheet, s, ML, MT) {
    if (!hasFeature('offcuts')) return '';
    return keepers(sheet).map(function (r) {
      var x = ML + r.x * s, y = MT + r.y * s, w = r.w * s, h = r.h * s, tall = h > w * 1.15, t = 'Keep ' + _dimP(r.w, r.h), fs = Math.min(15, (tall ? w : h) * 0.5, (tall ? h : w) / (t.length * 0.62));
      return '<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="' + Math.max(0, w - 4) + '" height="' + Math.max(0, h - 4) + '" fill="#fff" fill-opacity=".7" stroke="#3F0E40" stroke-width="1" stroke-dasharray="2,3"/>' +
        (fs >= 5 ? '<text transform="translate(' + (x + w / 2) + ' ' + (y + h / 2) + ')' + (tall ? ' rotate(-90)' : '') + '" y="' + fs * 0.35 + '" text-anchor="middle" font-family="Arial,sans-serif" font-size="' + fs + '" font-weight="700" fill="#3F0E40">' + t + '</text>' : '');
    }).join('');
  }
  function resultHtml(sheets) {
    var used = sheets.filter(function (s) { return s.offcutId; }).length, done = sheets.length && sheets.every(function (s) { return s.stockDone; });
    if (!hasFeature('offcuts')) return '<div class="so-off no-print"><div><b>Leftover pieces</b><span>Keep a stock of your leftovers and use them first in the next job.</span></div><button class="btn-print-pdf" onclick="showUpgrade(\'Offcut stock\')">⭐ Upgrade</button></div>';
    var n = sheets.reduce(function (a, s) { return a + keepers(s).length; }, 0), saved = window._offcutSaved || 0;
    if (!n && !used) return '';
    var t = (used ? 'Uses ' + used + ' saved offcut' + (used > 1 ? 's' : '') + (saved > 0 ? ', which saves ' + saved + ' full sheet' + (saved > 1 ? 's' : '') : '') + '. ' : '') + (n ? n + ' leftover piece' + (n > 1 ? 's are' : ' is') + ' big enough to keep.' : 'No new leftover is big enough to keep.');
    return '<div class="so-off no-print"><div><b>Leftover pieces</b><span>' + (done ? 'Offcut stock is updated for this job.' : t) + '</span></div>' + (done ? '' : '<button class="btn-print-pdf" onclick="Offcuts.jobCut()">Job is cut: update stock</button>') + '</div>';
  }

  // ── Windows ──
  function modal(id, html) {
    var d = document.getElementById(id);
    if (!d) { d = document.createElement('div'); d.id = id; d.className = 'modal-overlay no-print'; d.addEventListener('click', function (e) { if (e.target === d) d.style.display = 'none'; }); document.body.appendChild(d); }
    d.innerHTML = '<div class="modal so-modal" role="dialog" aria-modal="true">' + html + '</div>'; d.style.display = 'flex'; return d;
  }
  function hide(id) { var d = document.getElementById(id); if (d) d.style.display = 'none'; }
  function head(t, id) { return '<div class="so-mh"><div class="modal-title">' + t + '</div><button class="btn btn-ghost" aria-label="Close" onclick="document.getElementById(\'' + id + '\').style.display=\'none\'">✕</button></div>'; }

  function open() { if (!hasFeature('offcuts') && !list.length) return showUpgrade('Offcut stock'); if (loadedFor !== user() || failed) load(); render(); }
  function render() {
    var m = min(), hw = _dordR() === 'hw', old = document.getElementById('oc-list'), top = old ? old.scrollTop : 0;
    var mats = [...new Map(list.map(function (o) { return [norm(o.material), o.material]; })).values()].sort();
    var d = modal('offcuts-modal', head('Offcut stock', 'offcuts-modal') +
      '<div class="modal-sub">Tick the offcuts to use before full sheets.' + (user() ? '' : ' Kept only in this browser until you sign in.') + '</div>' +
      (failed ? '<div class="so-err">Your saved offcuts could not be loaded. This list may be old. <a href="#" onclick="Offcuts.load();return false">Try again</a></div>' : '') +
      '<form id="oc-add" class="so-row"><input type="text" id="oc-mat" list="oc-mats" placeholder="Material" aria-label="Material" required><datalist id="oc-mats">' + allMats().map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
      '<input type="number" id="oc-a" min="0" step="any" placeholder="' + (hw ? 'H' : 'W') + '" aria-label="' + (hw ? 'Height' : 'Width') + '" required><input type="number" id="oc-b" min="0" step="any" placeholder="' + (hw ? 'W' : 'H') + '" aria-label="' + (hw ? 'Width' : 'Height') + '" required><input type="number" id="oc-q" min="1" max="50" value="1" aria-label="Quantity"><button class="btn btn-accent" type="submit">Add</button></form><div id="oc-err" class="so-err" hidden></div>' +
      (list.length ? '<label class="so-all"><input type="checkbox" id="oc-all"> Select all</label>' : '') + '<div class="so-list" id="oc-list">' + (list.length ? mats.map(function (mt) {
        return '<label class="so-mat so-pick"><input type="checkbox" data-mat="' + esc(norm(mt)) + '"> ' + esc(mt) + '</label>' + list.filter(function (o) { return norm(o.material) === norm(mt); }).sort(function (a, b) { return b.w * b.h - a.w * a.h; }).map(function (o) {
          return '<div class="so-item"><label class="so-pick"><input type="checkbox" data-pick="' + esc(o.id) + '" data-of="' + esc(norm(o.material)) + '"><b>' + dim(o) + '</b><span>' + esc(o.note || '') + '</span></label><button class="del-btn" style="color:#C62828" data-del="' + esc(o.id) + '" aria-label="Delete offcut ' + dim(o) + '">✕</button></div>'; }).join(''); }).join('') : '<p class="so-empty">No offcuts saved yet. Add one above, or press “Job is cut” under a result.</p>') + '</div>' +
      '<div class="so-row so-min">Only suggest leftovers of at least <input type="number" id="oc-m1" min="0" step="any" value="' + _ud(m[0]) + '" aria-label="Smallest side"> × <input type="number" id="oc-m2" min="0" step="any" value="' + _ud(m[1]) + '" aria-label="Longest side"> ' + _uSuffix() + '</div>' +
      (list.length ? '<div class="so-use"><span id="oc-n" aria-live="polite"></span><button class="btn btn-accent" id="oc-use"></button></div>' : ''));
    if (list.length) ticks(d);
    d.querySelector('#oc-list').scrollTop = top;
    var err = d.querySelector('#oc-err');
    function fail(e) { err.hidden = false; err.textContent = errText(e); }
    d.querySelector('#oc-add').onsubmit = async function (e) {
      e.preventDefault(); if (!hasFeature('offcuts')) return showUpgrade('Offcut stock');
      var a = Math.round(d2mm(d.querySelector('#oc-a').value)), b = Math.round(d2mm(d.querySelector('#oc-b').value)), mt = d.querySelector('#oc-mat').value.trim(), q = Math.min(50, Math.max(1, +d.querySelector('#oc-q').value || 1)), btn = e.target.querySelector('button');
      if (!mt || !(a > 0) || !(b > 0)) return fail(new Error('Enter the material, width and height.'));
      btn.disabled = true;
      try { await save(Array.from({ length: q }, function () { return { id: newId(), material: mt, w: hw ? b : a, h: hw ? a : b, note: '' }; }), []); render(); var f = document.getElementById('oc-mat'); f.value = mt; document.getElementById('oc-a').focus(); }
      catch (x) { fail(x); btn.disabled = false; }
    };
    d.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = async function () { b.disabled = true; try { await save([], [b.dataset.del]); render(); } catch (x) { fail(x); b.disabled = false; } }; });
    ['oc-m1', 'oc-m2'].forEach(function (i) { d.querySelector('#' + i).onchange = function () { put('opt_offcuts_min', [d2mm(d.querySelector('#oc-m1').value) || 150, d2mm(d.querySelector('#oc-m2').value) || 400]); redraw(); }; });
  }
  function ticks(d) {
    var boxes = [].slice.call(d.querySelectorAll('[data-pick]')), groups = [].slice.call(d.querySelectorAll('[data-mat]')), all = d.querySelector('#oc-all');
    function mark(b, a) { var n = a.filter(function (x) { return x.checked; }).length; b.checked = n === a.length; b.indeterminate = n > 0 && n < a.length; return n; }
    function show() {
      var k = skipped(); boxes.forEach(function (b) { b.checked = k.indexOf(b.dataset.pick) < 0; b.closest('.so-item').classList.toggle('so-skip', !b.checked); });
      groups.forEach(function (g) { mark(g, boxes.filter(function (b) { return b.dataset.of === g.dataset.mat; })); });
      var n = mark(all, boxes); d.querySelector('#oc-n').textContent = n + ' of ' + boxes.length + ' selected';
      d.querySelector('#oc-use').textContent = n ? 'Use these offcuts now' : 'Use full sheets only';
    }
    function set(a, yes) { pick(a.map(function (b) { return b.dataset.pick; }), yes); show(); paint(); }
    boxes.forEach(function (b) { b.onchange = function () { set([b], b.checked); }; });
    groups.forEach(function (g) { g.onchange = function () { set(boxes.filter(function (b) { return b.dataset.of === g.dataset.mat; }), g.checked); }; });
    all.onchange = function () { set(boxes, all.checked); };
    d.querySelector('#oc-use').onclick = function () {
      if (!hasFeature('offcuts')) return showUpgrade('Offcut stock');
      put('opt_offcuts_on', true); paint(); hide('offcuts-modal'); calculate();
    };
    show();
  }
  function redraw() { if (_lastSheets.length && document.getElementById('results').style.display !== 'none') renderResults(_lastSheets, _lastUnfitted || [], +document.getElementById('scale').value || 1); }

  function jobCut() {
    var cand = [], used = _lastSheets.filter(function (s) { return s.offcutId; });
    _lastSheets.forEach(function (s, i) { keepers(s).forEach(function (r) { cand.push({ id: newId() + cand.length, material: s.material, w: r.w, h: r.h, sheet: i + 1 }); }); });
    var note = (typeof _resultClientName !== 'undefined' && _resultClientName) || '', day = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    var d = modal('jobcut-modal', head('Update offcut stock', 'jobcut-modal') +
      '<div class="modal-sub">Do this once, after the sheets are really cut.</div>' +
      (used.length ? '<div class="so-mat">Used up, will be removed</div>' + used.map(function (s) { return '<div class="so-item"><b>' + dim({ w: s.L, h: s.W }) + '</b><span>' + esc(s.material) + '</span></div>'; }).join('') : '') +
      (cand.length ? '<div class="so-mat">Leftovers to keep</div><div class="so-list">' + cand.map(function (c, i) { return '<label class="so-item"><input type="checkbox" data-i="' + i + '" checked><b>' + dim(c) + '</b><span>' + esc(c.material) + ', sheet ' + c.sheet + '</span></label>'; }).join('') + '</div>' : '<p class="so-empty">No leftover is big enough to keep.</p>') +
      '<div id="jc-err" class="so-err" hidden></div><div class="modal-btns"><button class="btn btn-ghost" onclick="document.getElementById(\'jobcut-modal\').style.display=\'none\'">Cancel</button><button class="btn btn-accent" id="jc-ok">Update stock</button></div>');
    d.querySelector('#jc-ok').onclick = async function () {
      var b = this; b.disabled = true;
      var add = cand.filter(function (c, i) { return d.querySelector('[data-i="' + i + '"]').checked; }).map(function (c) { return { id: c.id, material: c.material, w: c.w, h: c.h, note: (note ? note.slice(0, 80) + ', ' : '') + day }; });
      try {
        await save(add, used.map(function (s) { return s.offcutId; }));
        _lastSheets.forEach(function (s) { s.stockDone = true; }); hide('jobcut-modal'); redraw();
        showNote('Offcut stock updated: ' + add.length + ' added, ' + used.length + ' removed.');
      } catch (x) { var e = d.querySelector('#jc-err'); e.hidden = false; e.textContent = errText(x); b.disabled = false; }
    };
  }

  // ── Line in the left panel ──
  function paint() {
    var el = document.getElementById('offcut-count'); if (el) el.textContent = list.length ? (picked().length === list.length ? list.length + ' saved piece' + (list.length > 1 ? 's' : '') + '. Used before full sheets.' : picked().length + ' of ' + list.length + ' saved pieces selected for RUN.') : 'Save leftovers and use them first';
    var t = document.getElementById('offcut-toggle'); if (t) t.checked = on() && hasFeature('offcuts');
    var m = document.getElementById('offcuts-modal'); if (m && m.style.display === 'flex' && !m.contains(document.activeElement)) render();
  }
  function toggle(el) { if (!hasFeature('offcuts')) { el.checked = false; return showUpgrade('Offcut stock'); } put('opt_offcuts_on', el.checked); }

  window.Offcuts = { load: load, forRun: forRun, resultHtml: resultHtml, svg: svg, forCuts: forCuts, open: open, jobCut: jobCut, toggle: toggle, paint: paint };
  if (typeof supa !== 'undefined' && supa) supa.auth.onAuthStateChange(function () { setTimeout(function () { if (loadedFor !== user()) load(); }, 0); });
  load();
})();
