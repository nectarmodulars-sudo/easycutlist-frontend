/* layout-geom.js: plain geometry for one sheet, no page access.
   A sheet is {L, W, kerf, placed:[{x, y, pw, ph}]} in mm, x along L and y along W. */
(function (root) {
  'use strict';
  var EPS = 0.6;                      // the packer rounds to half a millimetre

  function gap(a, b) { return Math.max(b.x - a.x - a.pw, a.x - b.x - b.pw, b.y - a.y - a.ph, a.y - b.y - b.ph); }
  function inside(p, s) { return p.x >= -EPS && p.y >= -EPS && p.x + p.pw <= s.L + EPS && p.y + p.ph <= s.W + EPS; }
  function clash(a, b, kerf) { return gap(a, b) < kerf - EPS; }

  // Splits pieces at the first straight cut that touches none of them. null = no such cut.
  function split(ps, kerf) {
    for (var ax = 0; ax < 2; ax++) {
      var c = ax ? 'x' : 'y', d = ax ? 'pw' : 'ph';
      var o = ps.slice().sort(function (a, b) { return a[c] - b[c]; }), end = -Infinity;
      for (var i = 0; i < o.length - 1; i++) {
        end = Math.max(end, o[i][c] + o[i][d]);
        if (o[i + 1][c] - end >= kerf - EPS) return { axis: c, end: end, start: o[i + 1][c], a: o.slice(0, i + 1), b: o.slice(i + 1) };
      }
    }
    return null;
  }
  // The pieces that cannot be separated by edge-to-edge cuts ([] = the sheet can be cut)
  function stuck(ps, kerf) {
    if (ps.length < 2) return [];
    var s = split(ps, kerf);
    return s ? stuck(s.a, kerf).concat(stuck(s.b, kerf)) : ps;
  }
  // What is wrong with a sheet: {overlap:[pieces], outside:[pieces], stuck:[pieces], ok}
  function check(s) {
    var over = [], out = s.placed.filter(function (p) { return !inside(p, s); });
    s.placed.forEach(function (a, i) {
      s.placed.forEach(function (b, j) { if (j > i && clash(a, b, s.kerf)) { if (over.indexOf(a) < 0) over.push(a); if (over.indexOf(b) < 0) over.push(b); } });
    });
    var st = over.length ? [] : stuck(s.placed, s.kerf);
    return { overlap: over, outside: out, stuck: st, ok: !over.length && !out.length && !st.length };
  }

  // Empty rectangles that are left after the pieces are cut, blade width taken off. All reachable by edge-to-edge cuts.
  function leftovers(s) {
    var out = [], k = s.kerf || 0;
    function rect(x, y, w, h) { if (w > 1 && h > 1) out.push({ x: x, y: y, w: w, h: h }); }
    function go(ps, x, y, w, h) {
      if (w <= 1 || h <= 1) return;
      if (!ps.length) return rect(x, y, w, h);
      for (;;) {                       // cut off the empty border, biggest strip first
        var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        ps.forEach(function (p) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x + p.pw); y1 = Math.max(y1, p.y + p.ph); });
        var c = [
          { a: (x + w - x1 - k) * h, w: x + w - x1 - k, f: function () { rect(x1 + k, y, x + w - x1 - k, h); w = x1 - x; } },
          { a: (y + h - y1 - k) * w, w: y + h - y1 - k, f: function () { rect(x, y1 + k, w, y + h - y1 - k); h = y1 - y; } },
          { a: (x0 - x - k) * h, w: x0 - x - k, f: function () { rect(x, y, x0 - x - k, h); w = x + w - x0; x = x0; } },
          { a: (y0 - y - k) * w, w: y0 - y - k, f: function () { rect(x, y, w, y0 - y - k); h = y + h - y0; y = y0; } }
        ].filter(function (o) { return o.w > 1; }).sort(function (a, b) { return b.a - a.a; });
        if (!c.length) break;
        c[0].f();
      }
      if (ps.length < 2) return;
      var t = split(ps, k); if (!t) return;
      if (t.axis === 'y') { go(t.a, x, y, w, t.end - y); if (t.start - t.end > 2 * k + 1) rect(x, t.end + k, w, t.start - t.end - 2 * k); go(t.b, x, t.start, w, y + h - t.start); }
      else { go(t.a, x, y, t.end - x, h); if (t.start - t.end > 2 * k + 1) rect(t.end + k, y, t.start - t.end - 2 * k, h); go(t.b, t.start, y, x + w - t.start, h); }
    }
    go(s.placed, 0, 0, s.L, s.W);
    return out;
  }

  // First free place for a piece, top left first. canTurn: also try it turned. Returns {x, y, turned} or null.
  function firstSpot(s, pw, ph, canTurn) {
    var k = s.kerf, xs = [0], ys = [0];
    s.placed.forEach(function (p) { xs.push(p.x + p.pw + k, p.x); ys.push(p.y + p.ph + k, p.y); });
    function uniq(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }).sort(function (m, n) { return m - n; }); }
    xs = uniq(xs); ys = uniq(ys);
    var tries = canTurn && pw !== ph ? [[pw, ph, false], [ph, pw, true]] : [[pw, ph, false]];
    for (var t = 0; t < tries.length; t++) for (var i = 0; i < ys.length; i++) for (var j = 0; j < xs.length; j++) {
      var c = { x: xs[j], y: ys[i], pw: tries[t][0], ph: tries[t][1] };
      if (inside(c, s) && !s.placed.some(function (p) { return clash(c, p, k); }) && !stuck(s.placed.concat(c), k).length)
        return { x: c.x, y: c.y, turned: tries[t][2] };
    }
    return null;
  }

  var api = { inside: inside, clash: clash, check: check, leftovers: leftovers, firstSpot: firstSpot, stuck: stuck };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LayoutGeom = api;
})(this);
