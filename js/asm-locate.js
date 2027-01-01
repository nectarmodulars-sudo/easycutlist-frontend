/* asm-locate.js — QR part locator (23 Dec 2026). Cutlist Builder only.
   A QR on every panel sticker opens l.html?<code>.<item>.<row>.<piece> on the carpenter's phone: the
   unit in 3D with that part highlighted. Two halves:

   ECLLocate (builder + optimizer):
     begin(ready, ctx)  at Export Optimizer: a code for this export → { loc(ix, o) → "code.item.row", send() }
     flush()            send again what could not be saved (called before stickers are printed)
     url(loc, piece)    the address the QR holds
   ECLLocate.find(parts, row, piece)   (l.html): which 3D parts are that piece, and where it is — plain
     data in, plain data out (no Three.js), so it is tested in Node. */
(function (root) {
  'use strict';

  /* ── find: cut list row + piece number → the 3D parts ─────────────── */
  function up(s) { return String(s == null ? '' : s).toUpperCase().replace(/\s+/g, ' ').trim(); }
  function box(p, i) {
    var v = p.pivot || {}, x = p.x + (v.x || 0), y = p.y + (v.y || 0), z = p.z + (v.z || 0);
    return { i: i, p: p, role: p.role, key: p.key == null ? '' : String(p.key), tag: String(p.tag || ''), w: p.w, h: p.h, d: p.d, x: x, y: y, z: z,
      x0: x - p.w / 2, x1: x + p.w / 2, y0: y - p.h / 2, y1: y + p.h / 2 };
  }
  function near(a, b, t) { return Math.abs(a - b) <= (t || 2.6); }
  function nth(list, piece, qty) { return list.length ? list[Math.min(list.length - 1, Math.max(0, Math.floor((piece - 1) * list.length / Math.max(1, qty))))] : null; }
  function reading(a, b) { return near(a.y, b.y, 8) ? a.x - b.x : b.y - a.y; }          // top row first, left to right
  var ord = function (n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

  function find(parts, row, piece) {
    var B = (parts || []).map(box).filter(function (b) { return b.role !== 'zone' && b.role !== 'knob' && b.role !== 'rod'; });
    var name = up(row.c), qty = Math.max(1, +row.q || 1), n = Math.min(qty, Math.max(1, piece | 0)), keys = (row.k || []).filter(Boolean).map(String), hit = [], m;
    function res(list, o) { return Object.assign({ idx: list.map(function (b) { return b.i; }), places: 1, move: list[0] && list[0].p.move || '', key: list[0] ? list[0].key : '', role: list[0] ? list[0].role : '', where: '', near: [], extra: [], what: '', pull: [], box: [], out: 0, gone: [] }, o || {}); }
    function by(f) { return B.filter(f); }
    function key(k) { return by(function (b) { return b.key === k; }); }

    var one = keys.length ? board() : null; if (one) return one;      // one board of a drawer / locker / L shelf, not the whole of it
    if (keys.length) {
      // drawers drawn from a grouped row (fd:<front w>|<front h>|<inside w>): the n-th front of that size, with its box
      if (/^fd:.*\|/.test(keys[0])) {
        var fr = by(function (b) { return b.role === 'bigdrawer' && keys.some(function (k) { var a = k.slice(3).split('|'); return near(b.w, +a[0]) && near(b.h, +a[1]); }); }).sort(reading), f = nth(fr, n, qty);
        if (f) { hit = by(function (b) { return b === f || (b.key === f.key && b.x > f.x0 - 20 && b.x < f.x1 + 20 && b.y > f.y0 - 5 && b.y < f.y1 + 5); }); return res([f].concat(hit.filter(function (b) { return b !== f; })), { where: front(f, 'Drawer') }); }
      }
      var k = nth(keys, n, qty), per = Math.max(1, Math.round(qty / keys.length));
      if (/^cv\b/.test(k)) {                       // partitions between bays; the wheel drawers' centres stand under them
        if (/WHEEL/.test(name)) hit = by(function (b) { return /^Centre/.test(b.tag); }); else hit = by(function (b) { return /^cv:/.test(b.key); });
        hit.sort(function (a, b) { return a.x - b.x; });
        var total = hit.length, pick = /^cv:\d+$/.test(k) && !/WHEEL/.test(name) ? key(k)[0] : nth(hit, n, qty);
        if (pick) return res(key(pick.key).length && pick.key ? key(pick.key) : [pick], { where: total > 1 ? ord(hit.indexOf(pick) + 1) + ' from the left' : 'In the middle' });
      }
      hit = key(k);
      if (/PACKING/.test(name)) { var pk = hit.filter(function (b) { return b.role === 'packing'; }); if (pk.length) return res(pk, { drawer: true }); }
      if (hit.length) {
        var fr2 = hit.filter(function (b) { return /^(door|bigdrawer|filler)$/.test(b.role); })[0];
        if (fr2 && (/^(fs|door|gd|fr|ld|fx):/.test(k) || /FACIA|SHUTTER|DOOR/.test(name)) && !/^(bd|sd|xb|lk|wd):/.test(k)) return res([fr2].concat(hit.filter(function (b) { return b !== fr2; })), { where: front(fr2, fr2.role === 'door' ? 'Door' : 'Front') });
        return res(hit, { drawer: /^(bd|sd|xb|wd):/.test(k) });
      }
      void per;
    }

    // boards that carry no link: their names are fixed
    var FIX = [[/^(TOP A|TOP|FRONT STRIP|TOP \(QUARTER ROUND\))$/, 'ct:0', 'On top'], [/^(TOP B|BACK STRIP)$/, 'ct:1', 'On top'], [/^(BOTTOM A|BOTTOM|BOTTOM \(QUARTER ROUND\))$/, 'cb:0', 'At the bottom'], [/^BOTTOM B$/, 'cb:1', 'At the bottom'],
      [/^(LEFT SIDE|WALL SIDE)$/, 'cs:0', 'Left side, seen from the front'], [/^(RIGHT SIDE|UNIT SIDE)$/, 'cs:1', 'Right side, seen from the front']];
    for (m = 0; m < FIX.length; m++) if (FIX[m][0].test(name)) { hit = key(FIX[m][1]); if (hit.length) return res(hit, { where: name === 'FRONT STRIP' ? 'On top, at the front' : name === 'BACK STRIP' ? 'On top, at the back' : FIX[m][2] }); }
    m = /^(TOP|BOTTOM) L$/.exec(name);              // L corner, one L shaped piece: both arms of it
    if (m) { hit = by(function (b) { return b.key.indexOf(m[1] === 'TOP' ? 'ct:' : 'cb:') === 0; }); if (hit.length) return res(hit, { where: m[1] === 'TOP' ? 'On top' : 'At the bottom' }); }
    if (/PATTE/.test(name)) { hit = by(function (b) { return /patte/i.test(b.tag); }).sort(function (a, b) { return a.x - b.x; }); if (hit.length) return res([nth(hit, n, qty)], { where: 'At the back' }); }
    var arm = /^(BACK|SKIRTING) ([AB])$/.exec(name);
    if (/^BACK\b/.test(name) && !/STRIP/.test(name)) { hit = by(function (b) { return b.role === 'back' && (!arm || b.tag.toUpperCase().indexOf('ARM ' + arm[2]) >= 0); }); if (hit.length) return res(hit, { where: 'At the back' + (qty > 1 ? ' (one of ' + qty + ' pieces)' : '') }); }
    if (/^SKIRTING/.test(name)) { hit = by(function (b) { return b.role === 'skirting' && (!arm || b.tag.toUpperCase().indexOf('ARM ' + arm[2]) >= 0); }); if (hit.length) return res(hit, { where: 'At the bottom, in front' }); }
    if (/^OVEN SHELF/.test(name)) { hit = by(function (b) { return b.role === 'shelf' && /oven/i.test(b.tag); }); if (hit.length) return res(hit, { where: 'Under the oven' }); }
    if (/^\d+ ?MM DOOR/.test(name)) { hit = by(function (b) { return /^Sliding door/.test(b.tag); }).sort(function (a, b) { return a.x - b.x; }); var sd = nth(hit, n, qty); if (sd) return res([sd], { where: ord(hit.indexOf(sd) + 1) + ' door from the left' }); }
    m = /^DOORS? (\d+)$/.exec(name);
    if (m) { hit = by(function (b) { return b.role === 'door' && new RegExp('^Door ' + m[1] + '\\b').test(b.tag); }); if (hit.length) return res(hit, { where: front(hit[0], 'Door') }); }

    // items without links (older 3D): same name in the 3D, then same size — every place it can be
    var base = name.replace(/[\s\d]+$/, '').replace(/S$/, ''), dims = [Math.max(row.w, row.h), Math.min(row.w, row.h)];
    function size(b) { var a = [b.w, b.h, b.d].sort(function (x, y) { return y - x; }); return near(a[0], dims[0], 3) && near(a[1], dims[1], 3); }
    var nm = by(function (b) { return base.length > 2 && up(b.tag).indexOf(base) >= 0; }), both = nm.filter(size);
    if (both.length) hit = both; else if (nm.length && nm.length <= qty) hit = nm; else hit = by(size);
    if (hit.length) return res(hit, { places: hit.length, where: hit.length > 1 ? 'Any of the ' + hit.length + ' blue places: these pieces are the same size' : '' });
    return res([], { where: '' });

    /* The single board of a drawer (23 Dec). idx = the board itself, near = the rest of its drawer (drawn see-through),
       extra = a board the 3D does not draw (TV units, side tables: only the front is drawn), what = its name in the drawer. */
    function board() {
      var U = keys.filter(function (k, i) { return keys.indexOf(k) === i; }), kind =
        /PACKING/.test(name) ? 'pack' : /DWR CENTER|DWR CENTRE/.test(name) && !/WHEEL/.test(name) ? 'mid' : /DWR VERTICAL|DRAWER DIVIDER/.test(name) || (/WHEEL DWR CENT/.test(name) && /^wd:/.test(keys[0])) ? 'div' :
        /FACIA|OUTER DWR FRONT/.test(name) ? 'facia' : /DWR SIDES?$/.test(name) ? 'side' : /DWR BOTTOM|TANDEM BOTTOM/.test(name) ? 'bottom' :
        /TANDEM BACK/.test(name) ? 'back' : /DWR FRONT ?[\/+] ?BACK|OUTER DWR BACK/.test(name) ? 'both' : /DWR BACK/.test(name) ? 'back' : /DWR FRONT/.test(name) ? 'front' :
        /^LOCKER/.test(name) ? 'locker' : /^L SHELF [AB]$/.test(name) ? 'arm' : '';
      if (!kind) return null;
      var c, L = [], g;
      if (kind === 'locker' || kind === 'arm') {
        g = key(nth(U, n, qty)); if (!g.length) return null;
        if (kind === 'arm') { c = g[/A$/.test(name) ? 0 : 1]; return c ? res([c], { near: ids(g, c), what: 'One of the two pieces of this L shelf' }) : null; }
        var sh = g.filter(function (b) { return b.role === 'shelf'; }).sort(function (a, b) { return b.y - a.y; });
        c = /FILLER/.test(name) ? g.filter(function (b) { return b.role === 'filler'; })[0] : /DOOR/.test(name) ? g.filter(function (b) { return b.role === 'lockerdoor'; })[0] : /UPPER/.test(name) ? sh[0] : sh[sh.length - 1];
        return c ? res([c], { near: ids(g, c), what: /FILLER/.test(name) ? 'Filler beside the locker door' : /DOOR/.test(name) ? 'Door of the locker' : /UPPER/.test(name) ? 'Top board of the locker' : 'Bottom board of the locker' }) : null;
      }
      if (kind === 'div' && /^(gdv|fr:\d+:div)/.test(U[0])) return between();
      // every drawer this row is cut for: its front, its boards and (packing) what stands beside it
      if (/^fd:.*\|/.test(U[0])) {
        by(function (b) { return b.role === 'bigdrawer' && U.some(function (k) { var a = k.slice(3).split('|'); if (near(b.w, +a[0]) && near(b.h, +a[1])) { b.iw = +a[2]; return true; } return false; }); }).sort(reading)
          .forEach(function (f) { L.push({ f: f, all: by(function (b) { return b === f || (f.key && b.key === f.key && b.x > f.x0 - 20 && b.x < f.x1 + 20 && b.y > f.y0 - 5 && b.y < f.y1 + 5); }) }); });
        // two fronts of one size can have boxes of two widths (a bay of its own / half a bay): the inside width tells them apart
        var L2 = L.filter(function (d) { var q = d.all.filter(function (b) { return b.role === 'drawerbox'; }); if (!q.length) return true; var iw = Math.max.apply(null, q.map(function (b) { return b.x1; })) - Math.min.apply(null, q.map(function (b) { return b.x0; })) + 27; return U.some(function (k) { return near(+k.slice(3).split('|')[2], iw, 3); }); });
        if (L2.length) L = L2;
      } else U.forEach(function (k) { var a = key(k); if (a.length) L.push({ f: a.filter(function (b) { return b.role === 'bigdrawer'; })[0], all: a }); });
      if (!L.length) return null;
      var C = [];                                   // the row's pieces in order: [board, its drawer, what it is]
      L.forEach(function (d) {
        var q = d.all.filter(function (b) { return b.role === 'drawerbox'; }), S = q.filter(function (b) { return b.w <= 30 && b.d > 60; }).sort(reading), Bt = q.filter(function (b) { return b.h <= 30 && b.d > 60 && b.w > 30; }).sort(reading),
          fb = q.filter(function (b) { return b.d <= 30 && b.w > 30; }), pk = d.all.filter(function (b) { return b.role === 'packing'; }).sort(function (a, b) { return a.x - b.x; });
        var mate = function (b) { return fb.filter(function (o) { return o !== b && near(o.x, b.x, 5) && near(o.y, b.y, 5); })[0]; };
        var isF = function (b) { var m2 = mate(b); return m2 ? b.z > m2.z : false; };
        if (!S.length && kind === 'side') S = d.all.filter(function (b) { return b.role === 'runner' && b.h > 40; }).sort(reading);      // wooden drawer in a kitchen: its sides are drawn as these
        var put = function (b, w) { C.push([b, d, w]); };
        if (kind === 'facia') d.all.filter(function (b) { return b.role === 'bigdrawer'; }).sort(reading).forEach(function (b) { put(b, 'Front (facia) of the drawer'); });
        else if (kind === 'pack' || kind === 'mid') {
          var fit = pk.filter(function (b) { return near(b.h, row.w, 3) && near(b.d, row.h, 3); }), thk = /^([\d.]+) ?MM PACKING/.exec(up(row.m)), side = key('cs:0')[0], P = thk ? +thk[1] : side ? side.w : 0;
          if (P && kind === 'pack') { var t = fit.filter(function (b) { return near(b.w, P, 0.6); }); if (t.length) fit = t; }
          var mx = d.f ? (Math.min.apply(null, pk.map(function (b) { return b.x; })) + Math.max.apply(null, pk.map(function (b) { return b.x; }))) / 2 : 0;
          fit.forEach(function (b) { put(b, kind === 'mid' ? 'Upright between the two small drawers' : b.x < mx ? 'Packing on the left of the drawer' : 'Packing on the right of the drawer'); });
        }
        else if (kind === 'div') d.all.filter(function (b) { return b.role === 'divider'; }).sort(reading).forEach(function (b) { put(b, 'Upright between two drawers'); });
        else if (kind === 'side') S.forEach(function (b, i) { put(b, i % 2 ? 'Right side of the drawer box' : 'Left side of the drawer box'); });      // read row by row, left to right: two per drawer
        else if (kind === 'bottom') Bt.forEach(function (b) { put(b, 'Bottom of the drawer box'); });
        else if (kind === 'both' && fb.length === 1 && Bt.length) {          // the box front is not drawn: put it at the other end of the bottom
          put(fb[0], 'Back of the drawer box'); var bb = Bt[0], q1 = fb[0]; C.push([null, d, 'Front of the drawer box, behind the facia', { role: 'drawerbox', w: q1.w, h: q1.h, d: q1.d, x: q1.x, y: q1.y, z: bb.z + bb.d / 2 - q1.d / 2 }]);
        }
        else fb.slice().sort(function (a, b) { return reading(a, b) || b.z - a.z; }).forEach(function (b) { var fr3 = isF(b); if (kind === 'both' || (kind === 'front') === fr3) put(b, fr3 ? 'Front of the drawer box, behind the facia' : 'Back of the drawer box'); });
        if (!q.length && d.f && /side|bottom|both|front|back/.test(kind)) { var bx = draw(d); bx.forEach(function (v) { if (v.hit) C.push([null, d, v.what, v, bx]); }); }
      });
      if (kind === 'pack' && C.length > qty) C = C.filter(function (x) { return near(x[0].h, row.w, 3); });
      c = nth(C, n, qty); if (!c) return null;
      var dr = c[1], fr4 = dr.f, many = dr.all.filter(function (b) { return b.role === 'bigdrawer'; }).sort(reading), own = many.filter(function (b) { var o = c[0] || c[3]; return o.x > b.x0 - 12 && o.x < b.x1 + 12 && o.y > b.y0 - 12 && o.y < b.y1 + 12; })[0];
      var w2 = many.length > 1 && own && !/pack|mid/.test(kind) ? ' (' + (many[0].y - many[many.length - 1].y > 20 ? 'drawer ' + (many.indexOf(own) + 1) + ' of ' + many.length + ' from the top' : many.length === 2 ? (many.indexOf(own) ? 'right drawer' : 'left drawer') : 'drawer ' + (many.indexOf(own) + 1) + ' of ' + many.length) + ')' : '';
      var o9 = { near: ids(dr.all, c[0]), what: c[2] + w2, key: dr.all[0].key, move: dr.all[0].p.move || '', role: 'drawerbox' };
      if (c[3]) o9.extra = [c[3]];
      if (c[4]) o9.box = c[4].filter(function (v) { return v !== c[3]; });
      // the drawer this board belongs to, to be shown pulled out; packings and uprights stay in the carcass
      if (kind !== 'div') {
        var mv = function (b) { return /^(bigdrawer|drawerbox|runner|knob)$/.test(b.role); }, inOwn = function (b) { return /pack|mid/.test(kind) || many.length < 2 || !own || (b.x > own.x0 - 12 && b.x < own.x1 + 12 && b.y > own.y0 - 12 && b.y < own.y1 + 12); };
        var set = dr.all.filter(function (b) { return mv(b) && inOwn(b); }), kn = fr4 && fr4.key != null ? handles(fr4.key).filter(function (b) { return inOwn(b); }) : [];
        pullOut(o9, set.concat(kn), c[4] || (c[3] ? [c[3]] : []));
        if (/pack|mid/.test(kind)) { o9.gone = o9.pull; o9.pull = []; o9.out = 0; }      // a packing stays in the carcass: its drawer is taken away, so that it is seen
      }
      if (/^(fd|fs|gd|fr):/.test(U[0]) && fr4) o9.where = front(own || fr4, 'Drawer');
      return res(c[0] ? [c[0]] : [], o9);
    }
    function handles(k) { return parts.map(function (p, i) { return { p: p, i: i, role: p.role, x: p.x, y: p.y, z: p.z, d: p.d }; }).filter(function (b) { return b.role === 'knob' && b.p.key === k && !b.p.pivot; }); }
    function pullOut(o, set, bx) {
      if (!set.length || !(bx.length || set.some(function (b) { return b.role === 'drawerbox'; }))) return;      // only a front is drawn: it stays where it is
      var a = set.filter(function (b) { return b.role !== 'knob'; }).concat(bx), z0 = Math.min.apply(null, a.map(function (b) { return b.z - b.d / 2; })), f = set.filter(function (b) { return b.role === 'bigdrawer'; })[0];
      o.pull = set.map(function (b) { return b.i; }); o.out = Math.round((f ? f.z + f.d / 2 : Math.max.apply(null, a.map(function (b) { return b.z + b.d / 2; }))) - z0 + 30);
    }
    function ids(list, but) { return list.filter(function (b) { return b !== but; }).map(function (b) { return b.i; }); }
    // the boards of a drawer the 3D shows only as a front: placed behind it, in the sizes of the cut list
    function draw(d) {
      var f = d.f, P = (key('cs:0')[0] || { w: 18 }).w, z1 = f.z - f.d / 2 - 2, y = f.y, isS = /SIDES?$/.test(name), isB = /BOTTOM$/.test(name),
        len = isS || isB ? row.h : Math.max(150, (key('cb:0')[0] || { d: 350 }).d - 70), hh = isB ? f.h - 40 : row.w, bw = isS || isB ? (f.iw || f.w - 20) - 27 : row.h + 2 * P;
      function v(w, h, dd, x, yy, z, what, hit) { return { role: 'drawerbox', w: w, h: h, d: dd, x: x, y: yy, z: z, what: what, hit: hit }; }
      return [v(P, hh, len, f.x - bw / 2 + P / 2, y, z1 - len / 2, 'Left side of the drawer box', isS), v(P, hh, len, f.x + bw / 2 - P / 2, y, z1 - len / 2, 'Right side of the drawer box', isS),
        v(isB ? row.w : bw - 2 * P, 6, len, f.x, y - hh / 2 + 3, z1 - len / 2, 'Bottom of the drawer box', isB),
        v(bw - 2 * P, hh, P, f.x, y, z1 - P / 2, 'Front of the drawer box, behind the facia', !isS && !isB && (!/DWR BACK$/.test(name) || /OUTER/.test(name))),
        v(bw - 2 * P, hh, P, f.x, y, z1 - len + P / 2, 'Back of the drawer box', !isS && !isB)];
    }
    // DWR VERTICAL: stands between two drawers of one bay, where no partition is
    function between() {
      var F = by(function (b) { return b.role === 'bigdrawer'; }).sort(reading), V = by(function (b) { return b.role === 'partition'; }), P = (key('cs:0')[0] || { w: 18 }).w, out = [], every = [];
      F.forEach(function (a, i) {
        var b = F[i + 1]; if (!b || !near(a.y, b.y, 8) || b.x0 - a.x1 > 12) return;
        var x = (a.x1 + b.x0) / 2; every.push([a, b, x]); if (V.some(function (v) { return Math.abs(v.x - x) < 20 && v.y0 < a.y && v.y1 > a.y; })) return;
        out.push([a, b, x]);
      });
      if (out.length < qty) out = every;
      var fit = out.filter(function (o) { return near(o[0].h - 40, row.h, 3) || near(o[0].h - 40, row.w, 3); }); if (fit.length) out = fit;
      var c = nth(out, n, qty); if (!c) return null;
      var hh = Math.min(row.w, row.h), dd = Math.max(row.w, row.h), z1 = c[0].z - c[0].d / 2 - 2;
      if (near(c[0].h - 40, dd, 3)) { hh = dd; dd = Math.min(row.w, row.h); }
      return res([], { near: [c[0].i, c[1].i], extra: [{ role: 'divider', w: P, h: hh, d: dd, x: c[2], y: c[0].y, z: z1 - dd / 2 }], where: front(c[0], 'Right of the drawer'), what: 'Upright between the two drawers' });
    }

    function front(b, word) {                     // "2nd door from the left, top row"
      var F = by(function (q) { return /^(door|bigdrawer|filler)$/.test(q.role) && !/^(bd|sd|wd|lk):/.test(q.key); });
      var row9 = F.filter(function (q) { return q.y1 > b.y && q.y0 < b.y; }).sort(function (a, c) { return a.x - c.x; }), col = F.filter(function (q) { return q.x1 > b.x && q.x0 < b.x; }).sort(function (a, c) { return c.y - a.y; });
      var i = row9.indexOf(b) + 1, j = col.indexOf(b) + 1, t = [];
      if (row9.length > 1) t.push(ord(i) + ' from the left'); if (col.length > 1) t.push(j === 1 ? 'top' : j === col.length ? 'lowest' : ord(j) + ' from the top');
      return t.length ? word + ': ' + t.join(', ') : 'In front';
    }
  }

  /* ── builder + optimizer side ─────────────────────────────────────── */
  var PEND = 'ecl_loc_pending';
  function pend() { try { return JSON.parse(localStorage.getItem(PEND) || '{}'); } catch (e) { return {}; } }
  function keep(p) { try { localStorage.setItem(PEND, JSON.stringify(p)); } catch (e) { } }
  var mem = {};                                    // when the browser's storage is full or off
  function code() {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', a = new Uint8Array(10), s = '';
    crypto.getRandomValues(a); for (var i = 0; i < 10; i++) s += A[a[i] % A.length]; return s;
  }
  function ctx() { return root.ASMModule && ASMModule.imageCtx ? ASMModule.imageCtx() : null; }
  function post(c, body) {
    var x = ctx(); if (!x) return Promise.reject(new Error('no builder'));
    return fetch(x.api + '/locate', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, x.auth), body: JSON.stringify(Object.assign({ code: c }, body)) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.success) throw new Error(j.error || 'HTTP ' + r.status); }); });
  }
  function done(c) { delete mem[c]; var p = pend(); if (p[c]) { delete p[c]; keep(p); } }
  function begin(ready) {
    var x = ctx(); if (!x || x.plan !== 'pro' || !(x.auth && x.auth.Authorization)) return null;
    var c = code(), items = (ready || []).map(function (it) { return { itemId: it.itemId, cat: it.catalogueKey || '', name: it.itemName || '', room: it.roomName || '', inputs: it.inputs || {}, rows: [] }; });
    return {
      code: c,
      loc: function (ix, o) { var R = items[ix].rows; R.push({ c: o.component || '', s: o.subItem || '', w: o.w, h: o.h, q: o.qty, m: o.material || o.color || '', k: o.keys || [] }); return c + '.' + ix + '.' + (R.length - 1); },
      send: function () { var b = { items: items }; mem[c] = b; var p = pend(); p[c] = b; keep(p); return post(c, b).then(function () { done(c); }, function (e) { console.warn('[QR locate] not saved yet:', e.message); }); }
    };
  }
  /* → codes that still are not on the server (their stickers get no QR: a dead QR is worse than none) */
  function flush(codes) {
    var all = Object.assign(pend(), mem), todo = Object.keys(all).filter(function (c) { return codes.indexOf(c) >= 0; }), bad = {};
    return Promise.all(todo.map(function (c) { return post(c, all[c]).then(function () { done(c); }, function (e) { bad[c] = e.message; }); })).then(function () { return bad; });
  }
  function url(loc, piece) {
    var h = location.hostname, local = h === 'localhost' || h === '127.0.0.1';
    return (local ? location.origin + '/' : 'https://easycutlist.com/') + 'l.html?' + loc + '.' + (piece || 1);
  }
  function svg(text, mm) {                          // the QR as one path; needs js/qrcode.js
    var q = qrcode(0, 'M'); q.addData(text); q.make();
    var n = q.getModuleCount(), d = ''; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) { var e = c; while (e + 1 < n && q.isDark(r, e + 1)) e++; d += 'M' + c + ' ' + r + 'h' + (e - c + 1) + 'v1h-' + (e - c + 1) + 'z'; c = e; }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" shape-rendering="crispEdges" style="display:block;width:' + mm + 'mm;height:' + mm + 'mm;background:#fff"><path d="' + d + '" fill="#000"/></svg>';
  }

  root.ECLLocate = { find: find, begin: begin, flush: flush, url: url, svg: svg };
  if (typeof module === 'object' && module.exports) module.exports = root.ECLLocate;
})(typeof window !== 'undefined' ? window : globalThis);
