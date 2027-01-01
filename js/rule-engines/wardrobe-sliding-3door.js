/* rule-engines/wardrobe-sliding-3door.js — 3 Door Sliding Wardrobe. Rule code: sl3.

   Three bays behind three sliding doors (doors 1 and 3 on the rear track,
   door 2 on the front one). Ported from the approved mock (Dec 2026).

   EVERY piece is a LEVEL (the wardrobe-common.js rules, kept self-contained
   here): it holds its own height, is clamped between its neighbours, and can
   be sent to any bay. A SPLIT VERTICAL divides part of a bay into a left and a
   right side; shelves can sit on either side, drawers need the full bay.

   The cutlist is the Master Sheet's. What the sheet cannot know — which bay
   each piece is in, each drawer's own height, where each split stands — this
   engine writes back into HIDDEN inputs (column E "3d" in the sheet), and the
   whole arrangement into the "Layout 3D" text input, so a reopened project
   comes back exactly as it was left. `syncs: true` tells the core to write
   those back after every change, even while the 3D tab is closed.

   Coordinates while solving: mm, x from the LEFT outer edge, y from the
   floor, z from the BACK. They are converted to the core's (x centre, +z to
   the viewer) in add(). */
(function () {
  'use strict';

  var VERSION = '1.0.0';
  var SPLIT_MIN = 200, SIDE_MIN = 150, OV = 25, WMAX = 2400;

  function cl(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function q(from, def, o) { var s = { from: from, def: def }; if (o) for (var k in o) s[k] = o[k]; return s; }

  /* ── inputs ──────────────────────────────────────────────────────── */
  var INPUTS = {
    qty:    q(['item_qty', 'qty'], 1),
    W:      q(['w', 'width'], 2400, { min: 600 }),
    H:      q(['h', 'ht', 'height'], 2400, { min: 600 }),
    D:      q(['d', 'depth'], 600, { min: 300 }),
    SK:     q(['skirting'], 100, { min: 0 }),
    ply:    q(['ply_thickness_lrtb_shelves', 'ply_thickness', 'ply'], 18, { min: 6 }),
    push:   q(['shelf_push'], 20, { min: 0 }),
    b1:     q(['bay_1_width'], 0, { min: 0 }),
    b2:     q(['bay_2_width'], 0, { min: 0 }),
    nSh:    q(['shelf_qty'], 3, { round: true, min: 0, max: 14 }),
    nHs:    q(['half_shelf_qty'], 4, { round: true, min: 0, max: 12 }),
    nBd:    q(['big_drawer_qty'], 3, { round: true, min: 0, max: 8 }),
    bdH:    q(['big_drawer_ht'], 200, { min: 100 }),
    sRows:  q(['small_drawer_row_qty'], 2, { round: true, min: 0, max: 6 }),
    sHt:    q(['small_drawer_ht'], 160, { min: 100 }),
    nSp:    q(['split_vertical_qty'], 1, { round: true, min: 0, max: 2 }),
    layout: q(['layout_3d'], '', { type: 'str' })
  };
  // Hidden inputs the 3D writes. raw = a count (no unit conversion on write-back).
  var HID = [];
  function hid(name, key, raw) { INPUTS[name] = q([key], 0, { raw: raw }); HID.push(name); }
  [1, 2, 3].forEach(function (b) {
    hid('fx' + b, 'bay_' + b + '_fix_shelf_qty', true);
    hid('rm' + b, 'bay_' + b + '_removable_shelf_qty', true);
    hid('dt' + b, 'bay_' + b + '_drawer_top_shelf_qty', true);
    hid('sr' + b, 'bay_' + b + '_small_drawer_row_qty', true);
  });
  for (var n = 1; n <= 8; n++) {
    hid('db' + n, 'drawer_' + n + '_bay_qty', true);
    hid('dh' + n, 'drawer_' + n + '_ht', false);
  }
  [1, 2].forEach(function (k) {
    hid('sb' + k, 'split_' + k + '_bay_qty', true);
    hid('sf' + k, 'split_' + k + '_from', false);
    hid('st' + k, 'split_' + k + '_to', false);
    hid('sl' + k, 'split_' + k + '_left_width', false);
    hid('sL' + k, 'split_' + k + '_left_half_shelf_qty', true);
    hid('sR' + k, 'split_' + k + '_right_half_shelf_qty', true);
  });

  function fresh() { return { y: {}, col: {}, side: {}, pin: {}, h: {}, zsig: {}, sp: [], loaded: false }; }

  /* ── the 3D layout text: everything needed to rebuild the arrangement ── */
  function save(S) {
    var y = {}, pins = [];
    Object.keys(S.y).forEach(function (k) { y[k] = r1(S.y[k]); });
    Object.keys(S.pin).forEach(function (k) { if (S.pin[k]) pins.push(k); });
    return JSON.stringify({ v: 1, y: y, c: S.col, s: S.side, p: pins, h: S.h,
      sp: S.sp.map(function (s) { return [s.bay, r1(s.vb), r1(s.vt), s.lw == null ? null : r1(s.lw)]; }) });
  }
  function load(S, txt) {
    try {
      var o = JSON.parse(txt);
      if (!o || o.v !== 1) return false;
      S.y = o.y || {}; S.col = o.c || {}; S.side = o.s || {}; S.h = o.h || {}; S.pin = {};
      (o.p || []).forEach(function (k) { S.pin[k] = 1; });
      S.sp = (o.sp || []).map(function (a) { return { bay: a[0], vb: a[1], vt: a[2], lw: a[3] }; });
      return true;
    } catch (e) { return false; }
  }
  // A new item: the arrangement the mock opened with.
  function defaults(S, p) {
    var IH = p.H - p.SK - 2 * p.ply;
    [['sh:0', 0, IH - 364], ['sh:1', 2, IH - 364], ['sh:2', 2, IH - 764]].forEach(function (a) {
      S.col[a[0]] = a[1]; S.side[a[0]] = null; S.y[a[0]] = a[2] + p.ply / 2; S.pin[a[0]] = 1;
    });
  }

  /* ── levels (same rules as wardrobe-common.js layoutLevels) ───────── */
  function isDrw(e) { return e.kind === 'drawer' || e.kind === 'sdrawer'; }
  function sideOK(k) { return k === 'shelf'; }

  function layout(S, lv, floor, ceil, sig) {
    var known = lv.filter(function (e) { return S.y[e.key] != null; });
    lv.forEach(function (e) {
      if (S.y[e.key] == null && e.kind === 'dshelf') {
        var top = floor;
        lv.forEach(function (d) { if (isDrw(d)) { var y = S.y[d.key] != null ? S.y[d.key] : d.def; top = Math.max(top, y + d.h / 2); } });
        e.def = top + e.h / 2;
      }
    });
    var fr = lv.filter(function (e) { return S.y[e.key] == null && !isDrw(e) && e.kind !== 'dshelf'; });
    if (known.length && fr.length) {
      var occ = known.map(function (e) { return { y: S.y[e.key], h: e.h }; }).sort(function (a, b) { return a.y - b.y; });
      fr.forEach(function (e) {
        var best = null;
        for (var k = 0; k <= occ.length; k++) {
          var lo = k ? occ[k - 1].y + occ[k - 1].h / 2 : floor, hi = k < occ.length ? occ[k].y - occ[k].h / 2 : ceil;
          if (hi - lo >= e.h && (!best || hi - lo > best.hi - best.lo)) best = { lo: lo, hi: hi, k: k };
        }
        if (!best) return;
        e.def = (best.lo + best.hi) / 2; occ.splice(best.k, 0, { y: e.def, h: e.h });
      });
    }
    lv.forEach(function (e) { e.y = S.y[e.key] != null ? S.y[e.key] : e.def; });
    lv.sort(function (a, b) { return a.y - b.y; });
    lv.forEach(function (e, k) { var min = k ? lv[k - 1].y + lv[k - 1].h / 2 + e.h / 2 : floor + e.h / 2; if (e.y < min) e.y = min; });
    for (var k2 = lv.length - 1; k2 >= 0; k2--) {
      var e2 = lv[k2], max = k2 === lv.length - 1 ? ceil - e2.h / 2 : lv[k2 + 1].y - lv[k2 + 1].h / 2 - e2.h / 2;
      if (e2.y > max) e2.y = max;
    }
    var need = 0; lv.forEach(function (e) { need += e.h; }); lv.over = Math.max(0, need - (ceil - floor));
    var ids = lv.map(function (e) { return e.key; }).sort().join(','), sg = Math.round(floor) + '/' + Math.round(ceil);
    if (S.zsig[sig + ids] !== sg) { S.zsig[sig + ids] = sg; spread(S, lv, floor, ceil); }
    lv.forEach(function (e, k) {
      e.y = cl(e.y, floor + e.h / 2, ceil - e.h / 2); S.y[e.key] = e.y;
      e.lo = k ? lv[k - 1].y + lv[k - 1].h / 2 + e.h / 2 : floor + e.h / 2;
      e.hi = k === lv.length - 1 ? ceil - e.h / 2 : lv[k + 1].y - lv[k + 1].h / 2 - e.h / 2;
      e.lo = cl(e.lo, floor + e.h / 2, ceil - e.h / 2); e.hi = cl(e.hi, floor + e.h / 2, ceil - e.h / 2);
      if (e.hi < e.lo) e.hi = e.lo;
    });
    return lv;
  }
  function spread(S, lv, floor, ceil) {
    function free(e) { return e && e.kind === 'shelf' && !S.pin[e.key]; }
    var i = 0;
    while (i < lv.length) {
      if (!free(lv[i])) { i++; continue; }
      var j = i; while (j + 1 < lv.length && free(lv[j + 1])) j++;
      var run = lv.slice(i, j + 1), tot = 0; run.forEach(function (e) { tot += e.h; });
      var lo = i === 0 ? floor : lv[i - 1].y + lv[i - 1].h / 2, hi = j === lv.length - 1 ? ceil : lv[j + 1].y - lv[j + 1].h / 2;
      var slack = hi - lo - tot;
      if (slack > 60) { var step = slack / (run.length + 1), y = lo; run.forEach(function (e) { y += step; e.y = y + e.h / 2; y += e.h; }); }
      i = j + 1;
    }
  }

  /* ── solve ───────────────────────────────────────────────────────── */
  function solve(p, S) {
    if (!S.loaded) { S.loaded = true; if (!(p.layout && load(S, p.layout))) defaults(S, p); }
    var warns = [], parts = [];
    var W = p.W;
    if (W > WMAX) { warns.push('Width is more than ' + WMAX + ' — this item works up to ' + WMAX + ' for now. Using ' + WMAX + '.'); W = WMAX; }
    var H = p.H, D = p.D, P = p.ply, SK = p.SK, SD = D - 130, IH = H - SK - 2 * P, y0 = SK + P, FZ = D - 100, BZ = 18, inner = W - 4 * P;
    var push = p.push;

    // bay widths (0 = equal; bay 3 takes what is left)
    var B = [inner / 3, inner / 3, inner / 3];
    if (p.b1 || p.b2) {
      var a = p.b1 || inner / 3, b = p.b2 || inner / 3;
      if (inner - a - b >= 300 && a >= 300 && b >= 300) B = [a, b, inner - a - b];
      else warns.push('Bay widths do not fit — each bay needs at least 300. Using equal bays.');
    }
    function bayX(b) { var x = P; for (var i = 0; i < b; i++) x += B[i] + P; return x; }

    // split verticals
    while (S.sp.length < p.nSp) {
      var used = S.sp.map(function (s) { return s.bay; });
      var nb = [1, 0, 2].filter(function (b) { return used.indexOf(b) < 0; })[0];
      S.sp.push({ bay: nb == null ? 1 : nb, vb: Math.max(0, IH - 950), vt: IH, lw: null });
    }
    S.sp.length = p.nSp;
    S.sp.forEach(function (s) {
      var free = B[s.bay] - P;
      s.lwNow = s.lw == null ? r1(free / 2) : r1(cl(s.lw, SIDE_MIN, free - SIDE_MIN));
      s.vt = cl(s.vt, SPLIT_MIN, IH); if (s.vt > IH - P - 10) s.vt = IH;
      s.vb = cl(s.vb, 0, s.vt - SPLIT_MIN); if (s.vb < P + 30) s.vb = 0;
      s.bad = false;
    });
    var sps = S.sp.slice().sort(function (a, b) { return a.vb - b.vb; });
    for (var i = 0; i < sps.length; i++) for (var j = 0; j < i; j++)
      if (sps[i].bay === sps[j].bay && !sps[j].bad && sps[i].vb < sps[j].vt + P) {
        sps[i].bad = true;
        warns.push('Two split verticals overlap in bay ' + (sps[i].bay + 1) + ' — one is hidden. Move it to another bay or height.');
      }
    function splitX(s) { return bayX(s.bay) + s.lwNow; }

    // the spaces of each bay: F = full width, S = beside a split
    var segs = [0, 1, 2].map(function (b) {
      var out = [], cur = 0;
      sps.filter(function (s) { return s.bay === b && !s.bad; }).forEach(function (s) {
        var bl = s.vb > 0 ? s.vb - P : 0;
        if (bl - cur > 1) out.push({ t: 'F', lo: cur, hi: bl });
        out.push({ t: 'S', lo: s.vb, hi: s.vt, sp: s });
        cur = s.vt < IH ? s.vt + P : IH;
      });
      if (IH - cur > 1) out.push({ t: 'F', lo: cur, hi: IH });
      out.forEach(function (s, i) { s.i = i; });
      return out;
    });

    // pieces
    var pcs = [];
    for (i = 0; i < p.nBd; i++) { var kb = 'bd:' + i; pcs.push({ key: kb, kind: 'drawer', h: S.h[kb] || p.bdH, name: 'Big drawer ' + (i + 1), defBay: i < 3 ? 0 : 2 }); }
    for (i = 0; i < p.sRows; i++) pcs.push({ key: 'sd:' + i, kind: 'sdrawer', h: p.sHt, name: 'Small drawers row ' + (i + 1), defBay: 2 });
    for (i = 0; i < p.nSh; i++) pcs.push({ key: 'sh:' + i, kind: 'shelf', h: P, name: 'Shelf ' + (i + 1), defBay: [0, 2, 0, 2, 1][i % 5] });
    var spBay = sps.filter(function (s) { return !s.bad; })[0];
    for (i = 0; i < p.nHs; i++) pcs.push({ key: 'hs:' + i, kind: 'shelf', h: P, name: 'Half shelf ' + (i + 1),
      defBay: spBay ? spBay.bay : 1, defSide: spBay ? (i % 2 ? 'R' : 'L') : null });
    function dist(s, y) { return y < s.lo ? s.lo - y : y > s.hi ? y - s.hi : 0; }
    pcs.forEach(function (e) {
      var b = S.col[e.key] != null ? S.col[e.key] : e.defBay;
      var side = sideOK(e.kind) ? (S.side[e.key] !== undefined ? S.side[e.key] : (e.defSide || null)) : null;
      var cand = segs[b].filter(function (s) { return side ? s.t === 'S' : s.t === 'F'; });
      if (!cand.length && side) { side = null; cand = segs[b].filter(function (s) { return s.t === 'F'; }); }
      if (!cand.length) {
        side = 'L'; cand = segs[b].filter(function (s) { return s.t === 'S'; });
        if (!sideOK(e.kind)) warns.push('Bay ' + (b + 1) + ': ' + e.name.toLowerCase() + ' needs the full bay — the split vertical runs floor to top.');
      }
      var y = S.y[e.key], seg = cand[0];
      if (y != null) seg = cand.reduce(function (a, s) { return dist(s, y) < dist(a, y) ? s : a; }, cand[0]);
      else if (!isDrw(e)) seg = cand.reduce(function (a, s) { return (s.hi - s.lo) > (a.hi - a.lo) ? s : a; }, cand[0]);
      e.col = b; e.side = side; e.seg = seg; e.zk = b + ':' + seg.i + ':' + (side || 'F');
    });
    var dz = {};
    pcs.forEach(function (e) { if (isDrw(e) && !e.side) dz[e.zk] = e; });
    Object.keys(dz).forEach(function (zk) {
      var d = dz[zk]; pcs.push({ key: 'ds:' + zk, kind: 'dshelf', h: P, name: 'Shelf over drawers', col: d.col, side: null, seg: d.seg, zk: zk });
    });
    var live = {}; pcs.forEach(function (e) { live[e.key] = 1; });
    Object.keys(S.y).forEach(function (k) { if (!live[k]) { delete S.y[k]; delete S.pin[k]; } });

    // spaces → levels
    var order = { drawer: 0, sdrawer: 1, dshelf: 2, shelf: 3 }, Z = {}, L = {};
    segs.forEach(function (sg, b) {
      sg.forEach(function (seg) {
        (seg.t === 'S' ? ['L', 'R'] : [null]).forEach(function (side) {
          var zk = b + ':' + seg.i + ':' + (side || 'F'); Z[zk] = { zk: zk, b: b, side: side, seg: seg, lv: [] };
        });
      });
    });
    pcs.forEach(function (e) { Z[e.zk].lv.push(e); });
    var zones = Object.keys(Z).map(function (k) { return Z[k]; }).sort(function (a, b) { return a.b - b.b || a.seg.i - b.seg.i; });
    zones.forEach(function (z) {
      var lv = z.lv.sort(function (a, b) {
        return order[a.kind] - order[b.kind] || a.key.localeCompare(b.key, undefined, { numeric: true });
      });
      var acc = z.seg.lo; lv.forEach(function (e) { e.def = acc + e.h / 2; acc += e.h; });
      layout(S, lv, z.seg.lo, z.seg.hi, z.zk + ':');
      var sp = z.seg.sp;
      z.w = z.side === 'L' ? sp.lwNow : z.side === 'R' ? B[z.b] - P - sp.lwNow : B[z.b];
      z.x = z.side === 'R' ? splitX(sp) + P : bayX(z.b);
      var where = 'Bay ' + (z.b + 1) + (z.side ? (z.side === 'L' ? ' (left of split)' : ' (right of split)') : '');
      if (lv.over > 0) warns.push(where + ': pieces are ' + r1(lv.over) + ' mm taller than the space.');
      var first = true;
      lv.forEach(function (e) {
        e.z = z; L[e.key] = e;
        if (e.kind === 'shelf') {
          var nn = +e.key.split(':')[1] + 1;
          if (z.side) { e.fix = true; e.name = 'Half shelf ' + nn; }
          else { e.fix = first; first = false; e.name = 'Shelf ' + nn; }
        }
      });
    });

    /* hidden inputs: what the Master Sheet needs to cut this arrangement */
    var want = {};
    [0, 1, 2].forEach(function (b) {
      var fx = 0, rm = 0, dt = 0, sr = 0;
      zones.filter(function (z) { return z.b === b && !z.side; }).forEach(function (z) {
        z.lv.forEach(function (e) {
          if (e.kind === 'shelf') { if (e.fix) fx++; else rm++; }
          if (e.kind === 'dshelf') dt++;
          if (e.kind === 'sdrawer') sr++;
        });
      });
      want['fx' + (b + 1)] = fx; want['rm' + (b + 1)] = rm; want['dt' + (b + 1)] = dt; want['sr' + (b + 1)] = sr;
    });
    for (i = 0; i < 8; i++) {
      var de = L['bd:' + i];
      want['db' + (i + 1)] = de ? de.col + 1 : 0;
      want['dh' + (i + 1)] = de ? de.h : 0;
    }
    [0, 1].forEach(function (k) {
      var s = S.sp[k], ok = s && !s.bad;
      want['sb' + (k + 1)] = ok ? s.bay + 1 : 0;
      want['sf' + (k + 1)] = ok ? r1(s.vb) : 0;
      want['st' + (k + 1)] = ok ? r1(s.vt) : 0;
      want['sl' + (k + 1)] = ok ? s.lwNow : 0;
      var nl = 0, nr = 0;
      if (ok) zones.forEach(function (z) { if (z.seg.sp === s) z.lv.forEach(function () { if (z.side === 'L') nl++; else nr++; }); });
      want['sL' + (k + 1)] = nl; want['sR' + (k + 1)] = nr;
    });
    var lay = save(S), io = {};
    HID.forEach(function (k) { if (Math.abs((+p[k] || 0) - want[k]) > 0.05) io[k] = want[k]; });
    if (p.layout !== lay) io.layout = lay;

    /* parts — corner coordinates converted to the core's */
    function add(role, x, y, z, w, h, d, ex) {
      var pt = { role: role, w: w, h: h, d: d, x: x + w / 2 - W / 2, y: y + h / 2, z: z + d / 2 - D / 2 };
      if (ex) for (var k in ex) pt[k] = ex[k];
      parts.push(pt);
    }
    add('side', 0, 0, 0, P, H, D, { tag: 'LEFT SIDE' }); add('side', W - P, 0, 0, P, H, D, { tag: 'RIGHT SIDE' });
    add('carcass', P, H - P, 0, W - 2 * P, P, D, { tag: 'TOP' }); add('carcass', P, SK, 0, W - 2 * P, P, D, { tag: 'BOTTOM' });
    add('back', P, y0, 8, W - 2 * P, IH, 8, { tag: 'BACK (3 parts)' });
    if (SK > 0) add('skirting', P, 0, FZ - 40, W - 2 * P, SK, P, { tag: 'SKIRTING' });
    [0, 1].forEach(function (b) { add('vertical', bayX(b) + B[b], y0, 0, P, IH, D - 100, { tag: 'VERTICAL PARTITION' }); });
    var DW = (W - 36 + 2 * OV) / 3, DH = H - SK - 2 * P - 43;
    var dX = [P, (W - DW) / 2, W - P - DW], dZ = [D - 62, D - 34, D - 62];
    var op = { '0': [dX[1], dX[1], dX[2]], '1': [dX[0], dX[0], dX[2]], '2': [dX[0], dX[1], dX[1]] }[String(p.door)] || dX;
    for (i = 0; i < 3; i++) add('door', op[i], y0 + 20, dZ[i], DW, DH, 25, { tag: '25MM DOOR ' + (i + 1) });
    var slide = cl(+p.draw || 0, 0, 100) / 100 * (SD - 60) * 0.75;

    zones.forEach(function (z) {
      var x = z.x, Bb = B[z.b], BW = Bb - 4 * P - 27, fw = (Bb - 4 * P) / 2 - 2;
      z.lv.forEach(function (e) {
        var yb = y0 + e.y - e.h / 2;
        var mv = { move: 'lv', key: e.key, lo: y0 + e.lo, hi: y0 + e.hi, tag: e.name };
        function ex(o) { var r = {}, k; for (k in mv) r[k] = mv[k]; for (k in o) r[k] = o[k]; return r; }
        if (e.kind === 'drawer') {
          add('drawer', x, yb, BZ, 2 * P, e.h, SD, ex({ tag: e.name + ' · packing' }));
          add('drawer', x + Bb - 2 * P, yb, BZ, 2 * P, e.h, SD, ex({ tag: e.name + ' · packing' }));
          add('bigdrawer', x + 2 * P + 2, yb + 1, FZ - 18 + slide, Bb - 4 * P - 4, e.h - 2, 18, ex({ tag: e.name + ' · facia ' + Math.round(e.h) + ' ht' }));
          add('drawerbox', x + 2 * P + 13.5, yb + 26, FZ - 18 - (SD - 60) + slide, BW, e.h - 52, SD - 60, ex({ tag: e.name + ' · box' }));
        }
        if (e.kind === 'sdrawer') {
          add('drawer', x, yb, BZ, 2 * P, e.h, SD, ex({})); add('drawer', x + Bb - 2 * P, yb, BZ, 2 * P, e.h, SD, ex({}));
          add('drawer', x + (Bb - P) / 2, yb, BZ, P, e.h, SD - 50, ex({ tag: e.name + ' · centre patti' }));
          add('bigdrawer', x + 2 * P + 1, yb + 1, FZ - 18 + slide, fw, e.h - 2, 18, ex({ tag: e.name + ' · facia' }));
          add('bigdrawer', x + (Bb + P) / 2 + 1, yb + 1, FZ - 18 + slide, fw, e.h - 2, 18, ex({ tag: e.name + ' · facia' }));
        }
        if (e.kind === 'dshelf') add('shelf', x, yb, BZ, Bb, P, SD, ex({ tag: 'Shelf over drawers' }));
        if (e.kind === 'shelf') {
          var nm = z.side ? 'Half shelf' : (e.fix ? 'Fix shelf' : 'Removable shelf');
          add(z.side ? 'halfshelf' : 'shelf', x, yb, BZ, z.w, P, e.fix ? SD : SD - push, ex({ tag: nm + ' (' + e.name.toLowerCase() + ')' }));
        }
      });
    });
    sps.filter(function (s) { return !s.bad; }).forEach(function (s) {
      var k = S.sp.indexOf(s), x = bayX(s.bay), rw = r1(B[s.bay] - P - s.lwNow);
      var note = 'left ' + s.lwNow + ' | right ' + rw + (s.lw == null ? ' (centre)' : '');
      var base = { move: 'sp', lo: 0, hi: H, note: note };
      function ex(part, tag) { return { move: 'sp', key: 'sp:' + k + ':' + part, lo: 0, hi: H, note: note, tag: tag }; }
      add('vertical', splitX(s), y0 + s.vb, BZ, P, s.vt - s.vb, SD, ex('body', 'Split vertical ' + (k + 1)));
      if (s.vt < IH) add('shelf', x, y0 + s.vt, BZ, B[s.bay], P, SD, ex('top', 'Split ' + (k + 1) + ' · top fix shelf'));
      if (s.vb > 0) add('shelf', x, y0 + s.vb - P, BZ, B[s.bay], P, SD, ex('bot', 'Split ' + (k + 1) + ' · bottom fix shelf'));
      void base;
    });

    S._R = { W: W, H: H, D: D, P: P, B: B, SD: SD, IH: IH, y0: y0, segs: segs, Z: Z, L: L, bayX: bayX, splitX: splitX };
    return {
      parts: parts,
      notes: warns.map(function (w) { return ['warn', w]; }),
      hud: 'Bays ' + B.map(function (v) { return r1(v); }).join(' / ') + ' mm',
      inputsOut: Object.keys(io).length ? io : null
    };
  }

  /* ── interaction ─────────────────────────────────────────────────── */
  function bayAt(R, x) { for (var b = 0; b < 3; b++) if (x < R.bayX(b) + R.B[b] + R.P / 2) return b; return 2; }
  function zoneAt(R, x, y, kind) {
    var b = bayAt(R, x), sg = R.segs[b];
    function near(list) {
      return list.reduce(function (a, s) { return Math.abs((s.lo + s.hi) / 2 - y) < Math.abs((a.lo + a.hi) / 2 - y) ? s : a; }, list[0]);
    }
    var seg = sg.filter(function (s) { return y >= s.lo && y <= s.hi; })[0] || near(sg);
    if (seg.t === 'S' && !sideOK(kind)) {
      var f = sg.filter(function (s) { return s.t === 'F'; });
      if (!f.length) return null;
      seg = near(f);
    }
    var side = seg.t === 'S' ? (x < R.splitX(seg.sp) + R.P / 2 ? 'L' : 'R') : null;
    return { b: b, seg: seg, side: side, zk: b + ':' + seg.i + ':' + (side || 'F') };
  }
  function spOf(key) { var a = String(key).split(':'); return { i: +a[1], part: a[2] }; }

  // Core drag: y (and x, from the plane under the pointer) in the core's frame.
  function drag(S, d, y, x) {
    var R = S._R; if (!R) return false;
    var xi = (x == null) ? null : x + R.W / 2, yi = y - R.y0;
    if (d.move === 'sp') {
      var o = spOf(d.key), s = S.sp[o.i]; if (!s) return false;
      if (!d._s0) d._s0 = { vb: s.vb, vt: s.vt, lw: s.lwNow, y: yi, x: xi };
      if (o.part === 'body') {
        var len = d._s0.vt - d._s0.vb, nb = cl(d._s0.vb + yi - d._s0.y, 0, R.IH - len);
        if (nb < 40) nb = 0; if (nb + len > R.IH - 30) nb = R.IH - len;
        s.vb = nb; s.vt = nb + len;
        if (xi != null && d._s0.x != null) {
          var b = bayAt(R, xi);
          if (b !== s.bay) { if (!S.sp.some(function (t, j) { return j !== o.i && t.bay === b; })) { s.bay = b; s.lw = null; d._s0.lw = (R.B[b] - R.P) / 2; d._s0.x = xi; } }
          else { var fr = R.B[b] - R.P, lw = cl(d._s0.lw + xi - d._s0.x, SIDE_MIN, fr - SIDE_MIN); s.lw = Math.abs(lw - fr / 2) < 20 ? null : lw; }
        }
      } else if (o.part === 'top') { var v = cl(yi, s.vb + SPLIT_MIN, R.IH); if (v > R.IH - R.P - 20) v = R.IH; s.vt = v; }
      else { var w = cl(yi, 0, s.vt - SPLIT_MIN); if (w < R.P + 30) w = 0; s.vb = w; }
      return true;
    }
    if (d.move !== 'lv') return false;
    var e = R.L[d.key]; if (!e) return false;
    var t = (xi != null && e.kind !== 'dshelf') ? zoneAt(R, xi, yi, e.kind) : null;
    if (t && t.zk !== e.zk) { S.col[d.key] = t.b; S.side[d.key] = t.side; S.y[d.key] = cl(yi, t.seg.lo + e.h / 2, t.seg.hi - e.h / 2); }
    else S.y[d.key] = cl(yi, e.lo, e.hi);
    S.pin[d.key] = 1;
    return true;
  }

  function targets(S, u) {
    var R = S._R, out = []; if (!R) return out;
    if (u.move === 'sp') {
      var o = spOf(u.key), s = S.sp[o.i]; if (!s) return out;
      [0, 1, 2].forEach(function (b) {
        out.push({ id: 'sp:bay:' + b, label: 'Bay ' + (b + 1), current: b === s.bay,
          disabled: S.sp.some(function (t, j) { return j !== o.i && t.bay === b; }) });
      });
      out.push({ id: 'sp:centre', label: 'Centre it in the bay', current: s.lw == null });
      out.push({ id: 'sp:full', label: 'Full height (floor to top)' });
      out.push({ id: 'sp:upper', label: 'Upper part — 950 mm under the top' });
      out.push({ id: 'sp:lower', label: 'Lower part — floor up to 1400 mm' });
      return out;
    }
    var e = R.L[u.key]; if (!e) return out;
    [0, 1, 2].forEach(function (b) {
      R.segs[b].forEach(function (seg) {
        var sides = seg.t === 'S' ? (sideOK(e.kind) ? ['L', 'R'] : []) : [null];
        sides.forEach(function (side) {
          var zk = b + ':' + seg.i + ':' + (side || 'F');
          if (e.kind === 'dshelf' && zk !== e.zk) return;
          var z = R.Z[zk], rest = z ? z.lv.filter(function (x) { return x.key !== u.key; }) : [];
          var used = e.h; rest.forEach(function (x) { used += x.h; });
          var full = used > seg.hi - seg.lo + 0.5, me = zk === e.zk ? z.lv.indexOf(e) : -1;
          var segLab = seg.t === 'S' ? (side === 'L' ? ' · left of split' : ' · right of split')
                     : (R.segs[b].length > 1 ? (seg.lo < 1 ? ' · below split' : ' · above split') : '');
          function nm(x) { return x.name.toLowerCase(); }
          for (var k = 0; k <= rest.length; k++) {
            var below = rest[k - 1], above = rest[k];
            var lab = !below ? (above ? 'at the bottom, under ' + nm(above) : 'at the bottom')
                    : !above ? 'at the top, over ' + nm(below) : 'between ' + nm(below) + ' and ' + nm(above);
            out.push({ id: 'lv:' + b + ':' + seg.i + ':' + (side || 'F') + ':' + k,
              label: 'Bay ' + (b + 1) + segLab + ' · ' + lab + (full ? ' — no room' : ''),
              current: k === me, disabled: full });
          }
        });
      });
    });
    return out;
  }

  function moveTo(S, u, id) {
    var R = S._R; if (!R) return false;
    var a = String(id || '').split(':');
    if (a[0] === 'sp') {
      var s = S.sp[spOf(u.key).i]; if (!s) return false;
      if (a[1] === 'bay') { var b = +a[2]; if (s.bay === b) return false; s.bay = b; s.lw = null; return true; }
      if (a[1] === 'centre') { if (s.lw == null) return false; s.lw = null; return true; }
      if (a[1] === 'full') { s.vb = 0; s.vt = R.IH; return true; }
      if (a[1] === 'upper') { s.vt = R.IH; s.vb = R.IH - 950; return true; }
      if (a[1] === 'lower') { s.vb = 0; s.vt = Math.min(1400, R.IH); return true; }
      return false;
    }
    if (a[0] !== 'lv') return false;
    var e = R.L[u.key]; if (!e) return false;
    var bb = +a[1], seg = R.segs[bb][+a[2]], side = a[3] === 'F' ? null : a[3], k = +a[4];
    if (!seg) return false;
    var zk = bb + ':' + seg.i + ':' + a[3], z = R.Z[zk];
    var rest = z ? z.lv.filter(function (x) { return x.key !== u.key; }) : [], below = rest[k - 1];
    S.col[u.key] = bb; S.side[u.key] = side;
    S.y[u.key] = below ? below.y + below.h / 2 + e.h / 2 : seg.lo + e.h / 2;
    S.pin[u.key] = 1;
    return true;
  }

  // Typed values in the move box: a drawer's own height, a split's left width.
  function fields(S, u) {
    var R = S._R; if (!R || !u) return [];
    if (u.move === 'sp') {
      var s = S.sp[spOf(u.key).i]; if (!s) return [];
      return [{ id: 'lw', label: 'Left width', value: s.lwNow, mm: true }];
    }
    var e = R.L[u.key];
    if (e && isDrw(e) && e.kind === 'drawer') return [{ id: 'h', label: 'Height', value: e.h, mm: true }];
    return [];
  }
  function setField(S, u, id, v) {
    if (id === 'h') { if (!(v >= 100)) return 'A drawer needs at least 100 mm.'; S.h[u.key] = v; return true; }
    if (id === 'lw') { var s = S.sp[spOf(u.key).i]; if (!s) return false; s.lw = v > 0 ? v : null; return true; }
    return false;
  }

  window.ASM3D.register('sl3', {
    label: '3 Door Sliding Wardrobe',
    category: 'wardrobes',
    version: VERSION,
    inputs: INPUTS,
    syncs: true,
    controls: [
      { id: 'door', type: 'select', val: 'closed', label: 'Doors',
        options: [['closed', 'Closed'], ['0', 'Open bay 1'], ['1', 'Open bay 2'], ['2', 'Open bay 3']] },
      { id: 'draw', type: 'range', min: 0, max: 100, val: 0, label: 'Drawers out' },
      { id: 'op', type: 'range', min: 5, max: 100, val: 34, label: 'Door opacity' }
    ],
    newState: fresh,
    solve: solve,
    targets: targets, moveTo: moveTo, drag: drag,
    fields: fields, setField: setField
  });
})();
