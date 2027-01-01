/* asm-drill.js — the holes of every panel, worked out from the real 3D parts (26 Dec 2026).

   One engine for everything that shows or exports drilling: the Drilling tab of Match my Size, the
   Drilling button on the 3D, the drilling PDF, the CNC files and the drill mark on the stickers.
   Plain data in, plain data out (no Three.js, no page), so it is tested in Node.

     ECLDrill.STD                      the drilling standards (DR_…) with the catalogue values
     ECLDrill.solve(m, val)            m = { parts, rule, std3d, W, H, D, P, rows }, val(name) → the factory's value
                                       → { boards, notes }   every board with its holes (world + panel sizes)
     ECLDrill.panels(m, rows, val)     → one entry per cut-list row: { row, sets: [{ panel, pieces: [1, 3] }], why }
     ECLDrill.svg / dxf / cix / list   one panel → drawing / CNC router file / Biesse file / hole list

   How a joint is found: a board whose END touches another board's FACE. The end gets the cams and the
   edge holes, the face gets the bolt and dowel holes, both from the same line, so they always meet.

   A panel is always seen on the face that is drilled (face A), its FRONT edge at the bottom.
   u = from the left end, t = from the front edge. A left side and a right side are therefore true mirror
   images: never swap u to make them "look the same", the machine would drill the wrong hand. */
(function (root) {
  'use strict';
  function s(v, label) { return { v: v, label: label, group: 'Drilling', mms: 'Drilling' }; }
  /* The defaults are a real Biesse factory's files (Dec 2026). The API holds the same list (asm-new3d.js). */
  var STD = {
    DR_CAR: s(1, 'Carcass joints'), DR_SHF: s(1, 'Fixed shelf joints'), DR_PRT: s(1, 'Vertical partition joints'),
    DR_CAMD: s(15, 'Cam hole Ø'), DR_CAMX: s(5, 'Cam depth = half ply + this'), DR_CAM: s(34, 'Cam centre from panel end'),
    DR_EDG: s(8, 'Hole in the panel edge Ø'), DR_BLT: s(10, 'Bolt hole in the side Ø'), DR_BLTD: s(13, 'Bolt hole depth'),
    DR_DW: s(8, 'Dowel Ø'), DR_DWF: s(9, 'Depth in the side'), DR_DWE: s(34, 'Depth in the panel edge'), DR_STEP: s(32, 'Dowel from minifix'),
    DR_FRONT: s(50, 'First minifix from the front'), DR_BACK: s(50, 'Last minifix from the back groove'), DR_THIRD: s(500, '3 minifix when depth is above'), DR_SHIFT: s(64, 'Partition: second side shifted by'),
    DR_GRV: s(1, 'Cut the back groove on the machine'), DR_GEND: s(10, 'Groove stops before the side ends'),
    DR_CUP: s(35, 'Hinge cup Ø'), DR_CUPD: s(13, 'Cup depth'), DR_CUPE: s(22.5, 'Cup centre from door edge'), DR_HEND: s(100, 'First / last hinge from door end'), DR_HSCR: s(0, 'Hinge screw holes'),
    DR_PLT: s(37, 'Hinge plate from the front'), DR_H2: s(900, '2 hinges up to'), DR_H3: s(1600, '3 hinges up to'), DR_H4: s(2100, '4 hinges up to'),
    DR_PIN: s(0, 'Shelf pin rows for removable shelves'), DR_PINF: s(37, 'Pin row from front / back'), DR_PIND: s(10, 'Pin hole depth'),
    DR_FMT: s(0, 'File for the machine')
  };
  function r1(v) { return Math.round(v * 10) / 10; }
  function near(a, b, t) { return Math.abs(a - b) <= (t || 1.6); }
  function up(x) { return String(x == null ? '' : x).toUpperCase().replace(/\s+/g, ' ').trim(); }

  /* ── hole places along a panel's depth, from its front edge ─────────────────── */
  function places(v, len, ref) {
    var F = v('DR_FRONT'), B = len - ref - v('DR_BACK'), st = v('DR_STEP');
    if (len < 150) { var h = (len - ref) / 2; return { m: [h], d: [h - st, h + st].filter(function (x) { return x > 12 && x < len - ref - 12; }) }; }
    if (B - F < 60) return { m: [F], d: F + st < len - ref - 12 ? [F + st] : [] };
    if (len > v('DR_THIRD') && B - F > 4 * st + 40) { var c = r1((F + B) / 2); return { m: [F, c, B], d: [F + st, c - st, c + st, B - st] }; }
    return { m: [F, B], d: B - F >= 2 * st + 24 ? [F + st, B - st] : [r1((F + B) / 2)] };
  }
  /* the second side of a board that is drilled from both sides on one line: moved inwards, clear of the first side's holes */
  function shifted(v, len, ref) {
    var a = places(v, len, ref), sh = v('DR_SHIFT'), st = v('DR_STEP'), own = a.m.concat(a.d), gap = Math.max(v('DR_BLT'), v('DR_DW')) + 4;
    function ok(x) { return x > 12 && x < len - 12 && own.every(function (y) { return Math.abs(x - y) >= gap; }); }
    var cg = v('DR_CAMD') + 6;
    function apart(o) { var L = o.m.concat(o.d); return L.every(function (x, i) { return L.every(function (y, k) { return k === i || Math.abs(x - y) >= (i < o.m.length && k < o.m.length ? cg : gap); }); }); }
    if (a.m.length === 3) { var F = a.m[0], c = a.m[1], B = a.m[2], o = { m: [F + sh, c + sh + st, B - sh], d: [F + sh + st, c + sh, B - sh - st] }; if (o.m.concat(o.d).every(ok) && apart(o)) return o; }
    if (a.m.length >= 2) {
      var F2 = a.m[0] + sh, B2 = a.m[a.m.length - 1] - sh, d2 = [F2 + st, B2 - st];
      if (B2 - F2 >= 2 * st + 16 && ok(F2) && ok(B2) && d2.every(ok) && apart({ m: [F2, B2], d: d2 })) return { m: [F2, B2], d: d2 };
      if (B2 - F2 >= cg && ok(F2) && ok(B2)) return { m: [F2, B2], d: [] };
    }
    var mid = a.m.length > 1 ? (a.m[0] + a.m[a.m.length - 1]) / 2 : a.m[0] + sh, tr = [0, 16, -16, 24, -24, 32, -32, 48, -48];
    for (var i = 0; i < tr.length; i++) if (ok(mid + tr[i])) return { m: [r1(mid + tr[i])], d: [] };
    return { m: [], d: [] };
  }
  function hingeRows(v, H) {
    var n = H <= v('DR_H2') ? 2 : H <= v('DR_H3') ? 3 : H <= v('DR_H4') ? 4 : 5, a = v('DR_HEND'), out = [];
    for (var i = 0; i < n; i++) out.push(Math.round(a + (H - 2 * a) * i / (n - 1)));
    return out;
  }

  /* ── which boards, where ──────────────────────────────────────────────────── */
  var VERT = { side: 1, partition: 1, vertical: 1 }, HOR = { carcass: 1, shelf: 1, halfshelf: 1 };
  function loose(p) { return p.role === 'halfshelf' || (p.role === 'shelf' && /removable/i.test(p.tag || '')); }
  function boardsOf(m) {
    var D = m.D, st = m.std3d || {}, CD = st.CD != null ? +st.CD : D - (m.slide ? 0 : 20), sd = (m.parts || []).filter(function (p) { return p.role === 'side' && p.w < 40; })[0], ZF = (sd ? sd.z - sd.d / 2 : -D / 2) + CD, L = [],
      bk = (m.parts || []).filter(function (p) { return p.role === 'back'; }), bz = bk.length ? Math.max.apply(null, bk.map(function (p) { return p.z + p.d / 2; })) : null;      // CD is counted from the shell's rear edge (an outer back stands behind it)
    (m.parts || []).forEach(function (p, i) {
      var isDoor = p.role === 'door', vt = VERT[p.role], hz = HOR[p.role];
      if (!(isDoor || vt || hz) || /^Locker/i.test(p.tag || '')) return;
      var pv = p.pivot || {}, x = p.x + (pv.x || 0), y = p.y + (pv.y || 0), z = p.z + (pv.z || 0);
      var b = { i: i, p: p, role: p.role, key: String(p.key == null ? '' : p.key), tag: String(p.tag || ''), door: isDoor, loose: loose(p),
        ax: isDoor ? 'z' : vt ? 'x' : 'y', x0: x - p.w / 2, x1: x + p.w / 2, y0: y - p.h / 2, y1: y + p.h / 2, z0: z - p.d / 2, z1: z + p.d / 2, holes: [], grooves: [], notes: [] };
      if (vt && p.w > 40 || hz && p.h > 60) return;                       // stands the other way (L corner arm, upright rail): not a straight board
      b.T = isDoor ? p.d : vt ? p.w : p.h;
      if (!isDoor && (p.role === 'side' || p.role === 'carcass')) {       // the 3D draws the shell as deep as the item; the cut list says how deep it is
        var rw = b.role && m.wOf ? m.wOf[i] : null, back = !sd || b.z0 <= sd.z - sd.d / 2 + 1;
        if (rw > 0 && Math.abs(rw - (b.z1 - b.z0)) < 60) { if (back) b.z1 = b.z0 + rw; else { b.z1 -= D / 2 - ZF; b.z0 = b.z1 - rw; } }
        else if (b.z1 > ZF + 0.5) { if (!back) b.z0 -= b.z1 - ZF; b.z1 = ZF; }
      }
      else if (!isDoor) {                                                 // a shelf the 3D draws a little back or forward (door line shelves): it can only stand between the back and the front edge
        if (bz != null && b.z0 < bz - 0.5) { b.z1 += bz - b.z0; b.z0 = bz; } else if (b.z1 > ZF + 0.5) { b.z0 -= b.z1 - ZF; b.z1 = ZF; }
      }
      L.push(b);
    });
    // top / bottom that covers the side: the side stops at it (the 3D draws them through each other)
    L.forEach(function (q) { if (q.role === 'side') L.forEach(function (c) {
      if (c.role !== 'carcass' || c.x0 > q.x0 + 1 || c.x1 < q.x1 - 1) return;
      if (c.y0 > (q.y0 + q.y1) / 2 && c.y0 < q.y1 - 0.5) q.y1 = c.y0; else if (c.y1 < (q.y0 + q.y1) / 2 && c.y1 > q.y0 + 0.5) q.y0 = c.y1;
    }); });
    L.ZF = ZF; L.CD = CD;
    return L;
  }

  function solve(m, val) {
    var v = function (n) { var x = +val(n); return isFinite(x) ? x : STD[n] ? STD[n].v : 0; }, notes = [], rule = String(m.rule || '');
    function note(t) { if (notes.indexOf(t) < 0) notes.push(t); }
    if (/^wdg:(klc|kcy|cablc)$/i.test(rule)) return { boards: [], notes: ['Corner and round units are not drilled yet.'], skip: true };
    m = Object.assign({ slide: /^wdg:(slwb|sl3)$/i.test(rule) }, m);
    var B = boardsOf(m), ZF = B.ZF, st = m.std3d || {}, V = B.filter(function (b) { return b.ax === 'x'; }), Hz = B.filter(function (b) { return b.ax === 'y'; });

    /* two boards in one place (a door line shelf and a shelf of the item): only one can be drilled */
    B.forEach(function (a, i) { if (a.door || a.loose) return; B.forEach(function (b, k) {
      if (k <= i || b.door || b.loose || b.ax !== a.ax || a.over || b.over) return;
      function lap(p, q) { return Math.min(a[q], b[q]) - Math.max(a[p], b[p]); }
      if (lap('x0', 'x1') > 1 && lap('y0', 'y1') > 1 && lap('z0', 'z1') > 60) { b.over = 1; note('Two boards stand in the same place (' + nameOf(b) + '). Move or remove one: only one is drilled.'); }
    }); });
    V = V.filter(function (b) { return !b.over; }); Hz = Hz.filter(function (b) { return !b.over; });

    /* back groove (a back in two pieces shares one) */
    function groove(b, f, z0, z1, d, a, c) {
      b.ref = { z0: z0, z1: z1 }; if (!(d > 0)) return;
      var o = b.grooves.filter(function (g) { return g.f === f && near(g.z0, z0); })[0];
      if (o) { if (a != null) { o.a = Math.min(o.a, a); o.c = Math.max(o.c, c); } } else b.grooves.push({ f: f, z0: z0, z1: z1, d: d, a: a, c: c });
    }
    var backs = (m.parts || []).filter(function (p) { return p.role === 'back'; });
    if (!+st.BK_SCREW) backs.forEach(function (p) {
      var x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, y0 = p.y - p.h / 2, y1 = p.y + p.h / 2, z0 = p.z - p.d / 2, z1 = p.z + p.d / 2;
      V.forEach(function (b) {
        if (b.role !== 'side' || b.z0 > z0 - 1 || b.y1 < y0 + 20 || b.y0 > y1 - 20) return;
        var f = near(b.x1, x0) ? 1 : near(b.x0, x1) ? -1 : 0; if (!f) return;
        groove(b, f, z0, z1, r1(Math.max(0, b.T - v('BK_WM'))));
      });
      Hz.forEach(function (b) {
        if (b.role !== 'carcass' || b.z0 > z0 - 1 || b.z1 < z1 + 1 || b.x1 < x0 + 20 || b.x0 > x1 - 20) return;
        var f = near(b.y0, y1) ? -1 : near(b.y1, y0) ? 1 : 0; if (!f) return;
        var gd = r1(Math.max(0, b.T - (v('BK_HM') || v('BK_WM'))));
        groove(b, f, z0, z1, gd, x0 - gd, x1 + gd);
      });
    });

    /* joints: the end of g on the face f of r */
    var J = [];
    function join(g, r, end, f, at) {                                     // end: -1 / 1 along g's length; at = the line on r
      var zf = Math.min(g.z1, r.z1), zb = Math.max(g.z0, r.z0); if (zf - zb < 60) return;
      var ref = g.ref && g.ref.z0 > zb ? g.ref.z1 - zb : 0;
      J.push({ g: g, r: r, end: end, f: f, at: at, zf: zf, len: zf - zb, ref: ref, ty: +v(g.ax === 'x' && g.role !== 'side' ? 'DR_PRT' : g.role === 'shelf' ? 'DR_SHF' : 'DR_CAR') });
    }
    Hz.forEach(function (g) { V.forEach(function (r) {
      var c = (g.y0 + g.y1) / 2; if (g.y0 < r.y0 - 1 || g.y1 > r.y1 + 1) return;
      var e = near(g.x0, r.x1) ? -1 : near(g.x1, r.x0) ? 1 : 0; if (!e) return;
      if (g.loose) (r.pins = r.pins || []).push({ g: g, f: -e }); else join(g, r, e, -e, c);
    }); });
    V.forEach(function (g) { Hz.forEach(function (r) {
      var c = (g.x0 + g.x1) / 2; if (r.loose || g.x0 < r.x0 - 1 || g.x1 > r.x1 + 1) return;
      var e = near(g.y0, r.y1) ? -1 : near(g.y1, r.y0) ? 1 : 0; if (e) join(g, r, e, -e, c);
    }); });
    // both sides of one board on one line: the second one moves
    J.forEach(function (j, i) { j.p = places(v, j.len, j.ref); J.forEach(function (k, n) {
      if (n < i && k.r === j.r && k.f !== j.f && Math.abs(k.at - j.at) < 16 && !k.sh && k.ty && j.ty) { j.sh = 1; j.p = shifted(v, j.len, j.ref); note('Two boards meet on both sides of the ' + nameOf(j.r) + ': the holes of the second one are moved ' + v('DR_SHIFT') + ' along the depth, so they never meet inside the ply.'); }
    }); });

    function hole(b, o) { b.holes.push(o); return o; }
    J.forEach(function (j) {
      var g = j.g, r = j.r, ty = j.ty, two = ty === 2 ? j.p.m.concat(j.p.d) : j.p.d, c = (g.ax === 'y' ? g.y0 + g.y1 : g.x0 + g.x1) / 2;
      if (!ty) return;
      function on(z, k, name, dia, dep) { var o = { k: k, name: name, dia: dia, dep: dep, f: j.f, z: z }; if (r.ax === 'x') { o.y = c; o.x = j.f > 0 ? r.x1 : r.x0; } else { o.x = c; o.y = j.f > 0 ? r.y1 : r.y0; } if (dep === 'through') o.thr = 1; hole(r, o); }
      function edge(z, k, name, dia, dep) { var o = { k: k, name: name, dia: dia, dep: dep, end: j.end, z: z }; if (g.ax === 'y') { o.y = c; o.x = j.end > 0 ? g.x1 : g.x0; } else { o.x = c; o.y = j.end > 0 ? g.y1 : g.y0; } hole(g, o); }
      if (ty === 1) j.p.m.forEach(function (t) {
        var z = j.zf - t, cm = v('DR_CAM'), o = { k: 'cam', name: 'Minifix cam', dia: v('DR_CAMD'), dep: r1(g.T / 2 + v('DR_CAMX')), z: z };
        if (g.ax === 'y') { o.x = (j.end > 0 ? g.x1 : g.x0) - j.end * cm; o.y = c; } else { o.y = (j.end > 0 ? g.y1 : g.y0) - j.end * cm; o.x = c; }
        hole(g, o); edge(z, 'bolt', 'Minifix, in the edge', v('DR_EDG'), cm); on(z, 'bolt', 'Minifix bolt', v('DR_BLT'), v('DR_BLTD'));
      });
      if (ty === 1 || ty === 2) two.forEach(function (t) { edge(j.zf - t, 'dowel', 'Dowel, in the edge', v('DR_DW'), v('DR_DWE')); on(j.zf - t, 'dowel', 'Dowel', v('DR_DW'), v('DR_DWF')); });
      if (ty === 3) j.p.m.forEach(function (t) { edge(j.zf - t, 'conf', 'Confirmat, in the edge', 5, 50); on(j.zf - t, 'conf', 'Confirmat, through', 7, 'through'); });
    });

    /* doors: cups, and their plates on the board beside them */
    var HY = /^wdg:(cabh\d|flf|cabrs|slwb|sl3)$/i.test(rule);
    B.forEach(function (d) {
      if (!d.door) return;
      var why = HY || !d.p.pivot || /flap|rolling|sliding|bi-fold/i.test(d.tag) ? 'no side hinges' : m.glass && m.glass[d.i] ? 'glass' : '';
      if (why) { d.none = why === 'glass' ? 'Glass / profile door: its hinges are not drilled.' : 'This door has no side hinges, so it has no cup holes.'; if (why === 'glass') note(d.none); return; }
      var left = d.p.x > 0, hx = left ? d.x0 : d.x1, H = d.y1 - d.y0, dir = left ? 1 : -1; d.hinge = left ? -1 : 1;
      hingeRows(v, H).forEach(function (h) {
        var y = d.y0 + h, M = V.filter(function (b) { return Math.abs((b.x0 + b.x1) / 2 - hx) < 32 && b.y0 < y - 20 && b.y1 > y + 20 && ZF - b.z1 < 45; }).sort(function (a, b) { return Math.abs((a.x0 + a.x1) / 2 - hx) - Math.abs((b.x0 + b.x1) / 2 - hx); })[0];
        if (!M) note('No board stands behind a hinge of ' + nameOf(d) + ' at ' + h + ': only the cup is drilled there.');
        else {
          var st2 = Hz.filter(function (b) { return !b.loose && b.y1 > M.y0 && b.y0 < M.y1 && b.x0 < M.x1 + 2 && b.x1 > M.x0 - 2; }).map(function (b) { return (b.y0 + b.y1) / 2; });
          var bad = function (q) { return st2.some(function (c) { return Math.abs(c - q) < 45; }); };
          if (bad(y)) {
            var c0 = st2.slice().sort(function (a, b) { return Math.abs(a - y) - Math.abs(b - y); })[0], tr = [c0 + (y < c0 ? -50 : 50), c0 + (y < c0 ? 50 : -50)].filter(function (q) { return !bad(q) && q > d.y0 + 60 && q < d.y1 - 60; });
            if (tr.length) { y = tr[0]; note('A hinge was too close to a fixed shelf, so it moved to stay 50 clear. The cup in the door moves with it.'); } else note('A hinge of ' + nameOf(d) + ' is close to a shelf: check it by hand.');
          }
          var zp = ZF - v('DR_PLT');
          if (M.z1 - zp < 8) note('The hinge plate of ' + nameOf(d) + ' does not fit on the ' + nameOf(M) + '.');
          else [-16, 16].forEach(function (q) { hole(M, { k: 'hinge', name: 'Hinge plate', dia: 5, dep: 12, f: dir, y: y + q, x: dir > 0 ? M.x1 : M.x0, z: zp }); });
          if ((m.parts || []).some(function (p) { return p.role === 'packing' && Math.abs(p.y - y) < p.h / 2 && near(dir > 0 ? p.x - p.w / 2 : p.x + p.w / 2, dir > 0 ? M.x1 : M.x0, 3); })) note('A hinge stands where the drawer packing is. Cut the packing there, or keep it behind the hinge.');
        }
        hole(d, { k: 'hinge', cup: 1, name: 'Hinge cup', dia: v('DR_CUP'), dep: v('DR_CUPD'), f: -1, x: hx + dir * v('DR_CUPE'), y: y, z: d.z0 });
        var q2 = +v('DR_HSCR'); if (q2) [-1, 1].forEach(function (s2) { hole(d, { k: 'hinge', name: 'Hinge screw', dia: 3, dep: 10, f: -1, x: hx + dir * (v('DR_CUPE') + (q2 === 1 ? 9.5 : 6)), y: y + s2 * (q2 === 1 ? 22.5 : 24), z: d.z0 }); });
      });
    });

    /* shelf pins: one 32 grid per space, so that a hole sits right under the shelf drawn in the 3D */
    if (+v('DR_PIN')) V.forEach(function (b) {
      var done = {};
      (b.pins || []).forEach(function (q) {
        var g = q.g, lo = b.y0, hi = b.y1, yc = (g.y0 + g.y1) / 2;
        J.forEach(function (j) { if (j.r === b && j.f === q.f) { if (j.at < yc) lo = Math.max(lo, j.at); else hi = Math.min(hi, j.at); } });
        var id = q.f + '|' + Math.round(lo); if (done[id]) return; done[id] = 1;
        var y0 = g.y0 - 2.5, y = y0 - Math.max(0, Math.floor((y0 - lo - 100) / 32)) * 32;
        for (; y <= Math.max(y0, hi - 100); y += 32) [g.z1 - v('DR_PINF'), g.z0 + v('DR_PINF')].forEach(function (z) {
          var o = { k: 'pin', name: 'Shelf pin', dia: 5, dep: v('DR_PIND'), f: q.f, y: y, x: q.f > 0 ? b.x1 : b.x0, z: z };
          if (!b.holes.some(function (h) { return h.f === o.f && Math.hypot(h.y - o.y, h.z - o.z) < (h.dia + o.dia) / 2 + 3; })) hole(b, o);
        });
      });
    });

    /* cams go on the face that is drilled anyway: one setting on the machine */
    B.forEach(function (b) {
      if (b.door) { b.A = -1; return; }
      var n = { '1': 0, '-1': 0 }; b.holes.forEach(function (h) { if (h.f) n[h.f]++; }); b.grooves.forEach(function (q) { n[q.f] += 50; });
      var mid = b.ax === 'y' ? (b.y0 + b.y1) / 2 : (b.x0 + b.x1) / 2, all = b.ax === 'y' ? V : Hz, def;
      if (b.role === 'side') def = mid < 0 ? 1 : -1; else if (b.role === 'carcass') def = mid > m.H / 2 ? -1 : 1; else def = -1; void all;
      b.A = n[1] === n[-1] ? def : n[1] > n[-1] ? 1 : -1;
      b.holes.forEach(function (h) { if (h.k === 'cam') { h.f = b.A; if (b.ax === 'y') h.y = b.A > 0 ? b.y1 : b.y0; else h.x = b.A > 0 ? b.x1 : b.x0; } });
    });

    /* holes that would meet inside the ply, from the two faces of one board */
    B.forEach(function (b) {
      if (b.door) return;
      var a = b.holes.filter(function (h) { return h.f === b.A; }), c = b.holes.filter(function (h) { return h.f === -b.A; }), gone = [];
      a.forEach(function (p) { c.forEach(function (q) {
        if (gone.indexOf(p) >= 0 || gone.indexOf(q) >= 0) return;
        var ds = b.ax === 'x' ? Math.hypot(p.y - q.y, p.z - q.z) : Math.hypot(p.x - q.x, p.z - q.z);
        if (ds >= (p.dia + q.dia) / 2 + 1 || (p.dep !== 'through' && q.dep !== 'through' && p.dep + q.dep <= b.T - 1)) return;
        if (p.name === q.name && p.dia === q.dia && ds < 0.7) { p.dep = 'through'; p.thr = 1; p.name += ', through'; gone.push(q); }      // two doors / two shelves on one partition: one hole for both
        else if (p.k === 'pin') gone.push(p); else if (q.k === 'pin') gone.push(q);
        else { b.clash = (b.clash || 0) + 1; note('Two holes meet inside the ' + nameOf(b) + ': check it by hand.'); }
      }); });
      if (gone.length) b.holes = b.holes.filter(function (h) { return gone.indexOf(h) < 0; });
    });
    B.forEach(function (b) { b.panel = flat(b, v, m.D); if (b.panel.notch.some(function (g) { return b.panel.holes.some(function (h) { return h.face && h.u > g.u0 - h.dia / 2 - 2 && h.u < g.u1 + h.dia / 2 + 2 && h.t < g.dp + h.dia / 2 + 2; }); })) { b.notchHit = 1; note('A hole of the ' + nameOf(b) + ' falls in its gola cut: check it by hand.'); } });
    return { boards: B, notes: notes };
  }
  function nameOf(b) { var t = String(b.tag || b.role); return b.role === 'shelf' ? 'fixed shelf' : b.role === 'vertical' ? 'split vertical' : t.replace(/\s*\(.*\)$/, '').toLowerCase(); }

  /* ── a board → a flat panel, seen on face A with the front edge at the bottom ── */
  function flat(b, v, D) {
    var o, P = { T: r1(b.T), holes: [], grooves: [], notch: [], role: b.role, tag: b.tag };
    if (b.door) {                                                         // seen from the inside, hinge edge at the bottom
      P.L = b.y1 - b.y0; P.W = b.x1 - b.x0; P.door = 1; var lf = b.hinge !== 1;
      o = function (h) { return { u: lf ? h.y - b.y0 : b.y1 - h.y, t: lf ? h.x - b.x0 : b.x1 - h.x }; };
      P.ends = lf ? ['bottom', 'top'] : ['top', 'bottom'];
    } else if (b.ax === 'x') {
      P.L = b.y1 - b.y0; P.W = b.z1 - b.z0; var fl = b.A < 0;             // face to the left: the floor is at the left of the drawing
      o = function (h) { return { u: fl ? h.y - b.y0 : b.y1 - h.y, t: b.z1 - h.z }; }; P.ends = fl ? ['bottom', 'top'] : ['top', 'bottom']; P.lo = fl;
    } else {
      P.L = b.x1 - b.x0; P.W = b.z1 - b.z0; var ff = b.A > 0;
      o = function (h) { return { u: ff ? h.x - b.x0 : b.x1 - h.x, t: b.z1 - h.z }; }; P.ends = ff ? ['left', 'right'] : ['right', 'left']; P.lo = ff;
    }
    b.holes.forEach(function (h) {
      var q = o(h), e = { k: h.k, name: h.name, dia: h.dia, dep: h.dep, u: r1(q.u), t: r1(q.t) };
      if (h.cup) e.cup = 1; if (h.thr) e.thr = 1;
      if (h.end) e.edge = (h.end < 0) === (P.lo !== false) ? 'L' : 'R'; else e.face = b.door || h.f === b.A ? 'A' : 'B';
      P.holes.push(e); h.e = e;
    });
    if (+v('DR_GRV')) b.grooves.forEach(function (g) {
      var st = b.role === 'side' ? Math.min(v('DR_GEND'), P.L / 4) : 0, e0 = st, e1 = P.L - st;
      if (g.a != null && (g.a > b.x0 + 1 || g.c < b.x1 - 1)) { var ga = Math.max(b.x0, g.a), gc = Math.min(b.x1, g.c); e0 = P.lo ? ga - b.x0 : b.x1 - gc; e1 = P.lo ? gc - b.x0 : b.x1 - ga; }      // a top over the sides: the groove must not run out at its ends
      P.grooves.push({ face: g.f === b.A ? 'A' : 'B', u0: r1(e0), u1: r1(e1), t0: r1(b.z1 - g.z1), t1: r1(b.z1 - g.z0), w: r1(g.z1 - g.z0), d: g.d });
    });
    (b.p.cuts || []).forEach(function (c) { var a = c.lo, z = c.hi; P.notch.push({ u0: r1(P.lo ? a : P.L - z), u1: r1(P.lo ? z : P.L - a), dp: r1(c.dp + Math.max(0, D / 2 - (b.p.z + b.p.d / 2))) }); });
    P.holes.sort(function (a, c) { return (a.face || 'Z').localeCompare(c.face || 'Z') || a.u - c.u || a.t - c.t; });
    P.L = r1(P.L); P.W = r1(P.W);
    return P;
  }
  /* the panel in the exact sizes of the cut list: what is measured from the far end stays at the far end */
  function fit(P, L, W) {
    var dl = L - P.L, dw = W - P.W; if (!dl && !dw) return P;
    var Q = JSON.parse(JSON.stringify(P)); Q.L = L; Q.W = W;
    function U(u) { return r1(u > P.L / 2 ? u + dl : u); }
    Q.holes.forEach(function (h) { h.u = U(h.u); }); Q.grooves.forEach(function (g) { g.u0 = U(g.u0); g.u1 = U(g.u1); }); Q.notch.forEach(function (g) { g.u0 = U(g.u0); g.u1 = U(g.u1); });
    return Q;
  }

  /* ── cut list → panels ────────────────────────────────────────────────────── */
  var WANT = /^(TOP|BOTTOM|LEFT SIDE|RIGHT SIDE|FRONT STRIP|BACK STRIP|OVEN SHELF|FIX SHELF|HALF SHELF|REMOVABLE SHELF|VERTICAL PARTITION|SPLIT VERTICAL|SMALL PARTITION|DOORS?( \d+)?)$/;
  function finder() { return root.ECLLocate && root.ECLLocate.find; }
  function rowOf(o) { return { c: o.component || '', s: o.subItem || '', w: +o.w, h: +o.h, q: +o.qty, m: o.material || o.color || '', k: o.keys || [] }; }
  function panels(m, outputs, val) {
    var F = finder(), rows = (outputs || []).map(rowOf), hit = rows.map(function (r) {
      if (!F || !WANT.test(up(r.c)) || !(r.w > 0 && r.h > 0 && r.q > 0)) return [];
      var a = []; for (var n = 1; n <= Math.min(r.q, 60); n++) { var f = F(m.parts, r, n); a.push(f.idx.length ? f.idx[0] : -1); } return a;
    });
    var wOf = {}, glass = {};
    rows.forEach(function (r, i) { hit[i].forEach(function (x) {
      var p = m.parts[x]; if (!p) return;
      if (p.role === 'side' || p.role === 'carcass') wOf[x] = Math.abs(p.d - r.w) <= Math.abs(p.d - r.h) || p.role === 'side' && r.w < r.h ? r.w : r.h;
      if (p.role === 'carcass') { var len = p.w; wOf[x] = near(len, r.h, 4) ? r.w : near(len, r.w, 4) ? r.h : wOf[x]; }
      if (p.role === 'door' && /glass|profile/i.test(r.m)) glass[x] = 1;
    }); });
    var S = solve(Object.assign({}, m, { wOf: wOf, glass: glass }), val), by = {};
    S.boards.forEach(function (b) { by[b.i] = b; });
    var out = rows.map(function (r, i) {
      var o = { row: i, name: r.c, w: r.w, h: r.h, qty: r.q, mat: r.m, sets: [], why: '' };
      if (S.skip || !hit[i].length) return o;
      hit[i].forEach(function (x, n) {
        var b = by[x]; if (!b) { o.why = 'not found in the 3D'; return; }
        if (b.none) { o.why = b.none; return; }
        if (b.over) { o.why = 'stands in the same place as another board'; o.over = 1; return; }
        var P = b.panel, tl = /shelf/.test(b.role) ? 4 : 1.6, L = near(P.L, r.h, tl) && near(P.W, r.w, 1.6) ? r.h : near(P.L, r.w, tl) && near(P.W, r.h, 1.6) ? r.w : 0;
        if (!L) { o.why = 'the cut size (' + r1(r.w) + ' × ' + r1(r.h) + ') is not the size in the 3D (' + P.W + ' × ' + P.L + '), so it is not drilled'; o.bad = 1; return; }
        if (!P.holes.length && !P.grooves.length) return;
        var Q = fit(P, L, L === r.h ? r.w : r.h); if (b.clash) Q.clash = b.clash;
        var sig = JSON.stringify([Q.L, Q.W, Q.holes, Q.grooves, Q.notch]), e = o.sets.filter(function (q) { return q.sig === sig; })[0];
        if (e) e.pieces.push(n + 1); else o.sets.push({ sig: sig, panel: Q, pieces: [n + 1] });
      });
      if (r.q > 60 && o.sets.length === 1) for (var n2 = 61; n2 <= r.q; n2++) o.sets[0].pieces.push(n2);
      return o;
    });
    out.notes = S.notes; out.skip = !!S.skip; out.solved = S;
    return out;
  }

  /* ── one panel as seen from face A or B ───────────────────────────────────── */
  function face(P, f) {
    var b = f === 'B', U = function (u) { return r1(b ? P.L - u : u); };
    return { L: P.L, W: P.W, T: P.T, door: P.door, ends: b ? P.ends.slice().reverse() : P.ends,
      holes: P.holes.filter(function (h) { return h.face === f; }).map(function (h) { return Object.assign({}, h, { u: U(h.u) }); }),
      edges: P.holes.filter(function (h) { return h.edge; }).map(function (h) { return Object.assign({}, h, { u: b ? P.L - h.u : h.u, edge: b ? (h.edge === 'L' ? 'R' : 'L') : h.edge }); }),
      grooves: P.grooves.filter(function (g) { return g.face === f; }).map(function (g) { return Object.assign({}, g, b ? { u0: U(g.u1), u1: U(g.u0) } : {}); }),
      notch: P.notch.map(function (g) { return Object.assign({}, g, b ? { u0: U(g.u1), u1: U(g.u0) } : {}); }) };
  }
  function hasB(P) { return P.holes.some(function (h) { return h.face === 'B'; }) || P.grooves.some(function (g) { return g.face === 'B'; }); }
  function list(P) {                                                      // the same holes counted together
    var G = []; P.holes.forEach(function (h) { var f = h.edge ? 'edge' : 'face ' + h.face, g = G.filter(function (y) { return y.name === h.name && y.dia === h.dia && y.dep === h.dep && y.where === f; })[0]; if (g) g.n++; else G.push({ name: h.name, dia: h.dia, dep: h.dep, where: f, k: h.k, n: 1 }); });
    return G;
  }

  /* ── DXF (R12, opens everywhere): mm, real circles, Ø and depth in the layer name ── */
  function num(x) { return String(Math.round(x * 1000) / 1000); }
  function lay(x) { return String(x).replace('.', '_'); }
  function dxf(P, f, title) {
    var A = face(P, f || 'A'), E = [], LY = {}, COL = { cam: 1, bolt: 1, dowel: 3, conf: 6, hinge: 5, pin: 30 };
    function use(n, c) { LY[n] = c; return n; }
    function poly(l, pts) { E.push('0', 'POLYLINE', '8', l, '66', '1', '70', '1', '10', '0', '20', '0', '30', '0'); pts.forEach(function (p) { E.push('0', 'VERTEX', '8', l, '10', num(p[0]), '20', num(p[1]), '30', '0'); }); E.push('0', 'SEQEND', '8', l); }
    function rect(l, a, b, c, d) { poly(l, [[a, b], [c, b], [c, d], [a, d]]); }
    function text(x, y, h, t) { E.push('0', 'TEXT', '8', use('INFO', 8), '10', num(x), '20', num(y), '30', '0', '40', num(h), '1', String(t).replace(/Ø/g, 'D').replace(/×/g, 'x').replace(/[^\x20-\x7e]/g, ' ')); }
    rect(use('OUTLINE_' + lay(A.T), 7), 0, 0, A.L, A.W);
    A.notch.forEach(function (g) { rect(use('NOTCH_THROUGH', 2), g.u0, 0, g.u1, g.dp); });
    A.grooves.forEach(function (g) { rect(use('GROOVE_W' + lay(g.w) + '_Z' + lay(g.d), 4), g.u0, g.t0, g.u1, g.t1); });
    A.holes.forEach(function (h) { E.push('0', 'CIRCLE', '8', use('DRILL_V_D' + lay(h.dia) + '_' + (h.dep === 'through' ? 'THROUGH' : 'Z' + lay(h.dep)), COL[h.k] || 7), '10', num(h.u), '20', num(h.t), '30', '0', '40', num(h.dia / 2)); });
    if (f !== 'B') A.edges.forEach(function (h) { var a = h.edge === 'L' ? 0 : A.L, z = h.edge === 'L' ? h.dep : A.L - h.dep; E.push('0', 'LINE', '8', use('DRILL_H_D' + lay(h.dia) + '_Z' + lay(h.dep), COL[h.k] || 7), '10', num(a), '20', num(h.t), '30', '0', '11', num(z), '21', num(h.t), '31', '0'); });
    var th = Math.max(8, Math.min(18, A.W / 16)); text(0, A.W + th, th, (title || '') + '  ' + num(A.L) + ' x ' + num(A.W) + ' x ' + num(A.T) + '  FACE ' + (f || 'A')); text(0, -2 * th, th, A.door ? 'HINGE EDGE' : 'FRONT EDGE');
    var o = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$EXTMIN', '10', '0', '20', num(-2 * th), '30', '0', '9', '$EXTMAX', '10', num(A.L), '20', num(A.W + 2 * th), '30', '0', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES',
      '0', 'TABLE', '2', 'LTYPE', '70', '1', '0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0', '0', 'ENDTAB', '0', 'TABLE', '2', 'LAYER', '70', String(Object.keys(LY).length)];
    Object.keys(LY).forEach(function (n) { o.push('0', 'LAYER', '2', n, '70', '0', '62', String(LY[n]), '6', 'CONTINUOUS'); });
    return o.concat(['0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'], E, ['0', 'ENDSEC', '0', 'EOF', '']).join('\r\n');
  }

  /* ── CIX (Biesse): X from the left, Y from the BACK edge (top of our drawing), both from corner 1, as in the factory's own files ── */
  function cix(P, f, tools) {
    var A = face(P, f || 'A'), o = [], id = 1000, q = function (x) { return '"' + x + '"'; }; tools = tools || {};
    function macro(n, L) { o.push('BEGIN MACRO', '\tNAME=' + n); L.forEach(function (a) { o.push('\tPARAM,NAME=' + a[0] + ',VALUE=' + a[1]); }); o.push('END MACRO', ''); }
    o.push('BEGIN ID CID3', '\tREL= 5.0', 'END ID', '', 'BEGIN MAINDATA', '\tLPX=' + num(A.L), '\tLPY=' + num(A.W), '\tLPZ=' + num(A.T), '\tORLST="1"', '\tSIMMETRY=1', '\tTLCHK=0', '\tTOOLING=""', '\tCUSTSTR=""', '\tFCN=1.000000', '\tXCUT=0', '\tYCUT=0', '\tJIGTH=0', '\tCKOP=0', '\tUNIQUE=0', '\tMATERIAL="wood"', '\tPUTLST=""', '\tOPPWKRS=0', '\tUNICLAMP=0', '\tCHKCOLL=0', '\tWTPIANI=0', '\tCOLLTOOL=0', '\tCALCEDTH=0', '\tENABLELABEL=0', '\tLOCKWASTE=0', '\tLOADEDGEOPT=0', '\tITLTYPE=0', '\tRUNPAV=0', '\tFLIPEND=0', 'END MAINDATA', '');
    function bg(side, crn, x, y, dia, dep, thr, tool) {
      macro('BG', [['SIDE', side], ['CRN', q(crn)], ['X', num(x)], ['Y', num(y)], ['Z', 0], ['DP', num(dep)], ['DIA', num(dia)], ['THR', thr ? 'YES' : 'NO'], ['RTY', -1], ['DX', 0], ['DY', 0], ['R', 0], ['A', 0], ['DA', 0], ['NRP', 0], ['ISO', q('')], ['OPT', 1], ['AZ', 0], ['AR', 0], ['AP', 0], ['CKA', 'azrNO'], ['XRC', 0], ['YRC', 0], ['ARP', 0], ['LRP', 0], ['ER', 'YES'], ['MD', 0], ['COW', 'NO'], ['A21', 0], ['TOS', 'NO'], ['VTR', 0], ['S21', -1], ['ID', q('P' + (++id))], ['AZS', 0], ['MAC', q('')], ['TNM', q(tool || '')], ['TTP', 1], ['TCL', 0], ['RSP', 0], ['IOS', 0], ['WSP', 0], ['SPI', q('')], ['DDS', 0], ['DSP', 0], ['BFC', 0], ['SHP', 0], ['EA21', 'NO']]);
    }
    A.holes.forEach(function (h) { bg(0, '1', h.u, A.W - h.t, h.dia, h.dep === 'through' ? A.T : h.dep, h.dep === 'through', tools['v' + h.dia]); });
    if (f !== 'B') A.edges.forEach(function (h) { bg(h.edge === 'L' ? 1 : 3, h.edge === 'L' ? '2' : '3', A.W - h.t, A.T / 2, h.dia, h.dep, false, tools['h' + h.dia]); });
    A.grooves.forEach(function (g) {
      var y0 = A.W - g.t1, y1 = A.W - g.t0, tw = 0, tm = /(\d+(?:\.\d+)?)\s*MM/i.exec(tools.g || ''); tw = tm ? Math.min(+tm[1], g.w) : Math.min(6, g.w);
      var n = Math.max(1, Math.ceil(g.w / tw)), a = y0 + tw / 2, b = y1 - tw / 2;
      for (var i = 0; i < n; i++) {
        var y = n === 1 ? (y0 + y1) / 2 : a + (b - a) * i / (n - 1), G = 'P' + (++id), c = ++id;
        macro('ROUT', [['ID', q(G)], ['SIDE', 0], ['CRN', q('1')], ['Z', 0], ['DP', num(g.d)], ['ISO', q('')], ['OPT', 'YES'], ['DIA', num(tw)], ['RTY', 'rpNO'], ['XRC', 0], ['YRC', 0], ['DX', 0], ['DY', 0], ['R', 0], ['A', 0], ['DA', 0], ['RDL', 'NO'], ['NRP', 0], ['AZ', 0], ['AR', 0], ['ZS', 0], ['ZE', 0], ['CKA', 'azrNO'], ['THR', 'NO'], ['RV', 'NO'], ['CKT', 'NO'], ['ARP', 0], ['LRP', 0], ['ER', 'YES'], ['COW', 'NO'], ['OVM', 0], ['A21', 0], ['TOS', 'NO'], ['VTR', 0], ['CRC', 0], ['TNM', q(tools.g || '')], ['TTP', 100], ['TCL', 0], ['RSP', 0], ['IOS', 0], ['WSP', 0], ['SPI', q('')]]);
        macro('START_POINT', [['ID', c], ['X', num(g.u0 + (g.u0 > 0 ? tw / 2 : -30))], ['Y', num(y)], ['Z', 0]]);
        macro('LINE_EP', [['ID', ++id], ['XE', num(g.u1 < A.L ? g.u1 - tw / 2 : A.L + 30)], ['YE', num(y)], ['ZS', 0], ['ZE', 0], ['FD', 0], ['SP', 0], ['MVT', 'NO']]);
        macro('ENDPATH', [['ID', ++id]]);
      }
    });
    return o.join('\r\n');
  }

  /* ── drawing (white paper): SVG with the sizes a person needs to drill by hand ── */
  var CL = { cam: '#d42a1c', bolt: '#d42a1c', dowel: '#12824a', conf: '#7a2a9a', hinge: '#1d63d8', pin: '#b86200' };
  function svg(P, f, bw, bh) {
    var A = face(P, f || 'A'), pad = 58, k = Math.min((bw - 2 * pad) / A.L, (bh - 74) / A.W), w = A.L * k, h = A.W * k, x0 = (bw - w) / 2, y0 = 30, o = '';
    var X = function (u) { return r1(x0 + u * k); }, Y = function (t) { return r1(y0 + h - t * k); };
    function tx(x, y, t, a, c, r) { return '<text x="' + r1(x) + '" y="' + r1(y) + '" font-size="8.5" fill="' + (c || '#333') + '" text-anchor="' + (a || 'middle') + '"' + (r ? ' transform="rotate(-90 ' + r1(x) + ' ' + r1(y) + ')"' : '') + '>' + t + '</text>'; }
    o += '<rect x="' + r1(x0) + '" y="' + y0 + '" width="' + r1(w) + '" height="' + r1(h) + '" fill="#f7f3ea" stroke="#222"/><line x1="' + r1(x0) + '" y1="' + r1(y0 + h) + '" x2="' + r1(x0 + w) + '" y2="' + r1(y0 + h) + '" stroke="#e0a100" stroke-width="3.5"/>';
    A.grooves.forEach(function (g) { o += '<rect x="' + X(g.u0) + '" y="' + Y(g.t1) + '" width="' + r1((g.u1 - g.u0) * k) + '" height="' + Math.max(2, r1(g.w * k)) + '" fill="#9aa0a6" opacity=".6"/>'; });
    A.notch.forEach(function (g) { o += '<rect x="' + X(g.u0) + '" y="' + Y(g.dp) + '" width="' + r1((g.u1 - g.u0) * k) + '" height="' + r1(g.dp * k) + '" fill="#fff" stroke="#222"/>'; });
    A.holes.forEach(function (q) { var c = CL[q.k], ring = q.k === 'cam' || q.cup, r = Math.max(ring ? 3.2 : 2, q.dia * k / 2); o += '<circle cx="' + X(q.u) + '" cy="' + Y(q.t) + '" r="' + r1(r) + '" fill="' + (ring ? '#fff' : c) + '" stroke="' + c + '" stroke-width="1.3"/>'; });
    if (f !== 'B') A.edges.forEach(function (q) { var l = Math.max(7, q.dep * k); o += '<rect x="' + r1(q.edge === 'L' ? X(0) : X(A.L) - l) + '" y="' + r1(Y(q.t) - 1.7) + '" width="' + r1(l) + '" height="3.4" fill="' + CL[q.k] + '" opacity=".55"/>'; });
    // sizes: along the length above, along the depth at the left (as running sizes from the left end / the front edge)
    // a pin row gives only its first and last size; sizes that are too close go to a second line
    function ticks(v, gap) { v = v.filter(function (x, i) { return v.indexOf(x) === i; }).sort(function (a, b) { return a - b; }); var last = [-1e9, -1e9], r = []; v.forEach(function (x) { var q = (x - last[0]) * k >= gap ? 0 : (x - last[1]) * k >= gap ? 1 : -1; if (q >= 0) { r.push([x, q]); last[q] = x; } }); return r; }
    var pins = A.holes.filter(function (q) { return q.k === 'pin'; }), us = pins.map(function (q) { return q.u; }), keep = us.filter(function (u) { return !us.some(function (z) { return near(z, u - 32); }) || !us.some(function (z) { return near(z, u + 32); }); });
    ticks(A.holes.filter(function (q) { return q.k !== 'pin'; }).map(function (q) { return q.u; }).concat(keep), 25).forEach(function (a) { var up2 = a[1] * 10; o += '<line x1="' + X(a[0]) + '" y1="' + (y0 - 5 - up2) + '" x2="' + X(a[0]) + '" y2="' + y0 + '" stroke="#999" stroke-width=".6"/>' + tx(X(a[0]), y0 - 7 - up2, a[0]); });
    ticks(A.holes.concat(f === 'B' ? [] : A.edges).map(function (q) { return q.t; }), 8.5).forEach(function (a) { var sd = a[1] * 24; o += '<line x1="' + r1(x0 - 5 - sd) + '" y1="' + Y(a[0]) + '" x2="' + r1(x0) + '" y2="' + Y(a[0]) + '" stroke="#999" stroke-width=".6"/>' + tx(x0 - 7 - sd, Y(a[0]) + 3, a[0], 'end'); });
    o += tx(x0 + w / 2, y0 + h + 15, '<tspan font-weight="700">' + A.L + '</tspan>') + tx(x0 + w + 14, y0 + h / 2, '<tspan font-weight="700">' + A.W + '</tspan>', 'middle', 0, 1) + tx(x0, y0 + h + 15, A.ends[0], 'start', '#777') + tx(x0 + w, y0 + h + 15, A.ends[1], 'end', '#777') + tx(x0 + w / 2, y0 + h + 27, A.door ? 'HINGE EDGE' : 'FRONT EDGE', 'middle', '#8a6100');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + bw + ' ' + r1(y0 + h + 34) + '" width="100%" font-family="Arial,sans-serif">' + o + '</svg>';
  }

  /* ── zip without compression (no library) ── */
  var CRC = null;
  function crc(b) { if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } var r = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) r = CRC[(r ^ b[i]) & 255] ^ (r >>> 8); return (r ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], dir = [], at = 0, d = new Date(), tm = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, dt = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
    function rec(sig, L) { var n = 4; L.forEach(function (a) { n += a[1]; }); var b = new Uint8Array(n), w = new DataView(b.buffer), p = 4; w.setUint32(0, sig, true); L.forEach(function (a) { if (a[1] === 2) w.setUint16(p, a[0], true); else w.setUint32(p, a[0], true); p += a[1]; }); return b; }
    files.forEach(function (f) {
      var nm = enc.encode(f.name), b = enc.encode(f.text), c = crc(b), h = rec(0x04034b50, [[20, 2], [0x800, 2], [0, 2], [tm, 2], [dt, 2], [c, 4], [b.length, 4], [b.length, 4], [nm.length, 2], [0, 2]]);
      dir.push(rec(0x02014b50, [[20, 2], [20, 2], [0x800, 2], [0, 2], [tm, 2], [dt, 2], [c, 4], [b.length, 4], [b.length, 4], [nm.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), nm);
      parts.push(h, nm, b); at += h.length + nm.length + b.length;
    });
    var sz = 0; dir.forEach(function (x) { sz += x.length; });
    var all = parts.concat(dir, [rec(0x06054b50, [[0, 2], [0, 2], [files.length, 2], [files.length, 2], [sz, 4], [at, 4], [0, 2]])]), n = 0; all.forEach(function (x) { n += x.length; });
    var out = new Uint8Array(n), p = 0; all.forEach(function (x) { out.set(x, p); p += x.length; });
    return out;
  }

  root.ECLDrill = { STD: STD, places: places, shifted: shifted, hinges: hingeRows, solve: solve, panels: panels, face: face, hasB: hasB, list: list, dxf: dxf, cix: cix, svg: svg, zip: zip, COLOR: CL };
  if (typeof module === 'object' && module.exports) module.exports = root.ECLDrill;
})(typeof window !== 'undefined' ? window : globalThis);
