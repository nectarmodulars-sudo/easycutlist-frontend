/* rule-engines/wardrobe-5door.js — 5 door open wardrobe. Rule code: 5dw.

   Three bays: TWO BIG bays (two doors each) and ONE SMALL bay (one door),
   split by two full-height verticals. Every count in the sheet is per bay
   type — a big-bay count applies to EACH big bay — and a big-bay part is cut
   2W/5 wide, so it fits a big bay only; the small bay's parts are W/5.

   From the sheet (Wardrobes, 5 DOOR OPEN WARDROBE):
     Top / Bottom          w-2ply                  x d-20
     Left / Right side     d-20                    x h
     Vertical              d-50                    x h-2ply-skirting    qty 2
     Back                  (w-20)/n                x h-20-skirting      n = ceil((w-20)/1200)
     Big bay fix shelf     w*2/5-1.5ply            x d-50               qty = per bay x 2
     Small bay fix shelf   w/5-ply                 x d-50
     ...removable shelves  same, less shelf_push
     Door 1..5             w/5-2                   x h-skirting
     BIG BAY drawers       facia (bay-4ply)/2-4    ← a PAIR per row, centre filler
     SMALL BAY drawers     facia bay-4ply-4        ← one per row

   Each big side is counted on its own in the sheet: A (BIG) SIDE … and
   B (BIG) SIDE … (A = the first big side from the left).
   SMALL SIDE POSITION (sheet input, RIGHT / CENTER / LEFT) only moves the bay
   and re-hangs the doors; the cut list is the same either way. The 3D toolbar
   has a quick switch to preview the other positions. */
(function () {
  'use strict';
  var WB = window.ASM3D_WB;

  // the 3-door's per-side inputs, plus this item's own labels
  var INPUTS = {};
  Object.keys(WB.INPUTS).forEach(function (k) { INPUTS[k] = WB.INPUTS[k]; });
  function more(key, names) {
    var d = WB.INPUTS[key] || {};
    INPUTS[key] = { from: names.concat(d.from || []), def: d.def != null ? d.def : 0,
                    round: d.round, min: d.min };
  }
  // each big side is counted on its own: A = first big side from the left, B = second
  function num(from, def, min) { return { from: from, def: def, round: true, min: min }; }
  INPUTS.aFix = num(['a_big_side_fix_shelf', 'a_big_siide_fix_shelf'], 0, 0);
  INPUTS.aRem = num(['a_big_side_removable_shelf', 'a_big_siide_removable_shelf'], 0, 0);
  INPUTS.aDq  = num(['a_big_side_small_drawer_qty', 'a_big_side_drawer_qty', 'a_big_siide_drawer_qty'], 0, 0);
  INPUTS.aDh  = { from: ['a_big_side_small_drawer_ht', 'a_big_side_drawer_ht', 'a_big_siide_drawer_ht'], def: 150, min: 60 };
  INPUTS.bFix2 = num(['b_big_side_fix_shelf', 'b_big_siide_fix_shelf'], 0, 0);
  INPUTS.bRem2 = num(['b_big_side_removable_shelf', 'b_big_siide_removable_shelf'], 0, 0);
  INPUTS.bDq2  = num(['b_big_side_small_drawer_qty', 'b_big_side_drawer_qty', 'b_big_siide_drawer_qty'], 0, 0);
  INPUTS.bDh2  = { from: ['b_big_side_small_drawer_ht', 'b_big_side_drawer_ht', 'b_big_siide_drawer_ht'], def: 150, min: 60 };
  // big (full-width) drawers, per big side
  INPUTS.aBq = num(['a_big_side_big_drawer_qty'], 0, 0);
  INPUTS.aBh = { from: ['a_big_side_big_drawer_ht'], def: 200, min: 60 };
  INPUTS.bBq = num(['b_big_side_big_drawer_qty'], 0, 0);
  INPUTS.bBh = { from: ['b_big_side_big_drawer_ht'], def: 200, min: 60 };
  // upper / lower verticals and half shelves, per big side — as on the 2-door
  ['a', 'b'].forEach(function (x) {
    var P = x + '_big_side_', P2 = x + '_big_siide_';
    INPUTS[x + 'Uhs'] = num([P + 'upper_half_shelf', P2 + 'upper_half_shelf'], 0, 0);
    INPUTS[x + 'Lhs'] = num([P + 'lower_half_shelf', P2 + 'lower_half_shelf'], 0, 0);
    INPUTS[x + 'Uv']  = num([P + 'upper_vertical', P2 + 'upper_vertical'], 0, 0);
    INPUTS[x + 'Uvh'] = { from: [P + 'upper_vertical_ht', P2 + 'upper_vertical_ht'], def: 950, min: 100 };
    INPUTS[x + 'Lv']  = num([P + 'lower_vertical', P2 + 'lower_vertical'], 0, 0);
  });
  // the small side uses the 3-door's own names (small_side_fix_shelf, …)
  more('sFix', ['small_bay_fix_shelf']);
  more('sRem', ['small_bay_removable_shelf']);
  more('sDq',  ['small_bay_drawer_qty']);
  more('sDh',  ['small_bay_drawer_ht']);
  INPUTS.sPos = { from: ['small_side_position', 'small_bay_position'], def: 'RIGHT', type: 'str' };

  // the counts for one bay
  function cnt(p, side) {
    if (side === 'B1') return { fix: p.aFix, rem: p.aRem, dq: p.aDq, dh: p.aDh, bq: p.aBq, bh: p.aBh, name: 'A (BIG) SIDE',
                                uhs: p.aUhs, lhs: p.aLhs, uv: p.aUv, uvh: p.aUvh, lv: p.aLv };
    if (side === 'B2') return { fix: p.bFix2, rem: p.bRem2, dq: p.bDq2, dh: p.bDh2, bq: p.bBq, bh: p.bBh, name: 'B (BIG) SIDE',
                                uhs: p.bUhs, lhs: p.bLhs, uv: p.bUv, uvh: p.bUvh, lv: p.bLv };
    return { fix: p.sFix, rem: p.sRem, dq: p.sDq, dh: p.sDh, name: 'SMALL SIDE',
             uhs: 0, lhs: 0, uv: 0, uvh: 0, lv: 0 };
  }

  function orderOf(pos) {
    pos = String(pos || '').toUpperCase();
    if (pos.indexOf('CENT') === 0 || pos === 'MIDDLE') return ['B1', 'S', 'B2'];
    if (pos.indexOf('LEFT') === 0) return ['S', 'B1', 'B2'];
    return ['B1', 'B2', 'S'];
  }

  /* One bay = one stack of levels, the same arrangement as the 3-door:
     hanger space on top, a drawer line (a fix shelf) under it, the bay's
     drawers packed down from the line, the other shelves below. */
  function bayLevels(S, side, p, zone, dlTop) {
    var t = p.ply, lv = [], i, big = (side !== 'S'), C = cnt(p, side);
    var nD = Math.max(0, C.dq);
    var dh = C.dh;
    var nF = Math.max(0, C.fix - 1);                     // one fix shelf IS the line
    var nR = Math.max(0, C.rem);
    var per = big ? 2 : 1, rows = Math.ceil(nD / per);
    for (i = 0; i < rows; i++)
      lv.push({ key: side + '|dr|' + i, kind: 'drawer', h: dh, n: i + 1, col: side,
                wide: Math.min(per, nD - i * per) });
    var nB = Math.max(0, C.bq || 0);
    for (i = 0; i < nB; i++)
      lv.push({ key: side + '|bd|' + i, kind: 'drawer', h: C.bh || 200, n: i + 1, col: side,
                wide: 1, full: true });
    for (i = 0; i < nF; i++)
      lv.push({ key: side + '|fs|' + i, kind: 'shelf', h: t, n: i + 1, col: side });
    for (i = 0; i < nR; i++)
      lv.push({ key: side + '|rs|' + i, kind: 'rshelf', h: t, n: i + 1, col: side });
    var dlKey = side + '|dl';
    if (C.fix > 0) {
      lv.push({ key: dlKey, kind: 'dline', h: t, n: 0, col: side, line: true, def: dlTop + t / 2 });
      S.pin = S.pin || {}; S.pin[dlKey] = 1;
    }
    var y = dlTop;
    lv.forEach(function (e) { if (e.kind === 'drawer') { y -= e.h; e.def = y + e.h / 2; } });
    var sh = lv.filter(function (e) { return e.kind !== 'drawer' && !e.line; });
    sh.forEach(function (e, k) {
      e.def = zone.y0 + (y - 40 - zone.y0) * (sh.length - k) / (sh.length + 1);
    });
    WB.layoutLevels(S, lv, zone.y0, zone.y1);
    return lv;
  }

  function sideOf(u) { return String(u.key).split('|')[0]; }

  window.ASM3D.register('5dw', {
    label: '5-Door Open Wardrobe',
    category: 'wardrobes',
    version: WB.VERSION,
    inputs: INPUTS,
    controls: [
      { id: 'spos', type: 'select', label: 'Small side', val: 'sheet',
        options: [['sheet', 'As in sheet'], ['RIGHT', 'Right'], ['CENTER', 'Center'], ['LEFT', 'Left']] },
      { id: 'dopen', type: 'range', min: 0, max: 100, val: 0, label: 'Door open' },
      WB.DRAW_CTL,
      { id: 'op', type: 'range', min: 5, max: 100, val: 34, label: 'Door opacity' }
    ],
    newState: WB.fresh,
    onInputChange: WB.onInputChange,

    solve: function (p, S) {
      var notes = [], parts = [], t = p.ply;
      function add(o) { parts.push(o); }
      var W = p.W, H = p.H, D = p.D;
      var IW = W - 2 * t, yB = p.skirt + t, yT = H - t, IH = yT - yB;
      var backT = p.backT, zBack = -D / 2 + backT;
      var SD = Math.max(150, D - 50), zS = zBack + SD / 2;
      var remD = Math.max(100, SD - p.push);
      var dzF = D / 2 - t / 2;
      var slide = WB.slideOf(p, SD);

      var pos = (p.spos && p.spos !== 'sheet') ? p.spos : p.sPos;
      var order = orderOf(pos);
      var posName = order[1] === 'S' ? 'center' : order[0] === 'S' ? 'left' : 'right';

      // bay widths from the sheet's shelf lengths: 2 x big + small + 2 verticals = interior
      var bigW = W * 2 / 5 - 1.5 * t, smlW = W / 5 - t;
      var Z = {}, x = -W / 2 + t, vXs = [], slot = 0, slots = {};
      order.forEach(function (side, i) {
        var w = side === 'S' ? smlW : bigW;
        Z[side] = { x: x + w / 2, y0: yB, y1: yT, w: w };
        slots[side] = slot; slot += (side === 'S' ? 1 : 2);
        x += w;
        if (i < 2) { vXs.push(x + t / 2); x += t; }
      });

      WB.shell(add, p, IW, D - 20);

      // back: as many equal panels as the 1200 sheet width needs
      var nb = Math.max(1, Math.ceil((W - 20) / 1200)), bw = (W - 20) / nb;
      var bh = H - 20 - p.skirt, byc = p.skirt + bh / 2;
      for (var b = 0; b < nb; b++)
        add({ role: 'back', w: Math.round(bw), h: bh, d: backT,
              x: -(W - 20) / 2 + bw * (b + 0.5), y: byc, z: zBack - backT / 2,
              tag: nb > 1 ? 'BACK ' + (b + 1) + ' of ' + nb : 'BACK' });

      vXs.forEach(function (vx, i) {
        add({ role: 'vertical', w: t, h: IH, d: SD, x: vx, y: yB + IH / 2, z: zS,
              noV: true, tag: 'VERTICAL ' + (i + 1) + ' (' + Math.round(IH) + ')' });
      });

      var hang = Math.max(250, Math.min(p.hang, IH - 300));
      var dlTop = yT - hang - t;
      var LV = [];

      order.forEach(function (side) {
        var z = Z[side], big = (side !== 'S'), C = cnt(p, side);
        var name = C.name;
        var lv = bayLevels(S, side, p, z, dlTop);
        if (C.fix === 0)
          notes.push(['warn', name + ' has no fix shelf, so nothing caps its drawer line.']);
        if (lv.over > 1)
          notes.push(['err', name + ' needs ' + Math.round(IH + lv.over) + ' and the interior is ' +
            Math.round(IH) + '. Reduce its shelves or drawers.']);
        lv.forEach(function (e) { LV.push(e); });

        lv.forEach(function (e) {
          if (e.kind === 'drawer') {
            var pair = (e.wide === 2);
            var full = !!e.full;
            var fw = (big && !full) ? (z.w - 4 * t) / 2 - 4 : z.w - 4 * t - 4;
            var xs = pair ? [z.x - (fw + t) / 2, z.x + (fw + t) / 2]
                   : (big && !full) ? [z.x - (fw + t) / 2] : [z.x];
            [-1, 1].forEach(function (s2) {
              for (var ff = 0; ff < 2; ff++)
                add({ role: 'filler', w: t, h: e.h, d: remD,
                      x: z.x + s2 * (z.w / 2 - t / 2 - ff * t), y: e.y,
                      z: zBack + remD / 2, tag: 'CHANNEL FILLER · ' + name });
            });
            if (pair)
              add({ role: 'filler', w: t, h: e.h, d: remD - 25, x: z.x, y: e.y,
                    z: zBack + (remD - 25) / 2, tag: 'CENTRE FILLER · ' + name });
            xs.forEach(function (cx, j) {
              var tag = full ? name + ' BIG DRAWER ' + e.n
                      : name + (big ? ' SMALL' : '') + ' DRAWER ' + (big ? (e.n - 1) * 2 + j + 1 : e.n) +
                        (big ? ' · ' + (j ? 'right' : 'left') : '');
              add({ role: 'drawer', w: fw, h: e.h - 4, d: t, x: cx, y: e.y, z: dzF + slide,
                    tag: tag, move: 'sh', key: e.key, lo: e.lo, hi: e.hi,
                    note: pair ? 'The two drawers of a row move together. Right-click to ' +
                                 'put the row elsewhere in this bay.'
                               : 'Right-click to put it elsewhere in this bay.' });
              WB.drawerBox(add, p, { x: cx, y: e.y, zF: dzF + slide, fw: fw, fh: e.h, SD: SD, tag: tag });
              WB.handle(add, { x: cx, y: e.y, z: dzF + slide, out: 1, dir: 'h',
                               len: Math.min(240, fw * 0.45) });
            });
          } else if (e.line) {
            add({ role: 'shelf', w: z.w, h: t, d: SD, x: z.x, y: e.y, z: zS,
                  tag: name + ' FIX SHELF · drawer line' });
          } else {
            var rem = (e.kind === 'rshelf'), dep = rem ? remD : SD;
            add({ role: 'shelf', w: z.w, h: t, d: dep, x: z.x, y: e.y, z: zBack + dep / 2,
                  tag: name + ' ' + (rem ? 'REMOVABLE' : 'FIX') + ' SHELF ' + e.n,
                  move: 'sh', key: e.key, lo: e.lo, hi: e.hi,
                  note: 'Cut ' + Math.round(z.w) + ' wide — it fits a ' + (big ? 'big' : 'small') +
                        ' bay only. Right-click to put it elsewhere in this bay.' });
          }
        });

        /* Upper vertical(s) split the hanger space, lower vertical(s) the part
           under the drawers — the 2-door's arrangement, per big side. Half
           shelves go into those cells (or the two halves when there is no
           vertical), spaced evenly; the sheet cuts them half the side wide. */
        var dBot = dlTop;
        lv.forEach(function (e) { if (e.kind === 'drawer') dBot = Math.min(dBot, e.y - e.h / 2); });
        var bands = [
          { k: 'UPPER', n: Math.max(0, C.uv), hs: Math.max(0, C.uhs),
            y1: yT, y0: Math.max(dlTop + t, yT - (C.uvh || hang)) },
          { k: 'LOWER', n: Math.max(0, C.lv), hs: Math.max(0, C.lhs), y1: dBot, y0: yB }
        ];
        bands.forEach(function (bd) {
          var h = bd.y1 - bd.y0;
          if (h < 80 || (!bd.n && !bd.hs)) return;
          var n = bd.n, cells = Math.max(n + 1, bd.hs ? 2 : 1), cw = (z.w - n * t) / (n + 1);
          if (!n) cw = (z.w - t) / 2;                      // half shelf = half the side
          for (var i = 1; i <= n; i++)
            add({ role: 'vertical', w: t, h: h, d: SD, x: z.x - z.w / 2 + i * (cw + t) - t / 2,
                  y: bd.y0 + h / 2, z: zS, noV: true,
                  tag: name + ' ' + bd.k + ' VERTICAL (' + Math.round(h) + ')' });
          var nc = n ? n + 1 : 2, per = [];
          for (var c2 = 0; c2 < nc; c2++) per.push(0);
          for (var k2 = 0; k2 < bd.hs; k2++) per[k2 % nc]++;
          var dep = Math.max(100, SD - p.push);
          per.forEach(function (cnt2, ci) {
            var cx = n ? z.x - z.w / 2 + cw / 2 + ci * (cw + t)
                       : z.x + (ci ? 1 : -1) * (cw + t) / 2;
            for (var j = 1; j <= cnt2; j++)
              add({ role: 'halfshelf', w: cw, h: t, d: dep, x: cx,
                    y: bd.y0 + h * j / (cnt2 + 1), z: zBack + dep / 2,
                    tag: name + ' ' + bd.k + ' HALF SHELF ' + (ci + 1) + '.' + j });
          });
          if (bd.k === 'LOWER' && n && (C.fix > 1 || C.rem > 0))
            notes.push(['warn', name + ': a lower vertical is drawn, so full-width shelves under the ' +
              'drawers cross it. Use half shelves there, or fewer fix/removable shelves.']);
        });

        if (!C.uv)                       // as the 2-door: no rod once a vertical splits the top
          add({ role: 'rod', shape: 'cyl-x', w: z.w - 40, h: 26, d: 26, x: z.x,
                y: yT - 90, z: zS, tag: name + ' HANGING ROD' });
      });

      /* ── five doors, W/5 each: a big bay's pair is hinged at the bay's two
         outer edges; the small bay's single door hangs on its outer edge
         (the right edge when it sits in the centre). ── */
      var dw = W / 5 - 2, dh = H - p.skirt;
      var ang = ((p.dopen || 0) / 100) * (Math.PI * 0.62);
      var leaves = [];
      order.forEach(function (side) {
        var k = slots[side], x0 = -W / 2 + k * W / 5;
        if (side === 'S') {
          var leftEdge = (order[0] === 'S');
          leaves.push({ hx: leftEdge ? x0 : x0 + W / 5, sgn: leftEdge ? -1 : 1, k: k });
        } else {
          leaves.push({ hx: x0, sgn: -1, k: k });
          leaves.push({ hx: x0 + 2 * W / 5, sgn: 1, k: k + 1 });
        }
      });
      leaves.sort(function (a, b) { return a.k - b.k; });
      leaves.forEach(function (L, i) {
        var piv = { x: L.hx, y: p.skirt + dh / 2, z: D / 2, ry: L.sgn * ang };
        add({ role: 'door', w: dw, h: dh, d: 18, x: -L.sgn * dw / 2, y: 0, z: 9,
              tag: 'DOOR ' + (i + 1), pivot: piv });
        WB.handle(add, { x: -L.sgn * (dw - 55), y: 0, z: 18, out: 1, dir: 'v',
                         len: Math.min(600, dh * 0.35), pivot: piv });
      });

      var zones = { U: { x: 0, y0: dlTop, y1: yT, w: IW } };
      order.forEach(function (s) { zones[s] = Z[s]; });
      return {
        parts: parts, notes: notes,
        callouts: WB.callouts(p, W, H, D / 2, 5),
        LV: LV, floor: yB, ceil: yT,
        zones: zones,
        zoneKeys: [], vM: { B1: 0, B2: 0, S: 0 }, CM: { B1: [], B2: [], S: [] },
        HS: { upper: [], lower: [] }, cols: { L: [], R: [] }, twoCol: true,
        bandOf: function () { return ['B1']; },
        geo: { IW: IW, IH: IH, colW: bigW, SD: SD, yB: yB, yT: yT,
               bigW: bigW, smlW: smlW, hang: hang, dlTop: dlTop },
        hud: 'interior <b>' + Math.round(IW) + '×' + Math.round(IH) +
             '</b> · depth <b>' + Math.round(SD) + '</b><br>big sides <b>2 × ' +
             Math.round(bigW) + '</b> · small side <b>' + Math.round(smlW) +
             '</b> (' + posName + ') · verticals <b>2 × ' + Math.round(IH) +
             '</b><br>hanger space <b>' + Math.round(hang) +
             '</b> · drawer line at <b>' + Math.round(dlTop - yB) + '</b> of <b>' + Math.round(IH) +
             '</b><br>A: <b>' + Math.max(0, p.aDq) + '</b> drawers · <b>' + Math.max(0, p.aFix) +
             '</b> fix · B: <b>' + Math.max(0, p.bDq2) + '</b> drawers · <b>' + Math.max(0, p.bFix2) +
             '</b> fix · small: <b>' + Math.max(0, p.sDq) + '</b> drawers · <b>' + Math.max(0, p.sFix) + '</b> fix'
      };
    },

    // a level reorders inside its own bay only — the parts are cut to that bay
    targets: function (S, u, res) {
      var side = sideOf(u);
      return WB.levelTargets(S, u, {
        LV: (res.LV || []).filter(function (e) { return e.col === side; }),
        floor: res.floor, ceil: res.ceil });
    },
    moveTo: function (S, u, id, res) {
      var side = sideOf(u);
      return WB.levelMoveTo(S, u, id, {
        LV: (res.LV || []).filter(function (e) { return e.col === side; }),
        floor: res.floor, ceil: res.ceil });
    },
    drag: WB.drag
  });
})();
