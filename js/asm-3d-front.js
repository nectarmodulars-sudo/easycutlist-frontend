/* ─────────────────────────────────────────────────────────────────────────────
   Front layout editor (16 Dec 2026) — kitchen base units, drawn like the
   Standard Service Table's front layout: fronts across × rows, width boxes over
   the fronts, a height box and a type for every row (all columns), and in every
   front its own type and its own height (this column only). Click a blue line
   between two rows to join them into one front. Each front across is its own
   bay (white line = partition).
   It reads the engine (getFront → grid) and writes it back (setFront({grid})).
   api: { set(o) → true | message, reset(), close() }
   ───────────────────────────────────────────────────────────────────────────── */
(function () {
  var TYPES = ['door', 'door2', 'open', 'panel', 'drawer'];
  var NAMES = { door: 'Single door', door2: '2 doors', open: 'Open', panel: 'Fix panel', drawer: 'Tandem drawer',
    gdoor: 'Glass door', flap: 'Flap', oven: 'Oven gap', pullout: 'Pullout', basket: 'Basket', gola: 'Gola', filler: 'Filler' };
  function COLR(t) { return /drawer|basket|pullout/.test(t) ? ['#f5b301', '#f5b301', ''] : /open|oven/.test(t) ? ['none', '#9aa3ad', ' stroke-dasharray="5 4"'] : /gola|panel|filler/.test(t) ? ['#6b7480', '#9aa3ad', ''] : ['#7cc4ff', '#2f7cf6', '']; }
  function G(nc, nr, rt, o) { return Object.assign({ nc: nc, nr: nr, w: [], h: [], rt: rt, ct: {}, vm: {}, ch: {}, eq: {} }, o || {}); }
  var PRESETS = [
    ['2 doors', G(1, 1, ['door2'])],
    ['Open', G(1, 1, ['open'])],
    ['1 drawer + shutters', G(1, 2, ['drawer', 'door2'], { h: [150, 0] })],
    ['2 tandems', G(1, 2, ['drawer', 'drawer'])],
    ['3 tandems', G(1, 3, ['drawer', 'drawer', 'drawer'], { h: [160, 160, 0] })],
    ['Doors + 2 tandems', G(2, 2, ['drawer', 'drawer'], { ct: { '0:0': 'door2' }, vm: { '0:0': true } })],
    ['Doors + 3 tandems', G(2, 3, ['drawer', 'drawer', 'drawer'], { h: [160, 160, 0], ct: { '0:0': 'door2' }, vm: { '0:0': true, '0:1': true } })],
    ['2 single doors', G(2, 1, ['door'])]
  ];
  var BOX = 'position:absolute;width:62px;padding:3px;border:1.5px solid #f5b301;border-radius:6px;background:#1b1e22;color:#fff;font:700 12px ui-monospace,monospace;text-align:center;box-sizing:border-box';
  var BT = 'height:30px;padding:0 10px;border:1px solid #3A3D42;border-radius:6px;background:#2A2D31;color:#e8eaed;cursor:pointer';
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function share(n, typed, total) {        // typed sizes kept, the rest share what is left
    var fix = 0, nf = 0, i, v = []; for (i = 0; i < n; i++) { if (+typed[i] > 0) fix += +typed[i]; else nf++; }
    var each = nf ? (total - fix) / nf : 0; for (i = 0; i < n; i++) v.push(+typed[i] > 0 ? +typed[i] : each); return v;
  }
  // gola: which fronts of a column have a C channel over them (same rule as the engine), 27 mm each
  var GCH = 27;
  function joints(ts) { var o = {}, i = ts.length - 1; while (i >= 1) { if (/^(door|door2|gdoor|drawer|basket|flap|pullout)$/.test(ts[i])) { o[i] = 1; i -= 2; } else i--; } return o; }
  function colRegs(g, c, hs, FK, gola) {
    var regs = regsOf(g, c, hs, FK); if (!gola) return regs;
    var j = joints(regs.map(function (q) { return q.t; })), gl = GCH * Object.keys(j).length; if (!gl) return regs;
    var nf = hs.filter(function (_, i) { return !(+g.h[i] > 0); }).length;
    regs = regsOf(g, c, hs.map(function (v, i) { return nf ? (+g.h[i] > 0 ? v : v - gl / nf) : v * (FK - gl) / FK; }), FK - gl);
    var y = 0; regs.forEach(function (q, i) { if (j[i]) { y += GCH; q.gola = true; } q.y = y; y += q.h; });
    return regs;
  }
  // one column's fronts — the same sums as the engine (gridRegs)
  function regsOf(g, c, hs, FK) {
    var nr = hs.length, regs = [], r;
    for (r = 0; r < nr; r++) {
      var r0 = r, sum = hs[r], parts = [hs[r]];
      while (r + 1 < nr && g.vm[c + ':' + r]) { r++; sum += hs[r]; parts.push(hs[r]); }
      var own = +g.ch[c + ':' + r0] || 0;
      regs.push({ c: c, r0: r0, r1: r, t: g.ct[r0 + ':' + c] || g.rt[r0] || 'door', def: sum, h: own > 0 ? own : sum, own: own > 0, parts: parts });
    }
    regs.forEach(function (q) { q.b = (g.eq || {})[c] ? FK / regs.length : q.def; if (!q.own) q.h = q.b; });      // Row qty: equal fronts
    var fixH = 0, freeDef = 0; regs.forEach(function (q) { if (q.own) fixH += q.h; else freeDef += q.b; });
    if (regs.some(function (q) { return q.own; }) && freeDef > 0) { var kk = Math.max(0, FK - fixH) / freeDef; regs.forEach(function (q) { if (!q.own) q.h = q.b * kk; }); }
    var y = 0; regs.forEach(function (q) { q.y = y; y += q.h; });
    return regs;
  }
  function opts(list, cur, first) {
    var l = list.slice(); if (cur && l.indexOf(cur) < 0) l.push(cur);        // an older front keeps showing its own type
    return (first ? '<option value="">' + first + '</option>' : '') +
      l.map(function (t) { return '<option value="' + t + '"' + (t === cur ? ' selected' : '') + '>' + esc(NAMES[t] || t) + '</option>'; }).join('');
  }

  function render(el, fl, api, msg) {
    if (!fl) { el.style.display = 'none'; return; }
    el.className = 'asm3d-front';
    el.style.cssText = 'display:block;position:absolute;inset:0;z-index:20;background:#16191c;color:#e8eaed;overflow:auto;padding:10px 12px;font:13px Inter,system-ui,sans-serif';
    var g = clone(fl.grid), W = fl.W, FK = fl.FK, nc = g.nc, nr = g.nr;
    g.w = g.w || []; g.h = g.h || []; g.rt = g.rt || []; g.ct = g.ct || {}; g.vm = g.vm || {}; g.ch = g.ch || {}; g.eq = g.eq || {};
    var ws = share(nc, g.w, W), hs = share(nr, g.h, FK);
    var host = el.parentNode || el, fw = Math.max(240, (host.clientWidth || 900) - 300), fh = Math.max(260, (host.clientHeight || 600) - 230);
    var k = Math.min(fw / W, fh / FK, 0.6);
    var X = function (v) { return 40 + v * k; }, Y = function (v) { return 60 + v * k; };
    var xs = [], ys = [], x = 0, y = 0; ws.forEach(function (w) { xs.push(x); x += w; }); hs.forEach(function (h) { ys.push(y); y += h; });

    var regions = [], c, r;
    for (c = 0; c < nc; c++) colRegs(g, c, hs, FK, fl.gola).forEach(function (q) { q.x = xs[c]; q.w = ws[c]; regions.push(q); });

    var svg = '<svg width="' + (X(W) + 200) + '" height="' + (Y(FK) + 96) + '" style="display:block">';
    svg += '<rect x="' + X(0) + '" y="' + Y(0) + '" width="' + W * k + '" height="' + FK * k + '" fill="none" stroke="#9aa3ad"/>';
    regions.forEach(function (rg) {
      var cl = COLR(rg.t), px = X(rg.x) + 2, py = Y(rg.y) + 2, pw = rg.w * k - 4, ph = rg.h * k - 4;
      svg += '<rect x="' + px + '" y="' + py + '" width="' + pw + '" height="' + ph + '" fill="' + cl[0] + '" fill-opacity=".2" stroke="' + cl[1] + '"' + cl[2] + '/>';
      if (rg.t === 'door2') svg += '<line x1="' + (px + pw / 2) + '" y1="' + py + '" x2="' + (px + pw / 2) + '" y2="' + (py + ph) + '" stroke="' + cl[1] + '"/>';
      if (pw > 50 && ph > 30) svg += '<text x="' + (px + pw / 2) + '" y="' + (py + 15) + '" text-anchor="middle" font-size="11" fill="' + cl[1] + '">' + esc(NAMES[rg.t] || rg.t) + ' · ' + Math.round(rg.w - 3) + ' × ' + Math.round(fl.gp > 0 && /^(door|door2|gdoor|drawer|flap|pullout|basket)$/.test(rg.t) ? rg.h - (/^(door|door2|gdoor|pullout)$/.test(rg.t) ? 0 : 3) - fl.gp : rg.h - 3) + '</text>';
      if (rg.gola) svg += '<rect x="' + (X(rg.x) + 2) + '" y="' + (Y(rg.y - GCH) + 2) + '" width="' + (rg.w * k - 4) + '" height="' + Math.max(3, GCH * k - 4) + '" fill="#8d97a3"><title>Gola C channel</title></rect>';
      // the joined rows inside this front: red dashed (click to split)
      var yy = rg.y, sc = rg.h / rg.parts.reduce(function (a, v) { return a + v; }, 0);
      for (var q = rg.r0; q < rg.r1; q++) {
        yy += hs[q] * sc;
        svg += '<line x1="' + (X(rg.x) + 4) + '" y1="' + Y(yy) + '" x2="' + (X(rg.x + rg.w) - 4) + '" y2="' + Y(yy) + '" stroke="#e8251a" stroke-width="2.5" stroke-dasharray="4 4"/>' +
          '<line data-k="vm:' + rg.c + ':' + q + '" x1="' + (X(rg.x) + 4) + '" y1="' + Y(yy) + '" x2="' + (X(rg.x + rg.w) - 4) + '" y2="' + Y(yy) + '" stroke="transparent" stroke-width="16" style="cursor:pointer"><title>Split into two fronts</title></line>';
      }
      // the line under this front, if another front follows in the column: blue (click to join)
      if (rg.r1 < nr - 1) {
        var yb = Y(rg.y + rg.h);
        svg += '<line x1="' + (X(rg.x) + 4) + '" y1="' + yb + '" x2="' + (X(rg.x + rg.w) - 4) + '" y2="' + yb + '" stroke="#2f7cf6" stroke-width="3"/>' +
          '<line data-k="vm:' + rg.c + ':' + rg.r1 + '" x1="' + (X(rg.x) + 4) + '" y1="' + yb + '" x2="' + (X(rg.x + rg.w) - 4) + '" y2="' + yb + '" stroke="transparent" stroke-width="16" style="cursor:pointer"><title>Join into one front</title></line>';
      }
    });
    for (c = 1; c < nc; c++) svg += '<line x1="' + X(xs[c]) + '" y1="' + Y(0) + '" x2="' + X(xs[c]) + '" y2="' + Y(FK) + '" stroke="#fff" stroke-width="3"/>';
    svg += '</svg>';

    var ins = '';
    ws.forEach(function (w, i) { ins += '<input data-a="w" data-i="' + i + '" type="number" value="' + (g.w[i] > 0 ? g.w[i] : '') + '" placeholder="' + Math.round(w) + '" title="Width of front ' + (i + 1) + ' — empty shares what is left" style="' + BOX + ';left:' + (X(xs[i] + w / 2) - 31) + 'px;top:' + (Y(0) - 34) + 'px">'; });
    hs.forEach(function (h, i) {
      ins += '<input data-a="h" data-i="' + i + '" type="number" value="' + (g.h[i] > 0 ? g.h[i] : '') + '" placeholder="' + Math.round(h) + '" title="Row ' + (i + 1) + ' height, all columns — empty shares what is left" style="' + BOX + ';left:' + (X(W) + 12) + 'px;top:' + (Y(ys[i] + h / 2) - 13) + 'px">';
      ins += '<select data-a="rt" data-i="' + i + '" title="What this row is (all columns)" style="position:absolute;left:' + (X(W) + 82) + 'px;top:' + (Y(ys[i] + h / 2) - 13) + 'px;width:116px;max-width:116px;min-width:0;height:28px;margin:0;padding:0 6px;font-size:12px;box-sizing:border-box;border:1.5px solid #f5b301;border-radius:6px;background:#1b1e22;color:#fff">' +
        opts(TYPES, g.rt[i] || 'door') + '</select>';
    });
    // under every column: its shelf size (the bay's clear width) — typing it moves the partition beside it
    var inW = W - (nc + 1) * (fl.P || 18), cw = fl.cw && fl.cw.length === nc ? fl.cw : ws.map(function (w) { return inW * w / W; });
    cw.forEach(function (v, i) {
      var cx = X(xs[i] + ws[i] / 2), yy = Y(FK) + 18;
      ins += '<div style="position:absolute;left:' + (X(xs[i]) + 6) + 'px;width:' + Math.max(0, ws[i] * k - 12) + 'px;top:' + (yy + 12) + 'px;border-top:2px solid #e8251a"></div>';
      ins += '<input data-a="sw" data-i="' + i + '" type="number" value="" placeholder="' + Math.round(v) + '" ' + (nc === 1 ? 'disabled ' : '') +
        'title="' + (nc === 1 ? 'Shelf size = W − 2 × ply: change W' : 'Shelf size in this column — type it and the partition beside it moves') + '" style="' + BOX + ';width:58px;height:24px;padding:2px;left:' + (cx - 29) + 'px;top:' + yy + 'px;border-color:#e8251a;background:#1b1e22">';
    });
    ins += '<div style="position:absolute;left:' + (X(W) + 12) + 'px;top:' + (Y(FK) + 21) + 'px;font-size:12px;font-weight:700;color:#e8eaed;letter-spacing:.3px">SHELF SIZE</div>';
    // under every column: how many fronts are stacked in it (heights split equally)
    for (c = 0; c < nc; c++) {
      var nq = regions.filter(function (q) { return q.c === c; }).length, cx2 = X(xs[c] + ws[c] / 2);
      ins += '<input data-a="rq" data-i="' + c + '" type="number" min="1" max="6" value="' + nq + '" title="Fronts stacked in this column — their heights split equally (you can still type a height in each front)" style="' + BOX + ';width:58px;height:24px;padding:2px;left:' + (cx2 - 29) + 'px;top:' + (Y(FK) + 56) + 'px">';
    }
    ins += '<div style="position:absolute;left:' + (X(W) + 12) + 'px;top:' + (Y(FK) + 59) + 'px;font-size:12px;font-weight:700;color:#e8eaed;letter-spacing:.3px">ROW QTY</div>';
    // in every front: its own height (this column only) and its own type
    regions.forEach(function (rg) {
      var cx = X(rg.x + rg.w / 2), cy = Y(rg.y + rg.h / 2), pw = rg.w * k, ph = rg.h * k;
      if (pw < 70 || ph < 30) return;
      var two = ph >= 62, top = two ? cy - 18 : cy - 10;
      ins += '<input data-a="ch" data-k="' + rg.c + ':' + rg.r0 + '" type="number" value="' + (rg.own ? Math.round(rg.h) : '') + '" placeholder="' + Math.round(rg.h) + '" title="Height of this front, this column only — empty follows the rows" style="' + BOX + ';width:58px;height:24px;padding:2px;font-size:11.5px;left:' + (two ? cx - 29 : cx - 92) + 'px;top:' + top + 'px;' + (rg.own ? 'border-color:#7BE08A' : '') + '">';
      ins += '<select data-a="ct" data-k="' + rg.r0 + ':' + rg.c + '" title="This front only" style="position:absolute;left:' + (two ? cx - 52 : cx - 30) + 'px;top:' + (two ? cy + 10 : top) + 'px;width:104px;max-width:104px;min-width:0;height:24px;margin:0;padding:0 4px;font-size:11px;box-sizing:border-box;border:1px solid #5b6570;border-radius:5px;background:#1b1e22;color:#cfd6dd">' +
        opts(TYPES, g.ct[rg.r0 + ':' + rg.c] || '', 'As row') + '</select>';
    });

    el.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><b style="font-size:14px">Front layout</b>' +
      '<label>Fronts across <input data-a="nc" type="number" min="1" max="6" value="' + nc + '" style="width:52px;' + BOX.replace('position:absolute;', '') + '"></label>' +
      '<label>Rows <input data-a="nr" type="number" min="1" max="6" value="' + nr + '" style="width:52px;' + BOX.replace('position:absolute;', '') + '"></label>' +
      '<button data-a="eq" style="' + BT + '">Equal sizes</button><button data-a="um" style="' + BT + '">Unmerge all</button>' +
      (fl.on ? '<button data-a="reset" style="' + BT + '" title="Back to the item\'s own front">Reset</button>' : '') +
      '<span style="flex:1"></span><button data-a="close" style="' + BT + ';background:#2f7cf6;border-color:#2f7cf6;color:#fff">Show 3D →</button></div>' +
      '<div style="font-size:12px;color:#9aa3ad;margin:6px 0 4px">Empty boxes share what is left · boxes on the right set a row for all columns · the box inside a front sets its height in that column only (green = typed) · click a blue line to join two fronts, a red dashed line to split them · white lines are partitions' + (fl.gola ? ' · grey bands are gola channels (30 open)' : '') + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:4px;margin:2px 0 8px"><span style="font-size:12px;color:#9aa3ad;align-self:center">Presets:</span>' +
      PRESETS.map(function (p, i) { return '<button data-a="pre" data-i="' + i + '" style="' + BT + ';height:26px;font-size:11.5px">' + esc(p[0]) + '</button>'; }).join('') + '</div>' +
      '<div style="position:relative">' + svg + ins + '</div>' +
      (msg ? '<div style="color:#ff8b8b;font-size:12.5px;margin-top:6px">' + esc(msg) + '</div>' : '');

    ['pointerdown', 'mousedown', 'wheel', 'keyup', 'dblclick'].forEach(function (ev) { el['on' + ev] = function (e) { e.stopPropagation(); }; });
    el.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); };

    function send(G2) { var res = api.set({ grid: G2 }); if (res !== true && res) render(el, fl, api, res); }
    function nInt(v) { return Math.max(1, Math.min(6, Math.round(+v || 1))); }
    el.onclick = function (e) {
      var ln = e.target.closest && e.target.closest('line[data-k]');
      if (ln) {
        var p = ln.getAttribute('data-k').split(':'), G2 = clone(g), key = p[1] + ':' + p[2];
        if (G2.vm[key]) delete G2.vm[key]; else G2.vm[key] = true;
        Object.keys(G2.ch).forEach(function (kk) { if (kk.split(':')[0] === p[1]) delete G2.ch[kk]; }); delete G2.eq[p[1]];   // the column's fronts change: its own heights start again
        return send(G2);
      }
      var b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      var a = b.getAttribute('data-a'), i = +b.getAttribute('data-i'), G3 = clone(g);
      if (a === 'close') return api.close();
      if (a === 'reset') { if (confirm('Go back to the item\'s own front? Your front layout is removed.')) api.reset(); return; }
      if (a === 'pre') return send(clone(PRESETS[i][1]));
      if (a === 'eq') { G3.w = []; G3.h = []; G3.ch = {}; G3.eq = {}; }
      if (a === 'um') { G3.vm = {}; G3.ch = {}; G3.eq = {}; }
      send(G3);
    };
    el.onchange = function (e) {
      var t = e.target, a = t.getAttribute('data-a'), i = +t.getAttribute('data-i'), G4 = clone(g);
      if (a === 'nc') { G4.nc = nInt(t.value); G4.w = []; ['vm', 'ch', 'eq'].forEach(function (m) { Object.keys(G4[m]).forEach(function (kk) { if (+kk.split(':')[0] >= G4.nc) delete G4[m][kk]; }); }); Object.keys(G4.ct).forEach(function (kk) { if (+kk.split(':')[1] >= G4.nc) delete G4.ct[kk]; }); }
      if (a === 'nr') { var n2 = nInt(t.value); G4.nr = n2; G4.h = []; G4.vm = {}; G4.ch = {}; G4.eq = {}; G4.rt = G4.rt.slice(0, n2); while (G4.rt.length < n2) G4.rt.push(G4.rt[G4.rt.length - 1] || 'drawer'); Object.keys(G4.ct).forEach(function (kk) { if (+kk.split(':')[0] >= n2) delete G4.ct[kk]; }); }
      if (a === 'w') { G4.w[i] = Math.max(0, +t.value || 0); }
      if (a === 'sw') {                       // shelf size → this column's front width (the partitions are half in each column)
        var sv = +t.value || 0; if (!(sv > 0)) return render(el, fl, api);
        var inW2 = W - (nc + 1) * (fl.P || 18);         // shelves share W − all boards the way the fronts share W
        if (!(inW2 > 0)) return render(el, fl, api);
        G4.w[i] = Math.round(sv * W / inW2 * 10) / 10;
      }
      if (a === 'rq') {                       // fronts stacked in column i, equal heights
        var kq = nInt(t.value), nr0 = G4.nr, cc, rr;
        if (kq > nr0) {                       // more rows: the other columns keep their fronts (the new rows join their last one)
          for (cc = 0; cc < G4.nc; cc++) if (cc !== i && !G4.eq[cc]) {
            var hsOld = share(nr0, G4.h, FK), last = regsOf(G4, cc, hsOld, FK).pop();
            if (!G4.ch[cc + ':' + last.r0]) {  // keep every front's height as it is now
              colRegs(G4, cc, hsOld, FK, fl.gola).forEach(function (q) { G4.ch[cc + ':' + q.r0] = Math.round(q.h * 10) / 10; });
              delete G4.ch[cc + ':' + last.r0];
            }
          }
          for (cc = 0; cc < G4.nc; cc++) if (cc !== i) for (rr = nr0 - 1; rr < kq - 1; rr++) G4.vm[cc + ':' + rr] = true;
          while (G4.rt.length < kq) G4.rt.push(G4.rt[G4.rt.length - 1] || 'door');
          G4.nr = kq; G4.h = [];
        }
        var nrN = G4.nr, base = Math.floor(nrN / kq), extraR = nrN % kq, r0q = 0;
        if (kq > 1) G4.eq[i] = 1; else delete G4.eq[i];      // equal, also after H or gola changes
        Object.keys(G4.vm).forEach(function (kk) { if (+kk.split(':')[0] === i) delete G4.vm[kk]; });
        Object.keys(G4.ch).forEach(function (kk) { if (+kk.split(':')[0] === i) delete G4.ch[kk]; });
        for (var q2 = 0; q2 < kq; q2++) {
          var span = base + (q2 < extraR ? 1 : 0);
          for (rr = r0q; rr < r0q + span - 1; rr++) G4.vm[i + ':' + rr] = true;
          r0q += span;
        }
      }
      if (a === 'h') { G4.h[i] = Math.max(0, +t.value || 0); }
      if (a === 'rt') { G4.rt[i] = t.value; }
      if (a === 'ct') { var kk2 = t.getAttribute('data-k'); if (t.value) G4.ct[kk2] = t.value; else delete G4.ct[kk2]; }
      if (a === 'ch') {
        var kk3 = t.getAttribute('data-k'), v = Math.max(0, +t.value || 0), col = kk3.split(':')[0];
        if (v) {
          var nOwn = Object.keys(G4.ch).filter(function (kk) { return kk.split(':')[0] === col && kk !== kk3; }).length;
          var nRegs = 0; for (var rr = 0; rr < G4.nr; rr++) { nRegs++; while (rr + 1 < G4.nr && G4.vm[col + ':' + rr]) rr++; }
          if (nOwn >= nRegs - 1) return render(el, fl, api, 'One front in a column has to stay empty — it takes what is left.');
          G4.ch[kk3] = v;
        } else delete G4.ch[kk3];
      }
      send(G4);
    };
  }

  window.ASM3DFront = { render: render };
})();
