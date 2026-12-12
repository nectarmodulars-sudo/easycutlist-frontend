/* rule-engines/kitchen-base.js — the kitchen BASE UNITS on the Kitchen Carcass tab
   (the 17 units added Dec 2026). One code, `kbu`, with the unit in the suffix:

     kbu:sh   Base Unit - Shutters + Shelf        kbu:ov   Base Oven Unit
     kbu:op   Base Open Unit - Shelf              kbu:dw   Dishwasher Panel
     kbu:sd   Sink Unit - Drawers                 kbu:np   Narrow Pullout Unit
     kbu:d1s  Base Unit - 1 Drawer + Shutters     kbu:wb   Wicker Basket Unit
     kbu:dr   Base Drawer Unit - 1/2/3/4 Drawers  kbu:bc   Blind Corner Unit
     kbu:hob  Hob Unit - Flap + Drawers           kbu:lc   L Corner Unit
                                                  kbu:cy   Cylinder End Unit
                                                  kbu:we   Worktop Extension - Open

   CONSTRUCTION (same as the sheet):
     sides d × h (full height, to the floor) · bottom w-2t × d sits on the skirting
     top w-2t × d (Gola: d-30) or front + back strips · back Zari (w-20 × h-20-sk,
     in a groove) or Outer (w × h) · skirting sk × w-2t between the sides, 0 = none
   FRONTS: overlay, height FH = h - sk - (Gola 30 : 4), drawers stacked top→bottom
   M on top, then L, then XL; M = 1 part, L = 2, XL = 3 parts of the front height.
   Tandem drawer = bottom + back on metal sides; Wooden = full box on channels. */
(function () {
  'use strict';
  var VERSION = '1.0.0';
  var R = Math.round;

  var INPUTS = {
    W:     { from: ['w', 'width'], def: 800, min: 100 },
    H:     { from: ['h', 'ht', 'height'], def: 720, min: 150 },
    D:     { from: ['d', 'depth'], def: 560, min: 100 },
    ply:   { from: ['ply_thickness', 'ply'], def: 18, min: 6 },
    skirt: { from: ['skirting'], def: 80, min: 0 },
    backT: { from: ['back_thickness'], def: 6, min: 3 },
    backMode: { from: ['back'], def: 'Zari', type: 'str' },
    gola:  { from: ['gola'], def: 'No', type: 'str' },
    sm:    { from: ['shutters_material'], def: 'Material', type: 'str' },
    lside: { from: ['left_side', 'side'], def: 'Off White', type: 'str' },
    rside: { from: ['right_side'], def: 'Off White', type: 'str' },
    nd:    { from: ['doors'], def: 2, round: true, min: 1 },
    shq:   { from: ['shelf_qty'], def: 1, round: true, min: 0 },
    stw:   { from: ['strip_w'], def: 70, min: 0 },
    m:     { from: ['m_drawers'], def: 0, round: true, min: 0 },
    l:     { from: ['l_drawers'], def: 0, round: true, min: 0 },
    xl:    { from: ['xl_drawers'], def: 0, round: true, min: 0 },
    dt:    { from: ['drawer_type'], def: 'Tandem', type: 'str' },
    dh:    { from: ['drawer_ht'], def: 160, min: 40 },
    fl:    { from: ['flap_ht'], def: 120, min: 40 },
    ov:    { from: ['oven_ht'], def: 595, min: 200 },
    db:    { from: ['drawer_below'], def: 'No', type: 'str' },
    pt:    { from: ['pullout_type'], def: 'Spice', type: 'str' },
    bk:    { from: ['baskets'], def: 2, round: true, min: 0 },
    dr:    { from: ['drawers'], def: 0, round: true, min: 0 },
    sw:    { from: ['shutter_w'], def: 450, min: 100 },
    bs:    { from: ['blind_side'], def: 'Left', type: 'str' },
    ft:    { from: ['fitting'], def: 'Shelf', type: 'str' },
    lw:    { from: ['left_arm_w'], def: 900, min: 300 },
    rw:    { from: ['right_arm_w'], def: 900, min: 300 },
    rad:   { from: ['radius'], def: 300, min: 100 }
  };

  var yes = function (s) { return String(s || '').toLowerCase().indexOf('y') === 0; };
  var outer = function (p) { return String(p.backMode || '').toLowerCase().indexOf('outer') === 0; };

  function variantOf(p) {
    var a = String(p._variant || '').trim().toLowerCase();
    if (a) return a;
    var n = String(p._item || '').toLowerCase();
    if (/open unit/.test(n)) return 'op';
    if (/sink/.test(n)) return 'sd';
    if (/1 drawer \+ shutter/.test(n)) return 'd1s';
    if (/drawer unit/.test(n)) return 'dr';
    if (/hob/.test(n)) return 'hob';
    if (/oven/.test(n)) return 'ov';
    if (/dishwasher/.test(n)) return 'dw';
    if (/pullout/.test(n)) return 'np';
    if (/wicker|basket/.test(n)) return 'wb';
    if (/blind/.test(n)) return 'bc';
    if (/l corner/.test(n)) return 'lc';
    if (/cylinder/.test(n)) return 'cy';
    if (/worktop/.test(n)) return 'we';
    return 'sh';
  }

  window.ASM3D.register('kbu', {
    label: 'Kitchen Base Unit',
    category: 'kitchen',
    version: VERSION,
    inputs: INPUTS,
    controls: [
      { id: 'dopen', type: 'range', min: 0, max: 100, val: 0, label: 'Open doors / drawers' },
      { id: 'op', type: 'range', min: 5, max: 100, val: 45, label: 'Front opacity' }
    ],
    newState: function () { return {}; },

    solve: function (p) {
      var v = variantOf(p), notes = [], parts = [], t = p.ply;
      function add(o) { parts.push(o); }
      var W = p.W, H = p.H, D = p.D, sk = Math.max(0, p.skirt || 0);
      var gola = yes(p.gola), IW = W - 2 * t;
      var FH = H - sk - (gola ? 30 : 4);           // front height
      var yF0 = sk + 2;                            // bottom of the fronts
      var zF = D / 2 + t / 2;                      // fronts sit in front of the box
      var openF = (p.dopen || 0) / 100, ang = openF * Math.PI * 0.6;
      var pull = openF * Math.min(420, D - 80);

      /* ── the box ── */
      function shell(o) {
        o = o || {};
        add({ role: 'side', w: t, h: H, d: D, x: -(W - t) / 2, y: H / 2, z: 0,
              tag: 'LEFT SIDE ' + R(D) + '×' + R(H) + ' · ' + p.lside });
        if (!o.noRight)
          add({ role: 'side', w: t, h: H, d: D, x: (W - t) / 2, y: H / 2, z: 0,
                tag: 'RIGHT SIDE ' + R(D) + '×' + R(H) + ' · ' + p.rside });
        add({ role: 'carcass', w: IW, h: t, d: D, x: 0, y: sk + t / 2, z: 0, tag: 'BOTTOM ' + R(IW) + '×' + R(D) });
        if (o.top === 'strips') {
          [[D / 2 - p.stw / 2, 'FRONT'], [-D / 2 + p.stw / 2, 'BACK']].forEach(function (s) {
            add({ role: 'carcass', w: IW, h: t, d: p.stw, x: 0, y: H - t / 2, z: s[0],
                  tag: s[1] + ' STRIP ' + R(p.stw) + '×' + R(IW) });
          });
        } else if (o.top !== 'none') {
          var td = gola ? D - 30 : D;
          add({ role: 'carcass', w: IW, h: t, d: td, x: 0, y: H - t / 2, z: -D / 2 + td / 2,
                tag: 'TOP ' + R(IW) + '×' + R(td) + (gola ? ' · gola' : '') });
        }
        if (!o.noBack) {
          if (outer(p))
            add({ role: 'back', w: W, h: H, d: p.backT, x: 0, y: H / 2, z: -D / 2 - p.backT / 2, tag: 'BACK · outer ' + R(W) + '×' + R(H) });
          else
            add({ role: 'back', w: W - 20, h: H - 20 - sk, d: p.backT, x: 0, y: sk + (H - 20 - sk) / 2 + 10,
                  z: -D / 2 + 10 + p.backT / 2, tag: 'BACK · zari ' + R(W - 20) + '×' + R(H - 20 - sk) });
        }
        if (sk > 0)
          add({ role: 'skirting', w: IW, h: sk, d: t, x: 0, y: sk / 2, z: D / 2 - 40 - t / 2,
                tag: 'SKIRTING ' + R(sk) + '×' + R(IW) });
      }
      var shelfD = outer(p) ? D : D - 30;
      function shelves(n, y0, y1, w, x) {
        for (var i = 1; i <= n; i++)
          add({ role: 'shelf', w: w || IW, h: t, d: shelfD, x: x || 0, y: y0 + (y1 - y0) * i / (n + 1),
                z: D / 2 - shelfD / 2, tag: 'SHELF ' + i + ' ' + R(w || IW) + '×' + R(shelfD) });
      }

      /* ── fronts ── */
      function doors(n, x0, w, y0, h, tag) {
        var dw = w / n;
        for (var i = 0; i < n; i++) {
          var cx = x0 + (i + 0.5) * dw, sgn = n === 1 ? -1 : (i < n / 2 ? -1 : 1);
          var hinge = cx + sgn * dw / 2, cy = y0 + h / 2;
          add({ role: 'door', w: dw - 3, h: h, d: t, x: -sgn * dw / 2, y: 0, z: 0,
                tag: (tag || 'DOOR') + ' ' + R(dw - 3) + '×' + R(h) + ' · ' + p.sm,
                pivot: { x: hinge, y: cy, z: zF, ry: sgn * ang } });
          add({ role: 'knob', shape: 'cyl-z', w: 16, h: 16, d: 24,
                x: cx - sgn * (dw / 2 - 40), y: y0 + h - 70, z: zF + 14 });
        }
      }
      function innerBox(y, h, type, tag, w, x) {
        w = w || IW; x = x || 0;
        var dep = D - 70, zc = D / 2 - 20 - dep / 2 + pull, bw = w - (type === 'Wooden' ? 27 : 68), hh = Math.max(40, h - 52);
        if (type === 'Wooden') {
          [-1, 1].forEach(function (s) {
            add({ role: 'drawer', w: t, h: hh, d: dep - 10, x: x + s * (bw / 2 - t / 2), y: y + 20 + hh / 2, z: zc, tag: tag + ' · wooden side' });
          });
          add({ role: 'drawer', w: bw - 2 * t, h: hh, d: t, x: x, y: y + 20 + hh / 2, z: zc - (dep - 10) / 2 + t / 2, tag: tag + ' · wooden back' });
          add({ role: 'drawer', w: bw - 2 * t, h: hh, d: t, x: x, y: y + 20 + hh / 2, z: zc + (dep - 10) / 2 - t / 2, tag: tag + ' · wooden front' });
          add({ role: 'drawer', w: bw - 20, h: 6, d: dep - 20, x: x, y: y + 23, z: zc, tag: tag + ' · bottom 6mm' });
        } else {
          var bh = h > 220 ? 144 : 66;
          [-1, 1].forEach(function (s) {
            add({ role: 'filler', w: 16, h: bh, d: dep, x: x + s * (bw / 2 + 8), y: y + 20 + bh / 2, z: zc, tag: tag + ' · tandem side (hardware)' });
          });
          add({ role: 'drawer', w: bw - 12, h: bh, d: t, x: x, y: y + 20 + bh / 2, z: zc - dep / 2 + t / 2, tag: tag + ' · tandem back ' + bh });
          add({ role: 'drawer', w: bw, h: t, d: dep, x: x, y: y + 20 + t / 2, z: zc, tag: tag + ' · tandem bottom ' + R(bw) + '×' + R(dep) });
        }
      }
      function facia(y, h, tag, w, x) {
        w = w || W; x = x || 0;
        add({ role: 'door', w: w - 3, h: h - 3, d: t, x: x, y: y + h / 2, z: zF + pull,
              tag: tag + ' FACIA ' + R(w - 3) + '×' + R(h - 3) + ' · ' + p.sm });
        add({ role: 'knob', shape: 'cyl-x', w: Math.min(220, w * 0.35), h: 12, d: 12, x: x, y: y + h - 40, z: zF + pull + 16 });
      }
      /* drawers top→bottom inside the band [y0, y0+fh]; list of [tag, parts] */
      function stack(list, y0, fh, type, w, x) {
        var tot = list.reduce(function (a, b) { return a + b[1]; }, 0), y = y0 + fh;
        list.forEach(function (it, k) {
          var h = fh * it[1] / tot; y -= h;
          facia(y, h, it[0] + ' ' + (k + 1), w, x);
          if (it[2] !== false) innerBox(y, h, type, it[0] + ' ' + (k + 1), w ? w - 2 * t : null, x);
        });
      }
      function mlx() {
        var l = [], i;
        for (i = 0; i < p.m; i++) l.push(['M DRAWER', 1]);
        for (i = 0; i < p.l; i++) l.push(['L DRAWER', 2]);
        for (i = 0; i < p.xl; i++) l.push(['XL DRAWER', 3]);
        return l;
      }
      var dType = String(p.dt || 'Tandem').toLowerCase().indexOf('wood') === 0 ? 'Wooden' : 'Tandem';

      /* ── the units ── */
      if (v === 'sh') {
        shell(); shelves(p.shq, sk + t, H - t); doors(p.nd, -W / 2, W, yF0, FH);
      } else if (v === 'op') {
        shell(); shelves(p.shq, sk + t, H - t);
        notes.push(['ok', 'Open unit — no shutters. Sides and shelf show, so use a finished material.']);
      } else if (v === 'sd') {
        shell({ top: 'strips', noBack: true });
        var ls = mlx(); if (!ls.length) ls = [['L DRAWER', 2], ['L DRAWER', 2]];
        stack(ls, yF0, FH, dType);
        add({ role: 'filler', shape: 'cyl-x', w: 60, h: 50, d: 50, x: 0, y: H - 150, z: -D / 2 + 80, tag: 'SINK WASTE PIPE (drawers need a U-cut)' });
        notes.push(['warn', 'Sink: inner drawers need a U-cut at the back for the waste pipe.']);
      } else if (v === 'd1s') {
        shell();
        var yR = yF0 + FH - p.dh;
        add({ role: 'carcass', w: IW, h: t, d: 100, x: 0, y: yR - t / 2, z: D / 2 - 50, tag: 'RAIL 100 (below drawer)' });
        shelves(p.shq, sk + t, yR - t);
        stack([['TOP DRAWER', 1]], yR, p.dh, dType);
        doors(p.nd, -W / 2, W, yF0, FH - p.dh);
      } else if (v === 'dr') {
        shell();
        var lst = mlx(); if (!lst.length) { lst = [['L DRAWER', 2]]; notes.push(['warn', 'No drawers set — showing 1 L drawer.']); }
        stack(lst, yF0, FH, dType);
      } else if (v === 'hob') {
        shell({ top: 'strips' });
        facia(yF0 + FH - p.fl, p.fl, 'FLAP DOWN');
        var lh = mlx(); if (!lh.length) lh = [['L DRAWER', 2], ['L DRAWER', 2]];
        stack(lh, yF0, FH - p.fl, dType);
        add({ role: 'filler', w: W * 0.7, h: 50, d: D * 0.7, x: 0, y: H + 25, z: 0, tag: 'HOB (appliance)' });
      } else if (v === 'ov') {
        shell({ top: 'strips' });
        var yO = yF0 + FH - p.ov;
        add({ role: 'carcass', w: IW, h: t, d: D - 30, x: 0, y: yO - t / 2, z: 15, tag: 'OVEN SHELF ' + R(IW) + '×' + R(D - 30) });
        add({ role: 'filler', w: W - 10, h: p.ov - 4, d: D - 40, x: 0, y: yO + p.ov / 2, z: 10, tag: 'OVEN (appliance) ' + R(p.ov) + ' high' });
        if (yes(p.db)) stack([['BOTTOM DRAWER', 1]], yF0, yO - yF0, dType);
        else if (yO - yF0 > 10) facia(yF0, yO - yF0, 'FILLER PANEL');
        if (yO - yF0 < 90) notes.push(['warn', 'Only ' + R(yO - yF0) + 'mm under the oven — too low for a drawer; a filler panel is used.']);
      } else if (v === 'dw') {
        add({ role: 'filler', w: W - 10, h: H - sk - 10, d: D - 40, x: 0, y: sk + (H - sk) / 2, z: -20, tag: 'DISHWASHER (appliance)' });
        add({ role: 'door', w: W - 3, h: FH, d: t, x: 0, y: yF0 + FH / 2, z: zF, tag: 'DISHWASHER PANEL ' + R(W - 3) + '×' + R(FH) + ' · ' + p.sm });
        if (sk > 0) add({ role: 'skirting', w: W, h: sk, d: t, x: 0, y: sk / 2, z: D / 2 - 40, tag: 'SKIRTING ' + R(sk) + '×' + R(W) });
        notes.push(['ok', 'Only the panel and skirting are cut — the dishwasher is the box.']);
      } else if (v === 'np') {
        shell();
        facia(yF0, FH, 'PULLOUT SHUTTER');
        var tiers = /bottle/i.test(p.pt) ? 2 : /towel/i.test(p.pt) ? 1 : 3;
        for (var i = 1; i <= tiers; i++)
          add({ role: 'drawer', w: IW - 30, h: 60, d: D - 90, x: 0, y: sk + t + (H - sk - 2 * t) * i / (tiers + 1), z: pull, tag: String(p.pt).toUpperCase() + ' BASKET ' + i + ' (hardware)' });
      } else if (v === 'wb') {
        shell();
        var nB = Math.max(0, p.bk), nD = Math.max(0, p.dr), list = [], k;
        for (k = 0; k < nD; k++) list.push(['DRAWER', 1]);
        for (k = 0; k < nB; k++) list.push(['BASKET', 1, false]);
        if (!list.length) list = [['BASKET', 1, false]];
        stack(list, yF0, FH, dType);
        var hb = FH / list.length, yb = yF0 + FH;
        list.forEach(function (it, j) {
          yb -= hb;
          if (it[2] === false)
            add({ role: 'drawer', w: IW - 40, h: Math.min(200, hb - 60), d: D - 90, x: 0, y: yb + 20 + Math.min(200, hb - 60) / 2, z: pull, tag: 'WICKER BASKET ' + (j + 1) + ' (hardware)' });
        });
      } else if (v === 'bc') {
        shell();
        var shelfQ = String(p.ft || '').toLowerCase() === 'shelf' ? p.shq : 0;
        shelves(shelfQ, sk + t, H - t);
        var left = String(p.bs || 'Left').toLowerCase().indexOf('l') === 0;
        var bw2 = W - p.sw, xBlind = left ? -W / 2 : W / 2 - bw2, xDoor = left ? W / 2 - p.sw : -W / 2;
        add({ role: 'carcass', w: bw2 - 3, h: FH, d: t, x: xBlind + bw2 / 2, y: yF0 + FH / 2, z: zF, tag: 'BLIND PANEL ' + R(bw2) + '×' + R(FH) + ' (behind the next unit)' });
        doors(1, xDoor, p.sw, yF0, FH);
        if (!shelfQ) add({ role: 'drawer', w: Math.min(p.sw, IW) - 60, h: 300, d: D - 100, x: xDoor + p.sw / 2, y: sk + t + 200, z: 0, tag: String(p.ft).toUpperCase() + ' (hardware)' });
        notes.push(['ok', 'Blind part on the ' + (left ? 'left' : 'right') + ' — it sits behind the next unit in the corner.']);
      } else if (v === 'lc') {
        var LW = p.lw, RW = p.rw, xR = LW / 2 - D / 2;     // arm A along x, arm B coming forward on the right
        var zB = -D / 2 + RW / 2;                          // arm B centre (z)
        add({ role: 'side', w: t, h: H, d: D, x: -LW / 2 + t / 2, y: H / 2, z: 0, tag: 'LEFT SIDE · ' + p.lside });
        add({ role: 'side', w: D, h: H, d: t, x: xR, y: H / 2, z: -D / 2 + RW - t / 2, tag: 'RIGHT SIDE · ' + p.rside });
        [['carcass', sk + t / 2, 'BOTTOM'], ['carcass', H - t / 2, 'TOP']].forEach(function (b) {
          add({ role: b[0], w: LW - t, h: t, d: D, x: t / 2, y: b[1], z: 0, tag: b[2] + ' A ' + R(LW - t) + '×' + R(D) });
          add({ role: b[0], w: D, h: t, d: RW - D - t, x: xR, y: b[1], z: D / 2 + (RW - D - t) / 2, tag: b[2] + ' B ' + R(RW - D - t) + '×' + R(D) });
        });
        add({ role: 'back', w: LW - 20, h: H - 20 - sk, d: p.backT, x: 0, y: sk + (H - 20 - sk) / 2 + 10, z: -D / 2 + p.backT / 2, tag: 'BACK A' });
        add({ role: 'back', w: p.backT, h: H - 20 - sk, d: RW - 20, x: LW / 2 - p.backT / 2, y: sk + (H - 20 - sk) / 2 + 10, z: zB, tag: 'BACK B' });
        var fsh = String(p.ft || '').toLowerCase() === 'shelf';
        if (fsh) for (var s = 1; s <= p.shq; s++) {
          var ys = sk + t + (H - sk - 2 * t) * s / (p.shq + 1);
          add({ role: 'shelf', w: LW - t, h: t, d: D - 30, x: t / 2, y: ys, z: -15, tag: 'SHELF A ' + s });
          add({ role: 'shelf', w: D - 30, h: t, d: RW - D - t, x: xR - 15, y: ys, z: D / 2 + (RW - D - t) / 2, tag: 'SHELF B ' + s });
        } else add({ role: 'drawer', shape: 'cyl-y', w: Math.min(LW, RW) * 0.8, h: 30, d: Math.min(LW, RW) * 0.8, x: xR - D / 2, y: H / 2, z: 0, tag: 'CAROUSEL (hardware)' });
        if (sk > 0) {
          add({ role: 'skirting', w: LW - D - t, h: sk, d: t, x: -LW / 2 + t + (LW - D - t) / 2, y: sk / 2, z: D / 2 - 40, tag: 'SKIRTING A' });
          add({ role: 'skirting', w: t, h: sk, d: RW - D - t, x: LW / 2 - D + 40, y: sk / 2, z: D / 2 + (RW - D - t) / 2, tag: 'SKIRTING B' });
        }
        var dA = LW - D - 3, dB = RW - D - 3;
        add({ role: 'door', w: dA, h: FH, d: t, x: -dA / 2, y: 0, z: 0, tag: 'DOOR A ' + R(dA) + '×' + R(FH) + ' · ' + p.sm,
              pivot: { x: -LW / 2 + dA + 2, y: yF0 + FH / 2, z: D / 2 + t / 2, ry: -ang } });
        add({ role: 'door', w: t, h: FH, d: dB, x: 0, y: 0, z: dB / 2, tag: 'DOOR B ' + R(dB) + '×' + R(FH) + ' (L-hinge to A)',
              pivot: { x: LW / 2 - D - t / 2, y: yF0 + FH / 2, z: D / 2 + 2, ry: ang * 0.5 } });
        notes.push(['ok', 'L corner: arm A ' + R(LW) + ' along the back wall, arm B ' + R(RW) + ' along the side wall. Doors A and B are joined with an L-hinge.']);
      } else if (v === 'cy') {
        var Rr = p.rad;
        add({ role: 'side', w: t, h: H, d: Rr, x: -Rr / 2 + t / 2, y: H / 2, z: 0, tag: 'WALL SIDE ' + R(Rr) + '×' + R(H) });
        add({ role: 'side', w: Rr, h: H, d: t, x: 0, y: H / 2, z: -Rr / 2 + t / 2, tag: 'UNIT SIDE ' + R(Rr - t) + '×' + R(H) });
        [[sk + t / 2, 'BOTTOM (quarter round R' + R(Rr) + ')'], [H - t / 2, 'TOP (quarter round R' + R(Rr) + ')']].forEach(function (b) {
          add({ role: 'carcass', w: Rr - t, h: t, d: Rr - t, x: t / 2, y: b[0], z: t / 2, tag: b[1] });
        });
        for (var c = 1; c <= p.shq; c++)
          add({ role: 'shelf', w: Rr - t, h: t, d: Rr - t, x: t / 2, y: sk + t + (H - sk - 2 * t) * c / (p.shq + 1), z: t / 2, tag: 'SHELF ' + c + ' (quarter round)' });
        notes.push(['ok', 'Top, bottom and shelves are cut as a quarter circle of radius ' + R(Rr) + ' — drawn square here; the curved edge is marked in the cut list.']);
      } else if (v === 'we') {
        add({ role: 'side', w: t, h: H, d: D, x: -(W - t) / 2, y: H / 2, z: 0, tag: 'END SIDE · ' + p.lside });
        add({ role: 'carcass', w: W - t, h: t, d: D, x: t / 2, y: sk + t / 2, z: 0, tag: 'BOTTOM' });
        add({ role: 'back', w: W - 20, h: H - 20 - sk, d: p.backT, x: 0, y: sk + (H - 20 - sk) / 2 + 10, z: -D / 2 + 10, tag: 'BACK' });
        for (var e2 = 1; e2 <= p.shq; e2++)
          add({ role: 'shelf', w: W - t, h: t, d: D - 30, x: t / 2, y: sk + t + (H - sk - 2 * t) * e2 / (p.shq + 1), z: 15, tag: 'SHELF ' + e2 });
        if (sk > 0) add({ role: 'skirting', w: W - t, h: sk, d: t, x: t / 2, y: sk / 2, z: D / 2 - 40, tag: 'SKIRTING' });
        add({ role: 'carcass', w: W + 40, h: 30, d: D + 40, x: 0, y: H + 15, z: 0, tag: 'WORKTOP (not cut here)' });
      }

      if (sk === 0 && v !== 'dw') notes.push(['ok', 'No skirting — the unit sits on the floor / legs.']);
      return {
        parts: parts, notes: notes, mount: 0,
        callouts: [],
        geo: { IW: IW, FH: FH, variant: v },
        hud: '<b>Kitchen base unit</b> · ' + v + '<br>W <b>' + R(W) + '</b> · H <b>' + R(H) + '</b> · D <b>' + R(D) +
             '</b><br>front height <b>' + R(FH) + '</b> · skirting <b>' + (sk ? R(sk) : 'none') + '</b> · gola <b>' + (gola ? 'yes' : 'no') + '</b>'
      };
    }
  });
})();
