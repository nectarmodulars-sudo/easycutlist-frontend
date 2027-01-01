/* layout-edit.js: "Move pieces" window. Drag, turn, lock and move pieces between sheets of one material.
   A layout is only saved when every sheet can still be cut edge to edge.
   Needs layout-geom.js, app-render.js, app-features.js, app-engine.js. */
(function () {
  'use strict';
  var G = window.LayoutGeom, ed = null, drag = null, bound = false;

  // Do the results still belong to the panels on the left?
  window.layoutSig = function () { return JSON.stringify(panelRows.map(function (r) { return [r.id, r.l, r.w, +r.qty, r.material, r.band || 0]; })); };
  window.handEdited = function () {
    return !!(_lastSheets && _lastSheets.some(function (s) { return s.edited; }) && document.getElementById('results').style.display !== 'none');
  };

  function ud(mm) { return _ud(mm); }
  function sizeTxt(p) { return _dimP(p.pw, p.ph); }
  function row(p) { return panelRows.filter(function (r) { return r.material === ed.mat; })[p.piece.colorIdx] || null; }
  function sr(p) {
    var r = row(p), n = r ? panelRows.indexOf(r) + 1 : p.piece.colorIdx + 1;
    return '#' + (p.piece.instance > 1 ? n + '-' + p.piece.instance : n);
  }
  function nameOf(p) { var r = row(p); return (r && (r.remark || r.component)) || p.piece.label || ''; }
  function cur() { return ed.sheets[ed.cur]; }
  function find(id) {
    for (var i = 0; i < ed.sheets.length; i++) { var p = ed.sheets[i].placed.find(function (q) { return q.id === id; }); if (p) return { p: p, sheet: i }; }
    var k = ed.parked.find(function (q) { return q.id === id; }); return k ? { p: k, sheet: -1 } : null;
  }
  function copyPiece(p) { return Object.assign({}, p, { piece: Object.assign({}, p.piece) }); }
  function copySheet(s) { var c = Object.assign({}, s); delete c._cutSeq; c.placed = s.placed.map(copyPiece); return c; }

  window.openLayoutEdit = function (idx) {
    if (!hasFeature('manualEdit')) { showUpgrade('Move pieces by hand'); return; }
    var s = _lastSheets[idx]; if (!s) return;
    if (_lastSig && _lastSig !== layoutSig()) { alert('The panel list has changed since this layout was made. Press RUN first.'); return; }
    var same = _lastSheets.filter(function (x) { return x.material === s.material; }), n = 0;
    ed = { mat: s.material, grain: !!s.grain, src: same, cur: same.indexOf(s), parked: [], sel: null, hist: [], fut: [], msg: '', busy: false,
      sheets: same.map(function (x) { var c = copySheet(x); c.kerf = x.kerf || 0; c.placed.forEach(function (p) { p.id = 'p' + (++n); }); return c; }) };
    ed.n = n; ed.first = snap();
    build(); document.getElementById('le').style.display = 'flex'; document.body.style.overflow = 'hidden'; draw();
    document.getElementById('le-close').focus();
  };
  function close(force) {
    if (!ed || ed.busy) return;
    if (!force && snap() !== ed.first && !confirm('Close without saving your changes?')) return;
    ed = null; drag = null; document.getElementById('le').style.display = 'none'; document.body.style.overflow = '';
  }

  // ── Undo ──
  function snap() { return JSON.stringify({ sheets: ed.sheets, parked: ed.parked }); }
  function apply(js) { var o = JSON.parse(js); ed.sheets = o.sheets; ed.parked = o.parked; if (ed.cur >= ed.sheets.length) ed.cur = ed.sheets.length - 1; if (ed.sel && !find(ed.sel)) ed.sel = null; }
  function change(fn) { var b = snap(); ed.msg = ''; var r = fn(); if (snap() !== b) { ed.hist.push(b); if (ed.hist.length > 100) ed.hist.shift(); ed.fut = []; } draw(); return r; }
  function undo() { if (ed.hist.length) { ed.fut.push(snap()); ed.msg = ''; apply(ed.hist.pop()); draw(); } }
  function redo() { if (ed.fut.length) { ed.hist.push(snap()); ed.msg = ''; apply(ed.fut.pop()); draw(); } }

  // ── Actions on the selected piece ──
  function clamp(p, s) { p.x = Math.max(0, Math.min(s.L - p.pw, p.x)); p.y = Math.max(0, Math.min(s.W - p.ph, p.y)); }
  function flip(p) { var t = p.pw; p.pw = p.ph; p.ph = t; p.piece.rotated = !p.piece.rotated; }
  function turn() {
    var f = ed.sel && find(ed.sel); if (!f || f.p.locked) return;
    if (ed.grain) { ed.msg = 'Grain is locked for ' + ed.mat + ', so pieces cannot be turned.'; return draw(); }
    var s = f.sheet < 0 ? cur() : ed.sheets[f.sheet];
    if (f.p.ph > s.L || f.p.pw > s.W) { ed.msg = 'This piece does not fit on the sheet when turned.'; return draw(); }
    change(function () { flip(f.p); if (f.sheet >= 0) clamp(f.p, s); });
  }
  function lock() { var f = ed.sel && find(ed.sel); if (f && f.sheet >= 0) change(function () { f.p.locked = !f.p.locked; }); }
  function takeOut(f) { var a = f.sheet < 0 ? ed.parked : ed.sheets[f.sheet].placed; a.splice(a.indexOf(f.p), 1); }
  function park() { var f = ed.sel && find(ed.sel); if (f && f.sheet >= 0 && !f.p.locked) change(function () { takeOut(f); ed.parked.push(f.p); }); }
  function sendTo(i) {
    var f = ed.sel && find(ed.sel); if (!f || f.p.locked || !ed.sheets[i]) return;
    var spot = G.firstSpot(ed.sheets[i], f.p.pw, f.p.ph, !ed.grain);
    if (!spot) { ed.msg = sr(f.p) + ' has no free place on sheet ' + (i + 1) + '. Move or set aside another piece first.'; return draw(); }
    change(function () { takeOut(f); if (spot.turned) flip(f.p); f.p.x = spot.x; f.p.y = spot.y; ed.sheets[i].placed.push(f.p); ed.cur = i; });
  }
  function nudge(dx, dy) { var f = ed.sel && find(ed.sel); if (f && f.sheet === ed.cur && !f.p.locked) change(function () { f.p.x += dx; f.p.y += dy; clamp(f.p, cur()); }); }
  function newSheet() {
    var from = ed.sheets.find(function (s) { return !s.offcutId; }), st = stockRows.filter(function (r) { return mapMat(r.material) === ed.mat; });
    var L = from ? from.L : st[0] && Math.round(st[0].l), W = from ? from.W : st[0] && Math.round(st[0].w);
    if (!L || !W) return;
    var rows = st.filter(function (r) { return Math.round(r.l) === L && Math.round(r.w) === W; });
    var lim = rows.length && rows.every(function (r) { return +r.qty > 0; }) ? rows.reduce(function (a, r) { return a + +r.qty; }, 0) : Infinity;
    if (ed.sheets.filter(function (s) { return !s.offcutId && s.L === L && s.W === W; }).length >= lim) { ed.msg = 'You have only ' + lim + ' sheet' + (lim > 1 ? 's' : '') + ' of this size in stock.'; return draw(); }
    change(function () { ed.sheets.push({ label: '', L: L, W: W, material: ed.mat, kerf: ed.sheets[0].kerf, grain: ed.grain, placed: [] }); ed.cur = ed.sheets.length - 1; });
  }
  function mapMat(m) { return typeof MatConsolidate !== 'undefined' ? MatConsolidate.mapMaterial(m) : m; }

  // Keep the locked pieces; arrange every other piece of this sheet, and the ones set aside, in the space that is left.
  async function arrange() {
    var s = cur(), keep = s.placed.filter(function (p) { return p.locked; }), move = s.placed.filter(function (p) { return !p.locked; }).concat(ed.parked);
    if (!move.length) { ed.msg = 'There is nothing to arrange: every piece here is locked.'; return draw(); }
    var hold = { L: s.L, W: s.W, kerf: s.kerf, placed: keep };
    if (!G.check(hold).ok) { ed.msg = 'The locked pieces do not fit together. Unlock or move one of them.'; return draw(); }
    var spaces = G.leftovers(hold).map(function (r) { return { x: r.x, y: r.y, w: Math.floor(r.w), h: Math.floor(r.h) }; }).filter(function (r) { return r.w > 20 && r.h > 20; });
    if (!spaces.length) { ed.msg = 'The locked pieces leave no free space.'; return draw(); }
    spaces.sort(function (a, b) { return a.w * a.h - b.w * b.h; });
    var me = ed; ed.busy = true; ed.msg = 'Arranging…'; draw();
    try {
      var r = await fetch(API_URL + '/optimize', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, authHeader()), body: JSON.stringify({
        kerf: s.kerf, matchMaterial: true, allowRotate: true,
        panels: move.map(function (p) { return { id: p.id, label: p.id, w: p.pw, h: p.ph, qty: 1, material: 'M' }; }),
        stocks: spaces.map(function (q) { return { label: '', w: q.w, h: q.h, qty: 1, material: 'M', grainLocked: ed.grain }; }) }) });
      var j = await r.json(); if (!r.ok) throw new Error(j.error || 'Server error');
      if (ed !== me) return;
      ed.busy = false;
      change(function () {
        var free = spaces.slice(), done = {};
        s.placed = keep.slice();
        j.sheets.forEach(function (sh) {
          var i = free.findIndex(function (q) { return q.w === sh.sheetW && q.h === sh.sheetH; }), q = free.splice(i, 1)[0];
          sh.placed.forEach(function (a) { var p = move[a.colorIdx]; done[p.id] = 1; if (a.rotated) flip(p); p.x = q.x + a.x; p.y = q.y + a.y; p.pw = a.pw; p.ph = a.ph; s.placed.push(p); });
        });
        ed.parked = move.filter(function (p) { return !done[p.id]; });
        if (ed.parked.length) ed.msg = ed.parked.length + ' piece' + (ed.parked.length > 1 ? 's' : '') + ' did not fit and ' + (ed.parked.length > 1 ? 'are' : 'is') + ' set aside.';
      });
    } catch (e) { if (ed === me) { ed.busy = false; ed.msg = 'Could not arrange: ' + (e.message === 'Failed to fetch' ? 'the server cannot be reached.' : e.message); draw(); } }
  }

  function save() {
    if (problem()) return;
    var idx = _lastSheets.indexOf(ed.src[0]), before = ed.src.length;
    var out = ed.sheets.filter(function (s) { return s.placed.length; }).map(function (s, i) {
      s = copySheet(s); s.placed.forEach(function (p) { delete p.id; }); s.idx = i + 1; s.edited = true; delete s.stockDone; return s;
    });
    var all = _lastSheets.filter(function (s) { return ed.src.indexOf(s) < 0; }); all.splice(idx, 0, ...out);
    var jump = Math.max(0, idx + Math.min(ed.cur, out.length - 1)), y = window.scrollY;
    close(true); window._offcutSaved = 0;
    renderResults(all, _lastUnfitted || [], +document.getElementById('scale').value || 1);
    var b = document.querySelectorAll('.sheet-block')[jump]; if (b) b.scrollIntoView({ block: 'start' }); else window.scrollTo(0, y);
    showNote(out.length < before ? 'Layout saved. ' + (before - out.length) + ' sheet' + (before - out.length > 1 ? 's' : '') + ' less.' : 'Layout saved.');
  }
  // First reason why the layout cannot be saved, or ''
  function problem() {
    for (var i = 0; i < ed.sheets.length; i++) {
      var c = G.check(ed.sheets[i]), n = 'Sheet ' + (i + 1) + ': ';
      if (c.outside.length) return n + sr(c.outside[0]) + ' is outside the sheet.';
      if (c.overlap.length) return n + c.overlap.slice(0, 3).map(sr).join(' and ') + (ed.sheets[i].kerf ? ' overlap or leave no room for the blade (' + ed.sheets[i].kerf + ' mm).' : ' overlap.');
      if (c.stuck.length) return n + 'the red pieces cannot be cut with straight edge-to-edge cuts.';
    }
    if (ed.parked.length) return ed.parked.length + ' piece' + (ed.parked.length > 1 ? 's are' : ' is') + ' set aside. Put ' + (ed.parked.length > 1 ? 'them' : 'it') + ' on a sheet.';
    return '';
  }

  // ── Drawing ──
  function build() {
    if (document.getElementById('le')) return;
    var d = document.createElement('div'); d.id = 'le'; d.className = 'no-print'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Move pieces');
    d.innerHTML = '<div id="le-top"><b id="le-title"></b><span class="le-sp"></span><button id="le-undo" data-a="undo">Undo</button><button id="le-redo" data-a="redo">Redo</button><button id="le-close" data-a="close">Close</button><button id="le-save" class="le-main" data-a="save">Save layout</button></div>' +
      '<div id="le-tabs"></div><div id="le-status" role="status"></div>' +
      '<div id="le-mid"><div id="le-canvas"></div><div id="le-side"><div id="le-sel"></div><div id="le-park"></div><button id="le-arr" data-a="arrange">Arrange the rest again</button><p class="le-help">Locked pieces stay. The other pieces on this sheet are arranged around them.</p></div></div>';
    document.body.appendChild(d);
    if (bound) return; bound = true;
    d.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b || !ed || ed.busy) return;
      var a = b.dataset.a, v = b.dataset.v;
      if (a === 'close') close(); else if (a === 'save') save(); else if (a === 'undo') undo(); else if (a === 'redo') redo();
      else if (a === 'tab') { ed.cur = +v; var f = ed.sel && find(ed.sel); if (f && f.sheet >= 0 && f.sheet !== ed.cur) ed.sel = null; ed.msg = ''; draw(); }
      else if (a === 'new') newSheet(); else if (a === 'turn') turn(); else if (a === 'lock') lock(); else if (a === 'park') park();
      else if (a === 'send') sendTo(+v); else if (a === 'pick') { ed.sel = v; ed.msg = ''; draw(); } else if (a === 'arrange') arrange();
    });
    d.addEventListener('pointerdown', down); d.addEventListener('pointermove', move); d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
    document.addEventListener('keydown', function (e) {
      if (!ed) return;
      if (e.key === 'Tab') {                                   // keep the focus inside the window
        var f = [].filter.call(d.querySelectorAll('button'), function (b) { return !b.disabled && b.offsetParent; }), i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i < 0 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
        return;
      }
      if (ed.busy) return;
      var st = e.shiftKey ? 10 : 1, k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
      if (k === 'escape') close(); else if (c && (k === 'y' || (k === 'z' && e.shiftKey))) redo(); else if (c && k === 'z') undo(); else if (c) return;
      else if (k === 'arrowleft') nudge(-st, 0); else if (k === 'arrowright') nudge(st, 0); else if (k === 'arrowup') nudge(0, -st); else if (k === 'arrowdown') nudge(0, st);
      else if (k === 'r') turn(); else if (k === 'l') lock(); else if (k === 'delete') park(); else return;
      e.preventDefault();
    });
  }

  function pieceSvg(p, bad, s) {
    var ci = p.piece.colorIdx % PRINT_FILLS.length, sel = ed.sel === p.id, u = s.W / 100, tall = p.ph > p.pw * 1.15;
    var lw = tall ? p.ph : p.pw, lh = tall ? p.pw : p.ph, t1 = sr(p) + (p.locked ? ' 🔒' : ''), t2 = sizeTxt(p), t3 = nameOf(p);
    var fs = Math.min(u * 2.6, lh / 2.6, lw / (Math.max(t1.length, t2.length) * 0.62)), three = t3 && lh > fs * 4;
    var o = '<g data-id="' + p.id + '" class="le-p' + (p.locked ? ' le-l' : '') + '" transform="translate(' + p.x + ' ' + p.y + ')">' +
      '<rect width="' + p.pw + '" height="' + p.ph + '" fill="' + (bad ? '#FFD3D3' : PRINT_FILLS[ci]) + '" stroke="' + (sel ? '#3F0E40' : bad ? '#C62828' : PRINT_STROKES[ci]) + '" stroke-width="' + (sel ? 4 : bad ? 2.5 : 1.3) + '" vector-effect="non-scaling-stroke"/>';
    if (fs > u * 0.7) {
      var ln = three ? [t1, t2, t3.length * 0.6 * fs > lw ? t3.slice(0, Math.max(1, Math.floor(lw / (0.62 * fs)) - 1)) + '…' : t3] : [t1, t2];
      o += '<g transform="translate(' + p.pw / 2 + ' ' + p.ph / 2 + ')' + (tall ? ' rotate(-90)' : '') + '" font-size="' + fs + '" text-anchor="middle" fill="#111" style="pointer-events:none">' +
        ln.map(function (t, i) { return '<text y="' + ((i - (ln.length - 1) / 2) * fs * 1.2 + fs * 0.35) + '"' + (i === 0 ? ' font-weight="700"' : '') + '>' + esc(t) + '</text>'; }).join('') + '</g>';
    }
    return o + '</g>';
  }
  function draw() {
    if (!ed) return;
    var s = cur(), c = G.check(s), bad = c.outside.concat(c.overlap, c.stuck), pr = problem(), $ = function (i) { return document.getElementById(i); };
    var used = s.placed.reduce(function (a, p) { return a + p.pw * p.ph; }, 0) / (s.L * s.W) * 100;
    $('le-title').textContent = 'Move pieces: ' + ed.mat;
    $('le-tabs').innerHTML = ed.sheets.map(function (x, i) {
      var ok = G.check(x).ok; return '<button data-a="tab" data-v="' + i + '" aria-pressed="' + (i === ed.cur) + '"' + (ok ? '' : ' class="le-bad"') + '>' + (x.offcutId ? 'Offcut ' : 'Sheet ') + (i + 1) + ' <small>' + x.placed.length + ' pcs</small></button>'; }).join('') + '<button data-a="new">+ New sheet</button>';
    var st = $('le-status'); st.className = ed.msg ? 'le-note' : pr ? 'le-err' : 'le-ok';
    st.textContent = ed.msg || pr || 'This layout can be cut. Sheet ' + (ed.cur + 1) + ' is ' + used.toFixed(1) + '% used.';
    $('le-canvas').innerHTML = '<svg viewBox="' + (-s.L * 0.01) + ' ' + (-s.W * 0.01) + ' ' + s.L * 1.02 + ' ' + s.W * 1.02 + '" preserveAspectRatio="xMidYMid meet" font-family="Arial,sans-serif"><rect width="' + s.L + '" height="' + s.W + '" fill="#fff" stroke="#3F0E40" stroke-width="2" vector-effect="non-scaling-stroke"/>' +
      s.placed.slice().sort(function (a, b) { return (a.id === ed.sel) - (b.id === ed.sel); }).map(function (p) { return pieceSvg(p, bad.indexOf(p) >= 0, s); }).join('') + '</svg>';
    var f = ed.sel && find(ed.sel), h = '';
    if (f) {
      var lk = f.p.locked, d = lk ? ' disabled' : '';
      h = '<div class="le-name"><b>' + sr(f.p) + '</b> ' + sizeTxt(f.p) + ' ' + _uSuffix() + (nameOf(f.p) ? '<br>' + esc(nameOf(f.p)) : '') + '</div><div class="le-btns"><button data-a="turn"' + (lk || ed.grain ? ' disabled' : '') + '>Turn</button>' +
        (f.sheet >= 0 ? '<button data-a="lock" aria-pressed="' + !!lk + '">' + (lk ? 'Unlock' : 'Lock') + '</button><button data-a="park"' + d + '>Set aside</button>' : '') + '</div>';
      var to = ed.sheets.map(function (x, i) { return i; }).filter(function (i) { return i !== f.sheet; });
      if (to.length) h += '<div class="le-lab">Move to</div><div class="le-btns">' + to.map(function (i) { return '<button data-a="send" data-v="' + i + '"' + d + '>' + (ed.sheets[i].offcutId ? 'Offcut ' : 'Sheet ') + (i + 1) + '</button>'; }).join('') + '</div>';
      if (ed.grain) h += '<p class="le-help">Grain is locked, so pieces cannot be turned.</p>';
    } else h = '<p class="le-help">Drag a piece to move it. It snaps to its neighbours and leaves room for the blade. Tap a piece to turn it, lock it or send it to another sheet.</p>';
    $('le-sel').innerHTML = h;
    $('le-park').innerHTML = ed.parked.length ? '<div class="le-lab">Set aside (' + ed.parked.length + ')</div>' + ed.parked.map(function (p) { return '<button class="le-pk" data-a="pick" data-v="' + p.id + '" aria-pressed="' + (p.id === ed.sel) + '"><b>' + sr(p) + '</b> ' + sizeTxt(p) + '</button>'; }).join('') : '';
    $('le-undo').disabled = !ed.hist.length; $('le-redo').disabled = !ed.fut.length; $('le-save').disabled = !!pr || ed.busy || snap() === ed.first; $('le-arr').disabled = ed.busy;
  }

  // ── Dragging ──
  function mm(e, svg) { var m = svg.getScreenCTM().inverse(); return { x: e.clientX * m.a + m.e, y: e.clientY * m.d + m.f, k: m.a }; }
  function down(e) {
    if (!ed || ed.busy || drag || e.button) return;
    var g = e.target.closest('g[data-id]'), svg = e.target.closest('#le-canvas svg');
    if (!svg) return;
    if (!g) { if (ed.sel) { ed.sel = null; draw(); } return; }
    e.preventDefault();
    var id = g.dataset.id, p = find(id).p; ed.sel = id; ed.msg = ''; draw();
    if (p.locked) return;
    svg = document.querySelector('#le-canvas svg'); var a = mm(e, svg);
    drag = { id: id, pid: e.pointerId, p: p, svg: svg, dx: a.x - p.x, dy: a.y - p.y, x: p.x, y: p.y, moved: false, sx: e.clientX, sy: e.clientY };
    try { document.getElementById('le').setPointerCapture(e.pointerId); } catch (x) {}
  }
  function snapAxis(v, len, max, edges, tol) {
    var best = v, d = tol;
    [0, max - len].concat(edges).forEach(function (c) { if (c >= -0.01 && c + len <= max + 0.01 && Math.abs(c - v) < d) { d = Math.abs(c - v); best = c; } });
    return best;
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
    drag.moved = true;
    var s = cur(), p = drag.p, k = s.kerf, a = mm(e, drag.svg), tol = 12 * a.k, xs = [], ys = [];
    var x = Math.max(0, Math.min(s.L - p.pw, a.x - drag.dx)), y = Math.max(0, Math.min(s.W - p.ph, a.y - drag.dy));
    s.placed.forEach(function (q) { if (q === p) return; xs.push(q.x + q.pw + k, q.x - k - p.pw, q.x, q.x + q.pw - p.pw); ys.push(q.y + q.ph + k, q.y - k - p.ph, q.y, q.y + q.ph - p.ph); });
    drag.x = Math.round(snapAxis(x, p.pw, s.L, xs, tol) * 2) / 2; drag.y = Math.round(snapAxis(y, p.ph, s.W, ys, tol) * 2) / 2;
    var g = drag.svg.querySelector('g[data-id="' + drag.id + '"]'); if (g) g.setAttribute('transform', 'translate(' + drag.x + ' ' + drag.y + ')');
  }
  function up(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    var d = drag; drag = null;
    if (d.moved && e.type === 'pointerup') change(function () { d.p.x = d.x; d.p.y = d.y; }); else draw();
  }

  window.showNote = function (t) {
    var n = document.getElementById('so-note'); if (!n) { n = document.createElement('div'); n.id = 'so-note'; n.className = 'no-print'; n.setAttribute('role', 'status'); document.body.appendChild(n); }
    n.textContent = t; n.classList.add('on'); clearTimeout(n._t); n._t = setTimeout(function () { n.classList.remove('on'); }, 4000);
  };
})();
