/* rule-engines/wardrobe-gen.js — every wardrobe on ONE engine (Dec 2026).
   Rule code: "wdg:<id>" — wdg:1dw, wdg:2dw, wdg:3dw, wdg:4dw, wdg:5dw, wdg:6dw,
   wdg:cp2d (2 door centre partition), wdg:slwb (2 door sliding), wdg:sl3 (3 door sliding).

   Ported from the approved "All Wardrobes — New 3D" mock.

   EVERY piece is a LEVEL: it holds its own height, is clamped between its
   neighbours and can be sent to any bay, beside a split vertical, or beside a
   small partition. Pieces: big drawers, small drawer rows, fix / removable
   shelves, half shelves, lockers, outer drawer sets (fronts in the door line),
   split verticals, small partitions. Base: skirting or bottom wheel drawers.

   The cut list is the Master Sheet's. The sheet cannot know where a piece is,
   so this engine writes what each cut needs into HIDDEN inputs (column E "3d"):
   final bay widths, door heights per bay, shelf widths, drawer widths and
   packings, … and the whole arrangement into "Layout 3D", so a reopened
   project comes back exactly as it was. `syncs: true` makes the core write
   them back after every change, even while the 3D tab is closed. The sheet's
   formulas do every cut size, so a calibrated catalogue still applies.

   Coordinates while solving: mm, x from the LEFT outer edge, y from the
   floor, z from the BACK. add() converts to the core's frame (centred, +z to
   the viewer). */
(function () {
  'use strict';

  var VERSION = '2.13.0';
  var SPLIT_MIN = 200, SIDE_MIN = 150;

  function cl(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function q(from, def, o) { var s = { from: from, def: def }; if (o) for (var k in o) s[k] = o[k]; return s; }

  /* ── the wardrobes: settings of this one engine ─────────────────────
     ratio = default bay widths, doors = open (k doors per bay) or sliding (n),
     splits = split verticals a new item starts with, place = where each piece
     starts ([bay, side, 'hi'|'lo']). */
  function UP(IH) { return [IH - 950, IH]; }
  function LOW(IH) { return [0, IH - 950 - 18]; }
  var CFG = {
    '1dw': { name: '1 Door Open', ratio: [1], doors: { type: 'open', per: [1] },
      place: { bd: [[0]], sh: [[0]] } },
    '2dw': { name: '2 Door Open', ratio: [1], doors: { type: 'open', per: [2] }, splits: [{ bay: 0, f: UP }, { bay: 0, f: LOW }],
      place: { bd: [[0, 'L', 'lo']], sd: [[0, 'L', 'lo']], sh: [[0]], hs: [[0, 'L', 'hi'], [0, 'R', 'hi'], [0, 'L', 'hi'], [0, 'R', 'hi'], [0, 'R', 'lo'], [0, 'R', 'lo']] } },
    '3dw': { name: '3 Door Open', joint: true, ratio: [2, 1], doors: { type: 'open', per: [2, 1] },
      place: { bd: [[0], [0], [1]], sh: [[0], [0], [0], [1], [1], [1]] } },
    '4dw': { name: '4 Door Open', ratio: [1, 1], doors: { type: 'open', per: [2, 2] }, splits: [{ bay: 0, f: UP }, { bay: 0, f: LOW }],
      place: { bd: [[1]], sd: [[1]], sh: [[1]], hs: [[0, 'L', 'hi'], [0, 'R', 'hi'], [0, 'L', 'lo'], [0, 'R', 'lo']] } },
    '5dw': { name: '5 Door Open', joint: true, ratio: [2, 2, 1], doors: { type: 'open', per: [2, 2, 1] }, splits: [{ bay: 0, f: UP }, { bay: 0, f: LOW }],
      place: { bd: [[1], [2]], sd: [[1]], sh: [[1], [1], [1], [2], [2], [2]], hs: [[0, 'L', 'hi'], [0, 'R', 'hi'], [0, 'L', 'lo'], [0, 'R', 'lo']] } },
    '6dw': { name: '6 Door Open', ratio: [1, 1, 1], doors: { type: 'open', per: [2, 2, 2] }, splits: [{ bay: 0, f: UP }, { bay: 0, f: LOW }],
      place: { bd: [[1]], sd: [[1]], sh: [[1], [1], [1], [2], [2], [2], [2]], hs: [[0, 'L', 'hi'], [0, 'R', 'hi'], [0, 'L', 'lo'], [0, 'R', 'lo']] } },
    'cp2d': { name: '2 Door Centre Partition', oneLk: true, ratio: [1], doors: { type: 'open', per: [2] }, splits: [{ bay: 0, f: function () { return [0, 1500]; } }],
      place: { bd: [[0, 'R'], [0, 'R'], [0, 'L']], sh: [[0]], hs: [[0, 'L'], [0, 'R'], [0, 'L'], [0, 'R']], lk: [[0, 'L']] } },
    'slwb': { name: '2 Door Sliding', ratio: [1, 1], doors: { type: 'slide', n: 2 }, splits: [{ bay: 0, f: UP }, { bay: 0, f: LOW }],
      place: { bd: [[0, 'L', 'lo']], sd: [[1]], sh: [[1]], hs: [[0, 'L', 'hi'], [0, 'R', 'hi'], [0, 'L', 'hi'], [0, 'R', 'hi'], [0, 'L', 'lo'], [0, 'R', 'lo']] } },
    'sl3': { name: '3 Door Sliding', ratio: [1, 1, 1], doors: { type: 'slide', n: 3 }, splits: [{ bay: 1, f: UP }],
      place: { bd: [[0]], sd: [[2]], sh: [[0], [2], [2]], hs: [[1, 'L'], [1, 'R'], [1, 'L'], [1, 'R']] } }
  };
  /* cabinets and lofts (Dec 2026): the same engine. hang = no skirting, the doors run dext below the bottom;
     cuts = a fix shelf across every bay at half height cuts the doors (hydraulic doors); roll = rolling shutter, no doors,
     full depth; noBottom / noBack / patte = purifier box; frame = framing loft (doors only, as many as "Door qty"). */
  function CAB(name, ratio, per, x) { var c = { fam: 'Cabinets & lofts', hang: true, name: name, ratio: ratio, doors: { type: 'open', per: per }, place: { sh: ratio.map(function (_, b) { return [b]; }) } }; if (x) for (var k in x) c[k] = x[k]; return c; }
  CFG.cab1 = CAB('1 Door Cabinet', [1], [1]); CFG.cab2 = CAB('2 Door Cabinet', [1], [2]); CFG.cab3 = CAB('3 Door Cabinet', [2, 1], [2, 1], { joint: true });
  CFG.cab4 = CAB('4 Door Cabinet', [1, 1], [2, 2]); CFG.cab5 = CAB('5 Door Cabinet', [2, 2, 1], [2, 2, 1], { joint: true }); CFG.cab6 = CAB('6 Door Cabinet', [1, 1, 1], [2, 2, 2]);
  CFG.cabh4 = CAB('4 Half Hyd Doors Cabinet', [1, 1], [1, 1], { cuts: true });
  CFG.cabh2 = CAB('2 Door Hyd (1 up, 1 down)', [1], [1], { cuts: true });
  CFG.cabrs = CAB('Rolling Shutter Cabinet', [1], [1], { roll: true, defSh: 3 });
  CFG.pur = CAB('Purifier Box', [1], [1], { noBottom: true, noBack: true, patte: true });
  CFG.lf1 = CAB('1 Door Loft', [1], [1]); CFG.lf2 = CAB('2 Door Loft', [1], [2]); CFG.lf3 = CAB('3 Door Loft', [2, 1], [2, 1], { joint: true }); CFG.lf4 = CAB('4 Door Loft', [1, 1], [2, 2]);
  CFG.flf = CAB('Framing Loft', [1], [5], { frame: true });
  CFG.cablc = CAB('L Corner Wall Cabinet', [1], [1], { lc: true, wall: true });   // hangs: L shelves, bi-fold doors run dext below the bottom
  /* service tables, TV units, side tables (Dec 2026): the top sits over the sides; a row of drawer fronts runs across
     the top (fs), doors fill the rest down to the skirting less "facia ht extend". drawers = every front is a drawer
     (TV units, side tables): the columns are the bays. */
  function FT(fam, name, ratio, per, x) { var c = { fam: fam, fronts: true, name: name, ratio: ratio, doors: { type: 'open', per: per }, place: { sh: ratio.map(function (_, b) { return [b]; }) } }; if (x) for (var k in x) c[k] = x[k]; return c; }
  var STB = 'Service tables', TVU = 'TV units', SDT = 'Side tables';
  CFG.st1d = FT(STB, '1 Door Service Table', [1], [1]); CFG.st2d = FT(STB, '2 Doors Service Table', [1], [2]);
  CFG.st3d = FT(STB, '3 Doors Service Table', [1, 2], [1, 2]); CFG.st4d = FT(STB, '4 Doors Service Table', [1, 1], [2, 2]);
  CFG.st2dr = FT(STB, '2 Drawers + 2 Doors Service Table', [1], [2], { fs: [{ t: 'drawer', cols: 2 }] });
  CFG.st3dr = FT(STB, '3 Drawers + 3 Doors Service Table', [1, 2], [1, 2], { fs: [{ t: 'drawer', cols: 3 }] });
  CFG.tvde = FT(TVU, 'TV Unit – Equal Drawers', [1, 1, 1, 1], [1, 1, 1, 1], { drawers: 'cols' });
  CFG.tvdm = FT(TVU, 'TV Unit – Small & Big Drawers', [1, 1, 1, 1, 1], [1, 1, 1, 1, 1], { drawers: 'cols', big: true });
  CFG.tvdd = FT(TVU, 'TV Unit – Double Drawer Line', [1, 1, 1, 1, 1], [1, 1, 1, 1, 1], { drawers: 'cols', fdRows: 2, midOpen: true });
  CFG.sd2 = FT(SDT, '2 Drawer Side Table', [1], [1], { drawers: 'rows', rows: 2 }); CFG.sd3 = FT(SDT, '3 Drawer Side Table', [1], [1], { drawers: 'rows', rows: 3 });
  /* tall units: one bay, doors in rows (upper door ht, middle door ht, the lower one takes the rest down to the
     skirting less the extend), 1 or 2 doors across */
  function TU(name, cols, rows) { return { fam: 'Tall units', tall: rows, name: name, ratio: [1], doors: { type: 'open', per: [cols] }, place: { sh: [[0]] } }; }
  CFG.tu33 = TU('Tall Unit – 3 Doors Left, 3 Right', 2, 3); CFG.tu31 = TU('Tall Unit – 3 Doors in 1 Line', 1, 3);
  CFG.tu22 = TU('Tall Unit – 2 Doors Left, 2 Right', 2, 2); CFG.tu11 = TU('Tall Unit – 1 Door Left, 1 Right', 2, 1);
  CFG.tu1 = TU('Tall Unit – 1 Door', 1, 1);
  /* Standard Tall Unit: the front is a grid of doors — nc across, nr down. Pairs of door columns make a bay (an odd
     last column is a 1-door bay). Every row line is a fix shelf in every bay, the doors cut there. Door widths add up
     to W − 3 per door, heights to H − skirting + 20 − 3 per row line (doors run 20 down over the skirting). An empty
     width / height shares what is left. Doors can be merged inside a bay: across (hm) and down (vm). */
  CFG.stsd = { fam: STB, fronts: true, grid: true, name: 'Standard Service Table', ratio: [1], doors: { type: 'open', per: [2] }, place: { sh: [[0]] } };   // rows of doors / drawers / open, bays = pairs of door columns
  CFG.tus = { fam: 'Tall units', grid: true, name: 'Standard Tall Unit', ratio: [1], doors: { type: 'open', per: [2] }, place: { sh: [[0]] } }; CFG.tu21 = TU('Tall Unit – 2 Doors in 1 Line', 1, 2);
  /* kitchen base units (the "kbu" items of the 3D test sheet): one bay, full depth, fronts over the whole width
     from the skirting up to 4 under the top (30 with gola). M drawer = 1 share, L = 2, XL = 3. */
  function KB(name, k, x) { var c = { fam: 'Kitchen base units', kit: k, name: name, ratio: [1], doors: { type: 'open', per: [1] }, place: { sh: [[0]] } }; if (x) for (var q2 in x) c[q2] = x[q2]; return c; }
  CFG.ksh = KB('Base Unit – Shutters + Shelf', 'doors'); CFG.kop = KB('Base Open Unit – Shelf', 'open');
  CFG.ksd = KB('Sink Unit – Drawers', 'drawers', { strips: true, noBack: true }); CFG.kd1s = KB('Base Unit – 1 Drawer + Shutters', 'd1s');
  CFG.kdr = KB('Base Drawer Unit', 'drawers'); CFG.khob = KB('Hob Unit – Flap + Drawers', 'hob', { strips: true });
  CFG.kov = KB('Base Oven Unit', 'oven', { strips: true }); CFG.kdw = KB('Dishwasher Panel', 'panel', { noCarc: true });
  CFG.knp = KB('Narrow Pullout Unit', 'pullout');
  /* Dec 2026: the rest of the kitchen (as in the mock) */
  CFG.ktsu = KB('Carcass with Partition (full top)', 'doors', { ratio: [1, 1], doors: { type: 'open', per: [1, 1] }, place: { sh: [[0], [1]] }, vert: true });
  CFG.kcp = KB('Top Strip Unit with Back', 'doors', { strips: true, ratio: [1, 1], doors: { type: 'open', per: [1, 1] }, place: { sh: [[0], [1]] }, vert: true });
  CFG.ksnk = KB('Sink Unit (doors)', 'doors', { strips: true, noBack: true, sink2: true });
  CFG.kwe = KB('Worktop Extension – Open', 'open', { noTop: true, oneSide: true });
  CFG.kbc = KB('Blind Corner Base Unit', 'doors', { blind: true });
  CFG.klc = KB('L Corner Base Unit', 'lc', { lc: true });
  CFG.kcy = KB('Cylinder End Unit', 'cy', { cy: true }); CFG.ksb = KB('Standard Base Unit', 'std'); CFG.kwb = KB('Wicker Basket Unit', 'baskets');
  var MAXBAY = 3;

  /* ── inputs ──────────────────────────────────────────────────────── */
  var INPUTS = {
    qty: q(['item_qty', 'qty'], 1),
    W: q(['w', 'width', 'left_arm_w', 'radius'], 1800, { min: 200 }),
    WR: q(['right_arm_w'], 900, { min: 300 }),
    nVert: q(['vertical'], -1, { round: true, min: -1, max: 4 }),
    shut: q(['shutters'], 'Doors', { type: 'str' }), lowH: q(['lower_shutter_ht'], 330, { min: 100 }),
    bw: q(['shutter_w'], 450, { min: 150 }), bside: q(['blind_side'], 'Left', { type: 'str' }), fit: q(['fitting'], 'Shelf', { type: 'str' }),
    H: q(['h', 'ht', 'height'], 2100, { min: 200 }),
    D: q(['d', 'depth'], 580, { min: 250 }),
    P: q(['ply_thickness_lrtb_shelves', 'ply_thickness', 'ply'], 18, { min: 6 }),
    SK: q(['skirting', 'skirting_ht'], 75, { min: 0 }),
    base: q(['base'], 'Skirting', { type: 'str' }),
    wHt: q(['bottom_drawer_ht'], 250, { min: 120 }),
    push: q(['shelf_push'], 20, { min: 0, max: 150 }),
    b1: q(['bay_1_width'], 0, { min: 0 }),
    b2: q(['bay_2_width'], 0, { min: 0 }),
    nFx: q(['fix_shelf_qty', 'shelf_qty', 'fix_shelf', 'shelf_qqty'], 0, { round: true, min: 0, max: 16 }),
    dext: q(['door_ht_extend', 'facia_ht_extend'], 0, { min: 0 }),
    TX: q(['extend_top_by', 'top_extend'], 0, { min: 0 }),
    dH: q(['drawer_ht'], 150, { min: 80 }),
    nDw: q(['drawers_qty'], 0, { round: true, min: 0, max: 12 }),
    bigQ: q(['big_drawers_qty'], 0, { round: true, min: 0, max: 6 }),
    bigW: q(['big_drawers_w'], 600, { min: 150 }),
    uH: q(['upper_door_ht', 'upper_door'], 600, { min: 150 }),
    gola: q(['gola'], 'No', { type: 'str' }), gp: q(['g_profile_ht'], 0, { min: 0, max: 100 }), backT: q(['back'], 'Zari', { type: 'str' }), dType: q(['drawer_type', 'tandem_drawer_system'], 'Tandem', { type: 'str' }),
    nD: q(['doors', 'number_of_doors', 'doors_qty'], 2, { round: true, min: 1, max: 8 }), mD: q(['m_drawers'], 0, { round: true, min: 0, max: 6 }), lD: q(['l_drawers'], 0, { round: true, min: 0, max: 4 }),
    xD: q(['xl_drawers'], 0, { round: true, min: 0, max: 3 }), flapH: q(['flap_ht'], 120, { min: 60 }), ovH: q(['oven_ht'], 595, { min: 300 }),
    dBelow: q(['drawer_below'], 'No', { type: 'str' }), nBk: q(['baskets'], 0, { round: true, min: 0, max: 6 }), nWd: q(['drawers'], 0, { round: true, min: 0, max: 6 }),
    strip: q(['strip_w', 'front_strip', 'strip_width_if_strips'], 70, { min: 30 }),
    ut: q(['unit_type'], 'Doors', { type: 'str' }), matD1: q(['door_1', 'door1', 'doors_1', 'door'], '', { type: 'str' }), matD2: q(['door_2', 'door2'], '', { type: 'str' }), matD3: q(['door_3', 'door3'], '', { type: 'str' }), matD4: q(['door_4', 'door4'], '', { type: 'str' }), matD5: q(['door_5', 'door5'], '', { type: 'str' }), matD6: q(['door_6', 'door6'], '', { type: 'str' }), matD7: q(['door_7', 'door7'], '', { type: 'str' }), matD8: q(['door_8', 'door8'], '', { type: 'str' }), matODF: q(['outer_drawer_front', 'external_drawer_facia', 'bottom_drawer_facia'], '', { type: 'str' }), matIDF: q(['inside_drawer_front'], '', { type: 'str' }), matShut: q(['shutters_material'], '', { type: 'str' }), tsys: q(['tandem_system'], 'Hettich InnoTech Atira', { type: 'str' }), topT: q(['top_type', 'top'], 'Full', { type: 'str' }), backReq: q(['back_required', 'back_panel'], 'Yes', { type: 'str' }),
    mH: q(['middle_door_ht'], 700, { min: 150 }),
    nDq: q(['door_qty'], 0, { round: true, min: 0, max: 12 }),
    nRm: q(['removable_shelf_qty', 'removable_shelf'], 0, { round: true, min: 0, max: 16 }),
    nHs: q(['half_shelf_qty'], 0, { round: true, min: 0, max: 12 }),
    nSp: q(['split_vertical_qty'], 0, { round: true, min: 0, max: 4 }),
    nBd: q(['big_drawer_qty'], 0, { round: true, min: 0, max: 10 }),
    bdH: q(['big_drawer_ht'], 200, { min: 100 }),
    sRows: q(['small_drawer_row_qty'], 0, { round: true, min: 0, max: 8 }),
    sHt: q(['small_drawer_ht'], 150, { min: 100 }),
    nXb: q(['outer_drawer_set_qty'], 0, { round: true, min: 0, max: 4 }),
    xN: q(['drawers_per_set'], 1, { round: true, min: 1, max: 6 }),
    xH: q(['outer_drawer_ht'], 200, { min: 100 }),
    nLk: q(['locker_qty'], 0, { round: true, min: 0, max: 3 }),
    lkH: q(['locker_door_ht'], 400, { min: 150 }),
    layout: q(['layout_3d'], '', { type: 'str' })
  };
  var COUNTS = ['nFx', 'nRm', 'nHs', 'nSp', 'nBd', 'sRows', 'nXb', 'nLk', 'b1', 'b2'];
  INPUTS.nFx.raw = INPUTS.nRm.raw = INPUTS.nHs.raw = INPUTS.nSp.raw = INPUTS.nBd.raw = INPUTS.sRows.raw = INPUTS.nXb.raw = INPUTS.nLk.raw = true;

  /* Hidden inputs the 3D writes for the sheet. raw = a count (no unit conversion).
     The same names (as labels) are in the Master Sheet, column E = "3d". */
  var HID = [], LIM = { fx: 10, rm: 6, hs: 6, sv: 4, mp: 8, bd: 6, sr: 4, lk: 3, xs: 4 };
  function hid(name, label, raw) { INPUTS[name] = q([label], 0, { raw: !!raw }); HID.push(name); }
  function key(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); }
  var LBL = {};       // engine name → sheet label (the generator writes the same list)
  function H2(name, label, raw) { LBL[name] = label; hid(name, key(label), raw); }
  (function () {
    var b, j;
    for (b = 1; b <= MAXBAY; b++) {
      H2('bw' + b, 'Bay ' + b + ' final width');
      H2('bs' + b, 'Bay ' + b + ' door span');
      H2('bk' + b, 'Bay ' + b + ' door qty', true);
      for (j = 1; j <= 3; j++) H2('bd' + b + '_' + j, 'Bay ' + b + ' door ' + j + ' ht');
      H2('wc' + b, 'Bay ' + b + ' wheel drawer fronts', true);
      H2('wf' + b, 'Bay ' + b + ' wheel front width');
      H2('wb' + b, 'Bay ' + b + ' wheel box width');
    }
    for (j = 1; j <= LIM.fx; j++) { H2('fxW' + j, 'Fix shelf ' + j + ' width'); H2('fxQ' + j, 'Fix shelf ' + j + ' qty', true); }
    for (j = 1; j <= LIM.rm; j++) { H2('rmW' + j, 'Removable shelf ' + j + ' width'); H2('rmQ' + j, 'Removable shelf ' + j + ' qty', true); }
    for (j = 1; j <= LIM.hs; j++) { H2('hsW' + j, 'Half shelf ' + j + ' width'); H2('hsQ' + j, 'Half shelf ' + j + ' qty', true); }
    for (j = 1; j <= LIM.sv; j++) H2('svH' + j, 'Split vertical ' + j + ' ht');
    for (j = 1; j <= LIM.mp; j++) H2('mpH' + j, 'Small partition ' + j + ' ht');
    for (j = 1; j <= LIM.lk; j++) H2('lkW' + j, 'Locker ' + j + ' width');
    ['bd', 'sr'].forEach(function (t) {
      var nm = t === 'bd' ? 'Big drawer ' : 'Small drawer row ';
      for (j = 1; j <= LIM[t]; j++) {
        H2(t + 'W' + j, nm + j + ' width'); H2(t + 'H' + j, nm + j + ' ht');
        H2(t + 'L' + j, nm + j + ' left packing', true); H2(t + 'R' + j, nm + j + ' right packing', true);
        H2(t + 'Q' + j, nm + j + ' qty', true);
      }
    });
    for (j = 1; j <= LIM.xs; j++) {
      H2('xsW' + j, 'Outer set ' + j + ' width'); H2('xsF' + j, 'Outer set ' + j + ' front width');
      H2('xsH' + j, 'Outer set ' + j + ' front ht'); H2('xsC' + j, 'Outer set ' + j + ' fronts per drawer', true);
      H2('xsN' + j, 'Outer set ' + j + ' drawers', true); H2('xsB' + j, 'Outer set ' + j + ' shelves', true);
      H2('xsS' + j, 'Outer set ' + j + ' drawer space');
      H2('xsQ' + j, 'Outer set ' + j + ' qty', true);
    }
  })();

  /* ── state ───────────────────────────────────────────────────────── */
  function fresh() {
    return { y: {}, col: {}, side: {}, pin: {}, h: {}, zsig: {}, noDs: {}, fx: {}, xn: {}, xh: {}, xm: {}, mz: {}, pk: {},
      ratio: null, per: null, mp: [], sp: null, wc: null, shN: null, cnt: {}, loaded: false, mat: {}, noDr: {}, glOff: {}, xsh: {}, lkh: {} };
  }
  var KEEP = ['grid', 'y', 'col', 'side', 'pin', 'h', 'noDs', 'fx', 'xn', 'xh', 'xm', 'mz', 'pk', 'ratio', 'per', 'mp', 'sp', 'wc', 'shN', 'cut', 'fs', 'fsSig', 'dw', 'bt', 'dk', 'bs', 'bw', 'lc', 'cy', 'mat', 'fdr', 'noDr', 'glOff', 'xsh', 'flOn', 'flW', 'flT', 'flG', 'fsKey', 'lkh'];
  function save(S) {
    var o = { v: 2 };
    KEEP.forEach(function (k) {
      var v = S[k];
      if (k === 'y') { var y = {}; Object.keys(v).forEach(function (n) { y[n] = r1(v[n]); }); v = y; }
      if (k === 'sp' && v) v = v.filter(function (s) { return !s.auto; }).map(function (s) { return [s.bay, r1(s.vb), r1(s.vt), s.lw == null ? null : r1(s.lw)]; });
      if (k === 'mp') v = v.map(function (m) { return { on: m.on, zk: m.zk, off: m.off, id: m.id }; });
      o[k] = v;
    });
    var xc = {};
    COUNTS.forEach(function (c) { if (!hasBox(c) && S.cnt[c] != null) xc[c] = S.cnt[c]; });
    if (Object.keys(xc).length) o.xc = xc;
    return JSON.stringify(o);
  }
  function load(S, txt) {
    try {
      var o = JSON.parse(txt);
      if (!o || o.v !== 2) return false;
      KEEP.forEach(function (k) { if (o[k] !== undefined) S[k] = o[k]; });
      if (S.sp) S.sp = S.sp.map(function (a) { return { bay: a[0], vb: a[1], vt: a[2], lw: a[3] }; });
      ['y', 'col', 'side', 'pin', 'h', 'noDs', 'fx', 'xn', 'xh', 'xm', 'mz', 'pk'].forEach(function (k) { if (!S[k]) S[k] = {}; });
      if (S.fs && S.fsKey == null) S.fsKey = 'keep';      // saved before 22 Dec: the fronts as they were saved, not rebuilt
      if (!S.mp) S.mp = [];
      if (!S.mat) S.mat = {};
      ['noDr', 'glOff', 'xsh'].forEach(function (k) { if (!S[k]) S[k] = {}; });
      if (o.xc) Object.keys(o.xc).forEach(function (c) { if (!hasBox(c) && S.cnt[c] == null) S.cnt[c] = o.xc[c]; });
      return true;
    } catch (e) { return false; }
  }

  /* ── module-level "current item" (one solve at a time) ──────────────── */
  var S = null, I = null, C = null, R = null;
  function gridDef() {
    if (C.fronts) return { nc: 2, nr: 2, w: [], h: [I.dH || 150], vm: {}, hm: {}, rt: ['drawer', 'door'], bw: [] };   // Standard Service Table: a drawer row over a door row
    return { nc: 2, nr: 3, w: [], h: [], vm: {}, hm: {} };
  }
  function share(n, fixed, total) {
    var f = [], used = 0, free = 0, i;
    for (i = 0; i < n; i++) { f.push(fixed[i]); if (fixed[i] > 0) used += fixed[i]; else free++; }
    var each = free ? (total - used) / free : 0;
    return { vals: f.map(function (v) { return v > 0 ? v : each; }), each: each, free: free, used: used };
  }
  /* The bays of a Standard Service Table can change with the front types (two drawer columns = two bays). What was put
     in a bay stays with its fronts: grid.bs remembers the bays the pieces were placed for (none = pairs, before 23 Dec). */
  function keepBays() {
    var g = gridCalc(), now = g.bays, G = S.grid, old = G.bs, c;
    if (!old) { old = []; for (c = 0; c < g.nc; c += g.fpbRaw) old.push(g.fpbRaw === 2 && c + 1 < g.nc ? [c, c + 1] : [c]); }
    G.bs = now;
    if (JSON.stringify(old) === JSON.stringify(now)) return;
    var lb = old[old.length - 1], ln = now[now.length - 1]; if (lb[lb.length - 1] !== ln[ln.length - 1]) return;      // fronts across changed: as before
    function to(b) { var o = old[b]; return o ? g.bayOf[o[0]] : b; }
    Object.keys(S.col || {}).forEach(function (k) { if (S.col[k] != null) S.col[k] = to(S.col[k]); });
    (S.sp || []).forEach(function (q) { q.bay = to(q.bay); });
    (S.mp || []).forEach(function (m) { if (/^\d+:/.test(String(m.zk))) m.zk = String(m.zk).replace(/^\d+/, function (b) { return to(+b); }); });
    if ((G.bw || []).some(function (v) { return v > 0; })) {
      var bw = now.map(function (cs) { var v = 0; old.forEach(function (o, i) { if (o.indexOf(cs[0]) >= 0 && G.bw[i] > 0 && cs.length <= o.length) v = G.bw[i] * cs.length / o.length; }); return v; });
      G.bw = bw;
    }
  }
  function gridCalc() {
    var G = S.grid || (S.grid = gridDef()), W = I.W, H = I.H, SK = I.SK || 0, nc = G.nc, nr = G.nr, warns = [];
    // Standard Service Table (fronts): the fronts run from 2 under the top down to the skirting less the extend
    var FT0 = C.fronts ? H - (I.P || 18) - 2 : H, FB0 = C.fronts ? SK - (I.dext || 0) : SK - 20;
    var TW = W - 3 * nc, TH = FT0 - FB0 - 3 * (nr - 1), RT = [], r9;
    for (r9 = 0; r9 < nr; r9++) RT.push(C.grid ? (/^(door|drawer|open)$/.test((G.rt || [])[r9]) ? G.rt[r9] : 'door') : 'door');
    var bays = [], bayOf = [], c, r;
    // fronts per bay: 2 (a partition every 2 fronts), 1 (a partition between every front); auto: wide fronts (500+) each get their own bay
    var FPB = G.fpb === 1 || G.fpb === 2 ? G.fpb : (C.fronts && TW / nc >= 500 ? 1 : 2);
    /* auto, Standard Service Table (23 Dec): two columns with only drawers do not share a bay — a full vertical partition
       stands between them, not a short drawer vertical. A pair with a door / open front stays one bay. */
    function onlyDrw(x) { for (var q = 0; q < nr; q++) { if (q && G.vm && G.vm[x + ':' + (q - 1)]) continue; var t9 = (G.ct || {})[q + ':' + x]; if ((/^(door|drawer|open)$/.test(t9) ? t9 : RT[q]) !== 'drawer') return false; } return true; }
    function apart(x) { return !!C.fronts && G.fpb !== 2 && onlyDrw(x) && onlyDrw(x + 1) && !Object.keys(G.hm || {}).some(function (k) { return G.hm[k] && +k.split(':')[1] === x; }); }
    for (c = 0; c < nc; c += FPB) { var bb = FPB === 2 && c + 1 < nc ? [c, c + 1] : [c]; (bb.length > 1 && apart(c) ? [[c], [c + 1]] : [bb]).forEach(function (b1) { b1.forEach(function (x) { bayOf[x] = bays.length; }); bays.push(b1); }); }
    /* 31 Dec: fronts joined across a bay partition (top or bottom rows). The two bays become one; the partition
       stays for the other rows as a split vertical up to (down to) the door-line shelf, which runs across. */
    var AUTO = [];
    for (var bj = bays.length - 2; bj >= 0; bj--) {
      var cL = bays[bj][bays[bj].length - 1], mr = [];
      for (var q8 = 0; q8 < nr; q8++) if (G.hm && G.hm[q8 + ':' + cL]) mr.push(q8);
      if (!mr.length) continue;
      var top8 = mr[0] === 0, bot8 = mr[mr.length - 1] === nr - 1;
      if (mr[mr.length - 1] - mr[0] + 1 !== mr.length || (mr.length < nr && !top8 && !bot8)) { warns.push('Fronts joined across a partition must be the top or the bottom row(s) — the partition stays.'); continue; }
      if (mr.length < nr && AUTO.some(function (a) { return bays[bj + 1].indexOf(a.c) >= 0; })) { warns.push('Only one partition per bay can be joined across — the partition stays.'); continue; }
      bays.splice(bj, 2, bays[bj].concat(bays[bj + 1]));
      if (mr.length < nr) AUTO.push({ c: cL, r0: top8 ? mr[mr.length - 1] + 1 : 0, r1: top8 ? nr - 1 : mr[0] - 1 });
    }
    if (AUTO.length || bays.length !== bayOf.filter(function (v, i, a) { return a.indexOf(v) === i; }).length) bays.forEach(function (b2, i2) { b2.forEach(function (x) { bayOf[x] = i2; }); });
    AUTO.forEach(function (a) { a.bay = bayOf[a.c]; a.cs = bays[a.bay]; });
    // a typed bay width: its doors share it (a door's own width still wins)
    var wFix = []; for (c = 0; c < nc; c++) wFix.push(G.w[c]);
    (G.bw || []).forEach(function (bw, b) { var cs = bays[b]; if (!(bw > 0) || !cs) return; var own = 0, nfree = 0; cs.forEach(function (x) { if (G.w[x] > 0) own += G.w[x] + 3; else nfree++; }); if (nfree) cs.forEach(function (x) { if (!(G.w[x] > 0)) wFix[x] = (bw - own) / nfree - 3; }); });
    var sw = share(nc, wFix, TW), sh = share(nr, G.h, TH);
    if (sw.used > TW + 0.5 || (sw.free && sw.each < 150)) warns.push('Door widths: the typed widths leave ' + Math.round(TW - sw.used) + ' mm for ' + sw.free + ' door(s).');
    if (!sw.free && Math.abs(sw.used - TW) > 0.5) warns.push('Door widths add up to ' + Math.round(sw.used) + ' — they should add up to ' + Math.round(TW) + ' (W − 3 per door). Leave one box empty to take the rest.');
    if (C.grid && RT.some(function (t, i) { return t === 'drawer' && sh.vals[i] < 100; })) warns.push('A drawer row is less than 100 mm high.');
    if (sh.used > TH + 0.5 || (sh.free && sh.each < 150)) warns.push('Door heights: the typed heights leave ' + Math.round(TH - sh.used) + ' mm for ' + sh.free + ' row(s).');
    if (!sh.free && Math.abs(sh.used - TH) > 0.5) warns.push('Door heights add up to ' + Math.round(sh.used) + ' — they should add up to ' + Math.round(TH) + '. Leave one box empty to take the rest.');
    var ws = sw.vals, hs = sh.vals, xs = [], ys = [], x = 1.5, y = FT0;
    ws.forEach(function (w) { xs.push(x); x += w + 3; }); hs.forEach(function (h) { ys.push(y - h); y -= h + 3; });
    var CH = G.ch || {}, colOwn = []; for (c = 0; c < nc; c++) colOwn.push(Object.keys(CH).some(function (k) { return +k.split(':')[0] === c && +CH[k] > 0; }));
    var par = []; for (var i = 0; i < nc * nr; i++) par.push(i);
    function fd(i) { return par[i] === i ? i : (par[i] = fd(par[i])); }
    function id(r, c) { return r * nc + c; }
    Object.keys(G.hm).forEach(function (k) { if (!G.hm[k]) return; var a = k.split(':').map(Number); if (a[0] < nr && a[1] + 1 < nc && bayOf[a[1]] === bayOf[a[1] + 1]) par[fd(id(a[0], a[1]))] = fd(id(a[0], a[1] + 1)); });
    Object.keys(G.vm).forEach(function (k) { if (!G.vm[k]) return; var a = k.split(':').map(Number); if (a[0] < nc && a[1] + 1 < nr && (RT[a[1]] === RT[a[1] + 1] || colOwn[a[0]])) par[fd(id(a[1], a[0]))] = fd(id(a[1] + 1, a[0])); });
    var groups = {}; for (r = 0; r < nr; r++) for (c = 0; c < nc; c++) { var g = fd(id(r, c)); (groups[g] = groups[g] || []).push([r, c]); }
    var regions = [], bad = false;
    Object.keys(groups).forEach(function (k) {
      var cs = groups[k], r0 = 99, r1x = -1, c0 = 99, c1 = -1;
      cs.forEach(function (v) { r0 = Math.min(r0, v[0]); r1x = Math.max(r1x, v[0]); c0 = Math.min(c0, v[1]); c1 = Math.max(c1, v[1]); });
      if ((r1x - r0 + 1) * (c1 - c0 + 1) !== cs.length) bad = true;
      var w = 0, h = 0; for (c = c0; c <= c1; c++) w += ws[c]; w += 3 * (c1 - c0); for (r = r0; r <= r1x; r++) h += hs[r]; h += 3 * (r1x - r0);
      regions.push({ r0: r0, r1: r1x, c0: c0, c1: c1, x: xs[c0], w: w, y: ys[r1x], h: h, b: bayOf[c0] });
    });
    regions.sort(function (a, b) { return a.r0 - b.r0 || a.c0 - b.c0; });
    /* a column's own front heights (G.ch 'col:row0', the Row qty boxes): typed ones kept, the others of that column
       share what is left in proportion; only for a column whose fronts are not joined across to the next column */
    var FH = FT0 - FB0;
    for (c = 0; c < nc; c++) {
      if (!colOwn[c]) continue;
      var cr = regions.filter(function (q) { return q.c0 <= c && q.c1 >= c; });
      if (cr.some(function (q) { return q.c0 !== q.c1; })) { colOwn[c] = false; continue; }
      cr.sort(function (a, b) { return a.r0 - b.r0; });
      var avail = FH - 3 * (cr.length - 1), fixH = 0, freeDef = 0;
      cr.forEach(function (q) { q.own = +CH[c + ':' + q.r0] > 0 ? +CH[c + ':' + q.r0] : 0; if (q.own) fixH += q.own; else freeDef += q.h; });
      var kq = freeDef > 0 ? Math.max(0, avail - fixH) / freeDef : 0;
      if (fixH > avail + 0.5 || (freeDef > 0 && kq * freeDef < 60 * cr.filter(function (q) { return !q.own; }).length)) warns.push('Column ' + (c + 1) + ': its front heights do not fit (' + Math.round(avail) + ' mm).');
      var yq = FT0; cr.forEach(function (q) { q.h = q.own || q.h * kq; q.y = yq - q.h; yq -= q.h + 3; });
    }
    // fix shelves behind the fronts, per bay: every row line; a bay with its own column heights: the lines all its columns share
    var lines = bays.map(function (cs) {
      var own = cs.some(function (x) { return colOwn[x]; });
      if (!own) { var L0 = []; for (var rr = 0; rr + 1 < nr; rr++) L0.push({ i: rr, y: ys[rr] }); return L0; }
      var per = cs.map(function (x) { return regions.filter(function (q) { return q.c0 <= x && q.c1 >= x; }).sort(function (a, b) { return a.r0 - b.r0; }).slice(0, -1).map(function (q) { return { i: q.r1, y: q.y }; }); });
      return per[0].filter(function (l) { return per.every(function (pl) { return pl.some(function (m) { return Math.abs(m.y - l.y) < 1; }); }); });
    });
    // a front can differ from its row (G.ct 'row:col' → door / drawer / open)
    var dn9 = 0; regions.forEach(function (rg) { var o9 = C.grid && (G.ct || {})[rg.r0 + ':' + rg.c0]; rg.t = /^(door|drawer|open)$/.test(o9) ? o9 : RT[rg.r0]; if (rg.t === 'door') rg.no = ++dn9; });
    if (bad) warns.push('A merged door must be a rectangle — undo the last merge.');
    return { auto: AUTO, nc: nc, nr: nr, w: G.w, h: G.h, vm: G.vm, hm: G.hm, ws: ws, hs: hs, xs: xs, ys: ys, TW: TW, TH: TH, bays: bays, bayOf: bayOf, fpbRaw: FPB, regions: regions, warns: warns, W: W, H: H, SK: SK, fronts: !!C.fronts, typed: !!C.grid, rt: RT, bw: (G.bw || []).slice(), fpb: G.fpb || 0, fpbNow: bays.every(function (b1) { return b1.length === 1; }) ? 1 : FPB, ct: G.ct || {}, ch: CH, lines: lines, FT0: FT0, FB0: FB0 };
  }
  function stdKind() { var u = String(I.ut || 'Doors').toLowerCase(); return /^2/.test(u) ? 't2' : /^3/.test(u) ? 't3' : /bottle|pullout|bpo/.test(u) ? 'bpo' : /carcass|none|only/.test(u) ? 'none' : 'doors'; }
  /* ── kitchen fronts (as in the mock): a stack of front rows from the top down. A row has a fixed height h
     or a share u of what is left (M drawer 1, L 2, XL 3); cols = fronts side by side. Rows of the Standard Base
     Unit belong to a bay (bay) or to one door column of a bay (col) and stack on their own there. ── */
  var M1 = { t: 'drawer', u: 1 }, L2 = { t: 'drawer', u: 2 }, X3 = { t: 'drawer', u: 3 };
  function DOOR(c) { return { t: 'door', u: 1, cols: c }; }
  function cp(x) { return JSON.parse(JSON.stringify(x)); }
  /* Tandem systems — cutting rules from the makers' catalogues (16 mm bottom and back).
     nl = runner lengths, md = extra depth the runner needs behind it, bb / rb = bottom / back width from the
     inside width lw, bl = bottom length from the runner length, bh = system back heights. */
  function EBof(P) { return P <= 16 ? 12.5 : P <= 18 ? 10.5 : 9.5; }   // Hettich installation width per side thickness
  var TANDEM = {
    atira: { n: 'Hettich InnoTech Atira', nl: [260, 300, 350, 420, 470, 520, 620], md: 3, bb: function (lw, P) { return lw - 2 * EBof(P) - 51.5; }, rb: function (lw, P) { return lw - 2 * EBof(P) - 63; }, bl: function (nl) { return nl + 10; }, bh: [70, 144, 176] },
    blum: { n: 'Blum Tandembox antaro', nl: [270, 300, 350, 400, 450, 500, 550, 600, 650], md: 3, bb: function (lw) { return lw - 75; }, rb: function (lw) { return lw - 87; }, bl: function (nl) { return nl - 24; }, bh: [84, 116, 167, 199] },
    legra: { n: 'Blum Legrabox', nl: [270, 300, 350, 400, 450, 500, 550, 600, 650], md: 3, bb: function (lw) { return lw - 38; }, rb: function (lw) { return lw - 35; }, bl: function (nl) { return nl - 10; }, bh: [63, 101, 148] },
    alto: { n: 'Häfele Alto Slim', nl: [270, 300, 350, 400, 450, 500, 550], md: 5, bb: function (lw) { return lw - 75; }, rb: function (lw) { return lw - 87; }, bl: function (nl) { return nl - 24; }, bh: [68, 110, 161] },
    ebco: { n: 'Ebco Slim', nl: [350, 400, 450, 500, 550], md: 5, bb: function (lw) { return lw - 75; }, rb: function (lw) { return lw - 87; }, bl: function (nl) { return nl - 10; }, bh: [68, 100, 151] },
    espro: { n: 'Espro Slim Box', nl: [400, 450, 500, 550], md: 5, bb: function (lw) { return lw - 75; }, rb: function (lw) { return lw - 87; }, bl: function (nl) { return nl - 10; }, bh: [68, 100, 151] },
    v8: { n: 'Grass Vionaro V8', nl: [270, 300, 350, 400, 450, 500, 550, 600, 650], md: 3, bb: function (lw) { return lw - 22; }, rb: function (lw) { return lw - 32; }, bl: function (nl) { return nl - 27; }, bh: [72, 89, 121] }
  };
  var TSYS_LIST = ['atira', 'blum', 'legra', 'alto', 'ebco', 'espro', 'v8'];
  function tsysKey(v) {
    var s = String(v || '').toLowerCase();
    return /legra/.test(s) ? 'legra' : /blum|tandembox|antaro/.test(s) ? 'blum' : /alto|h.fele|hafele/.test(s) ? 'alto' : /ebco/.test(s) ? 'ebco' :
      /espro/.test(s) ? 'espro' : /grass|vionaro|v8/.test(s) ? 'v8' : 'atira';
  }
  function NLof(lt, T) { for (var i = T.nl.length - 1; i >= 0; i--) if (T.nl[i] + T.md <= lt) return T.nl[i]; return T.nl[0]; }
  function tandemCut(lw, P, D, noBack, rh, tk) {
    var T = TANDEM[tk] || TANDEM.atira, nl = NLof(D - (noBack ? 0 : 8), T), bh = T.bh[0];
    T.bh.forEach(function (h) { if (h <= rh - 60) bh = h; });
    return { TBW: r1(T.bb(lw, P)), TBL: r1(T.bl(nl)), TRW: r1(T.rb(lw, P)), TRH: bh, NL: nl };
  }
  var FTN = { door: 'Door', drawer: 'Drawer', basket: 'Basket', flap: 'Flap-down', pullout: 'Pullout', oven: 'Oven gap', filler: 'Filler', panel: 'Panel', open: 'Open (no front)', gdoor: 'Glass / profile door', gola: 'Gola channel (30 mm, no rail)' };
  function ftName(r) { return r.t === 'drawer' && C.kit && !r.h ? ({ 1: 'M drawer', 2: 'L drawer', 3: 'XL drawer' }[r.u] || 'Drawer') : (FTN[r.t] || r.t); }
  /* Gola (handle-less), 22 Dec: the L channel under the top opens the first front of a column. Every other front that
     opens needs a C channel at its own top or bottom edge. From the bottom up: a front without one gets the channel
     over it, which serves the front above it too (2 fronts: between 1 and 2; 3: between 2 and 3; 4: 1|2 and 3|4).
     GCH = what the channel takes from the front heights (with the 3 mm gap: 30 open). */
  var GCH = 27;
  function golaOn() { return /^yes/i.test(String(I.gola)); }
  function golaJoints(ts) {           // ts = front types top down → {row: 1} where a channel runs over that row
    var o = {}, i = ts.length - 1;
    while (i >= 1) { if (/^(door|door2|gdoor|drawer|basket|flap|pullout)$/.test(ts[i])) { o[i] = 1; i -= 2; } else i--; }
    return o;
  }
  /* G profile (25 Dec): an aluminium handle profile on the top edge of every shutter and facia. "G Profile ht" is
     taken off each front's cut height; its row, the drawer box and the carcass stay as they are. Not with gola. */
  function gProf(t) { return !C.wall && !golaOn() && +I.gp > 0 && (/^(door|gdoor|drawer|basket|flap|pullout)$/.test(t) || C.kit === 'panel') ? +I.gp : 0; }
  function frontH(f) { return f.rh - (/^(door|panel|pullout|gdoor)$/.test(f.r.t) ? 0 : 3) - gProf(f.r.t); }
  /* the profile as thin boxes on the shutter's top edge: back plate, foot on the edge, front lip */
  function gStrip(w, h) { return [{ y: 0, h: h, z: 0, d: 2 }, { y: 0, h: 2, z: 2, d: 16 }, { y: 0, h: Math.round(h * 0.45), z: 18, d: 2 }]; }
  function golaLoss(ts) { return golaOn() ? GCH * Object.keys(golaJoints(ts)).length : 0; }
  function moveMat(f) {               // the fronts' own laminates follow them when rows are taken out / put in: f(old row) → new row or -1
    var m = S.mat || {}, o = {};
    Object.keys(m).forEach(function (k) { var a = k.split(':'); if (a[0] !== 'fs') { o[k] = m[k]; return; } var n = f(+a[1]); if (n >= 0) { a[1] = n; o[a.join(':')] = m[k]; } });
    S.mat = o;
  }
  function stdFronts(ut, nD) { return cp({ doors: [DOOR(nD || 2)], t2: [L2, L2], t3: [M1, M1, L2], bpo: [{ t: 'pullout', u: 1 }], none: [] }[ut] || []); }
  /* the other kitchen units: their fronts from the item's own inputs (the 3D card can change them after) */
  function kitFronts(kt) {
    var rows = [], i;
    function drw() { for (i = 0; i < I.mD; i++) rows.push(cp(M1)); for (i = 0; i < I.lD; i++) rows.push(cp(L2)); for (i = 0; i < I.xD; i++) rows.push(cp(X3)); }
    if (kt === 'doors') {
      var nc = C.vert ? RAT().length : C.blind ? 1 : Math.max(1, I.nD), sh = String(I.shut || '');
      if (/^2/.test(sh)) { rows.push(DOOR(nc)); rows.push({ t: 'door', h: I.lowH, cols: nc }); }          // 2 shutters: upper + lower
      else if (/^3/.test(sh)) { rows.push(DOOR(nc)); rows.push(DOOR(nc)); rows.push({ t: 'door', h: I.lowH, cols: nc }); }
      else rows.push(DOOR(nc));
    }
    if (kt === 'drawers') drw();
    if (kt === 'd1s') { rows.push({ t: 'drawer', h: I.dH }); rows.push(DOOR(Math.max(1, I.nD))); }
    if (kt === 'hob') { rows.push({ t: 'flap', h: I.flapH }); drw(); }
    if (kt === 'oven') { rows.push({ t: 'oven', h: I.ovH }); rows.push(/^yes/i.test(String(I.dBelow)) ? cp(L2) : { t: 'filler', u: 1 }); }
    if (kt === 'panel') rows.push({ t: 'panel', u: 1 });
    if (kt === 'pullout') rows.push({ t: 'pullout', u: 1 });
    if (kt === 'baskets') { for (i = 0; i < I.nBk; i++) rows.push({ t: 'basket', u: 2 }); for (i = 0; i < I.nWd; i++) rows.push(cp(L2)); }
    return rows;
  }
  /* Standard Base Unit doors: all doors together are W − 3·n wide. A door typed on the 3D keeps its width, the
     others share what is left. Two doors make a bay; an odd last door is a 1-door bay. Per bay: doors, or 1 tandem
     drawer on top with the door below, or 2 / 3 tandem drawers (S.bt[bay]); per door column (S.dk[door]). */
  function kitPrep(warns) {
    kitPrep0(warns);
    if (S.fs && S.fs.some(function (r) { return r.t === 'gola'; })) {      // older saves: a channel was a row of its own — it is worked out now
      var mp = {}, k = 0; S.fs.forEach(function (r, i) { mp[i] = r.t === 'gola' ? -1 : k++; }); moveMat(function (i) { return mp[i]; });
      S.fs = S.fs.filter(function (r) { return r.t !== 'gola'; });
      if (S.flG && JSON.stringify([S.flG.rt, S.flG.ct]).indexOf('gola') >= 0) S.flG = null;
    }
    if (S.flOn && S.flG && S.fs) {         // gola switched on / off after the front layout was made: its heights again
      var G = S.flG, g = golaOn() ? 1 : 0;
      if ((G.g || 0) !== g) {
        var fk = I.H - I.SK, full = [fk - 4, fk - 30], c, nc = G.nc | 0; G.eq = G.eq || {};
        for (c = 0; c < nc; c++) {         // columns made with Row qty before 22 Dec: equal heights typed in all but the last front
          var ks = Object.keys(G.ch || {}).filter(function (q) { return +q.split(':')[0] === c && +G.ch[q] > 0; }), nq = gridRegs(G, c, (G.h || []).concat([0, 0, 0, 0, 0, 0]).slice(0, G.nr), fk).length;
          if (ks.length && ks.length === nq - 1 && ks.every(function (q) { return full.some(function (v) { return Math.abs(G.ch[q] * nq - v) < 1.5; }); })) { ks.forEach(function (q) { delete G.ch[q]; }); G.eq[c] = 1; }
        }
        G.g = g;
        var nw = []; gridCols(G, fk - (g ? 30 : 4)).forEach(function (cl2) { cl2.rows.forEach(function (r) { nw.push(r); }); });
        if (nw.length === S.fs.length) S.fs.forEach(function (r, i) { if (nw[i].t.replace('door2', 'door') !== r.t) return; if (nw[i].h > 0) { r.h = nw[i].h; delete r.u; } else { delete r.h; r.u = nw[i].u || 1; } });
      }
    }
  }
  function kitPrep0(warns) {
    var kt = C.kit;
    I.tsysK = tsysKey(/hettich|blum|h.fele|hafele|ebco|espro|grass|atira|legra|alto|vionaro/i.test(String(I.dType)) ? I.dType : I.tsys); I.dws = null;
    if (S.flOn && S.fs) {                 // front layout (16 Dec): the fronts, columns and widths come from the editor, not the inputs
      if (S.flW && S.flW.length > 1) {      // W changed since: the columns keep their share of it, the partitions stay on the joints
        var tw = S.flW.reduce(function (a, v) { return a + v; }, 0), nW = S.flW.length, P1 = I.P || 18;
        if (tw > 0 && Math.abs(tw - I.W) > 0.5) S.flW = S.flW.map(function (v) { return v * I.W / tw; });
        S.ratio = S.flW.slice();          // the space inside (W − all boards) is shared by the front widths: equal fronts → equal shelves
      }
      return;
    }
    if (kt !== 'std') {
      var sig0 = [kt, I.mD, I.lD, I.xD, I.nD, I.dH, I.flapH, I.ovH, I.dBelow, I.nBk, I.nWd, I.shut, I.lowH, I.nVert].join('|');
      if (S.fsSig !== sig0 || !S.fs) { S.fsSig = sig0; S.fs = kitFronts(kt); }
      return;
    }
    var ut = stdKind(), nD = ut === 'doors' ? Math.max(1, Math.min(8, Math.floor(I.nD || 2))) : 0, sig = ut + '||' + nD;
    if (S.fsSig) S.fsSig = String(S.fsSig).replace('|g|', '||');
    if (S.fsSig !== sig || !S.fs) {
      var was = String(S.fsSig || '').split('|'), sameN = was[0] === ut && was[2] === String(nD);
      S.fsSig = sig; S.fs = stdFronts(ut, nD); S.fsKey = null;
      if (!sameN) { S.dw = []; S.bt = {}; S.dk = {}; }
    }
    if (ut !== 'doors') { S.ratio = null; S.per = null; return; }
    var tot = I.W - 3 * nD, dw = S.dw || (S.dw = []), fx = [], k;
    for (k = 0; k < nD; k++) fx.push(dw[k] > 0 ? dw[k] : 0);
    if (fx.filter(function (v) { return v > 0; }).length === nD) fx[nD - 1] = 0;     // all typed: the last door takes what is left
    var used = fx.reduce(function (a, v) { return a + v; }, 0), nf = fx.filter(function (v) { return !v; }).length, rest = (tot - used) / nf;
    if (rest < 150 || fx.some(function (v) { return v && v < 150; })) { warns.push('Door widths do not fit — each door needs at least 150. Using equal doors.'); S.dw = []; fx = fx.map(function () { return 0; }); used = 0; nf = nD; rest = tot / nD; }
    var ws = fx.map(function (v) { return v || rest; });
    I.dws = ws; I.dwFix = fx.map(function (v) { return v > 0; });
    var bt = S.bt || (S.bt = {}), dk = S.dk || (S.dk = {}), key = nD + '|' + JSON.stringify(bt) + JSON.stringify(dk);
    if (S.fsKey === 'keep') S.fsKey = key;
    if (S.fsKey !== key) {
      S.fsKey = key; var rows = [];
      var stack = function (kk) { var dr = { t: 'door', u: kk === 1 ? 3 : 1 }; return kk === 0 ? [dr] : kk === 1 ? [cp(M1), dr] : stdFronts(kk === 2 ? 't2' : 't3'); };
      for (var b = 0; 2 * b < nD; b++) {
        var kb = bt[b] || 0, dc = Math.min(2, nD - 2 * b), per = [];
        for (var j = 0; j < dc; j++) per.push(dk[2 * b + j] || 0);
        if (!kb && per.some(function (v) { return v; })) per.forEach(function (kk, j2) { stack(kk).forEach(function (r) { var o = cp(r); o.bay = b; o.col = 2 * b + j2; rows.push(o); }); });
        else stack(kb).forEach(function (r) { var o = cp(r); o.bay = b; rows.push(o); });
      }
      S.fs = rows;
    }
    S.fs.forEach(function (r) {
      if (r.bay == null) return;
      if (r.col != null) { if (r.col < nD) { r.cols = 1; r.ws = [ws[r.col] + 3]; } return; }
      var ds = ws.slice(2 * r.bay, 2 * r.bay + 2); if (!ds.length) return;
      if (r.t === 'door') { r.cols = ds.length; r.ws = ds.map(function (w) { return w + 3; }); }
      else if (r.t !== 'gola') { r.cols = 1; r.ws = [ds.reduce(function (a, w) { return a + w + 3; }, 0)]; }
    });
    var bays = [], pers = [];
    for (k = 0; k < nD; k += 2) { bays.push(ws.slice(k, k + 2).reduce(function (a, w) { return a + w + 3; }, 0)); pers.push(Math.min(2, nD - k)); }
    S.ratio = bays; S.per = pers;
  }
  // drawers in one column of a drawer line (TV units): 1, 2 or 3 one above the other, 0 = open (no drawer)
  function fdRows(b, nd) {
    if (S.fdr && S.fdr[b] != null) return S.fdr[b];
    if (C.midOpen && nd >= 3 && b === Math.floor(nd / 2)) return 0;
    return C.fdRows || 1;
  }
  function RAT() {
    if (C.grid) { var g0 = gridCalc(); return g0.bays.map(function (bb) { return bb.reduce(function (a, c) { return a + g0.ws[c] + 3; }, 0); }); }
    if (S.ratio) return S.ratio;
    if (C.vert && I.nVert >= 0) { var rv = []; for (var iv = 0; iv <= I.nVert; iv++) rv.push(1); return rv; }
    if (C.kit === 'std' && stdKind() === 'doors') { var nd2 = Math.max(1, I.nD || 2), r2 = []; for (var i2 = 0; i2 < nd2; i2 += 2) r2.push(Math.min(2, nd2 - i2)); return r2; }
    if (C.drawers === 'cols') {                 // TV units: one bay per drawer column; big drawers first, the small ones share the rest
      var nd = Math.max(1, I.nDw || C.ratio.length), bq = C.big ? Math.min(I.bigQ || 0, nd - 1) : 0, bw = I.bigW || 600, sw = bq ? (I.W - bq * bw) / (nd - bq) : I.W / nd, r = [];
      for (var i = 0; i < nd; i++) r.push(i < bq ? bw : sw);
      return r;
    }
    return C.ratio;
  }
  function PER() { if (C.grid) return gridCalc().bays.map(function (bb) { return bb.length; }); if (!S.per && C.vert) return RAT().map(function () { return 1; }); if (!S.per && C.kit === 'std') return stdKind() === 'doors' ? RAT().slice() : [1]; return S.per || (C.frame ? [Math.max(1, I.nDq || C.doors.per[0])] : C.drawers === 'cols' ? RAT().map(function () { return 1; }) : (C.doors.per || null)); }
  function isDrw(e) { return e.kind === 'drawer' || e.kind === 'sdrawer'; }
  /* Drawer packing (21 Dec): count each side, thickness t (null = ply P), and j = joined with the drawer
     right below it — then the two share one packing per position, as tall as both (the lowest one carries it). */
  function pkRaw(k) {                 // tl / tr: left / right packing thickness (null = ply); t = the old single value
    var o = S.pk[k], t = o && o.t != null ? +o.t : null;
    return { l: o && o.l != null ? o.l : 2, r: o && o.r != null ? o.r : 2, tl: o && o.tl != null ? +o.tl : t, tr: o && o.tr != null ? +o.tr : t, j: !!(o && o.j) };
  }
  function drwNext(e, up) {           // the drawer sitting right on top of (up) / right under e, in the same space
    if (!e || !e.z || !e.z.lv) return null;
    var edge = up ? e.y + e.h / 2 : e.y - e.h / 2, f = null;
    e.z.lv.forEach(function (d) { if (d !== e && isDrw(d) && Math.abs((up ? d.y - d.h / 2 : d.y + d.h / 2) - edge) < 2) f = d; });
    return f;
  }
  function pkRootE(e) { for (var n = 0; n < 12 && e && pkRaw(e.key).j; n++) { var b = drwNext(e, false); if (!b) break; e = b; } return e; }
  function pkOf(k, e) { var rt = e ? pkRootE(e) : null, o = pkRaw(rt ? rt.key : k); o.join = !!(rt && rt !== e); return o; }
  function pkHt(e) {                  // height of e's packing pieces: 0 when it is joined into the drawer below
    if (pkOf(e.key, e).join) return 0;
    var h = e.h, c = e;
    for (var n = 0; n < 12; n++) { var a = drwNext(c, true); if (!a || !pkRaw(a.key).j) break; h += a.h; c = a; }
    return h;
  }
  function pick(arr, i) { return arr && arr.length ? arr[Math.min(i, arr.length - 1)] : [0]; }
  function cnt(k) { return S.cnt[k] != null ? S.cnt[k] : I[k]; }
  function xshOf(k) { var v = (S.xsh || {})[k] || ''; return { b: /b/.test(v), a: /a/.test(v) }; }
  // does the item have an input box for this engine input? (no list of inputs known: say yes)
  function hasBox(nm) {
    var raw = I && I._raw, d = INPUTS[nm]; if (!raw || !d) return true;
    var keys = Object.keys(raw).map(function (k) { return k.toLowerCase(); });
    return d.from.some(function (a) { return keys.indexOf(a) >= 0; });
  }    // a count the 3D changed and has not had back yet

  /* ── levels (wardrobe-common.js rules) ───────────────────────────── */
  /* ── shelf spaces: typed heights stay locked, the others share (29 Dec) ──
     A space is the clear height between two neighbours in one section, named 'section:below>above' (F floor, T top).
     S.lkh keeps the typed (locked) ones. Only shelves move: drawers, lockers, the shelf over drawers, door-line shelves and
     the shelf that cuts hydraulic doors stand still, so spaces share only between two of those (a run). */
  var GMIN = 90;                       // the 3D shows no box for a smaller space
  function spacesOf(lv, lo, hi, obs, sig) {
    var it = lv.map(function (e) { return { k: e.key, a: e.y - e.h / 2, b: e.y + e.h / 2, e: e, mv: e.kind === 'shelf' && !(S.cut && S.cut[e.key]) }; })
      .concat((obs || []).filter(function (o) { return o.a > lo + 1 && o.b < hi - 1; })).sort(function (x, y) { return x.a - y.a; }), out = [], run = 0;
    for (var i = 0; i <= it.length; i++) {
      var dn = it[i - 1], up = it[i]; if (dn && !dn.mv) run++;
      out.push({ id: sig + (dn ? dn.k : 'F') + '>' + (up ? up.k : 'T'), h: (up ? up.a : hi) - (dn ? dn.b : lo), from: dn ? dn.b : lo, to: up ? up.a : hi, up: up, dn: dn, run: sig + run });
    }
    return out;
  }
  function putRun(sp) {               // the heights of one run → the shelves in it
    var y = sp[0].from;
    sp.forEach(function (s, i) { y += s.h; if (i < sp.length - 1) { var e = s.up.e; e.y = y + e.h / 2; S.y[e.key] = e.y; y += e.h; } });
  }
  function holdLocks(lv, floor, ceil, sig, obs) {
    var K = S.lkh = S.lkh || {}, sp = spacesOf(lv, floor, ceil, obs, sig), ids = {};
    sp.forEach(function (s) { ids[s.id] = 1; });
    Object.keys(K).forEach(function (k) { if (k.indexOf(sig) === 0 && !ids[k]) delete K[k]; });      // a shelf added, moved or removed there: that space is gone
    var runs = {}; sp.forEach(function (s) { (runs[s.run] = runs[s.run] || []).push(s); });
    Object.keys(runs).forEach(function (r) {
      var q = runs[r], lk = q.filter(function (s) { return K[s.id] > 0; }); if (!lk.length) return;
      var tot = 0, fx = 0, fr = 0, nf = q.length - lk.length; q.forEach(function (s) { tot += s.h; if (K[s.id] > 0) fx += K[s.id]; else fr += Math.max(0, s.h); });
      if (!nf || tot - fx < 20 * nf) { lk.forEach(function (s) { delete K[s.id]; }); return; }         // the unit became too low for them
      if (lk.some(function (s) { return Math.abs(s.h - K[s.id]) > 0.06; })) {
        q.forEach(function (s) { s.h = K[s.id] > 0 ? K[s.id] : fr > 0 ? Math.max(0, s.h) * (tot - fx) / fr : (tot - fx) / nf; });
        putRun(q);
      }
      lk.forEach(function (s) { [s.dn, s.up].forEach(function (o) { if (o && o.mv) o.e.held9 = true; }); });
    });
    lv.sort(function (a, b) { return a.y - b.y; });
    lv.forEach(function (e, k) {
      if (e.held9) { e.lo = e.hi = e.y; return; }        // beside a locked space: it does not drag
      e.lo = Math.min(e.y, k ? lv[k - 1].y + lv[k - 1].h / 2 + e.h / 2 : floor + e.h / 2); e.hi = Math.max(e.y, k === lv.length - 1 ? ceil - e.h / 2 : lv[k + 1].y - lv[k + 1].h / 2 - e.h / 2);
    });
  }
  function allSpaces() {
    var o = []; Object.keys(R.Z || {}).forEach(function (zk) { var z = R.Z[zk]; spacesOf(z.lv, z.seg.lo, z.seg.hi, z.obs, zk + ':').forEach(function (s) { s.z = z; o.push(s); }); }); return o;
  }
  function runOf(all, s) { return all.filter(function (t) { return t.run === s.run; }); }
  /* the 3D's blue boxes → the engine's spaces: {id, locked, can} (null = not ours, the box works as before) */
  function gapInfo(st, gaps) {
    withS(st); if (!R || R.special || R.kit === 'oven' || !R.Z) return gaps.map(function () { return null; });
    var all = allSpaces(), K = S.lkh || {};
    return gaps.map(function (g) {
      var x = g.x + R.W / 2, a = g.y0 - R.y0, b = g.y1 - R.y0;
      var s = all.filter(function (t) { return x >= t.z.x - 1 && x <= t.z.x + t.z.w + 1 && Math.abs(t.from - a) < 1.5 && Math.abs(t.to - b) < 1.5; })[0];
      return s && runOf(all, s).length > 1 ? { id: s.id, run: s.run, locked: K[s.id] > 0 } : null;
    });
  }
  function gapSet(st, id, v) {
    withS(st); if (!R) return false; var all = allSpaces(), s = all.filter(function (t) { return t.id === id; })[0]; if (!s) return false;
    var K = S.lkh = S.lkh || {}, q = runOf(all, s), left = -v, fr = [];
    q.forEach(function (t) { left += t.h; if (t === s) return; if (K[t.id] > 0) left -= K[t.id]; else fr.push(t); });
    if (!fr.length) return 'One space here has to stay unlocked: it takes the height that is left. Tap a lock to free one.';
    if (!(v >= GMIN)) return 'Type ' + GMIN + ' mm or more.';
    if (left < GMIN * fr.length) {
      // 30 Dec: say what really holds it. Locked heights in this section can be freed; the ends of the
      // section (a front joint from the Front layout, a fixed full-width shelf, a drawer, the top/bottom) cannot.
      var mx = Math.floor(left + v - GMIN * fr.length), lkd = q.filter(function (t) { return t !== s && K[t.id] > 0; });
      if (lkd.length) return 'This space can be at most ' + mx + ' mm. A locked height in this section holds it: unlock one to go higher.';
      var endName = function (o, top) {
        if (!o) return top ? 'the top' : 'the bottom';
        if (/^gl:/.test(o.k)) return 'a front joint';
        var k = o.e && o.e.kind;
        return k === 'shelf' ? 'a fixed full-width shelf' : k === 'drawer' || k === 'sdrawer' ? 'a drawer' : k === 'locker' ? 'a locker' : k === 'dshelf' ? 'the shelf over the drawers' : 'a fixed part';
      };
      var e1 = endName(q[0].dn, false), e2 = endName(q[q.length - 1].up, true);
      var gl = /joint/.test(e1 + e2);
      return 'This space can be at most ' + mx + ' mm: it sits between ' + e1 + ' and ' + e2 + '.' + (gl ? ' Front joints come from the Front layout: change the front heights there to go higher.' : '');
    }
    // the other unlocked spaces give or take height in proportion to what they have above the minimum
    // (before: all made equal, which undid heights the user had set)
    var cur = 0; fr.forEach(function (t) { cur += Math.max(GMIN, t.h); });
    var ex0 = cur - GMIN * fr.length, ex1 = left - GMIN * fr.length;
    q.forEach(function (t) {
      if (t === s) t.h = v; else if (K[t.id] > 0) t.h = K[t.id];
      else t.h = ex0 > 0.5 ? GMIN + (Math.max(GMIN, t.h) - GMIN) * ex1 / ex0 : left / fr.length;
    });
    putRun(q); q.forEach(function (t) { if (t.up && t.up.mv) S.pin[t.up.k] = 1; }); K[id] = v; return true;
  }
  function gapLock(st, ids, on) {
    withS(st); if (!R) return false; var all = allSpaces(), K = S.lkh = S.lkh || {}, n = 0, msg = null;
    all.forEach(function (s) {
      if (ids.indexOf(s.id) < 0) return;
      if (!on) { if (K[s.id]) { delete K[s.id]; n++; } return; }
      if (K[s.id] > 0) return;
      if (runOf(all, s).filter(function (t) { return !(K[t.id] > 0); }).length < 2) { msg = 'One space in a bay has to stay unlocked: it takes the height that is left.'; return; }
      K[s.id] = r1(s.h); n++;
    });
    return n ? true : (msg || false);
  }
  /* equal heights. pick = true: exactly these spaces (their total stays); false: every unlocked space among them */
  function gapEqual(st, ids, pick) {
    withS(st); if (!R) return false; var all = allSpaces(), K = S.lkh = S.lkh || {}, runs = {}, n = 0;
    all.forEach(function (s) { (runs[s.run] = runs[s.run] || []).push(s); });
    Object.keys(runs).forEach(function (r) {
      var q = runs[r], m = q.filter(function (s) { return ids.indexOf(s.id) >= 0 && (pick || !(K[s.id] > 0)); }); if (m.length < 2) return;
      var t = m.reduce(function (a, s) { return a + s.h; }, 0) / m.length;
      m.forEach(function (s) { s.h = t; if (K[s.id] > 0) K[s.id] = t; }); putRun(q); n++;
      q.forEach(function (s) { if (s.up && s.up.mv) S.pin[s.up.k] = 1; });
    });
    return n ? true : pick ? 'Pick two or more spaces in the same bay, with only shelves between them.' : 'Nothing to make equal here: unlock a height first.';
  }
  function layout(lv, floor, ceil, sig, obs) {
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
    if (S.zsig[sig + ids] !== sg || (C.kit && fr.length && !known.length)) { S.zsig[sig + ids] = sg; spread(lv, floor, ceil); }
    lv.forEach(function (e, k) {
      e.y = cl(e.y, floor + e.h / 2, ceil - e.h / 2); S.y[e.key] = e.y;
      e.lo = k ? lv[k - 1].y + lv[k - 1].h / 2 + e.h / 2 : floor + e.h / 2;
      e.hi = k === lv.length - 1 ? ceil - e.h / 2 : lv[k + 1].y - lv[k + 1].h / 2 - e.h / 2;
      e.lo = cl(e.lo, floor + e.h / 2, ceil - e.h / 2); e.hi = cl(e.hi, floor + e.h / 2, ceil - e.h / 2);
      if (e.hi < e.lo) e.hi = e.lo;
    });
    if (S.lkh && Object.keys(S.lkh).length) holdLocks(lv, floor, ceil, sig, obs);
    return lv;
  }
  function spread(lv, floor, ceil) {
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
  function begin(p, st) {
    S = st; C = CFG[String(p._variant || '').toLowerCase()] || CFG['3dw'];
    I = {}; for (var k in p) I[k] = p[k];
    I.wheel = !C.hang && /wheel/i.test(String(p.base || ''));
    if (I.wheel || C.hang) I.SK = 0;
    if (!(C.hang || C.fronts || C.tall) || C.cuts || C.roll || C.noBottom) I.dext = 0;
    if ((C.fronts || C.tall) && !(+I.dext > 0) && C.drawers !== 'rows') I.dext = 10;      // fronts run 10 down over the skirting unless the item says otherwise
    if (C.drawers === 'rows') { I.SK = 0; I.dext = 0; }
    if (C.kit && /^no/i.test(String(p.base || ''))) I.SK = 0;      // kitchen base: no skirting
    I.shN = 0;
  }

  /* ── L corner base unit and cylinder end unit (Dec 2026, as in the mock) ──
     L corner: arm A (left arm, W) along the back wall, arm B (right arm, WR) along the side wall, both D deep.
     The carcass stands on the skirting; shelves are L shaped (part A + part B); the front is a bi-fold door
     (two doors joined), two separate doors, or one door + a fixed panel. Fitting: shelves or a 3/4 carousel.
     Cylinder end: quarter round of radius R (= W) — top, bottom and shelves are quarter circles. */
  function solveSpecial(p, warns) {
    var WALL = !!C.wall, H = I.H, P = I.P, SK = WALL ? 0 : I.SK, GO = WALL ? 0 : /^yes/i.test(String(I.gola)) ? 30 : 4, y0 = SK + P, IH = H - SK - 2 * P, push = I.push || 20, B8 = 8;
    var parts = [], inst = [], openA = cl(+p.dopen || 0, 0, 100) / 100 * Math.PI * 0.62;
    var LC = !!C.lc, W = I.W, WR = LC ? I.WR : I.W, D = LC ? I.D : I.W, X0 = W / 2, Z0 = LC ? D / 2 : WR / 2;     // L corner: its back (arm A) on the room wall at −D/2, like every other unit
    function add(role, x, y, z, w, h, d, ex) { var pt = { role: role, w: w, h: h, d: d, x: x + w / 2 - X0, y: y + h / 2, z: z + d / 2 - Z0 }; if (ex) for (var k in ex) pt[k] = ex[k]; parts.push(pt); return pt; }
    function pi(kind, vars, key, n) { inst.push({ kind: kind, n: n || 1, vars: vars, key: key || '' }); }
    var st = LC ? (S.lc = S.lc || { sh: null, door: 'bifold' }) : (S.cy = S.cy || { sh: null });
    var fitK = String(I.fit || 'Shelf').toLowerCase(), CAR = LC && /carousel/.test(fitK);
    if (!st.sh || st.fit !== fitK) {               // first time / fitting changed: the shelf count from the inputs
      st.fit = fitK; var nS = CAR ? 0 : Math.max(0, I.nFx || 0), nR = WALL ? Math.max(0, I.nRm || 0) : 0; st.sh = [];
      if (WALL && !nS && !nR) { nS = 1; nR = 1; }               // a wall corner: one fix and one removable shelf
      for (var i = 0; i < nS + nR; i++) st.sh.push({ y: Math.round(IH * (i + 1) / (nS + nR + 1)), fx: i < nS ? 1 : 0 });
    }
    st.sh.forEach(function (s) { s.y = cl(s.y, P / 2 + 60, IH - P / 2 - 60); });
    var ord = st.sh.slice().sort(function (a, b) { return a.y - b.y; });
    for (var j = 1; j < ord.length; j++) if (ord[j].y - ord[j - 1].y < P + 60) { warns.push('Two shelves are closer than 60 mm.'); break; }
    function info(key, tag, note) { return { move: 'info', key: key, noV: true, tag: tag, note: note }; }
    var SHL = {};
    if (LC) {
      if (W < D + 250) warns.push('Left arm must be at least ' + (D + 250) + ' (depth + 250) for a usable opening.');
      if (WR < D + 250) warns.push('Right arm must be at least ' + (D + 250) + ' (depth + 250) for a usable opening.');
      // D is with the doors: the carcass is as deep as the cut list says (D − door thickness), the doors stand in front of it (23 Dec)
      var XL = p && p._std && +p._std.CD > 0 ? p._std : null, DC = XL ? +XL.CD : D - 20, SDL = XL && +XL.SD > 0 ? +XL.SD : DC - 30;
      var KL = XL && XL.LCJ != null && !WALL ? XL : { LCJ: 0, LDG: 3, LCG: 0, LSB: 40, BK_INSET: 20, BK_THK: 10, PT_GAP: 0 }, JB = KL.LCJ === 1, zK = DC - KL.LSB;   // Match my Size: L corner options
      // Match my Size (30 Dec): inner top/bottom sit between the two end sides; outer ones run over (under) them, the sides get shorter
      var LTO = !WALL && XL && +XL.TBO_T === 1 ? 1 : 0, LBO2 = !WALL && XL && +XL.TBO_B === 1 ? 1 : 0, TP = LTO ? 0 : P, BP = LBO2 ? 0 : P, sY = LBO2 ? SK + P : 0, sH = H - (LTO ? P : 0) - sY;
      add('side', 0, sY, WR - P, DC, sH, P, info('cs:0', 'Left end side (arm B)', 'Cut ' + r1(sH) + ' × ' + DC));
      add('side', W - P, sY, 0, P, sH, DC, info('cs:1', 'Right end side (arm A)', 'Cut ' + r1(sH) + ' × ' + DC));
      var DT = DC - (GO === 30 ? 30 : 0);
      add('carcass', JB ? DT : 0, H - P, 0, W - TP - (JB ? DT : 0), P, DT, info('ct:0', (LTO ? 'Outer top' : 'Top') + ' (L)' + (KL.LCJ === 2 ? '' : ' – part A'), KL.LCJ === 2 ? 'One L shaped piece ' + r1(W - TP) + ' × ' + r1(WR - TP) : 'Cut ' + r1(W - TP - (JB ? DT : 0)) + ' × ' + DT));
      add('carcass', 0, H - P, JB ? 0 : DT, DT, P, WR - TP - (JB ? 0 : DT), info('ct:1', (LTO ? 'Outer top' : 'Top') + ' (L)' + (KL.LCJ === 2 ? '' : ' – part B'), KL.LCJ === 2 ? 'One L shaped piece ' + r1(W - TP) + ' × ' + r1(WR - TP) : 'Cut ' + r1(WR - TP - (JB ? 0 : DT)) + ' × ' + DT));
      if (GO === 30) { var gl = { tag: 'Gola L channel (under the top)' }; add('knob', DC - 26, H - 57, DC - 26, W - P - DC + 26, 57, 2, gl); add('knob', DC - 26, H - 57, DC - 26, 2, 57, WR - P - DC + 26, gl); }
      add('carcass', JB ? DC : 0, SK, 0, W - BP - (JB ? DC : 0), P, DC, info('cb:0', (LBO2 ? 'Outer bottom' : 'Bottom') + ' (L)' + (KL.LCJ === 2 ? '' : ' – part A'), KL.LCJ === 2 ? 'One L shaped piece ' + r1(W - BP) + ' × ' + r1(WR - BP) : 'Cut ' + r1(W - BP - (JB ? DC : 0)) + ' × ' + DC));
      add('carcass', 0, SK, JB ? 0 : DC, DC, P, WR - BP - (JB ? 0 : DC), info('cb:1', (LBO2 ? 'Outer bottom' : 'Bottom') + ' (L)' + (KL.LCJ === 2 ? '' : ' – part B'), KL.LCJ === 2 ? 'One L shaped piece ' + r1(W - BP) + ' × ' + r1(WR - BP) : 'Cut ' + r1(WR - BP - (JB ? 0 : DC)) + ' × ' + DC));
      if (WALL) { add('back', 0, y0, 0, W - P, IH, B8, { tag: 'BACK (arm A)' }); add('back', 0, y0, B8, B8, IH, WR - P - B8, { tag: 'BACK (arm B)' }); }
      else { var bI = +KL.BK_INSET, bT = Math.max(3, +KL.BK_THK || 6); add('back', bI, y0, bI, W - P - bI, IH, bT, { tag: 'BACK (arm A)' }); add('back', bI, y0, bI + bT, bT, IH, WR - P - bI - bT, { tag: 'BACK (arm B)' }); }
      if (SK > 0) { add('skirting', zK, 0, zK, W - BP - zK, SK, P, { tag: 'Skirting – arm A' }); add('skirting', zK, 0, zK + P, P, SK, WR - P - BP - zK, { tag: 'Skirting – arm B' }); }
      if (CAR) {
        var cr = Math.min(410, (Math.min(W, WR) - P) / 2 - 20), cx = (W - P) / 2, cz = (WR - P) / 2;
        if (IH < 620) warns.push('3/4 carousel needs about 620 inside height — here ' + Math.round(IH) + '. Lower the skirting or raise H.');
        if (D - B8 < 500) warns.push('3/4 carousel needs 500 inside depth — here ' + Math.round(D - B8) + '.');
        [0.2, 0.62].forEach(function (f) { add('divider', cx - cr, y0 + IH * f, cz - cr, 2 * cr, 30, 2 * cr, { tag: '3/4 carousel tray Ø' + Math.round(2 * cr) }); });
        add('knob', cx - 12, y0, cz - 12, 24, IH, 24, { tag: 'Carousel pole' });
      }
      st.sh.forEach(function (s, i) {
        var k = 'lsh:' + i, zS = WALL ? Math.max(B8, DC - SDL) : Math.max(0, DC - SDL - (+KL.PT_GAP || 0)), sa = SDL - (s.fx ? 0 : push), yb = y0 + s.y - P / 2, nm = (s.fx ? 'Fix' : 'Removable') + ' L shelf ' + (i + 1);
        SHL[k] = { i: i, s: s, nm: nm };
        var ex = { move: 'lsh', key: k, tag: nm, lo: y0 + P / 2 + 60, hi: y0 + IH - P / 2 - 60, note: KL.LCJ === 2 ? 'One L shaped piece ' + r1(W - P - zS) + ' × ' + r1(WR - P - zS) : 'A ' + r1(W - P - zS - (JB ? sa : 0)) + ' × ' + r1(sa) + ' · B ' + r1(WR - P - zS - (JB ? 0 : sa)) + ' × ' + r1(sa) };
        add('shelf', zS + (JB ? sa : 0), yb, zS, W - P - zS - (JB ? sa : 0), P, sa, ex); add('shelf', zS, yb, zS + (JB ? 0 : sa), sa, P, WR - P - zS - (JB ? 0 : sa), ex);
        pi('l shelf', { FX: s.fx ? 1 : 0 }, k);
      });
      add('zone', D, y0, D, W - P - D, IH, 4, { zone: 'lc' }); add('zone', D, y0, D, 4, IH, WR - P - D, { zone: 'lc' });
      var dext = WALL ? (I.dext || 0) : 0, DH = WALL ? H + dext - 3 : H - SK - GO, GPL = WALL ? 0 : gProf('door'), DHG = DH - GPL, dA = WALL ? W - D - P - 2 : W - D - 3, dB = WALL ? WR - D - 2 : WR - D - 3, ty = st.door || 'bifold', dY = WALL ? -dext : SK, cG = WALL ? 0 : +KL.LCG, dw = function (x) { return WALL ? x : Math.max(50, x + 3 - KL.LDG - cG); }, dA3 = dw(dA), dB3 = dw(dB);   // drawn with the item's own door gaps (the rules sheet cuts them the same)
      var piv = { x: D + cG + dA3 - X0, y: dY + DHG / 2, z: DC + 11 - Z0, ry: openA };
      parts.push({ role: 'door', w: dA3, h: DHG, d: 18, x: -dA3 / 2, y: 0, z: 0, pivot: piv, move: 'ld', key: 'ld:A', tag: ty === 'bifold' ? 'Bi-fold door – front (arm A)' : 'Door (arm A)', note: r1(dA3) + ' × ' + r1(DHG) });
      if (GPL) gStrip(dA3, GPL).forEach(function (q) { parts.push({ role: 'knob', w: dA3, h: q.h, d: q.d, x: -dA3 / 2, y: DHG / 2 + q.y + q.h / 2, z: q.z + q.d / 2 - 9, tag: 'G profile', pivot: piv }); });
      else if (GO !== 30) parts.push({ role: 'knob', w: 16, h: Math.min(300, DH * 0.35), d: 16, x: -(dA3 - 45), y: 0, z: 34, tag: 'HANDLE', pivot: piv });
      if (ty === 'one') add('filler', DC + 2, dY, D + cG, 18, DH, dB3, { move: 'ld', key: 'ld:B', tag: 'Fixed panel (arm B)', note: r1(dB3) + ' × ' + r1(DH) });
      else { add('door', DC + 2, dY, D + cG, 18, DHG, dB3, { move: 'ld', key: 'ld:B', tag: ty === 'bifold' ? 'Bi-fold door – side (arm B)' : 'Door (arm B)', note: r1(dB3) + ' × ' + r1(DHG) });
        if (GPL) gStrip(dB3, GPL).forEach(function (q) { add('knob', DC + 2 + q.z, dY + DHG + q.y, D + cG, q.d, q.h, dB3, { tag: 'G profile' }); }); }
      if (WALL) { pi('open door', { DOOR_H: r1(DH), DOOR_SPAN: r1(dA), DOOR_K: 1, DOOR_W: r1(dA), DOOR_I: 1 }, 'ld:A'); pi('open door', { DOOR_H: r1(DH), DOOR_SPAN: r1(dB), DOOR_K: 1, DOOR_W: r1(dB), DOOR_I: 2 }, 'ld:B'); }
      else {
        pi('kitchen front', { T: 1, FW: r1(dA), FH: r1(DHG), U: 0, IW: 0, TBW: 0, TBL: 0, TRW: 0, TRH: 0, NL: 0, FI: 1 }, 'ld:A');
        pi('kitchen front', { T: ty === 'one' ? 7 : 1, FW: r1(dB), FH: r1(ty === 'one' ? DH : DHG), U: 0, IW: 0, TBW: 0, TBL: 0, TRW: 0, TRH: 0, NL: 0, FI: 2 }, 'ld:B');
      }
    } else {
      var Rr = W, N = 8;
      function quarter(y, h, rr, role, ex) { for (var q2 = 0; q2 < N; q2++) { var z1 = rr * q2 / N, z2 = rr * (q2 + 1) / N, xm = Math.sqrt(Math.max(0, rr * rr - z1 * z1)); add(role, 0, y, z1, xm, h, z2 - z1, ex); } }
      add('side', 0, 0, 0, Rr, H, P, info('cs:0', 'Wall side', 'Cut ' + Rr + ' × ' + H));
      add('side', 0, 0, P, P, H, Rr - P, info('cs:1', 'Unit side', 'Cut ' + r1(Rr - P) + ' × ' + H));
      quarter(H - P, P, Rr, 'carcass', info('ct:0', 'Top (quarter round)', 'Cut quarter circle R ' + Rr));
      quarter(SK, P, Rr, 'carcass', info('cb:0', 'Bottom (quarter round)', 'Cut quarter circle R ' + Rr));
      if (SK > 0) for (var q3 = 0; q3 < N; q3++) { var a1 = Math.PI / 2 * q3 / N, a2 = Math.PI / 2 * (q3 + 1) / N, r9 = Rr - 40; add('skirting', r9 * Math.cos(a2), 0, r9 * Math.sin(a1), Math.max(P, r9 * (Math.cos(a1) - Math.cos(a2))), SK, Math.max(P, r9 * (Math.sin(a2) - Math.sin(a1))), { tag: 'Skirting (curved)' }); }
      st.sh.forEach(function (s, i) {
        var k = 'lsh:' + i, nm = 'Shelf ' + (i + 1); SHL[k] = { i: i, s: s, nm: nm };
        quarter(y0 + s.y - P / 2, P, Rr - P, 'shelf', { move: 'lsh', key: k, tag: nm, lo: y0 + P / 2 + 60, hi: y0 + IH - P / 2 - 60, note: 'Quarter circle R ' + r1(Rr - P) });
        pi('q shelf', {}, k);
      });
      add('zone', P, y0, P, Rr * 0.7, IH, Rr * 0.7, { zone: 'lc' });
    }
    R = { n: 1, W: W, H: H, D: D, P: P, B: [W - 2 * P], SD: D - B8, IH: IH, y0: y0, segs: [[]], Z: {}, L: {}, MP: [], MZ: {}, bayX: function () { return P; }, splitX: function () { return 0; }, slide: false, SHL: SHL, special: LC ? 'lc' : 'cy', FS: [] };
    S._R = R;
    inst.forEach(function (o) { o.vars.PMAT = (S.mat || {})[o.key] || ''; });
    var io = {}, lay = save(S); if (I.layout !== lay) io.layout = lay;
    if (S.matOut) { for (var mo2 in S.matOut) io[mo2] = S.matOut[mo2]; S.matOut = null; }
    var cutItem = { W: W, H: H, D: D, P: P, SK: SK, QTY: +I.qty || 1, WHEELS: 0, WHT: 0, PUSH: push, NBAY: 1, NDOOR: LC ? 2 : 0, SLIDE: 0, BASE: '',
      TX: 0, FRONTS: 0, STRIP: 70, STRIPS: 0, NOBACK: 0, NOCARC: 0, OVEN: 0, RAIL: 0, DT: 1, HANG: WALL ? 1 : 0, CUT: 0, ROLL: 0, NOBOTTOM: 0, PATTE: 0, FRAME: 0,
      NOTOP: 0, ONESIDE: 0, LC: LC ? 1 : 0, CYL: LC ? 0 : 1, WR: WR, CAR: CAR ? 1 : 0, SINK2: 0, GOLA_NL: LC && GO === 30 ? ' · GOLA NOTCH 57x28 AT TOP' : '', GOLA_NR: LC && GO === 30 ? ' · GOLA NOTCH 57x28 AT TOP' : '' };
    if (LC && GO === 30) [W, WR].forEach(function (a) { pi('gola profile', { GT: 1, GL: r1(a - D + 26) }, 'gola'); });
    // L corner: the right arm's length (arm B, along the side wall) on the 3D — type it like W
    // both arms on the top of the carcass: left arm along the back wall edge, right arm along the outer left edge
    var cDims = LC ? [{ axis: 'x', a: -W / 2, b: W / 2, at: [0, H + 40, -D / 2 + 40], text: String(Math.round(W)), key: 'W', lab: 'L arm' },
      { axis: 'z', a: -D / 2, b: WR - D / 2, at: [-W / 2 + 40, H + 40, 0], text: String(Math.round(WR)), key: 'WR', lab: 'R arm' }] : [];
    return { parts: parts, tags: [], cut: {}, dims: cDims, notes: warns.map(function (w) { return ['warn', w]; }), hud: LC ? 'L corner ' + W + ' × ' + WR : 'Quarter round R ' + W,
      inputsOut: Object.keys(io).length ? io : null, rules: { family: C.fam, item: cutItem, inst: inst } };
  }

  function solve(p, st) {
    begin(p, st);
    var warns = [];
    if (!S.loaded) {
      S.loaded = true;
      if (!(I.layout && load(S, I.layout))) { /* a new item */ }
    }
    if (C.lc || C.cy) return solveSpecial(p, warns);
    if (C.kit) kitPrep(warns);
    var n = RAT().length, slide = C.doors.type === 'slide';
    if (!S.wc || S.wc.length !== n) S.wc = RAT().map(function (_, b) { return slide ? 1 : Math.min(2, (PER() || [1])[b] || 1); });
    if (S.shN == null) {                     // first time: the fix and removable counts become shelves
      S.shN = cnt('nFx') + cnt('nRm');
      if (!S.shN && C.defSh) S.shN = C.defSh;
      for (var f = 0; f < S.shN; f++) S.fx['sh:' + f] = f < Math.max(cnt('nFx'), C.defSh || 0) ? 1 : 0;
      if (C.cuts) {                          // hydraulic doors: a fix shelf in every bay at half height cuts the doors
        var n0 = RAT().length; S.cut = S.cut || {};
        for (var cb = 0; cb < n0; cb++) { var ck = 'sh:' + (S.shN + cb); S.fx[ck] = 1; S.col[ck] = cb; S.side[ck] = null; S.y[ck] = I.H / 2 - I.P - (I.SK || 0); S.pin[ck] = 1; S.cut[ck] = 1; }
        S.shN += n0;
      }
    }
    /* Standard Service Table (23 Dec): a shelf nobody placed never sits behind drawers. The catalogue's own shelf goes
       when its bay has only drawers (older saved units too); a shelf added or moved in the 3D (pinned) stays. */
    if (C.fronts && C.grid) keepBays();
    if (C.fronts && C.grid && S.shN > 0) {
      var gs = gridCalc(), only = gs.bays.map(function (_, b) { var q = gs.regions.filter(function (g) { return g.b === b; }); return q.length > 0 && q.every(function (g) { return g.t === 'drawer'; }); });
      for (var ds9 = S.shN - 1; ds9 >= 0; ds9--) { var dk9s = 'sh:' + ds9, db9 = Math.min(S.col[dk9s] || 0, only.length - 1); if (!S.pin[dk9s] && !(S.mz || {})[dk9s] && only[db9]) removePiece(dk9s); }
    }
    var W = I.W, wmax = slide ? 2400 : 99999;
    if (W > wmax) { warns.push('Width is more than ' + wmax + ' — sliding wardrobes work up to ' + wmax + ' for now. Using ' + wmax + '.'); W = wmax; }
    var H = I.H, D = I.D, P = I.P, SK = I.SK, SD = slide ? D - 130 : D - 50, push = I.push, BZ = 18, FZ = slide ? D - 100 : D - 20;
    // the builder passes the rules sheet's own values (p._std, from the cut list) so the 3D matches it:
    // shelf depth, back in groove / screwed on behind the sides, top / bottom over the sides
    var XS = p && p._std && p._std.SD != null && !slide ? p._std : null;
    var XSCR = XS && +XS.BK_SCREW ? 1 : 0, XBK = XS ? (XSCR ? +XS.BK_THK : +XS.BK_INSET + +XS.BK_THK) : 0;
    // top / bottom over the sides: sliding wardrobes too (their shelf depth and back stay their own)
    var XS2 = p && p._std && p._std.SD != null ? p._std : null;
    var XTOP = XS2 && +XS2.TBO_T ? 1 : 0, XBOT = XS2 && +XS2.TBO_B ? 1 : 0;
    if (XS) { SD = +XS.SD; BZ = XBK; }
    var WH = I.wheel ? { ht: I.wHt } : null;
    var y0 = WH ? WH.ht + P : SK + P, IH = H - P - y0, inner = W - (n + (C.oneSide ? 0 : 1)) * P;
    // bay widths
    var rat = RAT(), tot = rat.reduce(function (a, b) { return a + b; }, 0);
    var B = rat.map(function (r) { return inner * r / tot; });
    /* 3 and 5 door wardrobe / cabinet, 3 door loft (29 Dec): the partition centre stands on the door joint. An outer bay loses its
       side and half a partition: W 1500 → 1500 × 2/3 − 18 − 9 = 973 and 1500 / 3 − 18 − 9 = 473. */
    if (C.joint && n > 1) B = rat.map(function (r, b) { return W * r / tot - (b === 0 || b === n - 1 ? 1.5 : 1) * P; });
    var bIn = [cnt('b1'), cnt('b2')].slice(0, n - 1);
    if (bIn.some(function (v) { return v > 0; })) {
      var fixed = bIn.map(function (v, i) { return v > 0 ? v : B[i]; });
      var rest = inner - fixed.reduce(function (a, b) { return a + b; }, 0);
      if (rest >= 300 && fixed.every(function (v) { return v >= 300; })) B = fixed.concat([rest]);
      else warns.push('Bay widths do not fit — each bay needs at least 300. Using the default split.');
    }
    function bayX(b) { var x = P; for (var i = 0; i < b; i++) x += B[i] + P; return x; }

    // split verticals
    if (S.sp) S.sp = S.sp.filter(function (s) { return !s.auto; });
    var nSp = cnt('nSp');
    if (S.wantSp && nSp < 1) nSp = 1;
    if (!S.sp) S.sp = (C.splits || []).slice(0, Math.max(nSp, 0)).map(function (s) { var r = s.f(IH); return { bay: s.bay, vb: r[0], vt: r[1], lw: null }; });
    while (S.sp.length < nSp) {
      var used = S.sp.map(function (s) { return s.bay; }), bay = 0;
      for (var bb = 0; bb < n; bb++) if (used.indexOf(bb) < 0) { bay = bb; break; }
      S.sp.push({ bay: bay, vb: Math.max(0, IH - 950), vt: IH, lw: null });
    }
    S.sp.length = Math.min(S.sp.length, nSp);
    var GA = C.grid ? gridCalc() : null;
    if (GA && GA.auto.length) GA.auto.forEach(function (a) {        // the partition under fronts joined across it
      if (S.sp.some(function (t) { return t.bay === a.bay; })) { warns.push('Bay ' + (a.bay + 1) + ' has a split vertical already — the joined partition is not drawn.'); return; }
      var off = S.glOff || {}, ln = function (i) { return GA.ys[i] - 1.5 - P / 2 - y0; };
      var ownT = a.r0 > 0 && !off[(a.r0 - 1) + ':' + a.bay], ownB = a.r1 < GA.nr - 1 && !off[a.r1 + ':' + a.bay];
      var wl = 0, wr = 0; a.cs.forEach(function (x) { if (x <= a.c) wl += GA.ws[x] + 3; else wr += GA.ws[x] + 3; });
      S.sp.push({ bay: a.bay, vb: a.r1 < GA.nr - 1 ? ln(a.r1) + P : 0, vt: a.r0 > 0 ? ln(a.r0 - 1) : IH, lw: null, auto: true, fl: wl / (wl + wr), lineT: ownT, lineB: ownB });
    });
    /* grid units (Standard Tall Unit / Service Table): a split vertical is a board too, so the width left after
       every board is shared by the door columns — equal doors give equal spaces ((W − all boards) / spaces).
       Wardrobes keep equal bays, so each partition stays behind its door joint. */
    if (C.grid && S.sp.length) {
      var spIn = B.map(function () { return 0; });
      S.sp.forEach(function (s) { if (s.bay >= n) s.bay = n - 1; spIn[s.bay] = 1; });
      var nSpB = spIn.reduce(function (a, v) { return a + v; }, 0), freeW = inner - nSpB * P;
      B.forEach(function (_, b) { B[b] = freeW * rat[b] / tot + spIn[b] * P; });
    }
    S.sp.forEach(function (s) {
      if (s.bay >= n) s.bay = n - 1;
      if (s.auto) s.lw = r1((B[s.bay] - P) * s.fl);
      var free = B[s.bay] - P;
      s.lwNow = s.lw == null ? r1(free / 2) : r1(cl(s.lw, SIDE_MIN, free - SIDE_MIN));
      s.vt = cl(s.vt, SPLIT_MIN, IH); if (s.vt > IH - P - 10) s.vt = IH;
      s.vb = cl(s.vb, 0, s.vt - SPLIT_MIN); if (s.vb < P + 30) s.vb = 0;
      s.bad = false;
    });
    var sps = S.sp.slice().sort(function (a, c) { return a.vb - c.vb; }), i, j;
    for (i = 0; i < sps.length; i++) for (j = 0; j < i; j++)
      if (sps[i].bay === sps[j].bay && !sps[j].bad && sps[i].vb < sps[j].vt + P) {
        sps[i].bad = true; warns.push('Two split verticals overlap in bay ' + (sps[i].bay + 1) + ' — one is hidden.');
      }
    function splitX(s) { return bayX(s.bay) + s.lwNow; }
    // the bottom fix shelf of a split that sits on another split's top fix shelf is that same board
    sps.forEach(function (s) { s.shareBot = s.vb > 0 && sps.some(function (o) { return o !== s && !o.bad && o.bay === s.bay && Math.abs(o.vt + P - s.vb) < 1; }); });
    var segs = [];
    for (var sb = 0; sb < n; sb++) {
      var out = [], cur = 0;
      sps.filter(function (s) { return s.bay === sb && !s.bad; }).forEach(function (s) {
        var bl = s.vb > 0 ? s.vb - P : 0;
        if (bl - cur > 1) out.push({ t: 'F', lo: cur, hi: bl });
        out.push({ t: 'S', lo: s.vb, hi: s.vt, sp: s });
        cur = s.vt < IH ? s.vt + P : IH;
      });
      if (IH - cur > 1) out.push({ t: 'F', lo: cur, hi: IH });
      out.forEach(function (s, k) { s.i = k; });
      segs.push(out);
    }

    // pieces
    var pcs = [], pl = C.place || {}, pp, kk;
    for (i = 0; i < cnt('nBd'); i++) { kk = 'bd:' + i; pp = pick(pl.bd, i); pcs.push({ key: kk, kind: 'drawer', h: S.h[kk] || I.bdH, name: 'Big drawer ' + (i + 1), defBay: pp[0], defSide: pp[1] || null, pref: pp[2] }); }
    for (i = 0; i < cnt('sRows'); i++) { kk = 'sd:' + i; pp = pick(pl.sd, i); pcs.push({ key: kk, kind: 'sdrawer', h: S.h[kk] || I.sHt, name: 'Small drawers row ' + (i + 1), defBay: pp[0], defSide: pp[1] || null, pref: pp[2] }); }
    for (i = 0; i < cnt('nLk'); i++) { kk = 'lk:' + i; pp = pick(pl.lk, i); pcs.push({ key: kk, kind: 'locker', h: I.lkH + 2 * P, name: 'Locker ' + (i + 1), defBay: pp[0], defSide: pp[1] || null, pref: pp[2] }); }
    if (!slide) for (i = 0; i < cnt('nXb'); i++) {
      kk = 'xb:' + i; pp = pick(pl.xb, i);
      var xn = S.xn[kk] || I.xN, xh = S.xh[kk] || I.xH, xs = xshOf(kk);
      // Each ht = the drawer front; the shelf below / above it only when asked for
      pcs.push({ key: kk, kind: 'xblock', h: xn * (xh + 3) + ((xs.b ? 1 : 0) + (xs.a ? 1 : 0)) * P, xn: xn, xh: xh, xs: xs, name: 'Outer drawers (' + xn + ' × ' + xh + ')', defBay: pp[0], defSide: null, pref: pp[2] || 'lo' });
    }
    var shN2 = (C.kit === 'std' && !S.flOn && /t2|t3|bpo/.test(stdKind())) || (C.blind && !/shelf/i.test(String(I.fit || 'Shelf'))) ? 0 : S.shN;       // a drawer / pullout base unit has no shelves
    for (i = 0; i < shN2; i++) { pp = pick(pl.sh, i); pcs.push({ key: 'sh:' + i, kind: 'shelf', h: P, name: 'Shelf ' + (i + 1), defBay: pp[0], defSide: null, pref: pp[2] }); }
    var spB = sps.filter(function (s) { return !s.bad; })[0];
    for (i = 0; i < cnt('nHs'); i++) {
      pp = pl.hs && pl.hs[i] ? pl.hs[i] : [spB ? spB.bay : 0, i % 2 ? 'R' : 'L'];
      pcs.push({ key: 'hs:' + i, kind: 'shelf', h: P, name: 'Half shelf ' + (i + 1), defBay: pp[0], defSide: pp[1] || null, pref: pp[2] });
    }
    function dist(s, y) { return y < s.lo ? s.lo - y : y > s.hi ? y - s.hi : 0; }
    S.mp.forEach(function (m) { if (!m.id) m.id = 'p' + Math.random().toString(36).slice(2, 8); });
    pcs.forEach(function (e) {
      var mz = S.mz[e.key];
      if (mz && e.kind !== 'xblock' && S.mp.some(function (m) { return m.id === mz.id; })) { e.held = mz; return; }
      if (mz) delete S.mz[e.key];
    });
    pcs.forEach(function (e) {
      if (e.held) return;
      var b = S.col[e.key] != null ? S.col[e.key] : e.defBay; if (b >= n) b = n - 1;
      if (e.key.indexOf('hs:') === 0 && !segs[b].some(function (s) { return s.t === 'S'; })) {
        var nb = -1; segs.forEach(function (sg, k) { if (nb < 0 && sg.some(function (s) { return s.t === 'S'; })) nb = k; });
        if (nb < 0) { e.skip = true; return; } b = nb;
      }
      var side = e.kind === 'xblock' ? null : (S.side[e.key] !== undefined ? S.side[e.key] : e.defSide);
      var cand = segs[b].filter(function (s) { return side ? s.t === 'S' : s.t === 'F'; });
      if (!cand.length) { side = side ? null : 'L'; cand = segs[b].filter(function (s) { return side ? s.t === 'S' : s.t === 'F'; }); }
      var y = S.y[e.key], seg = cand[0];
      if (y != null) seg = cand.reduce(function (a, s) { return dist(s, y) < dist(a, y) ? s : a; }, cand[0]);
      else if (e.pref === 'hi') seg = cand[cand.length - 1];
      else if (e.pref === 'lo' || isDrw(e) || e.kind === 'locker') seg = cand[0];
      else seg = cand.reduce(function (a, s) { return (s.hi - s.lo) > (a.hi - a.lo) ? s : a; }, cand[0]);
      if (S.col[e.key] == null) S.col[e.key] = b;
      if (S.side[e.key] === undefined && e.kind !== 'xblock') S.side[e.key] = side;
      e.col = b; e.side = side; e.seg = seg; e.zk = b + ':' + seg.i + ':' + (side || 'F');
    });
    if (pcs.some(function (e) { return e.skip; })) warns.push('Half shelves go beside a split vertical — add a split vertical to see them.');
    pcs = pcs.filter(function (e) { return !e.skip; });
    /* Centre partition wardrobe (23 Dec): a locker standing right on the drawers needs no shelf over them as well.
       A saved unit had the two boards on each other — the locker comes down by that board. */
    function onDrawers(zk) {
      var top = -1, lk = null, un = false, k = 'ds:' + zk;
      pcs.forEach(function (e) {
        if (e.zk !== zk || e.held) return;
        if (isDrw(e)) { if (S.y[e.key] == null) un = true; else top = Math.max(top, S.y[e.key] + e.h / 2); }
        if (e.kind === 'locker' && (!lk || (S.y[e.key] || 0) < (S.y[lk.key] || 0))) lk = e;
      });
      if (!lk) return false;
      if (un || S.y[lk.key] == null) return S.y[lk.key] == null;       // a new unit: the locker goes on the drawers
      var gap = S.y[lk.key] - lk.h / 2 - top; if (gap > P + 1) return false;
      if (gap > 0.5 && S.y[k] != null) S.y[lk.key] -= gap;
      delete S.y[k]; return true;
    }
    var dz = {};
    pcs.forEach(function (e) { if (isDrw(e) && !e.held) dz[e.zk] = e; });
    Object.keys(dz).forEach(function (zk) {
      if (S.noDs['ds:' + zk]) return;
      if (C.oneLk && onDrawers(zk)) return;           // the locker's own lower shelf closes the drawers: one board, not two
      var d = dz[zk]; pcs.push({ key: 'ds:' + zk, kind: 'dshelf', h: P, name: 'Shelf over drawers', col: d.col, side: d.side, seg: d.seg, zk: zk });
    });
    var live = {}; pcs.forEach(function (e) { live[e.key] = 1; });
    Object.keys(S.y).forEach(function (k) { if (!live[k] && k.indexOf('ds:') !== 0) { delete S.y[k]; delete S.pin[k]; } });
    var order = { xblock: -1, drawer: 0, sdrawer: 1, dshelf: 2, locker: 3, shelf: 4 }, Z = {}, L = {};
    segs.forEach(function (sg, b) {
      sg.forEach(function (seg) {
        (seg.t === 'S' ? ['L', 'R'] : [null]).forEach(function (side) {
          var zk = b + ':' + seg.i + ':' + (side || 'F'); Z[zk] = { zk: zk, b: b, side: side, seg: seg, lv: [] };
        });
      });
    });
    pcs.forEach(function (e) { if (!e.held) Z[e.zk].lv.push(e); });
    var zones = Object.keys(Z).map(function (k) { return Z[k]; }).sort(function (a, c) { return a.b - c.b || a.seg.i - c.seg.i; });
    function sortLv(lv) { return lv.sort(function (a, c) { return order[a.kind] - order[c.kind] || a.key.localeCompare(c.key, undefined, { numeric: true }); }); }
    var GL9 = C.grid ? gridCalc() : null;               // door-line shelves stand still between the other shelves
    function obsOf(b) { return GL9 && GL9.lines[b] ? GL9.lines[b].filter(function (ln) { return !(S.glOff || {})[ln.i + ':' + b]; }).map(function (ln) { var a = ln.y - 1.5 - P / 2 - y0; return { k: 'gl:' + ln.i + ':' + b, a: a, b: a + P, mv: false }; }) : []; }
    zones.forEach(function (z) {
      z.obs = obsOf(z.b);
      var lv = sortLv(z.lv), acc = z.seg.lo;
      lv.forEach(function (e) { e.def = acc + e.h / 2; acc += e.h; });
      layout(lv, z.seg.lo, z.seg.hi, z.zk + ':', z.obs);
      var sp = z.seg.sp;
      z.w = z.side === 'L' ? sp.lwNow : z.side === 'R' ? B[z.b] - P - sp.lwNow : B[z.b];
      z.x = z.side === 'R' ? splitX(sp) + P : bayX(z.b);
      var where = 'Bay ' + (z.b + 1) + (z.side ? (z.side === 'L' ? ' (left of split)' : ' (right of split)') : '');
      if (lv.over > 0) warns.push(where + ': pieces are ' + r1(lv.over) + ' mm taller than the space.');
      if (z.w < 250 && lv.some(isDrw)) warns.push(where + ': only ' + r1(z.w) + ' wide — too narrow for drawers.');
      var first = true;
      lv.forEach(function (e) {
        e.z = z; L[e.key] = e;
        if (e.kind === 'shelf') {
          var nn = +e.key.split(':')[1] + 1;
          if (z.side) { e.fix = true; e.name = 'Half shelf ' + nn; }
          else { e.fix = S.fx[e.key] != null ? !!S.fx[e.key] : first; S.fx[e.key] = e.fix ? 1 : 0; first = false; e.name = 'Shelf ' + nn; }
        }
      });
    });

    /* small partitions: a board between two pieces. The space each side of it is a section of its own. */
    var MP = [], MZ = [];
    S.mp = S.mp.filter(function (m) { return m.on ? !!L[m.on] : !!Z[m.zk]; });
    S.mp.forEach(function (m, mi) {
      var e = m.on ? L[m.on] : null, z = e ? e.z : Z[m.zk]; if (!z) return;
      var lo = e ? e.y + e.h / 2 : z.seg.lo;
      var ab = z.lv.filter(function (x) { return x.y - x.h / 2 >= lo - 0.5 && x !== e; }).sort(function (a, c) { return a.y - c.y; })[0];
      var hi = ab ? ab.y - ab.h / 2 : z.seg.hi, top = hi, ctr = false;
      /* 30 Dec: a centred partition right under a row of 2 small drawers runs on through the drawer rows up to the
         shelf above, as deep as the drawer centre; the drawers lose their centre (it is this partition now) */
      if (m.off == null && ab && ab.kind === 'sdrawer') {
        var up = z.lv.filter(function (x) { return x.y - x.h / 2 >= hi - 0.5; }).sort(function (a, c) { return a.y - c.y; });
        for (var ui = 0; ui < up.length; ui++) {
          var ux = up[ui], upk = pkOf(ux.key, ux), utl = upk.tl != null ? upk.tl : P, utr = upk.tr != null ? upk.tr : P;
          if (ux.kind === 'sdrawer' && Math.abs(upk.l * utl - upk.r * utr) < 0.5) { ux.noCtr = true; ctr = true; top = ux.y + ux.h / 2; continue; }
          top = ux.y - ux.h / 2; break;
        }
        if (ctr && ui >= up.length) top = z.seg.hi;
      }
      var mid = (z.w - P) / 2, off = m.off == null ? mid : cl(m.off, 50, z.w - P - 50);
      m.offNow = r1(off);
      var x = z.x + off;
      if (hi - lo < 60) { warns.push('A small partition has no room — the shelves around it are too close.'); return; }
      MP.push({ i: mi, z: z, lo: lo, hi: hi, top: top, ctr: ctr, x: x, off: off, key: 'mp:' + mi, centre: m.off == null });
      [['L', z.x, off], ['R', x + P, z.w - off - P]].forEach(function (a) {
        var zk = 'm' + m.id + a[0], sz = { zk: zk, b: z.b, side: a[0], mp: m.id, seg: { lo: lo, hi: hi, i: -1 }, x: a[1], w: a[2], lv: [] };
        Z[zk] = sz; MZ.push(sz);
      });
    });
    pcs.forEach(function (e) {
      if (!e.held) return;
      var sz = Z['m' + e.held.id + e.held.s];
      if (!sz) { delete S.mz[e.key]; delete S.side[e.key]; warns.push(e.name + ' was beside a small partition that has no room — it goes back to its bay.'); return; }
      e.col = sz.b; e.side = sz.side; e.zk = sz.zk; sz.lv.push(e);
    });
    MZ.forEach(function (sz) {
      if (sz.lv.some(isDrw) && !S.noDs['ds:' + sz.zk]) sz.lv.push({ key: 'ds:' + sz.zk, kind: 'dshelf', h: P, name: 'Shelf over drawers', col: sz.b, side: sz.side, zk: sz.zk });
      var lv = sortLv(sz.lv), acc = sz.seg.lo;
      lv.forEach(function (e) { e.def = acc + e.h / 2; acc += e.h; });
      layout(lv, sz.seg.lo, sz.seg.hi, sz.zk + ':');
      var where = 'Bay ' + (sz.b + 1) + ' (' + (sz.side === 'L' ? 'left' : 'right') + ' of small partition)';
      if (lv.over > 0) warns.push(where + ': pieces are ' + r1(lv.over) + ' mm taller than the space.');
      if (sz.w < 250 && lv.some(isDrw)) warns.push(where + ': only ' + r1(sz.w) + ' wide — too narrow for drawers.');
      lv.forEach(function (e) { e.z = sz; L[e.key] = e; if (e.kind === 'shelf') { e.fix = true; e.name = 'Shelf ' + (+e.key.split(':')[1] + 1); } });
      zones.push(sz);
    });

    /* doors: open ones per bay, cut around outer drawer sets */
    var top = H, bot = WH ? WH.ht : (C.hang ? -(I.dext || 0) : C.tall ? SK - (I.dext || 0) : SK), doors = [], DOORSEG = [], DRM = [];   // DRM: doors taken out (their place, to bring one back)
    /* front items: fronts run from 2 under the top board down to the skirting less the extend */
    var FR = [], fTop = H - P - 2, fBot = SK - (I.dext || 0);
    if (C.fronts) {
      bot = fBot; top = fTop;
      (C.fs || []).forEach(function (r) { if (r.t === 'drawer') { FR.push({ cols: r.cols, y: top - I.dH, h: I.dH, across: true }); top -= I.dH; } });
      if (C.drawers === 'rows') { var rh = (fTop - fBot) / C.rows; for (var ri = 0; ri < C.rows; ri++) FR.push({ cols: 1, y: fTop - (ri + 1) * rh, h: rh - 3, across: true }); }
    }
    var NDOOR = slide ? C.doors.n : (PER() || [1]).reduce(function (a, b) { return a + b; }, 0);
    var DWU = slide ? 0 : (NDOOR === 1 ? W : W / NDOOR - 2);      // every open door the same width, as the sheet cuts them
    function firstDoor(b) { var s2 = 0; for (var i2 = 0; i2 < b; i2++) s2 += PER()[i2]; return s2; }
    /* kitchen fronts, top down (the mock's front stack) */
    var FS = [], FXB = null, KNB = false, KSTRIP = !!(C.strips || (C.kit === 'std' && /strip/i.test(String(I.topT))));
    if (C.kit) {
      var G = /^yes/i.test(String(I.gola)) ? 30 : 4, fTopK = H - G, fBotK = SK, FK = fTopK - fBotK;
      KNB = !!(C.noBack || (C.kit === 'std' && /^no/i.test(String(I.backReq))));
      var fs = S.fs || [], grps = {}, gord = [], RH = [], RY = [], GJ = {}, BX0 = 0, BX1 = W;
      if (C.blind) {                          // blind corner: a fixed panel behind the next unit, the door on the open side
        var bwK = S.bw || I.bw || 450, bsK = S.bs || (/^r/i.test(String(I.bside)) ? 'R' : 'L');
        if (bwK > W - 150) { warns.push('Door width leaves less than 150 for the blind panel — using ' + (W - 150) + '.'); bwK = W - 150; }
        if (bsK === 'L') BX0 = W - bwK; else BX1 = bwK;
        FXB = { xL: bsK === 'L' ? 0 : bwK, xR: bsK === 'L' ? W - bwK : W, y: fBotK, h: FK, bs: bsK, bw: bwK };
      }
      fs.forEach(function (r) { var k = r.col != null ? 'd' + r.col : r.bay != null ? 'b' + r.bay : 'all'; if (!grps[k]) { grps[k] = []; gord.push(k); } grps[k].push(r); });
      gord.forEach(function (k) {
        var rs = grps[k], fixed = 0, wsum = 0;
        rs.forEach(function (r) { fixed += r.h || 0; wsum += r.h ? 0 : (r.u || 1); });
        var gj = golaOn() ? golaJoints(rs.map(function (r) { return r.t; })) : {}; fixed += GCH * Object.keys(gj).length;      // the gola channels between the fronts
        var unit = wsum ? (FK - fixed) / wsum : 0, inB = k === 'all' ? '' : rs[0].col != null ? ' (door ' + (rs[0].col + 1) + ')' : ' (bay ' + (rs[0].bay + 1) + ')';
        if (rs.some(function (r) { return r.t === 'drawer' && (r.h || (r.u || 1) * unit) < 100; })) warns.push('A drawer row is less than 100 mm high' + inB + ' — make it a filler or reduce the fixed heights.');
        if (FK - fixed < -0.5) warns.push('The fronts do not fit' + inB + ' — the fixed heights take ' + Math.round(fixed) + ' of ' + Math.round(FK) + ' mm.');
        var cur = fTopK;
        rs.forEach(function (r, i6) { var i5 = fs.indexOf(r), rh = r.h || (r.u || 1) * unit; if (gj[i6]) { cur -= GCH; GJ[i5] = 1; } RH[i5] = rh; RY[i5] = cur - rh; cur -= rh; });
      });
      var bayEdge = function (b) {
        if (S.flOn && S.flW && S.flW.length === n) return S.flW.slice(0, b).reduce(function (a, w) { return a + w; }, 0);     // front layout: the fronts as typed
        if (I.dws) return I.dws.slice(0, 2 * b).reduce(function (a, w) { return a + w + 3; }, 0);
        var ra = RAT(), s5 = ra.reduce(function (x, y) { return x + y; }, 0); return W * ra.slice(0, b).reduce(function (x, y) { return x + y; }, 0) / s5;
      };
      var dn5 = 0;
      fs.forEach(function (r, i5) {
        var rh = RH[i5], y = RY[i5], c = Math.max(1, r.cols || 1), inB = r.bay != null && r.bay < n && (!!I.dws || C.kit !== 'std' || !!S.flOn), pc = inB && r.col != null && !!I.dws;
        var nm = ftName(r) + (inB && n > 1 ? ' (bay ' + (r.bay + 1) + ')' : '') + (fs.length > 1 ? ' ' + (i5 + 1) : '');
        var dEdge = function (d) { return (I.dws || []).slice(0, d).reduce(function (a, w) { return a + w + 3; }, 0); };
        var gx = pc ? dEdge(r.col) : inB ? bayEdge(r.bay) : BX0, gw = pc ? I.dws[r.col] + 3 : inB ? bayEdge(r.bay + 1) - gx : BX1 - BX0;
        var nDb = inB && I.dws ? Math.min(2, I.dws.length - 2 * r.bay) : 1, secW = inB ? (nDb > 1 ? (B[r.bay] - P) / 2 : B[r.bay]) : 0;
        var cws = [], j5;
        if (r.ws && r.ws.length === c) cws = r.ws.slice(); else for (j5 = 0; j5 < c; j5++) cws.push(gw / c);
        // each door of a row is a part of its own (22 Dec): select, remove, own laminate — key fs:<row>:<door>
        var mk = 'fs:' + i5, S9 = S.mat || {}, dd = /^(door|gdoor)$/.test(r.t);
        if (dd && c > 1 && S9[mk] != null) { for (j5 = 0; j5 < c; j5++) if (S9[mk + ':' + j5] == null) S9[mk + ':' + j5] = S9[mk]; delete S9[mk]; }
        if (dd && c === 1 && S9[mk] == null && S9[mk + ':0'] != null) { S9[mk] = S9[mk + ':0']; delete S9[mk + ':0']; }
        var xd = gx; if (dd && c > 1) cws.forEach(function (w, j) { if ((r.nd || {})[j]) DRM.push({ key: mk + ':' + j, x: xd, w: w - 3, y: y, h: rh, no: dn5 + j + 1 }); xd += w; });
        if (r.t === 'door') dn5 += c;
        FS.push({ i: i5, r: r, key: 'fs:' + i5, y: y, rh: rh, c: c, cws: cws, xL: gx, gw: gw, bay: inB ? r.bay : null, col: pc ? r.col : null, secW: secW, nm: nm, gj: !!GJ[i5],
          innW: function (w) { return this.col != null ? this.secW : this.bay != null && this.c === 1 ? B[this.bay] : w - (this.c > 1 ? P : 2 * P); } });
      });
      I.kWood = /wooden/i.test(String(I.dType)) ? 0 : 1;
    }
    if (C.kit && golaOn() && +I.gp > 0) warns.push('Gola is on, so the G profile height is not used.');
    var GR = C.grid ? gridCalc() : null;
    if (GR) GR.warns.forEach(function (w) { warns.push(w); });
    if (!slide && !C.roll && !C.frame && !C.drawers && !C.kit && !C.grid) {
      var XB = {}, CUTS = {};
      if (C.tall) { var tc = []; if (C.tall >= 2) tc.push(H - I.uH); if (C.tall >= 3) tc.push(H - I.uH - I.mH); CUTS[0] = tc; }
      if (C.cuts) zones.forEach(function (z) { z.lv.forEach(function (e) { if (S.cut && S.cut[e.key] && !z.side) (CUTS[z.b] = CUTS[z.b] || []).push(y0 + e.y); }); });
      zones.forEach(function (z) {
        z.lv.forEach(function (e) {
          if (e.kind !== 'xblock') return;
          var lo = e.y - e.h / 2, hi = e.y + e.h / 2, atB = lo <= z.seg.lo + 0.5, atT = hi >= z.seg.hi - 0.5, xs = e.xs || {};
          e.botB = !atB && !!xs.b; e.topB = !atT && !!xs.a;
          e.fl = (atB && z.seg.lo <= 0.5) ? bot : y0 + lo; e.fh = (atT && z.seg.hi >= IH - 0.5) ? top : y0 + hi;
          if (e.fl < y0 + lo - 0.5 && !(atT && z.seg.hi >= IH - 0.5)) {     // on the floor: the front runs down over the bottom — the drawers shrink so the front stays as typed
            var fall = y0 + lo - e.fl; e.fh = Math.max(e.fl + 60 * e.xn, e.fh - fall); e.h = Math.max(30, e.h - fall);
          }
          if (e.botB) e.fl += P; if (e.topB) e.fh -= P;      // a shelf below / above: the door next to it covers its edge, the front stays as typed
          (XB[z.b] = XB[z.b] || []).push(e);
        });
      });
      for (var db = 0; db < n; db++) {
        var k = PER()[db], d0 = firstDoor(db), xL = d0 * W / NDOOR, xR = (d0 + k) * W / NDOOR, dw = DWU;
        var gap = WH ? 3 : 0;
        var bands = (XB[db] || []).sort(function (a, c) { return a.fl - c.fl; }), ds = [], cu = bot;
        bands.forEach(function (e, bi) {
          /* 31 Dec: outer drawer sets one above the other join — the upper set comes down onto the lower front
             (fronts stay as typed, its boxes move with it), so no thin door squeezes in between them */
          var pv = bi ? bands[bi - 1] : null, jg = pv ? e.fl - pv.fh : 0;
          if (pv && jg > 3 && jg < 100) { e.fl -= jg; e.fh -= jg; e.dy = (e.dy || 0) + jg; }
          var per = S.xm[e.key] === 'per' && k > 1, cols = per ? k : 1, fw = per ? dw : (NDOOR === 1 ? W : xR - xL - 2), tt = e.fh - e.fl, y = e.fl;
          gap = 3;
          e.fac = [];
          for (var qq = 0; qq < e.xn; qq++) {
            var fh = tt / e.xn;
            for (var jj = 0; jj < cols; jj++) e.fac.push({ x: per ? xL + jj * W / NDOOR + 1 : xL + 1, w: fw, y: y, h: fh - 3 });
            y += fh;
          }
          e.cols = cols; e.fw = fw; e.fhh = tt / e.xn - 3;
          if (e.fl - cu > 3) { if (e.fl - cu < 100) warns.push('Bay ' + (db + 1) + ': only ' + r1(e.fl - cu) + ' mm of door left beside the outer drawers.'); ds.push([cu, e.fl]); }
          cu = Math.max(cu, e.fh);
        });
        (CUTS[db] || []).sort(function (a, c) { return a - c; }).forEach(function (yc) { if (yc - cu > 50) { ds.push([cu, yc]); cu = yc; gap = C.tall ? 0 : 2; } });
        if (top - cu > 3) { if (bands.length && top - cu < 100) warns.push('Bay ' + (db + 1) + ': only ' + r1(top - cu) + ' mm of door left above the outer drawers.'); ds.push([cu, top]); }
        DOORSEG.push({ b: db, k: k, span: xR - xL, segs: ds.map(function (a) { return a[1] - a[0] - gap; }) });
        ds.forEach(function (a, si) {
          for (var jj = 0; jj < k; jj++) { if ((S.noDr || {})['door:' + db + ':' + si + ':' + jj]) { DRM.push({ key: 'door:' + db + ':' + si + ':' + jj, x: NDOOR === 1 ? 0 : xL + jj * W / NDOOR + 1, w: dw, y: a[0], h: a[1] - a[0] - gap, no: d0 + jj + 1 }); continue; } doors.push({ x: NDOOR === 1 ? 0 : xL + jj * W / NDOOR + 1, w: dw, y: a[0], h: a[1] - a[0] - gap, hinge: (k === 1 || jj === 0) ? 'L' : 'R', b: db, si: si, j: jj, no: d0 + jj + 1 }); }
        });
        if (ds.length > 3) warns.push('Bay ' + (db + 1) + ': more than 3 door pieces — the cut list takes the first 3.');
      }
    }

    /* bottom wheel drawers: single or double per bay, a centre under every bay partition */
    var WS = [];
    if (WH) for (var wb = 0; wb < n; wb++) {
      var wsh = slide ? W / n : PER()[wb] * W / NDOOR, wxL = slide ? wb * W / n : firstDoor(wb) * W / NDOOR, wxR = wxL + wsh, c = S.wc[wb] || 1;
      WS.push({ b: wb, xL: wxL, xR: wxR, c: c, fw: c > 1 ? wsh / c - 4 : wsh - (n > 1 ? 3 : 0), cw: (B[wb] - (c - 1) * P) / c });
    }

    /* ── hidden inputs: what the sheet needs to cut this arrangement ── */
    var want = {}, k2;
    HID.forEach(function (h) { want[h] = 0; });
    for (var hb = 0; hb < n; hb++) {
      want['bw' + (hb + 1)] = r1(B[hb]);
      var dsg = DOORSEG[hb];
      if (dsg) { want['bs' + (hb + 1)] = r1(dsg.span); want['bk' + (hb + 1)] = dsg.k; dsg.segs.slice(0, 3).forEach(function (v, si) { want['bd' + (hb + 1) + '_' + (si + 1)] = r1(v); }); }
    }
    WS.forEach(function (s) { want['wc' + (s.b + 1)] = s.c; want['wf' + (s.b + 1)] = r1(s.fw); want['wb' + (s.b + 1)] = r1(s.cw); });
    // shelves grouped by width: full depth (fix), pushed (removable), beside a split / small partition (half)
    var grp = { fx: {}, rm: {}, hs: {} };
    function addW(g, w, qn) { w = Math.round(w); grp[g][w] = (grp[g][w] || 0) + (qn || 1); }   // whole mm: the cut list is in whole mm
    var LKW = [], BDS = {}, SRS = {}, XSS = {};
    zones.forEach(function (z) {
      z.lv.forEach(function (e) {
        if (e.kind === 'shelf') addW(z.side ? 'hs' : (e.fix ? 'fx' : 'rm'), z.w);
        if (e.kind === 'dshelf') addW('fx', z.w);
        if (e.kind === 'locker') LKW.push(r1(z.w));
        if (isDrw(e)) {
          var pk = pkOf(e.key, e), gk = [Math.round(z.w), e.h, pk.l, pk.r].join('|'), M = e.kind === 'drawer' ? BDS : SRS;
          M[gk] = (M[gk] || 0) + 1;
        }
        if (e.kind === 'xblock' && e.fac) {
          var nb2 = (e.botB ? 1 : 0) + (e.topB ? 1 : 0), xk = [r1(z.w), r1(e.fw), r1(e.fhh + 3), e.cols, e.xn, nb2, r1((e.h - nb2 * P) / e.xn)].join('|');
          XSS[xk] = (XSS[xk] || 0) + 1;
        }
      });
    });
    sps.filter(function (s) { return !s.bad; }).forEach(function (s) {
      if (s.vt < IH && !s.lineT) addW('fx', B[s.bay]);
      if (s.vb > 0 && !s.shareBot && !s.lineB) addW('fx', B[s.bay]);
    });
    function fill(g, wk, qk, lim, label) {
      var ws = Object.keys(grp[g]).sort(function (a, b) { return b - a; });
      if (ws.length > lim) warns.push('More than ' + lim + ' different ' + label + ' widths — the cut list takes the first ' + lim + '.');
      ws.slice(0, lim).forEach(function (w, ix) { want[wk + (ix + 1)] = +w; want[qk + (ix + 1)] = grp[g][w]; });
    }
    fill('fx', 'fxW', 'fxQ', LIM.fx, 'fix shelf'); fill('rm', 'rmW', 'rmQ', LIM.rm, 'removable shelf'); fill('hs', 'hsW', 'hsQ', LIM.hs, 'half shelf');
    /* each piece points at its own rows of the cut list, so the selection box can show them */
    var CUT = {}, SLOT = { fx: {}, rm: {}, hs: {} }, SNM = { fx: 'FIX SHELF ', rm: 'REMOVABLE SHELF ', hs: 'HALF SHELF ' };
    ['fx', 'rm', 'hs'].forEach(function (g) { Object.keys(grp[g]).sort(function (a, b) { return b - a; }).forEach(function (w, ix) { SLOT[g][w] = ix + 1; }); });
    function shRow(g, w) { var s2 = SLOT[g][Math.round(w)]; return s2 ? [SNM[g] + s2] : []; }
    var lkIx = 0, bdK = Object.keys(BDS), srK = Object.keys(SRS), xsK = Object.keys(XSS);
    zones.forEach(function (z) {
      z.lv.forEach(function (e) {
        if (e.kind === 'shelf') CUT[e.key] = { rows: shRow(z.side ? 'hs' : (e.fix ? 'fx' : 'rm'), z.w) };
        if (e.kind === 'dshelf') CUT[e.key] = { rows: shRow('fx', z.w) };
        if (e.kind === 'locker') CUT[e.key] = { sub: 'Locker ' + (++lkIx) };
        if (isDrw(e)) {
          var pk2 = pkOf(e.key, e), gk2 = [Math.round(z.w), e.h, pk2.l, pk2.r].join('|');
          CUT[e.key] = { sub: (e.kind === 'drawer' ? 'Big Drawer ' + (bdK.indexOf(gk2) + 1) : 'Small Drawer Row ' + (srK.indexOf(gk2) + 1)) };
        }
        if (e.kind === 'xblock' && e.fac) {
          var nb3 = (e.botB ? 1 : 0) + (e.topB ? 1 : 0), xk2 = [r1(z.w), r1(e.fw), r1(e.fhh + 3), e.cols, e.xn, nb3, r1((e.h - nb3 * P) / e.xn)].join('|');
          CUT[e.key] = { sub: 'Outer Drawer Set ' + (xsK.indexOf(xk2) + 1) };
        }
      });
    });
    sps.filter(function (s) { return !s.bad; }).forEach(function (s, ix) {
      var ki = S.sp.indexOf(s), sh2 = shRow('fx', B[s.bay]);
      CUT['sp:' + ki + ':body'] = { rows: ['SPLIT VERTICAL ' + (ix + 1)] }; CUT['sp:' + ki + ':top'] = { rows: sh2 }; CUT['sp:' + ki + ':bot'] = { rows: sh2 };
    });
    MP.forEach(function (m, ix) { CUT[m.key] = { rows: ['SMALL PARTITION ' + (ix + 1)] }; });
    CUT['cs:0'] = { rows: ['LEFT SIDE'] }; CUT['cs:1'] = { rows: ['RIGHT SIDE'] }; CUT['ct:0'] = { rows: ['TOP'] };
    CUT['cb:0'] = { rows: ['BOTTOM'] }; CUT['cg:0'] = { rows: ['SKIRTING'] };
    for (var cvb = 0; cvb < n - 1; cvb++) CUT['cv:' + cvb] = { rows: ['VERTICAL PARTITION'] };
    WS.forEach(function (s) { CUT['wd:' + s.b] = { sub: n > 1 ? 'Bottom Wheel Drawer Bay ' + (s.b + 1) : 'Bottom Wheel Drawers' }; });
    var svs = sps.filter(function (s) { return !s.bad; });
    svs.slice(0, LIM.sv).forEach(function (s, ix) { want['svH' + (ix + 1)] = r1(s.vt - s.vb); });
    MP.slice(0, LIM.mp).forEach(function (m, ix) { want['mpH' + (ix + 1)] = r1(m.hi - m.lo); });
    if (MP.length > LIM.mp) warns.push('More than ' + LIM.mp + ' small partitions — the cut list takes the first ' + LIM.mp + '.');
    LKW.slice(0, LIM.lk).forEach(function (w, ix) { want['lkW' + (ix + 1)] = w; });
    [['bd', BDS], ['sr', SRS]].forEach(function (a) {
      var t = a[0], ks = Object.keys(a[1]);
      if (ks.length > LIM[t]) warns.push('More than ' + LIM[t] + ' different ' + (t === 'bd' ? 'big drawer' : 'small drawer row') + ' sizes — the cut list takes the first ' + LIM[t] + '.');
      ks.slice(0, LIM[t]).forEach(function (gk, ix) {
        var v = gk.split('|').map(Number), x = ix + 1;
        want[t + 'W' + x] = v[0]; want[t + 'H' + x] = v[1]; want[t + 'L' + x] = v[2]; want[t + 'R' + x] = v[3]; want[t + 'Q' + x] = a[1][gk];
      });
    });
    Object.keys(XSS).slice(0, LIM.xs).forEach(function (gk, ix) {
      var v = gk.split('|').map(Number), x = ix + 1;
      want['xsW' + x] = v[0]; want['xsF' + x] = v[1]; want['xsH' + x] = v[2]; want['xsC' + x] = v[3]; want['xsN' + x] = v[4]; want['xsB' + x] = v[5]; want['xsS' + x] = v[6]; want['xsQ' + x] = XSS[gk];
    });

    /* ── the new way: every piece as an instance for the rules sheet (asm-rules.js) ──
       No slots and no limits: each shelf, drawer, split … is listed with its own sizes. */
    var inst = [], DNO = {};
    function pi(kind, vars, key, cnt2) { inst.push({ kind: kind, n: cnt2 || 1, vars: vars, key: key || '' }); }
    if (slide) pi('sliding door', { NDOOR: C.doors.n });
    if (GR) {
      GR.regions.forEach(function (rg, ri) { if (rg.t === 'door' && (S.noDr || {})['gd:' + ri]) DRM.push({ key: 'gd:' + ri, x: rg.x, w: rg.w, y: rg.y, h: rg.h, no: rg.no }); if (rg.t !== 'door' || (S.noDr || {})['gd:' + ri]) return; DNO['gd:' + ri] = rg.no; pi('open door', { DOOR_H: r1(rg.h), DOOR_SPAN: r1(rg.w), DOOR_K: 1, DOOR_W: r1(rg.w), DOOR_I: rg.no }, 'gd:' + ri); });
      GR.bays.forEach(function (bb, b) { GR.lines[b].forEach(function (ln) { if ((S.glOff || {})[ln.i + ':' + b]) return; pi('fix shelf', { SH_W: Math.round(B[b]) }, 'gl:' + ln.i + ':' + b); }); });
    }
    // one instance per door (DOOR_I = door number, left to right) so each door takes its own material input
    DOORSEG.forEach(function (ds) { var d0 = firstDoor(ds.b); ds.segs.forEach(function (h, si) { for (var dj = 0; dj < ds.k; dj++) { var dk9 = 'door:' + ds.b + ':' + si + ':' + dj; if ((S.noDr || {})[dk9]) continue; DNO[dk9] = d0 + dj + 1; pi('open door', { DOOR_H: r1(h), DOOR_SPAN: r1(ds.span), DOOR_K: ds.k, DOOR_I: d0 + dj + 1 }, dk9, 1); } }); });
    /* drawer fronts of front items: a row across (service tables, side tables) or one drawer per column (TV units) */
    var FD = [], DIV9 = {};
    if (GR) GR.regions.forEach(function (rg, ri) {       // Standard Service Table: drawer rows of the front layout
      if (rg.t !== 'drawer') return;
      if ((S.noDr || {})['gd:' + ri]) { DRM.push({ key: 'gd:' + ri, x: rg.x, w: rg.w, y: rg.y, h: rg.h, kind: 'drawer' }); return; }   // taken out: empty space
      var cs = GR.bays[rg.b], whole = rg.c0 === cs[0] && rg.c1 === cs[cs.length - 1];
      FD.push({ key: 'gd:' + ri, x: rg.x, w: rg.w, y: rg.y, h: rg.h, iw: whole ? B[rg.b] : (B[rg.b] - P) / 2, n: 1, g: ri, r0: rg.r0,
        ix: bayX(rg.b) + (whole || rg.c0 === cs[0] ? 0 : (B[rg.b] - P) / 2 + P) });     // ix: where the box sits inside the bay
      var dv = 'gdv:' + rg.b + ':' + rg.r0;            // two drawers side by side in a bay: one divider between them (still there if one is taken out)
      if (!whole && !DIV9[dv]) { DIV9[dv] = 1; pi('drawer divider', { FH: r1(rg.h) }, dv); }
    });
    if (C.drawers === 'cols') {
      var rt = RAT(), rs2 = rt.reduce(function (a, b) { return a + b; }, 0), fx2 = 0;
      rt.forEach(function (r, b) {
        var cw = W * r / rs2, nr = fdRows(b, rt.length), fh = (fTop - fBot - (nr - 1) * 3) / Math.max(1, nr);
        for (var fr = 0; fr < nr; fr++) FD.push({ key: 'fd:' + b, b: b, x: fx2, w: cw - 2, y: fBot + fr * (fh + 3), h: fh, iw: B[b], n: 1 });
        fx2 += cw;
      });
    }
    FR.forEach(function (r, ri) {
      var c = r.cols, fw = c === 1 ? W : W / c - 2, iw = (W - 2 * P - (c - 1) * P) / c;
      for (var j = 0; j < c; j++) FD.push({ key: 'fr:' + ri + ':' + j, row: ri, x: j * W / c + (c > 1 ? 1 : 0), w: fw, y: r.y, h: r.h, iw: iw, n: 1, c: c });
      if (c > 1) pi('drawer divider', { FH: r1(r.h) }, 'fr:' + ri + ':div', c - 1);
    });
    if (FXB) pi('kitchen front', { T: 10, FW: r1(FXB.xR - FXB.xL), FH: r1(FXB.h), U: 0, IW: 0, TBW: 0, TBL: 0, TRW: 0, TRH: 0, NL: 0 }, 'fx:0');
    /* gola channels: L under the top, C between fronts; the boards they pass are notched (L 57 × 28, C 73 × 26), the top stands back 30 */
    var GOLA = C.kit && golaOn(), GCS = [], GTOP = GOLA ? 30 : 0;
    if (GOLA) {
      FS.filter(function (f) { return f.gj; }).map(function (f) { return { x0: f.xL, x1: f.xL + f.gw, yc: f.y + f.rh + GCH / 2 - 1.5 }; }).sort(function (a, b) { return a.yc - b.yc || a.x0 - b.x0; }).forEach(function (g) {
        var l = GCS[GCS.length - 1];
        if (l && Math.abs(l.yc - g.yc) < 1 && Math.abs(l.x1 - g.x0) < 1) l.x1 = g.x1; else GCS.push(g);          // the same line in the next column: one channel right through
      });
      GCS.forEach(function (g) {          // a channel that stops at a partition ends at its face
        for (var vb1 = 0; vb1 < n - 1; vb1++) { var px = bayX(vb1) + B[vb1]; if (Math.abs(g.x0 - px - P / 2) < P / 2 + 12) g.x0 = px + P; if (Math.abs(g.x1 - px - P / 2) < P / 2 + 12) g.x1 = px; }
      });
    }
    // the notch text for the cut list: x0..x1 = the board, drop = how far its top edge is below H
    function golaText(xa, xb, drop) {
      if (!GOLA) return '';
      var at = GCS.filter(function (g) { return g.x0 < xa + 1 && g.x1 > xb - 1; }).map(function (g) { return Math.round(H - drop - g.yc - 36.5); }).sort(function (a, b) { return a - b; });
      return (drop ? '' : ' · ') + 'GOLA NOTCH ' + (57 - drop) + 'x28 AT TOP' + (at.length ? ', 73x26 AT ' + at.join(' + ') + ' FROM TOP' : '');
    }
    function dkey(f, j) { return f.c > 1 && /^(door|gdoor)$/.test(f.r.t) ? f.key + ':' + j : f.key; }
    var TCODE = { door: 1, drawer: 2, flap: 3, pullout: 4, panel: 5, basket: 6, filler: 7, gdoor: 8 }, OVENROW = false, KDI = 0;   // KDI: door number (DOOR 1, DOOR 2 rows)
    FS.forEach(function (f) {
      var r = f.r;
      if (r.t === 'oven') OVENROW = true;
      if (!TCODE[r.t]) return;
      f.cws.forEach(function (w, j) {
        var v = { T: TCODE[r.t], FW: r1(w - 3), FH: r1(frontH(f)), U: r.t === 'drawer' ? (r.u || 1) : 0, IW: r1(f.innW(w)), TBW: 0, TBL: 0, TRW: 0, TRH: 0, NL: 0, FI: r.t === 'door' ? ++KDI : 0 };
        if (r.t === 'drawer') { var tc = tandemCut(v.IW, P, D - 20, KNB, f.rh, I.tsysK); /* D includes the front (20): runners fit the carcass */ for (var kt in tc) v[kt] = tc[kt]; }
        if (dkey(f, j) !== f.key && (r.nd || {})[j]) return;      // this door was taken out (the others keep their numbers)
        pi('kitchen front', v, dkey(f, j));
      });
      if (f.c > 1 && /^(drawer|basket)$/.test(r.t)) pi('kitchen front', { T: 9, FW: r1(f.rh), FH: D - 20, U: 0, IW: 0, TBW: 0, TBL: 0, TRW: 0, TRH: 0, NL: 0 }, f.key, f.c - 1);
    });
    var FDG = {};
    FD.forEach(function (f) { var k = [r1(f.w), r1(f.h), Math.round(f.iw)].join('|'); FDG[k] = (FDG[k] || 0) + 1; });
    Object.keys(FDG).forEach(function (k) { var v = k.split('|').map(Number); pi('front drawer', { FW: v[0], FH: v[1], IW: v[2] }, 'fd:' + k, FDG[k]); });
    if (n > 1 && !GOLA) pi('partition', { GOLA_NP: '' }, 'cv', n - 1);
    if (n > 1 && GOLA) for (var gv = 0; gv < n - 1; gv++) { var gpx = bayX(gv) + B[gv]; pi('partition', { GOLA_NP: golaText(gpx, gpx + P, P) }, 'cv:' + gv); }
    if (GOLA) { pi('gola profile', { GT: 1, GL: r1(W) }, 'gola'); GCS.forEach(function (g) { pi('gola profile', { GT: 2, GL: r1(g.x1 - g.x0) }, 'gola'); }); }
    zones.forEach(function (z) {
      z.lv.forEach(function (e) {
        if (e.kind === 'shelf') pi(z.side ? 'half shelf' : (e.fix ? 'fix shelf' : 'removable shelf'), { SH_W: Math.round(z.w) }, e.key);
        if (e.kind === 'dshelf') pi('fix shelf', { SH_W: Math.round(z.w) }, e.key);
        if (e.kind === 'locker') pi('locker', { LK_W: r1(z.w) }, e.key);
        if (isDrw(e)) {
          var pk9 = pkOf(e.key, e), tl9 = pk9.tl != null ? pk9.tl : I.P, tr9 = pk9.tr != null ? pk9.tr : I.P;
          pi(e.kind === 'drawer' ? 'big drawer' : 'small drawer row', { DW: Math.round(z.w), DH: e.h, PK_L: pk9.l, PK_R: pk9.r, PK_T: tl9, PK_TL: tl9, PK_TR: tr9, PK_H: pkHt(e), NOCTR: e.noCtr ? 1 : 0 }, e.key);
        }
        if (e.kind === 'xblock' && e.fac) {
          var nb9 = (e.botB ? 1 : 0) + (e.topB ? 1 : 0);
          pi('outer drawer set', { XW: r1(z.w), XF: r1(e.fw), XH: r1(e.fhh + 3), XC: e.cols, XN: e.xn, XB: nb9, XS: r1((e.h - nb9 * P) / e.xn) }, e.key);
        }
      });
    });
    sps.filter(function (s) { return !s.bad; }).forEach(function (s) {
      var ki9 = S.sp.indexOf(s);
      pi('split vertical', { SV_H: r1(s.vt - s.vb) }, 'sp:' + ki9 + ':body');
      if (s.vt < IH && !s.lineT) pi('fix shelf', { SH_W: Math.round(B[s.bay]) }, 'sp:' + ki9 + ':top');
      if (s.vb > 0 && !s.shareBot && !s.lineB) pi('fix shelf', { SH_W: Math.round(B[s.bay]) }, 'sp:' + ki9 + ':bot');
    });
    MP.forEach(function (m) { pi('small partition', { MP_H: r1(m.top - m.lo), MP_CT: m.ctr ? 1 : 0 }, m.key); });
    WS.forEach(function (s) { pi('wheel drawers', { WC: s.c, WF: r1(s.fw), WB: r1(s.cw) }, 'wd:' + s.b); });
    var cutItem = { W: W, H: H, D: D, P: P, SK: SK, QTY: +I.qty || 1, WHEELS: WH ? 1 : 0, WHT: WH ? WH.ht : 0, PUSH: push,
      NBAY: n, NDOOR: NDOOR, SLIDE: slide ? 1 : 0, BASE: String(I.base || ''), GOLA_NL: C.kit ? golaText(0, P, 0) : '', GOLA_NR: C.kit ? golaText(W - P, W, 0) : '',
      TX: I.TX || 0, FRONTS: C.fronts ? 1 : 0, STRIP: I.strip || 70, STRIPS: KSTRIP ? 1 : 0, NOBACK: (C.noBack || KNB) ? 1 : 0, NOCARC: C.noCarc ? 1 : 0, OVEN: OVENROW ? 1 : 0, NOTOP: C.noTop ? 1 : 0, ONESIDE: C.oneSide ? 1 : 0, LC: 0, CYL: 0, WR: 0, CAR: 0, SINK2: C.sink2 ? 1 : 0, RAIL: C.kit === 'd1s' ? 1 : 0, DT: I.kWood == null ? 1 : I.kWood, HANG: C.hang ? 1 : 0, CUT: C.cuts ? 1 : 0, ROLL: C.roll ? 1 : 0, NOBOTTOM: C.noBottom ? 1 : 0, PATTE: C.patte ? 1 : 0, FRAME: C.frame ? 1 : 0 };

    // visible counts the 3D owns: shelves by type, and any count changed in 3D
    var nfx = 0, nrm = 0;
    zones.forEach(function (z) { if (z.side) return; z.lv.forEach(function (e) { if (e.kind === 'shelf') { if (e.fix) nfx++; else nrm++; } }); });
    var io = {};
    HID.forEach(function (h) { if (Math.abs((+I[h] || 0) - want[h]) > 0.05) io[h] = want[h]; });
    if (I.nFx !== nfx) io.nFx = nfx;
    if (I.nRm !== nrm) io.nRm = nrm;
    COUNTS.forEach(function (c2) { if (S.cnt[c2] != null && S.cnt[c2] !== I[c2]) io[c2] = S.cnt[c2]; });
    if (S.wantSp && I.nSp < 1) io.nSp = 1;
    if (S.zeroHs && I.nHs > 0) io.nHs = 0;
    var lay = save(S);
    if (S.matOut) { for (var mo in S.matOut) io[mo] = S.matOut[mo]; S.matOut = null; }
    if (I.layout !== lay) io.layout = lay;

    /* ── parts ── */
    var parts = [], openA = cl(+p.dopen || 0, 0, 100) / 100 * Math.PI * 0.62, draw = cl(+p.draw || 0, 0, 100) / 100;
    function add(role, x, y, z, w, h, d, ex) {
      var pt = { role: role, w: w, h: h, d: d, x: x + w / 2 - W / 2, y: y + h / 2, z: z + d / 2 - D / 2 };
      if (ex) for (var kx in ex) pt[kx] = ex[kx];
      parts.push(pt); return pt;
    }
    function dbox(x, y, z, w, h, d, ex) {      // a drawer box as boards, so it reads as a drawer when pulled out
      var t = P;
      add('drawerbox', x, y, z, t, h, d, ex); add('drawerbox', x + w - t, y, z, t, h, d, ex);
      add('drawerbox', x + t, y, z, w - 2 * t, h, t, ex); add('drawerbox', x + t, y, z + d - t, w - 2 * t, h, t, ex);
      add('drawerbox', x + t, y, z + t, w - 2 * t, 6, d - 2 * t, ex);
      add('runner', x - 12, y + 8, z, 11, 36, d, ex); add('runner', x + w + 1, y + 8, z, 11, 36, d, ex);   // the channels each side
    }
    function handleH(cx, cy, zf, len, ex) {     // a bar handle across a drawer front
      var o = { role: 'knob', tag: 'HANDLE' }; if (ex) for (var kx in ex) if (kx === 'move' || kx === 'key') o[kx] = ex[kx];
      add('knob', cx - len / 2, cy - 8, zf + 26, len, 16, 16, o);
    }
    var info = function (key, tag, note) { return { move: 'info', key: key, noV: true, tag: tag, note: note }; };
    if (C.frame) {                         // framing loft: only the doors
      var fn = PER()[0], fw0 = W / fn - 2;
      for (var fi = 0; fi < fn; fi++) add('door', fi * W / fn + 1, 0, D - 18, fw0, H, 18, { tag: 'Door ' + (fi + 1) });
      R = { n: n, W: W, H: H, D: D, P: P, B: B, SD: SD, IH: IH, y0: y0, segs: segs, Z: Z, L: L, MP: MP, MZ: MZ, DNO: DNO, bayX: bayX, splitX: splitX, slide: slide,
      kit: C.kit && !C.lc && !C.cy && !C.blind && !C.noCarc ? C.kit : null, FK: C.kit ? FK : 0, RH: C.kit ? RH : null }; S._R = R;
      return { parts: parts, tags: [], cut: {}, notes: warns.map(function (w) { return ['warn', w]; }), hud: fn + ' doors', inputsOut: Object.keys(io).length ? io : null,
        rules: { family: C.fam, item: cutItem, inst: [] } };
    }
    function notches(xa, xb) { var o = GOLA ? [{ lo: H - 57, hi: H + 1 }] : []; GCS.forEach(function (g) { if (g.x0 < xa + 1 && g.x1 > xb - 1) o.push({ lo: g.yc - 36.5, hi: g.yc + 36.5 }); }); return o; }
    function board(role, x, y, z, w, h, d, ex) {      // one board with the gola slots cut out of its front edge (pt.cuts: from its bottom, dp deep)
      var pt = add(role, x, y, z, w, h, d, ex), zf = z + d, cu = [];
      notches(x, x + w).forEach(function (q) { var dp = zf - (D - (q.hi > H ? 28 : 26)), lo = Math.max(q.lo - y, 0), hi = Math.min(q.hi - y, h); if (dp > 0 && hi - lo > 1) cu.push({ lo: lo, hi: hi, dp: dp }); });
      if (cu.length) pt.cuts = cu.sort(function (a, b) { return a.lo - b.lo; });
      return pt;
    }
    var SY0 = XBOT && !C.noBottom ? (WH ? WH.ht : SK) + P : 0, SH1 = (XTOP && !C.fronts && !C.noTop && !KSTRIP ? H - P : H) - SY0, SZ0 = XSCR ? +XS.BK_THK : 0;
    board('side', 0, SY0, SZ0, P, SH1, D - SZ0, info('cs:0', 'Left side', 'Cut ' + H + ' × ' + D));
    if (!C.oneSide) board('side', W - P, SY0, SZ0, P, SH1, D - SZ0, info('cs:1', 'Right side', 'Cut ' + H + ' × ' + D));
    if (C.fronts) add('carcass', 0, H - P, 0, W, P, D + 18 + (I.TX || 0), info('ct:0', 'Top', 'Cut ' + W + ' × ' + (D + (I.TX || 0))));
    else if (C.noTop) { /* the worktop sits on it */ }
    else if (KSTRIP) {                      // top strips (front + back) instead of a full top
      var stw = I.strip || 70;
      add('carcass', P, H - P, D - stw - GTOP, W - 2 * P, P, stw, info('ct:0', 'Front strip', 'Cut ' + r1(W - 2 * P) + ' × ' + stw));
      add('carcass', P, H - P, 0, W - 2 * P, P, stw, info('ct:1', 'Back strip', 'Cut ' + r1(W - 2 * P) + ' × ' + stw));
    }
    else if (XTOP) add('carcass', 0, H - P, SZ0, W, P, D - SZ0 - GTOP, info('ct:0', 'Top', 'Cut ' + W + ' × ' + (D - GTOP)));
    else add('carcass', P, H - P, SZ0, W - 2 * P, P, D - SZ0 - GTOP, info('ct:0', 'Top', 'Cut ' + r1(W - 2 * P) + ' × ' + (D - GTOP)));
    var BY = WH ? WH.ht : SK;
    if (!C.noBottom) { if (XBOT) add('carcass', 0, BY, SZ0, W, P, D - SZ0, info('cb:0', 'Bottom', 'Cut ' + W + ' × ' + D)); else add('carcass', P, BY, SZ0, W - 2 * P, P, D - SZ0, info('cb:0', 'Bottom', 'Cut ' + r1(W - 2 * P) + ' × ' + D)); }
    if (!C.noBack && !KNB) {
      if (XSCR) add('back', 0, BY, 0, W, H - BY, +XS.BK_THK, { tag: 'BACK (screwed on)' });
      else if (XS) add('back', P, BY + P, +XS.BK_INSET, W - 2 * P, H - BY - 2 * P, +XS.BK_THK, { tag: 'BACK' });
      else add('back', P, BY + P, 8, W - 2 * P, H - BY - 2 * P, 8, { tag: 'BACK' });
    }
    if (C.patte) { add('filler', P, BY, 0, 80, H - P, P, { tag: 'Back patte' }); add('filler', W - P - 80, BY, 0, 80, H - P, P, { tag: 'Back patte' }); }
    if (C.roll) add('door', P, BY + P, D - 6, W - 2 * P, H - 2 * P, 6, { tag: 'Rolling shutter' });
    if (SK > 0 && !WH) add('skirting', XBOT ? 0 : P, 0, FZ - 40, XBOT ? W : W - 2 * P, SK, P, info('cg:0', 'Skirting', 'Cut ' + r1(W - 2 * P) + ' × ' + SK));
    for (var vb = 0; vb < n - 1; vb++) board('partition', bayX(vb) + B[vb], y0, XS ? XBK : 0, P, IH, XS ? +XS.CD - (XSCR ? 0 : XBK) - +XS.PT_GAP : slide ? D - 100 : D - 50, info('cv:' + vb, 'Vertical partition', 'Between bay ' + (vb + 1) + ' and bay ' + (vb + 2) + ' · cut ' + r1(IH) + ' × ' + (slide ? D - 100 : D - 50)));
    if (WH) {
      var wh = WH.ht, fz = slide ? D - 18 : D, wo = draw * (D - 80) * 0.6;
      for (var wb2 = 1; wb2 < n; wb2++) add('divider', bayX(wb2) - P, 0, P, P, wh, D - (slide ? P : 50), { tag: 'Centre (under bay partition)' });
      WS.forEach(function (s) {
        var ex = { move: 'wd', key: 'wd:' + s.b, noV: true, tag: 'Bottom wheel drawer' + (n > 1 ? ' (bay ' + (s.b + 1) + ')' : ''),
          note: (s.c > 1 ? 'Double' : 'Single') + ' · front ' + r1(s.fw) + ' × ' + (wh - (slide ? 7 : 8)) };
        for (var jw = 0; jw < s.c; jw++) {
          var x = bayX(s.b) + jw * (s.cw + P);
          if (jw) add('divider', x - P, 0, P, P, wh, D - 50, ex);
          var fx = s.c > 1 ? s.xL + jw * ((s.xR - s.xL) / s.c) + 2 : s.xL + (n > 1 ? 1.5 : 0);
          add('bigdrawer', fx, 4, fz + wo, s.fw, wh - (slide ? 7 : 8), 18, ex);
          handleH(fx + s.fw / 2, wh - 40, fz + wo + 18, Math.min(300, s.fw * 0.4), ex);
          dbox(x + 13.5, 22, fz - (D - 80) + wo, s.cw - 27, wh - (slide ? 2 * P : 58) - 4, D - 80, ex);
          [[x + 40, 40], [x + s.cw - 60, 40], [x + 40, D - 120], [x + s.cw - 60, D - 120]].forEach(function (a) { add('knob', a[0], 0, a[1] + wo, 20, 20, 40, ex); });
        }
      });
    }
    // doors
    if (slide) {
      var kd = C.doors.n, DW = WH ? W / kd : (W - 36 + (kd - 1) * 25) / kd, DH = WH ? H - 2 * P - 37 - WH.ht : H - SK - 2 * P - 43;
      var x0 = []; for (i = 0; i < kd; i++) x0.push(P + i * (W - 2 * P - DW) / (kd - 1 || 1));
      var sel = String(p.door == null ? 'closed' : p.door);
      for (i = 0; i < kd; i++) {
        var tx = x0[i];
        if (sel !== 'closed' && +sel === i) tx = i < kd - 1 ? x0[i + 1] : x0[i - 1];
        add('door', tx, (WH ? WH.ht : SK) + P + 20, i % 2 ? D - 34 : D - 62, DW, DH, 25, { tag: 'Sliding door ' + (i + 1) });
      }
    } else {
      doors.forEach(function (d) {
        var sgn = d.hinge === 'L' ? -1 : 1, hx = d.hinge === 'L' ? d.x - W / 2 : d.x + d.w - W / 2;   // the hinge edge
        var piv = { x: hx, y: d.y + d.h / 2, z: D / 2, ry: sgn * openA };
        parts.push({ role: 'door', w: d.w, h: d.h, d: 18, x: -sgn * d.w / 2, y: 0, z: 9, tag: 'Door ' + d.no + ' (bay ' + (d.b + 1) + ')', pivot: piv, move: 'door', key: 'door:' + d.b + ':' + d.si + ':' + d.j, noV: true, note: r1(d.w) + ' \u00d7 ' + r1(d.h) });
        var hl = Math.min(600, d.h * 0.35);
        parts.push({ role: 'knob', w: 16, h: hl, d: 16, x: -sgn * (d.w - 55), y: 0, z: 18 + 34, tag: 'HANDLE', pivot: piv });
      });
    }
    // grid doors and the shelves behind every row line
    if (GR) {
      // hinged like the other doors: the handle goes with the door (hidden with it, opens with it)
      GR.regions.forEach(function (rg, ri) {
        if (rg.t !== 'door' || (S.noDr || {})['gd:' + ri]) return;
        var hl = rg.c0 % 2 === 0, sgn = hl ? -1 : 1, hx = hl ? rg.x - W / 2 : rg.x + rg.w - W / 2, piv = { x: hx, y: rg.y + rg.h / 2, z: D / 2, ry: sgn * openA };
        parts.push({ role: 'door', w: rg.w, h: rg.h, d: 18, x: -sgn * rg.w / 2, y: 0, z: 9, tag: 'Door ' + rg.no, note: r1(rg.w) + ' \u00d7 ' + r1(rg.h), pivot: piv, move: 'door', key: 'gd:' + ri, noV: true });
        var hlen = Math.min(300, rg.h * 0.35);
        parts.push({ role: 'knob', w: 16, h: hlen, d: 16, x: -sgn * (rg.w - 45), y: 0, z: 18 + 34, tag: 'HANDLE', pivot: piv });
      });
      GR.bays.forEach(function (bb, b) { GR.lines[b].forEach(function (ln) { if ((S.glOff || {})[ln.i + ':' + b]) return; add('shelf', bayX(b), ln.y - 1.5 - P / 2, 18, B[b], P, SD, { tag: 'Fix shelf (door line)', note: 'Cut ' + Math.round(B[b]) + ' × ' + SD, move: 'gl', key: 'gl:' + ln.i + ':' + b, noV: true }); }); });
    }
    // kitchen fronts: doors hinge open, drawers pull out (tandem: metal sides, wooden bottom and back)
    if (C.kit) {
      var slK = draw * (D - 80) * 0.7, mtk = { tag: 'Tandem runner' };
      FS.forEach(function (f) {
        var r = f.r, x = f.xL, ex = { move: 'fs', key: f.key, tag: f.nm, note: r1(f.gw - 3) + ' × ' + r1(f.rh - 3 - gProf(r.t)) };
        if (r.t === 'oven') { add('drawer', P + 10, f.y, 40, W - 2 * P - 20, f.rh - 10, D - 60, ex); add('shelf', P, f.y - P, 0, W - 2 * P, P, D - 30, ex); return; }
        if (r.t === 'open') return;
        f.cws.forEach(function (w, j) {
          if (dkey(f, j) !== f.key && (r.nd || {})[j]) { x += w; return; }      // a door taken out: open there
          var tt = r.t, fw = w - 3, gp = gProf(tt), fh = frontH(f), fx = x + 1.5, e2 = {}, kx2;
          for (kx2 in ex) e2[kx2] = ex[kx2]; e2.note = r1(fw) + ' × ' + r1(fh); e2.key = dkey(f, j); if (e2.key !== f.key) e2.tag = f.nm + ' · ' + (f.c === 2 ? (j ? 'right' : 'left') : j + 1);
          if (tt === 'door' || tt === 'gdoor') {
            var hl = f.c === 1 || j < f.c / 2, sgn = hl ? -1 : 1, hx = hl ? fx - W / 2 : fx + fw - W / 2, piv = { x: hx, y: f.y + fh / 2, z: D / 2, ry: sgn * openA }, dp = { role: 'door', w: fw, h: fh, d: 18, x: -sgn * fw / 2, y: 0, z: 9, pivot: piv };
            for (kx2 in e2) dp[kx2] = e2[kx2]; parts.push(dp);
            if (gp) gStrip(fw, gp).forEach(function (q) { parts.push({ role: 'knob', w: fw, h: q.h, d: q.d, x: -sgn * fw / 2, y: fh / 2 + q.y + q.h / 2, z: q.z + q.d / 2, tag: 'G profile', key: e2.key, move: 'fs', pivot: piv }); });
            else if (!GOLA) parts.push({ role: 'knob', w: 16, h: Math.min(300, fh * 0.35), d: 16, x: -sgn * (fw - 45), y: fh / 2 - Math.min(300, fh * 0.35) / 2 - 40, z: 18 + 34, tag: 'HANDLE', pivot: piv });
          } else if (tt === 'flap') {
            var pvf = { x: fx + fw / 2 - W / 2, y: f.y, z: D / 2, rx: openA }, fp = { role: 'door', w: fw, h: fh, d: 18, x: 0, y: fh / 2, z: 9, pivot: pvf };
            for (kx2 in e2) fp[kx2] = e2[kx2]; parts.push(fp);
            if (gp) gStrip(fw, gp).forEach(function (q) { parts.push({ role: 'knob', w: fw, h: q.h, d: q.d, x: 0, y: fh + q.y + q.h / 2, z: q.z + q.d / 2, tag: 'G profile', pivot: pvf }); });
          } else if (tt === 'filler' || tt === 'panel') { add('filler', fx, f.y, D, fw, fh, 18, e2); if (gp) gStrip(fw, gp).forEach(function (q) { add('knob', fx, f.y + fh + q.y, D + q.z, fw, q.h, q.d, { tag: 'G profile' }); }); }
          else {
            var ix = f.col != null ? bayX(f.bay) + (f.col - 2 * f.bay) * (f.secW + P) + 13 : f.bay != null && f.c === 1 ? bayX(f.bay) + 13 : Math.max(x, P) + (f.c > 1 && j ? P / 2 : 0) + 13;
            var iw = f.col != null ? f.secW - 26 : f.bay != null && f.c === 1 ? B[f.bay] - 26 : Math.min(w, W - P - x) - P - 26;
            add('bigdrawer', fx, f.y, D + slK, fw, fh, 18, e2);
            if (gp) gStrip(fw, gp).forEach(function (q) { add('knob', fx, f.y + fh + q.y, D + slK + q.z, fw, q.h, q.d, { tag: 'G profile', key: e2.key, move: 'fs' }); });
            else if (!GOLA) handleH(fx + fw / 2, f.y + fh - 30, D + slK + 18, Math.min(300, fw * 0.4), e2);
            var z0 = D - (D - 80) + slK - 18;
            if (tt === 'drawer' && I.kWood) {
              var th = Math.max(60, f.rh - 80);
              add('runner', ix, f.y + 30, z0, 13, th, D - 80, e2); add('runner', ix + iw - 13, f.y + 30, z0, 13, th, D - 80, e2);
              add('drawerbox', ix + 13, f.y + 30, z0, iw - 26, P, D - 80, e2); add('drawerbox', ix + 13, f.y + 30, z0, iw - 26, th - 20, P, e2);
            } else if (tt === 'drawer') dbox(ix, f.y + 25, z0, iw, Math.max(60, f.rh - 60), D - 80, e2);
            else if (tt === 'basket') add('divider', ix, f.y + 25, z0, iw, Math.max(60, f.rh - 80), D - 80, e2);
            else if (tt === 'pullout') add('divider', fx + fw / 2 - 30, f.y + 40, z0, 60, f.rh - 80, D - 80, e2);
          }
          if ((tt === 'drawer' || tt === 'basket') && j && f.c > 1) add('divider', x - P / 2, f.y, 20, P, f.rh, D - 20, e2);
          x += w;
        });
      });
      if (GOLA) {
        var gt = { tag: 'Gola L channel (under the top)' }, gc = { tag: 'Gola C channel (between fronts)' };
        add('knob', 0, H - 57, D - 26, W, 57, 2, gt); add('knob', 0, H - 57, D - 24, W, 2, 22, gt);
        GCS.forEach(function (g) { var gw = g.x1 - g.x0; add('knob', g.x0, g.yc - 36.5, D - 26, gw, 73, 2, gc); add('knob', g.x0, g.yc - 36.5, D - 24, gw, 2, 22, gc); add('knob', g.x0, g.yc + 34.5, D - 24, gw, 2, 22, gc); });
      }
      if (FXB) {
        add('filler', FXB.xL + 1.5, FXB.y, D, FXB.xR - FXB.xL - 3, FXB.h, 18, { move: 'blind', key: 'fx:0', tag: 'Blind panel', note: r1(FXB.xR - FXB.xL) + ' \u00d7 ' + r1(FXB.h) + ' \u00b7 fixed front behind the next unit' });
        var fitK = String(I.fit || 'Shelf').toLowerCase(), dx0 = FXB.bs === 'L' ? W - FXB.bw : P, inW = FXB.bw - P;
        if (/leman/.test(fitK)) { [0.3, 0.68].forEach(function (f) { add('divider', dx0 + 20, y0 + IH * f, 40, inW - 40, 30, D - 120, { tag: 'LeMans tray' }); }); add('knob', dx0 + inW / 2 - 12, y0, D / 2, 24, IH, 24, { tag: 'LeMans post' }); }
        else if (!/shelf/.test(fitK)) { [0.25, 0.65].forEach(function (f) { add('divider', P + 20, y0 + IH * f, 40, W - 2 * P - 40, 30, D / 2 - 40, { tag: 'Corner basket (rear)' }); add('divider', dx0 + 20, y0 + IH * f, D / 2, inW - 40, 30, D / 2 - 60, { tag: 'Corner basket (front)' }); }); }
      }
    }
    // drawer fronts of front items
    (FD || []).forEach(function (f) {
      var sl = draw * (D - 80) * 0.6, fx = { tag: 'Drawer', note: 'Facia ' + r1(f.w) + ' × ' + r1(f.h) + ' · box ' + r1(f.iw - 27 - 2 * P) + ' wide' };
      if (f.b != null) { fx.move = 'fdc'; fx.key = 'fdc:' + f.b; fx.b = f.b; fx.noV = true; fx.tag = 'Drawer column ' + (f.b + 1); }
      if (f.g != null) { fx.move = 'gdr'; fx.key = 'gd:' + f.g; fx.noV = true; fx.tag = 'Drawer (row ' + (f.r0 + 1) + ')'; }   // Standard Service Table: a drawer of the front layout
      if (f.g != null) { var by9 = Math.max(f.y + 25, y0 + 5); dbox(f.ix + 13.5, by9, D - (D - 80) + sl, f.iw - 27, Math.max(60, f.y + f.h - 25 - by9), D - 80, fx); }   // the box stays above the bottom panel   // its box, pulled out with it
      add('bigdrawer', f.x, f.y, D + sl, f.w, f.h, 18, fx);
      handleH(f.x + f.w / 2, f.y + f.h - 40, D + sl + 18, Math.min(300, f.w * 0.4), fx);
    });
    // pieces
    zones.forEach(function (z) {
      var x = z.x, zw = z.w;
      z.lv.forEach(function (e) {
        var yb = y0 + e.y - e.h / 2 - (e.dy || 0);       // e.dy: an outer drawer set joined down onto the one below
        var mv = { move: 'lv', key: e.key, lo: y0 + e.lo, hi: y0 + e.hi };
        function ex(o) { var r = {}, kx; for (kx in mv) r[kx] = mv[kx]; for (kx in o) r[kx] = o[kx]; return r; }
        var nm = e.name, note = '';
        if (isDrw(e)) {
          var pk = pkOf(e.key, e), TL = pk.tl != null ? pk.tl : P, TR = pk.tr != null ? pk.tr : P, ph = pkHt(e), inn = zw - pk.l * TL - pk.r * TR, xi = x + pk.l * TL, sl = draw * (SD - 60) * 0.7;
          var pkTx = ' · packing ' + pk.l + ' | ' + pk.r + (TL !== P || TR !== P ? ' (' + r1(TL) + ' | ' + r1(TR) + ' mm)' : '') + (pk.join ? ' (joined with the drawer below)' : ph > e.h ? ' (one piece ' + r1(ph) + ' ht)' : '');
          if (e.kind === 'drawer') note = 'Facia ' + r1(inn - 4) + ' × ' + (e.h - 2) + pkTx + ' · box back ' + r1(inn - 27 - 2 * P) + ' × ' + (e.h - 52);
          else note = 'Facia ' + r1(inn / 2 - 4) + ' × ' + (e.h - 2) + ' (2)' + pkTx + ' · box back ' + r1((inn - P) / 2 - 27 - 2 * P) + ' × ' + (e.h - 32);
          var dx = ex({ tag: nm, note: note });
          if (ph) {
            for (j = 0; j < pk.l; j++) add('packing', x + j * TL, yb, BZ, TL, ph, SD, dx);
            for (j = 0; j < pk.r; j++) add('packing', x + zw - (j + 1) * TR, yb, BZ, TR, ph, SD, dx);
          }
          if (e.kind === 'drawer') {
            add('bigdrawer', xi + 2, yb + 1, FZ - 18 + sl, inn - 4, e.h - 2, 18, dx);
            handleH(xi + inn / 2, yb + e.h / 2, FZ + sl, Math.min(300, inn * 0.4), dx);
            dbox(xi + 13.5, yb + 26, FZ - 18 - (SD - 60) + sl, inn - 27, e.h - 52, SD - 60, dx);
          } else {
            var cx = xi + inn / 2, fw = inn / 2 - 2, sbw = (inn - P) / 2 - 27;
            if (!e.noCtr) add('packing', cx - P / 2, yb, BZ, P, e.h, SD - 50, dx);
            add('bigdrawer', xi + 1, yb + 1, FZ - 18 + sl, fw, e.h - 2, 18, dx);
            add('bigdrawer', cx + 1, yb + 1, FZ - 18 + sl, fw, e.h - 2, 18, dx);
            handleH(xi + inn / 4, yb + e.h / 2, FZ + sl, Math.min(200, fw * 0.4), dx);
            handleH(cx + inn / 4, yb + e.h / 2, FZ + sl, Math.min(200, fw * 0.4), dx);
            dbox(xi + 13.5, yb + 26, FZ - 18 - (SD - 60) + sl, sbw, e.h - 52, SD - 60, dx);
            dbox(cx + P / 2 + 13.5, yb + 26, FZ - 18 - (SD - 60) + sl, sbw, e.h - 52, SD - 60, dx);
          }
        }
        if (e.kind === 'dshelf') add('shelf', x, yb, BZ, zw, P, SD, ex({ tag: 'Shelf over drawers', note: 'Cut ' + r1(zw) + ' × ' + SD }));
        if (e.kind === 'xblock' && e.fac) {
          var xo = draw * (SD - 30) * 0.7, c = e.cols, y1 = yb + (e.botB ? P : 0), ih = e.h - ((e.botB ? 1 : 0) + (e.topB ? 1 : 0)) * P, slot = ih / e.xn, cw = (zw - (c - 1) * P) / c;
          var xx = ex({ tag: e.name, note: (c > 1 ? 'Double' : 'Single') + ' · front ' + r1(e.fw) + ' × ' + r1(e.fhh) });
          if (e.botB) add('shelf', x, yb, BZ, zw, P, SD, xx);
          if (e.topB) add('shelf', x, yb + e.h - P, BZ, zw, P, SD, xx);
          for (j = 1; j < c; j++) add('divider', x + j * cw + (j - 1) * P, y1, BZ, P, ih, SD, xx);
          for (var qx = 0; qx < e.xn; qx++) for (j = 0; j < c; j++) dbox(x + j * (cw + P) + 13.5, y1 + qx * slot + 25, D - (SD - 30) + xo, cw - 27, slot - 50, SD - 30, xx);
          e.fac.forEach(function (fc) {
            add('bigdrawer', fc.x, fc.y, D + xo, fc.w, fc.h, 18, xx);
            handleH(fc.x + fc.w / 2, fc.y + fc.h / 2, D + xo + 18, Math.min(300, fc.w * 0.4), xx);
          });
        }
        if (e.kind === 'locker') {          // upper + lower shelf, a 50 filler on the hinge side, the door beside it
          var lx = ex({ tag: nm, note: 'Door ' + r1(zw - 54) + ' × ' + (I.lkH - 4) + ' · filler 50 × ' + I.lkH });
          add('shelf', x, yb, BZ, zw, P, SD - push, lx); add('shelf', x, yb + e.h - P, BZ, zw, P, SD - push, lx);
          add('filler', x, yb + P, BZ + SD - push - P, 50, I.lkH, P, lx);
          add('lockerdoor', x + 52, yb + P + 2, BZ + SD - push - P, zw - 54, I.lkH - 4, P, lx);
        }
        if (e.kind === 'shelf') {
          var stag = z.side ? 'Half shelf' : (e.fix ? 'Fix shelf' : 'Removable shelf');
          var sdp = (e.fix && !z.side) ? SD : SD - push;
          add(z.side ? 'halfshelf' : 'shelf', x, yb, BZ, zw, P, sdp, ex({ tag: stag + ' (' + nm.toLowerCase() + ')', note: 'Cut ' + r1(zw) + ' × ' + sdp }));
        }
      });
    });
    sps.filter(function (s) { return !s.bad; }).forEach(function (s) {
      var ki = S.sp.indexOf(s), x = bayX(s.bay);
      var note = 'Left ' + s.lwNow + ' | right ' + r1(B[s.bay] - P - s.lwNow) + (s.lw == null ? ' (centre)' : '') + ' · cut ' + r1(s.vt - s.vb) + ' × ' + SD;
      function ex(part, tag) { return { move: 'sp', key: 'sp:' + ki + ':' + part, lo: 0, hi: H, note: note, tag: tag }; }
      add('vertical', splitX(s), y0 + s.vb, BZ, P, s.vt - s.vb, SD, s.auto ? { tag: 'Partition (under the joined fronts)', note: 'Cut ' + r1(s.vt - s.vb) + ' × ' + SD + ' · it stops at the shelf under the joined front' } : ex('body', 'Split vertical ' + (ki + 1)));
      if (s.vt < IH && !s.lineT) add('shelf', x, y0 + s.vt, BZ, B[s.bay], P, SD, ex('top', 'Split ' + (ki + 1) + ' · top fix shelf'));
      if (s.vb > 0 && !s.shareBot && !s.lineB) add('shelf', x, y0 + s.vb - P, BZ, B[s.bay], P, SD, ex('bot', 'Split ' + (ki + 1) + ' · bottom fix shelf'));
    });
    MP.forEach(function (m) {
      var mD = m.ctr ? SD - 50 : SD;
      add('vertical', m.x, y0 + m.lo, BZ, P, m.top - m.lo, mD, { move: 'mp', key: m.key, tag: 'Small partition',
        note: 'Left gap ' + r1(m.off) + ' | right gap ' + r1(m.z.w - P - m.off) + (m.centre ? ' (centre)' : '') + (m.ctr ? ' · runs through the drawers (drawer centre)' : '') + ' · cut ' + r1(m.top - m.lo) + ' × ' + mD });
    });
    // empty spaces: right-click there to add a piece
    zones.forEach(function (z) { add('zone', z.x, y0 + z.seg.lo, z.mp ? 30 : 24, z.w, z.seg.hi - z.seg.lo, 4, { zone: z.zk }); });

    // bay names with swap arrows
    var tags = [];
    for (var tb = 0; tb < n; tb++) {
      var acts = [];
      if (tb > 0) acts.push({ id: 'swap:' + tb + ':' + (tb - 1), label: '◀', title: 'Swap with bay ' + tb });
      acts.push({ text: 'BAY ' + (tb + 1) });
      if (tb < n - 1) acts.push({ id: 'swap:' + tb + ':' + (tb + 1), label: '▶', title: 'Swap with bay ' + (tb + 2) });
      tags.push({ x: bayX(tb) + B[tb] / 2 - W / 2, y: H + 110, z: D / 2, acts: acts });
    }

    R = { n: n, W: W, H: H, D: D, P: P, B: B, SD: SD, IH: IH, y0: y0, segs: segs, Z: Z, L: L, MP: MP, MZ: MZ, bayX: bayX, splitX: splitX, slide: slide, FS: FS, FXB: FXB, DNO: DNO, GR: GR, DRM: DRM,
      kit: C.kit && !C.lc && !C.cy && !C.blind && !C.noCarc ? C.kit : null, FK: C.kit ? FK : 0, RH: C.kit ? RH : null };
    S._R = R;
    inst.forEach(function (o) { o.vars.PMAT = (S.mat || {})[o.key] || ''; });
    var DIMS = [];
    if (C.kit === 'std' && I.dws) {        // each door's width over it: type one, the others share what is left
      var ow = I.dws.map(function (w) { return w + 3; }), seg = [], xx = 0;
      for (var di = 0; di < ow.length;) {
        var bb3 = di >> 1, two = di + 1 < ow.length && di % 2 === 0, joined = two && !(S.fs || []).some(function (r) { return r.bay === bb3 && r.t !== 'gola' && (r.col != null || (r.cols || 1) > 1); });
        seg.push(joined ? { i: di, n: 2, w: ow[di] + ow[di + 1] } : { i: di, n: 1, w: ow[di] }); di += joined ? 2 : 1;
      }
      seg.forEach(function (sg) { DIMS.push({ axis: 'x', a: xx + 1.5 - W / 2, b: xx + sg.w - 1.5 - W / 2, at: [0, H + 380, D / 2 + 20], text: String(r1(sg.w - 3)), key: (sg.n > 1 ? 'dj' : 'dw') + sg.i, lab: (I.dwFix[sg.i] ? '\u25cf ' : '') + (sg.n > 1 ? (sg.i + 1) + '+' + (sg.i + 2) : String(sg.i + 1)) }); xx += sg.w; });
    }
    // wardrobes and cabinets: where the partitions stand (centres from the left outer edge) — a split back joins behind them
    var PCS = []; if (n > 1 && (!C.fam || C.fam === 'Cabinets & lofts')) for (i = 1; i < n; i++) PCS.push(bayX(i) - P / 2);
    return {
      dims: DIMS,
      parts: parts, tags: tags, cut: CUT,
      notes: warns.map(function (w) { return ['warn', w]; }),
      hud: (n > 1 ? 'Bays ' + B.map(r1).join(' / ') + ' mm' : 'Inside ' + r1(B[0]) + ' mm') + (WH ? ' · on bottom wheel drawers' : ''),
      inputsOut: Object.keys(io).length ? io : null,
      rules: { family: C.fam || (slide ? 'Sliding wardrobes' : 'Wardrobes'), item: cutItem, inst: inst, partAt: PCS },
      grid: GR
    };
  }

  /* ── interaction ─────────────────────────────────────────────────── */
  function withS(st, p) { S = st; R = st._R; if (p) { C = CFG[String(p._variant || '').toLowerCase()] || CFG['3dw']; } }
  function bayAt(x) { for (var b = 0; b < R.n; b++) if (x < R.bayX(b) + R.B[b] + R.P / 2) return b; return R.n - 1; }
  function zoneAt(x, y) {
    var mz = R.MZ.filter(function (z) { return x >= z.x - 2 && x <= z.x + z.w + 2 && y >= z.seg.lo - 2 && y <= z.seg.hi + 2; })[0];
    if (mz) return { b: mz.b, seg: mz.seg, side: mz.side, zk: mz.zk, mp: mz.mp };
    var b = bayAt(x), sg = R.segs[b];
    var seg = sg.filter(function (s) { return y >= s.lo && y <= s.hi; })[0] ||
      sg.reduce(function (a, s) { return Math.abs((s.lo + s.hi) / 2 - y) < Math.abs((a.lo + a.hi) / 2 - y) ? s : a; }, sg[0]);
    var side = seg.t === 'S' ? (x < R.splitX(seg.sp) + R.P / 2 ? 'L' : 'R') : null;
    return { b: b, seg: seg, side: side, zk: b + ':' + seg.i + ':' + (side || 'F') };
  }
  function spOf(k) { var a = String(k).split(':'); return { i: +a[1], part: a[2] }; }

  /* One fix shelf can carry a vertical above it and one below it: verticals
     that share a shelf keep sharing it, and one brought within 40 mm snaps on. */
  function joinShelf(i, s0, body) {
    var s = S.sp[i], P = R.P, SN = 40;
    function same(o) { return o !== s && o.bay === s.bay; }
    if (s0.dn >= 0 && S.sp[s0.dn] && S.sp[s0.dn].bay === s.bay) { var o1 = S.sp[s0.dn]; o1.vt = Math.max(o1.vb + SPLIT_MIN, s.vb - P); s.vb = o1.vt + P; }
    else S.sp.forEach(function (o) { if (same(o) && Math.abs(o.vt + P - s.vb) < SN && o.vt + P < s.vt - SPLIT_MIN) { var d = o.vt + P - s.vb; s.vb += d; if (body) s.vt += d; } });
    if (s0.up >= 0 && S.sp[s0.up] && S.sp[s0.up].bay === s.bay) { var o2 = S.sp[s0.up]; o2.vb = Math.min(o2.vt - SPLIT_MIN, s.vt + P); s.vt = o2.vb - P; }
    else S.sp.forEach(function (o) { if (same(o) && Math.abs(o.vb - (s.vt + P)) < SN && o.vb - P > s.vb + SPLIT_MIN) { var d = o.vb - P - s.vt; s.vt += d; if (body) s.vb += d; } });
  }

  // Core drag: y and x of the point under the pointer, in the core's frame.
  function drag(st, d, y, x) {
    withS(st); if (!R) return false;
    var xi = (x == null) ? null : x + R.W / 2, yi = y - R.y0;
    if (d.move === 'lsh' && R.SHL && R.SHL[d.key]) { R.SHL[d.key].s.y = cl(Math.round(yi), R.P / 2 + 60, R.IH - R.P / 2 - 60); return true; }
    if (d.move === 'sp') {
      var o = spOf(d.key), s = S.sp[o.i]; if (!s) return false;
      if (!d._s0) {
        d._s0 = { vb: s.vb, vt: s.vt, lw: s.lwNow, y: yi, x: xi,
          up: S.sp.findIndex(function (t, j) { return j !== o.i && t.bay === s.bay && Math.abs(t.vb - (s.vt + R.P)) < 1; }),
          dn: S.sp.findIndex(function (t, j) { return j !== o.i && t.bay === s.bay && Math.abs(t.vt + R.P - s.vb) < 1; }) };
      }
      if (o.part === 'body') {
        var len = d._s0.vt - d._s0.vb, nb = cl(d._s0.vb + yi - d._s0.y, 0, R.IH - len);
        if (nb < 40) nb = 0; if (nb + len > R.IH - 30) nb = R.IH - len;
        s.vb = nb; s.vt = nb + len;
        if (xi != null && d._s0.x != null) {
          var b = bayAt(xi);
          if (b !== s.bay) { if (!S.sp.some(function (t, j) { return j !== o.i && t.bay === b; })) { s.bay = b; s.lw = null; d._s0.lw = (R.B[b] - R.P) / 2; d._s0.x = xi; } }
          else { var fr = R.B[b] - R.P, lw = cl(d._s0.lw + xi - d._s0.x, SIDE_MIN, fr - SIDE_MIN); s.lw = Math.abs(lw - fr / 2) < 20 ? null : lw; }
        }
      } else if (o.part === 'top') { var v = cl(yi, s.vb + SPLIT_MIN, R.IH); if (v > R.IH - R.P - 20) v = R.IH; s.vt = v; }
      else { var w = cl(yi, 0, s.vt - SPLIT_MIN); if (w < R.P + 30) w = 0; s.vb = w; }
      joinShelf(o.i, d._s0, o.part === 'body');
      return true;
    }
    if (d.move === 'mp') {
      var m = R.MP.filter(function (t) { return t.key === d.key; })[0], sm = m && S.mp[m.i];
      if (!sm || xi == null) return false;
      if (!d._m0) d._m0 = { off: m.off, x: xi };
      var mid = (m.z.w - R.P) / 2, off = cl(d._m0.off + xi - d._m0.x, 50, m.z.w - R.P - 50);
      sm.off = Math.abs(off - mid) < 20 ? null : Math.round(off);
      return true;
    }
    if (d.move !== 'lv') return false;
    var e = R.L[d.key]; if (!e) return false;
    if (d._dy == null) d._dy = yi - e.y;
    var yy = yi - d._dy, k = d.key;
    var t = (xi != null && e.kind !== 'dshelf') ? zoneAt(xi, yy) : null;
    if (t && t.side && e.kind === 'xblock') t = null;
    // switch bay / side only well inside it, and only into a free gap big enough
    if (t && t.zk !== e.zk) {
      var nz = R.Z[t.zk], mg = nz ? Math.min(80, nz.w * 0.2) : 0;
      if (!nz || xi < nz.x + mg || xi > nz.x + nz.w - mg) t = null;
      else {
        var its = nz.lv.filter(function (q2) { return q2.key !== k; }).sort(function (a, c) { return a.y - c.y; }), lo = nz.seg.lo, ok = false;
        for (var jj = 0; jj <= its.length; jj++) {
          var hi = jj < its.length ? its[jj].y - its[jj].h / 2 : nz.seg.hi;
          if (yy >= lo - e.h / 2 && yy <= hi + e.h / 2 && hi - lo >= e.h - 0.5) { ok = true; break; }
          if (jj < its.length) lo = its[jj].y + its[jj].h / 2;
        }
        if (!ok) t = null;
      }
    }
    if (t && t.zk !== e.zk) {
      S.col[k] = t.b; S.side[k] = t.side;
      if (t.mp) S.mz[k] = { id: t.mp, s: t.side }; else delete S.mz[k];
      S.y[k] = cl(yy, t.seg.lo + e.h / 2, t.seg.hi - e.h / 2);
    } else S.y[k] = cl(yy, e.lo, e.hi);
    S.pin[k] = 1;
    return true;
  }

  /* Shelf widths (15 Dec): a shelf width typed on the 3D. dx = how much wider the shelf's section gets.
     The partition on the section's right moves (on its left for the last section); the section next to it
     takes the difference. Split vertical → its left width, small partition → its offset, bay partition → bay widths. */
  function setShelfW(st, key, dx) {
    withS(st); if (!R) return false;
    var e = R.L[key], z = e && e.z; if (!z || !isFinite(dx)) return false;
    if (Math.abs(dx) < 0.05) return true;
    if (z.mp != null) {                                     // beside a small partition
      var m = R.MP.filter(function (t) { return S.mp[t.i] && S.mp[t.i].id === z.mp; })[0]; if (!m) return false;
      var off = z.side === 'L' ? m.off + dx : m.off - dx, mx = m.z.w - R.P - 50;
      if (!(off >= 50 && off <= mx)) return 'That width does not fit — the small partition needs at least 50 mm each side.';
      S.mp[m.i].off = r1(off); return true;
    }
    if (z.side && z.seg && z.seg.sp) {                      // beside a split vertical
      var s = z.seg.sp, fr = R.B[z.b] - R.P, lw = z.side === 'L' ? s.lwNow + dx : s.lwNow - dx;
      if (!(lw >= SIDE_MIN && lw <= fr - SIDE_MIN)) return 'That width does not fit — each side of the split needs at least ' + SIDE_MIN + ' mm.';
      s.lw = r1(lw); return true;
    }
    var n = R.n, b = z.b;                                   // a whole bay: the bay partition moves
    if (n < 2) return 'There is only one section — change the overall width W instead.';
    if (n > 3) return 'This item has more than 3 bays — change the bay widths in the item boxes instead.';
    var B = R.B.map(function (v) { return r1(v); }), inner = R.B.reduce(function (a, v) { return a + v; }, 0);
    if (b < n - 1) { B[b] += dx; if (b + 1 < n - 1) B[b + 1] -= dx; } else B[n - 2] -= dx;
    var last = inner - B.slice(0, n - 1).reduce(function (a, v) { return a + v; }, 0);
    if (B.slice(0, n - 1).some(function (v) { return v < 300; }) || last < 300) return 'That width does not fit — each bay needs at least 300 mm.';
    S.cnt.b1 = r1(B[0]); if (n > 2) S.cnt.b2 = r1(B[1]);
    return true;
  }

  /* ── Front layout (16 Dec): kitchen base units as columns side by side, each a stack of rows from the top
     (drawer, door, door pair, flap, open, oven gap, pullout, basket, gola, panel, filler). A column is a bay:
     partitions go in between. The editor reads and writes S.fs / S.ratio / S.per — the same data the 3D uses. ── */
  var FL_T = ['drawer', 'door', 'door2', 'gdoor', 'flap', 'open', 'oven', 'pullout', 'basket', 'gola', 'panel', 'filler'];
  function getFront(st) {
    withS(st); if (!R || !R.kit) return null;
    var n = R.n, W = R.W, fs = S.fs || [], RH0 = R.RH || [];
    var rat = (S.flOn && S.flW && S.flW.length === n) ? S.flW : (S.ratio && S.ratio.length === n) ? S.ratio : R.B, tot = rat.reduce(function (a, v) { return a + v; }, 0) || 1;
    var cols = []; for (var b = 0; b < n; b++) cols.push({ w: Math.round(W * rat[b] / tot), rows: [] });
    var byCol = fs.some(function (r) { return r.col != null; }), dcols = null;
    if (byCol && n > 0) {                  // door columns of the Standard Base Unit: each door's stack becomes a column
      dcols = {}; fs.forEach(function (r) { if (r.col != null) dcols[r.col] = 1; });
    }
    function row(r, i) { var t = r.t === 'door' && (r.cols || 1) > 1 ? 'door2' : r.t === 'gdoor' && (r.cols || 1) > 1 ? 'gdoor' : r.t; return { t: t, h: r.h || 0, u: r.h ? 0 : (r.u || 1), cur: Math.round(RH0[i] || 0) }; }
    if (dcols && I.dws) {
      var out = [], ws = I.dws;
      ws.forEach(function (w, d) { out.push({ w: Math.round(w + 3), rows: [] }); });
      fs.forEach(function (r, i) {
        if (r.col != null) out[r.col] && out[r.col].rows.push(row(r, i));
        else if (r.bay != null) { var d0 = 2 * r.bay, dn = Math.min(2, ws.length - d0), o = row(r, i);
          if (dn > 1 && r.t !== 'door') { out[d0].rows.push(o); out[d0].span = 2; } else for (var k = 0; k < dn; k++) out[d0 + k].rows.push(Object.assign({}, o, { t: o.t === 'door2' ? 'door' : o.t })); }
      });
      cols = out.filter(function (c) { return c.rows.length; });
    } else fs.forEach(function (r, i) {
      if (r.bay != null && r.bay < n) cols[r.bay].rows.push(row(r, i));
      else if (n === 1) cols[0].rows.push(row(r, i));
      else cols.forEach(function (c) { var o = row(r, i); if (o.t === 'door2') o.t = 'door'; c.rows.push(o); });   // one row over every bay
    });
    cols.forEach(function (c) {           // gola channels: the editor's rows are shares of the whole front height
      var gl = golaLoss(c.rows.map(function (r) { return r.t; })); if (gl && R.FK > gl) c.rows.forEach(function (r) { r.cur = Math.round(r.cur * R.FK / (R.FK - gl)); });
    });
    cols.forEach(function (c) { if (!c.rows.length) c.rows.push({ t: 'open', h: 0, u: 1, cur: Math.round(R.FK) }); });
    if (S.flOn && S.flT && S.flT.length === cols.length) cols.forEach(function (c, b) { c._typed = S.flT[b] > 0; });
    return { W: W, FK: Math.round(R.FK), gola: golaOn(), gp: gProf('door'), P: R.P, on: !!S.flOn, cols: cols, types: FL_T.slice(), cw: (R.B || []).map(function (v) { return Math.round(v * 10) / 10; }), grid: (S.flOn && S.flG) ? JSON.parse(JSON.stringify(S.flG)) : colsGrid(cols, R.FK) };
  }
  // columns → a grid for the editor: the rows are every height where some column has a joint
  function colsGrid(cols, FK) {
    var cuts = [0];
    cols.forEach(function (c) { var y = 0; c.rows.forEach(function (r, j) { y += r.cur || 0; if (j < c.rows.length - 1) cuts.push(y); }); });
    cuts.sort(function (a, b) { return a - b; });
    var ys = []; cuts.forEach(function (v) { if (!ys.length || v - ys[ys.length - 1] > 8) ys.push(v); }); ys.push(FK);
    var nr = ys.length - 1, G = { nc: cols.length, nr: nr, w: [], h: [], rt: [], ct: {}, vm: {} }, r, c;
    var eq = true; for (r = 0; r < nr; r++) if (Math.abs((ys[r + 1] - ys[r]) - FK / nr) > 8) eq = false;
    for (r = 0; r < nr; r++) G.h.push(eq ? 0 : Math.round(ys[r + 1] - ys[r]));
    var types = [];
    cols.forEach(function (col, ci) {
      var y = 0, j = 0, t = [];
      for (r = 0; r < nr; r++) {
        while (j < col.rows.length - 1 && y + (col.rows[j].cur || 0) <= ys[r] + 8) { y += col.rows[j].cur || 0; j++; }
        t.push(col.rows[j] ? col.rows[j].t : 'door');
        var top2 = y + (col.rows[j] ? col.rows[j].cur || 0 : 0);
        if (r < nr - 1 && top2 > ys[r + 1] + 8) G.vm[ci + ':' + r] = true;
      }
      types.push(t);
    });
    for (r = 0; r < nr; r++) {
      var cnt = {}; types.forEach(function (t) { cnt[t[r]] = (cnt[t[r]] || 0) + 1; });
      var best = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0]; G.rt.push(best);
      types.forEach(function (t, ci) { if (t[r] !== best) G.ct[r + ':' + ci] = t[r]; });
    }
    return G;
  }
  /* The editor's grid (like the Standard Service Table): nc fronts across (each its own bay), nr rows shared
     by all of them; vm['c:r'] joins row r and r+1 in column c into one front; rt = row types, ct['r:c'] = one
     front's own type. Each column then becomes a stack of fronts (merged rows add up, with the 3 mm gap). */
  function gridCols(G, FK) {
    var nc = Math.max(1, Math.min(6, G.nc | 0)), nr = Math.max(1, Math.min(6, G.nr | 0)), h = G.h || [], fix = 0, nf = 0, r, c;
    for (r = 0; r < nr; r++) { if (+h[r] > 0) fix += +h[r]; else nf++; }
    var each = nf ? (FK - fix) / nf : 0, hs = []; for (r = 0; r < nr; r++) hs.push(+h[r] > 0 ? +h[r] : each);
    var cols = [];
    for (c = 0; c < nc; c++) {
      var regs = gridRegs(G, c, hs, FK), anyFix = regs.some(function (q) { return q.own; }), eq = !!(G.eq || {})[c];
      var allAuto = !anyFix && (nf === nr || eq), gl = golaLoss(regs.map(function (q) { return q.t; }));
      if (gl && !allAuto) regs = gridRegs(G, c, hs.map(function (v, i) { return nf ? (+h[i] > 0 ? v : v - gl / nf) : v * (FK - gl) / FK; }), FK - gl);    // the channels take their height from the rows not typed
      var rows = regs.map(function (q) { return allAuto ? { t: q.t, h: 0, u: eq ? 1 : q.r1 - q.r0 + 1 } : { t: q.t, h: Math.round(q.h * 10) / 10, u: 0 }; });
      if (!allAuto) {                       // the last front not typed in this column takes what is left
        for (var j = regs.length - 1; j >= 0; j--) if (!regs[j].own) { rows[j].h = 0; rows[j].u = 1; break; }
        if (j < 0) { rows[rows.length - 1].h = 0; rows[rows.length - 1].u = 1; }
      }
      cols.push({ w: +(G.w || [])[c] > 0 ? +G.w[c] : 0, rows: rows });
    }
    return cols;
  }
  /* One column's fronts: rows joined by vm, each front's type (ct, else the row's type), and its height —
     its own typed height (ch['c:r0'], "this column only") or its rows' heights; the fronts not typed share
     what the typed ones leave, keeping their proportions. */
  function gridRegs(G, c, hs, FK) {
    var nr = hs.length, regs = [], r;
    for (r = 0; r < nr; r++) {
      var r0 = r, sum = hs[r];
      while (r + 1 < nr && (G.vm || {})[c + ':' + r]) { r++; sum += hs[r]; }
      var own = +((G.ch || {})[c + ':' + r0]) || 0;
      regs.push({ r0: r0, r1: r, t: (G.ct || {})[r0 + ':' + c] || (G.rt || [])[r0] || 'door', def: sum, h: own > 0 ? own : sum, own: own > 0 });
    }
    if ((G.eq || {})[c]) regs.forEach(function (q) { q.def = FK / regs.length; if (!q.own) q.h = q.def; });      // Row qty: equal fronts in this column
    var fixH = 0, freeDef = 0; regs.forEach(function (q) { if (q.own) fixH += q.h; else freeDef += q.def; });
    if (regs.some(function (q) { return q.own; }) && freeDef > 0) { var kk = Math.max(0, FK - fixH) / freeDef; regs.forEach(function (q) { if (!q.own) q.h = q.def * kk; }); }
    return regs;
  }
  function setFront(st, fl) {
    withS(st); if (!R || !R.kit || !fl) return false;
    if (fl.grid) { S.flG = JSON.parse(JSON.stringify(fl.grid)); S.flG.g = golaOn() ? 1 : 0; fl = { cols: gridCols(S.flG, R.FK) }; }
    else S.flG = null;
    if (!fl.cols || !fl.cols.length) return false;
    var W = R.W, n = fl.cols.length, fixW = 0, nA = 0;
    fl.cols.forEach(function (c) { if (+c.w > 0) fixW += +c.w; else nA++; });
    var restW = nA ? (W - fixW) / nA : 0;
    if (nA && restW < 150) return 'The columns do not fit — each needs at least 150 mm.';
    if (!nA && Math.abs(fixW - W) > 1) { var k0 = W / fixW; fl.cols.forEach(function (c) { c.w = +c.w * k0; }); }      // all typed: scale them to the width
    var ws = fl.cols.map(function (c) { return +c.w > 0 ? +c.w : restW; });
    S.flT = fl.cols.map(function (c) { return +c.w > 0 ? Math.round(+c.w) : 0; });
    if (ws.some(function (w) { return w < 150; })) return 'A column is less than 150 mm wide.';
    var fs = [], was = S.fs || [];
    fl.cols.forEach(function (c, b) {
      (c.rows || []).forEach(function (r) {
        var t = String(r.t || 'door'); if (FL_T.indexOf(t) < 0) t = 'door';
        var o = { t: t === 'door2' ? 'door' : t };
        if (+r.h > 0) o.h = +r.h; else o.u = +r.u > 0 ? +r.u : 1;
        if (o.t === 'door' || o.t === 'gdoor') o.cols = t === 'door2' ? 2 : (r.cols > 1 && o.t === 'gdoor' ? 2 : 1);
        if (n > 1) o.bay = b;
        fs.push(o);
      });
    });
    if (was.length === fs.length) fs.forEach(function (o, i) { if (was[i].nd && was[i].t === o.t && (was[i].cols || 1) === (o.cols || 1)) o.nd = was[i].nd; });      // doors taken out stay out
    S.fs = fs; S.flOn = true; S.fsSig = 'fl'; S.fsKey = null; S.dw = []; S.bt = {}; S.dk = {};
    // the space inside (W − sides − partitions) is shared by the front widths: equal fronts → equal shelves
    var P0 = R.P, tw0 = ws.reduce(function (a, v) { return a + v; }, 0) || 1, in0 = R.W - (n + 1) * P0, cw = ws.map(function (w) { return in0 * w / tw0; });
    if (n > 1 && cw.some(function (w) { return w < 100; })) return 'A column is too narrow for the partitions.';
    S.flW = n > 1 ? ws : null;
    S.ratio = n > 1 ? ws.slice() : null;
    S.per = n > 1 ? fl.cols.map(function (c) { return (c.rows || []).some(function (r) { return r.t === 'door2'; }) ? 2 : 1; }) : null;
    // shelves: the item's own shelf qty, behind the first door / open column — never behind drawers only
    var shc = -1; fl.cols.forEach(function (c, b) { if (shc < 0 && (c.rows || []).some(function (r) { return /^(door|door2|gdoor|open|flap)$/.test(r.t); })) shc = b; });
    ['fx', 'col', 'side', 'y', 'pin'].forEach(function (k) { S[k] = S[k] || {}; Object.keys(S[k]).forEach(function (kk) { if (/^sh:/.test(kk)) delete S[k][kk]; }); });
    S.zsig = {};                          // the shelves are placed again: spread over the height, not on the floor
    var nSh = shc < 0 ? 0 : Math.max(0, Math.round(+I.shN || +I.sq || 0));
    S.shN = shc < 0 ? 0 : null;           // null: the item's Shelf qty decides
    if (shc >= 0) for (var k9 = 0; k9 < 8; k9++) S.col['sh:' + k9] = shc;
    return true;
  }
  function resetFront(st) {
    withS(st); if (!S) return false;
    S.flOn = false; S.flW = null; S.flT = null; S.flG = null; S.fs = null; S.fsSig = null; S.fsKey = null; S.ratio = null; S.per = null; S.shN = null;
    return true;
  }

  // Right-click on a piece: where it may go.
  function targets(st, u, res, p) {
    withS(st, p); var out = []; if (!R) return out;
    if (u.move === 'sp') {
      var o = spOf(u.key), s = S.sp[o.i]; if (!s) return out;
      for (var b = 0; b < R.n; b++) out.push({ id: 'sp:bay:' + b, label: 'Bay ' + (b + 1), current: b === s.bay });
      out.push({ id: 'sp:centre', label: 'Centre it in the bay', current: s.lw == null });
      if (S.sp.some(function (t) { return t !== s && t.bay === s.bay && Math.abs(t.vt + R.P - s.vb) < 1; }))
        out.push({ id: 'sp:sepdn', label: 'Separate from the vertical below (give it its own shelf)' });
      if (S.sp.some(function (t) { return t !== s && t.bay === s.bay && Math.abs(t.vb - (s.vt + R.P)) < 1; }))
        out.push({ id: 'sp:sepup', label: 'Separate from the vertical above (give it its own shelf)' });
      out.push({ id: 'sp:full', label: 'Full height (floor to top)' });
      out.push({ id: 'sp:upper', label: 'Upper part — 950 mm under the top' });
      out.push({ id: 'sp:lower', label: 'Lower part — floor up to 40% of the height' });
      return out;
    }
    var e = R.L[u.key]; if (!e || u.move !== 'lv') return out;
    for (var bb = 0; bb < R.n; bb++) R.segs[bb].forEach(function (seg) {
      (seg.t === 'S' ? (e.kind === 'xblock' ? [] : ['L', 'R']) : [null]).forEach(function (side) {
        var zk = bb + ':' + seg.i + ':' + (side || 'F'); if (e.kind === 'dshelf' && zk !== e.zk) return;
        var z = R.Z[zk], rest = z ? z.lv.filter(function (x) { return x.key !== u.key; }) : [], used = e.h;
        rest.forEach(function (x) { used += x.h; });
        var full = used > seg.hi - seg.lo + 0.5, me = zk === e.zk ? z.lv.indexOf(e) : -1;
        var segLab = seg.t === 'S' ? (side === 'L' ? ' · left of split' : ' · right of split') : (R.segs[bb].length > 1 ? (seg.lo < 1 ? ' · below split' : ' · above split') : '');
        function nm(x) { return x.name.toLowerCase(); }
        for (var k = 0; k <= rest.length; k++) {
          var below = rest[k - 1], above = rest[k];
          var lab = !below ? (above ? 'at the bottom, under ' + nm(above) : 'at the bottom') : !above ? 'at the top, over ' + nm(below) : 'between ' + nm(below) + ' and ' + nm(above);
          out.push({ id: 'lv:' + bb + ':' + seg.i + ':' + (side || 'F') + ':' + k, label: 'Bay ' + (bb + 1) + segLab + ' · ' + lab + (full ? ' — no room' : ''), current: k === me, disabled: full });
        }
      });
    });
    return out;
  }
  function moveTo(st, u, id, res) {
    withS(st); if (!R) return false;
    var a = String(id || '').split(':');
    if (a[0] === 'sp') {
      var s = S.sp[spOf(u.key).i]; if (!s) return false;
      if (a[1] === 'bay') { var b = +a[2]; if (s.bay === b) return false; s.bay = b; s.lw = null; return true; }
      if (a[1] === 'centre') { if (s.lw == null) return false; s.lw = null; return true; }
      if (a[1] === 'sepdn') { s.vb = Math.min(s.vt - SPLIT_MIN, s.vb + 150); return true; }
      if (a[1] === 'sepup') { s.vt = Math.max(s.vb + SPLIT_MIN, s.vt - 150); return true; }
      if (a[1] === 'full') { s.vb = 0; s.vt = R.IH; return true; }
      if (a[1] === 'upper') { s.vt = R.IH; s.vb = R.IH - 950; return true; }
      if (a[1] === 'lower') { s.vb = 0; s.vt = Math.round(R.IH * 0.4); return true; }
      return false;
    }
    if (a[0] !== 'lv') return false;
    var e = R.L[u.key]; if (!e) return false;
    var bb = +a[1], seg = R.segs[bb][+a[2]], side = a[3] === 'F' ? null : a[3], k = +a[4];
    if (!seg) return false;
    var z = R.Z[bb + ':' + seg.i + ':' + a[3]], rest = z ? z.lv.filter(function (x) { return x.key !== u.key; }) : [], below = rest[k - 1];
    S.col[u.key] = bb; S.side[u.key] = side; delete S.mz[u.key];
    S.y[u.key] = below ? below.y + below.h / 2 + e.h / 2 : seg.lo + e.h / 2;
    S.pin[u.key] = 1;
    return true;
  }

  /* Typed values and choices in the move box. */
  /* a part made in the 3D (a door, a drawer front …) can have its own material; blank = the item's box */
  /* The card's Material box IS the item's material box (Door 1, Outer drawer front …): typing in either
     shows in both. Only when the item has no such box does the part keep a material of its own. */
  var MATDEF = { door: 'DOOR 1', fs: 'Shutters material', ld: 'Shutters material', blind: 'Shutters material', wd: 'Outer drawer front', xblock: 'Outer drawer front' };   // inside drawers: inside laminate, no box
  var MATIN = { door: 'matD1', fs: 'matShut', ld: 'matShut', blind: 'matShut', wd: 'matODF', xblock: 'matODF' };
  function doorNo(u) { return (R && R.DNO && u && R.DNO[u.key]) || 1; }
  function matBox(kind, u) {              // the item's own box for this kind of part, if it has one
    if (kind === 'door' && u && doorNo(u) > 1) { var own2 = matBox0('matD' + doorNo(u)); if (own2) return own2; }   // DOOR 2, DOOR 3 … have their own box
    return matBox0(MATIN[kind]);
  }
  function matLbl(kind, u) { if (kind !== 'door') return MATDEF[kind]; var n = doorNo(u); return matBox0('matD' + n) ? 'DOOR ' + n : 'DOOR 1'; }
  function matBox0(nm) {
    var raw = (I && I._raw) || {}, keys = Object.keys(raw).map(function (k) { return k.toLowerCase(); });
    var f = nm && INPUTS[nm] && INPUTS[nm].from.filter(function (a) { return keys.indexOf(a) >= 0; })[0];
    return f ? nm : null;
  }
  function matKind(u) { return u.move === 'lv' ? ((R.L[u.key] || {}).kind) : u.move; }
  function matField(u) {
    var kind = matKind(u);
    if (!MATDEF[kind]) return null;
    if (u.move === 'fs') { var f0 = (R.FS || [])[+String(u.key).split(':')[1]]; if (!f0 || /^(gola|open|oven)$/.test(f0.r.t)) return null; }
    var bx = matBox(kind, u), own = (S.mat || {})[u.key], ml = matLbl(kind, u);
    var f = { id: 'mat', label: 'Material', type: 'text', lam: true, value: own != null ? own : bx ? String(I[bx] || '') : '', placeholder: bx ? ml : 'as ' + ml };
    if (kind === 'door' && bx && bx !== 'matD1' && own == null) return [f];        // this door has its own box (DOOR n)
    if (!bx) return [f];
    // with an item box: this part can follow it (all parts of the kind together) or have its own laminate
    return [{ id: 'matScope', label: 'Material for', type: 'choice', value: own != null ? 'one' : 'all', options: [['all', 'All (' + ml + ')'], ['one', 'This part only']] }, f];
  }
  function fields(st, u, res) {
    withS(st); if (!R || !u) return [];
    if (u.move === 'fdc') return [{ id: 'fdr', label: 'Drawers in this column', type: 'choice', value: String(fdRows(u.b, RAT().length)),
      options: [['1', '1 drawer'], ['2', '2 (one above the other)'], ['3', '3 (one above the other)'], ['0', 'Open, no drawer']] }];
    var out0 = fields0(st, u, res), mf = matField(u);
    if (u.move === 'gdr' && R.GR) {      // a drawer of the front layout: its row's height and what the row is
      var rg8 = R.GR.regions[+String(u.key).split(':')[1]];
      if (rg8) out0 = out0.concat([{ id: 'gdh', label: rg8.r1 > rg8.r0 ? 'Height' : 'Row height', value: Math.round(rg8.h), mm: true },
        { id: 'gdf', label: 'This front', type: 'choice', value: 'drawer', options: [['drawer', 'Drawer'], ['door', 'Door'], ['open', 'Open']] },
        { id: 'gdt', label: 'Whole row', type: 'choice', value: R.GR.rt[rg8.r0] === 'drawer' && !Object.keys(R.GR.ct || {}).some(function (k) { return +k.split(':')[0] === rg8.r0; }) ? 'drawer' : '', options: [['drawer', 'Drawers'], ['door', 'Doors'], ['open', 'Open']] }]);
    }
    if (u.move === 'door') {             // remove doors: this one (Remove below), all of this bay, or all; bring them back
      var dop = [['bay', 'All of this bay'], ['all', 'All doors']];
      if (Object.keys(S.noDr || {}).length) dop.push(['back', 'Bring back removed']);
      out0 = out0.concat([{ id: 'drAll', label: 'Remove doors', type: 'choice', value: '', options: dop }]);
    }
    return mf ? out0.concat(mf) : out0;
  }
  /* a drawer's section, for its card: packing, runner gap, box and facia over the opening, with the sizes */
  function drwSvg(zw, pl, pr, P, h, two, note, ptl, ptr) {
    var TL = ptl || P, TR = ptr || P;
    var sc = 250 / zw, X = function (v) { return 15 + v * sc; }, o = [], gap = 12.5;
    function r(x, y, w, hh, c, st) { o.push('<rect x="' + r1(x) + '" y="' + y + '" width="' + Math.max(1, r1(w)) + '" height="' + hh + '" fill="' + c + '"' + (st ? ' stroke="' + st + '" stroke-width="0.8"' : '') + '/>'); }
    function t(x, y, s, a) { o.push('<text x="' + r1(x) + '" y="' + y + '" fill="#cfd5dc" font-size="10" text-anchor="' + (a || 'middle') + '">' + s + '</text>'); }
    r(5, 10, 10, 70, '#8a8f96'); r(265, 10, 10, 70, '#8a8f96');
    for (var i = 0; i < pl; i++) r(X(i * TL), 20, TL * sc - 1, 50, '#EF9F27');
    for (i = 0; i < pr; i++) r(X(zw - (i + 1) * TR) + 1, 20, TR * sc - 1, 50, '#EF9F27');
    var a = pl * TL, b = zw - pr * TR, op = b - a, boxes = two ? [[a, a + (op - P) / 2], [a + (op + P) / 2, b]] : [[a, b]];
    if (two) r(X(a + (op - P) / 2), 20, P * sc, 50, '#EF9F27');
    boxes.forEach(function (bx) {
      r(X(bx[0]), 26, gap * sc, 38, '#888780'); r(X(bx[1] - gap), 26, gap * sc, 38, '#888780');
      r(X(bx[0] + gap), 28, (bx[1] - bx[0] - 2 * gap) * sc, 34, '#9FE1CB', '#0F6E56');
      r(X(bx[0]) + 1, 14, (bx[1] - bx[0]) * sc - 2, 5, '#AFA9EC');
    });
    o.push('<line x1="' + X(0) + '" y1="88" x2="' + X(zw) + '" y2="88" stroke="#8a8f96"/>'); t(140, 100, 'space ' + r1(zw));
    if (pl) t(X(0), 112, 'L ' + pl + ' \u00d7 ' + r1(TL) + ' = ' + r1(pl * TL), 'start');
    if (pr) t(X(zw), 112, 'R ' + pr + ' \u00d7 ' + r1(TR) + ' = ' + r1(pr * TR), 'end');
    t(140, 124, note || ('opening ' + r1(op) + ' \u00b7 ht ' + r1(h) + (two ? ' \u00b7 2 drawers' : '')));
    var lg = [['#EF9F27', 'packing'], ['#888780', 'runner'], ['#9FE1CB', 'box'], ['#AFA9EC', 'facia']];
    lg.forEach(function (l, k) { r(20 + k * 66, 134, 9, 9, l[0]); t(32 + k * 66, 142, l[1], 'start'); });
    return '<svg viewBox="0 0 280 150" width="280" height="150" style="display:block;margin:6px 0">' + o.join('') + '</svg>';
  }
  function fields0(st, u, res) {
    withS(st); if (!R || !u) return [];
    if (u.move === 'sp') {
      var s = S.sp[spOf(u.key).i]; if (!s) return [];
      return [{ id: 'lw', label: 'Left width', value: s.lwNow, mm: true }, { id: 'lwc', label: 'Position', type: 'choice', value: s.lw == null ? 'c' : '', options: [['c', 'Centre']] }];
    }
    if (u.move === 'mp') {
      var m = R.MP.filter(function (t) { return t.key === u.key; })[0]; if (!m) return [];
      return [{ id: 'mpoff', label: 'From left', value: r1(m.off), mm: true }, { id: 'mpc', label: 'Position', type: 'choice', value: m.centre ? 'c' : '', options: [['c', 'Centre']] }];
    }
    if (u.move === 'lsh') {
      var sl = R.SHL && R.SHL[u.key]; if (!sl) return [];
      var oL = [{ id: 'lh', label: 'Height', value: Math.round(sl.s.y - R.P / 2), mm: true }];
      if (R.special === 'lc') oL.push({ id: 'lfx', label: 'Type', type: 'choice', value: sl.s.fx ? '1' : '0', options: [['1', 'Fix'], ['0', 'Removable']] });
      return oL;
    }
    if (u.move === 'ld') return [{ id: 'ldo', label: 'Opening', type: 'choice', value: (S.lc || {}).door || 'bifold', options: [['bifold', 'Bi-fold (2 doors joined)'], ['two', '2 separate doors'], ['one', '1 door + fixed panel']] }];
    if (u.move === 'blind') return [{ id: 'bs', label: 'Blind side', type: 'choice', value: (R.FXB || {}).bs, options: [['L', 'Left'], ['R', 'Right']] }, { id: 'bw', label: 'Door width', value: (R.FXB || {}).bw, mm: true }];
    if (u.move === 'fs') {
      var f = (R.FS || [])[+String(u.key).split(':')[1]]; if (!f) return [];
      var r = f.r, opts = C.kit ? [['door', 'Door'], ['drawer:1', 'M drawer'], ['drawer:2', 'L drawer'], ['drawer:3', 'XL drawer']] : [['door', 'Door'], ['drawer', 'Drawer'], ['open', 'Open']];
      var cv = r.t === 'drawer' && C.kit ? (r.h ? 'drawer:' + (r.u || 1) : 'drawer:' + (r.u || 1)) : r.t;
      if (!opts.some(function (o) { return o[0] === cv; })) opts.push([cv, ftName(r)]);
      var o2 = [{ id: 'ft', label: 'Front', type: 'choice', value: cv, options: opts }];
      if (r.t !== 'gola') { o2.push({ id: 'fh', label: gProf(r.t) ? 'Height with G profile' : 'Height', value: r1(f.rh), mm: true }); o2.push({ id: 'fha', label: 'Height is', type: 'choice', value: r.h ? 'fix' : 'share', options: [['fix', 'Fixed'], ['share', 'Shared']] }); }
      if (/^(door|drawer|basket)$/.test(r.t) && !(C.kit === 'std' && r.bay != null)) o2.push({ id: 'fc', label: 'Side by side', value: f.c });
      if (f.c > 1 && /^(door|gdoor)$/.test(r.t)) o2.push({ id: 'fnd', label: 'Remove doors', type: 'choice', value: '', options: [['all', 'All ' + f.c + ' doors']].concat(r.nd ? [['back', 'Bring back removed']] : []) });
      o2.push({ id: 'fadd', label: 'Add', type: 'choice', value: '', options: [['up', '+ Front above'], ['dn', '+ Front below']] });
      return o2;
    }
    if (u.move === 'wd') {
      var b = +String(u.key).split(':')[1];
      return [{ id: 'dia', type: 'html', html: drwSvg(R.B[b] || R.W, 0, 0, R.P, I.wHt || 250, (S.wc[b] || 1) === 2, 'wheel drawer ht ' + r1(I.wHt || 250) + ((S.wc[b] || 1) === 2 ? ' \u00b7 double' : ' \u00b7 single')) }, { id: 'wc', label: 'Drawer', type: 'choice', value: String(S.wc[b] || 1), options: [['1', 'Single'], ['2', 'Double']] }];
    }
    var e = R.L[u.key]; if (!e) return [];
    var out = [];
    if (isDrw(e)) {
      var pk = pkOf(e.key, e), TL0 = pk.tl != null ? pk.tl : R.P, TR0 = pk.tr != null ? pk.tr : R.P, dB = drwNext(e, false);
      out.push({ id: 'dia', type: 'html', html: drwSvg(e.z.w, pk.l, pk.r, R.P, e.h, e.kind === 'sdrawer', null, TL0, TR0) });
      // one table like a sheet: row = what, cells = qty and ply thickness, one Set per row
      var TB = { tbl: 'drw', head: ['', '', 'Ply thick', ''] };
      function tb(o) { for (var k9 in TB) o[k9] = TB[k9]; return o; }
      out.push(tb({ id: 'h', row: 'Height', label: 'Height', value: e.h, mm: true }));
      out.push(tb({ id: 'pkl', row: 'Left packing', label: 'Left packing', value: pk.l }));
      out.push(tb({ id: 'pktl', row: 'Left packing', label: 'Left packing thickness', value: TL0, mm: true }));
      out.push(tb({ id: 'pkr', row: 'Right packing', label: 'Right packing', value: pk.r }));
      out.push(tb({ id: 'pktr', row: 'Right packing', label: 'Right packing thickness', value: TR0, mm: true }));
      if (dB) out.push(tb({ id: 'pkj', row: 'Joint packing', label: 'Joint packing', type: 'choice', value: pkRaw(e.key).j ? '1' : '', options: [['', 'Separate'], ['1', 'Join (one pc)']] }));
    }
    if (e.kind === 'shelf' && !e.z.side) out.push({ id: 'fx', label: 'Type', type: 'choice', value: e.fix ? '1' : '0', options: [['1', 'Fix'], ['0', 'Removable']] });
    if (e.kind === 'xblock') {
      out.push({ id: 'dia', type: 'html', html: drwSvg(e.z.w, 0, 0, R.P, e.xh, (PER() || [])[e.col] > 1 && S.xm[e.key] === 'per', e.xn + ' drawer' + (e.xn > 1 ? 's' : '') + ' \u00d7 ' + r1(e.xh) + ' ht \u00b7 space ' + r1(e.z.w)) });
      out.push({ id: 'xn', label: 'Drawers', value: e.xn });
      out.push({ id: 'xh', label: 'Front ht', value: e.xh, mm: true });
      out.push({ id: 'xsh', label: 'Fix shelf', type: 'choice', value: (S.xsh || {})[e.key] || '', options: [['', 'None'], ['b', 'Below'], ['a', 'Above'], ['ba', 'Both']] });
      if ((PER() || [])[e.col] > 1) out.push({ id: 'xm', label: 'Drawer', type: 'choice', value: S.xm[e.key] === 'per' ? 'per' : 'full', options: [['full', 'Single'], ['per', 'Double']] });
    }
    return out;
  }
  /* where the selected piece stands — one line for the selection card */
  function where(st, u) {
    withS(st); if (!R || !u) return '';
    if (u.move === 'sp') {
      var s = S.sp[spOf(u.key).i]; if (!s) return '';
      return 'Bay ' + (s.bay + 1) + ' \u00b7 ' + Math.round(s.vb) + '\u2013' + Math.round(s.vt) + ' mm \u00b7 left ' + r1(s.lwNow) + ' | right ' + r1(R.B[s.bay] - R.P - s.lwNow) + (s.lw == null ? ' (centre)' : '');
    }
    if (u.move === 'mp') {
      var m = R.MP.filter(function (t) { return t.key === u.key; })[0]; if (!m) return '';
      return 'Bay ' + (m.z.b + 1) + ' \u00b7 ' + Math.round(m.hi - m.lo) + ' high \u00b7 left gap ' + r1(m.off) + ' | right gap ' + r1(m.z.w - R.P - m.off) + (m.centre ? ' (centre)' : '');
    }
    if (u.move === 'wd') return 'Under the carcass';
    if (u.move === 'lsh') { var sl2 = R.SHL && R.SHL[u.key]; return sl2 ? Math.round(sl2.s.y - R.P / 2) + ' mm from the inside floor' : ''; }
    if (u.move === 'ld') return 'Corner front \u00b7 ' + ({ bifold: 'bi-fold: the two doors are joined and open together', two: 'two separate doors', one: 'one door, the side is a fixed panel' }[(S.lc || {}).door || 'bifold']);
    if (u.move === 'blind') return 'Fixed front behind the next unit \u00b7 door ' + ((R.FXB || {}).bw || '') + ' wide on the ' + ((R.FXB || {}).bs === 'L' ? 'right' : 'left');
    if (u.move === 'fs') {
      var f = (R.FS || [])[+String(u.key).split(':')[1]]; if (!f) return '';
      return 'Front row ' + (f.i + 1) + ' of ' + R.FS.length + ' \u00b7 ' + Math.round(frontH(f)) + ' high' + (f.r.h ? ' (fixed)' : ' (shares the height)') + (f.c > 1 ? ' \u00b7 ' + f.c + ' side by side' : '') + (f.r.t === 'drawer' && C.kit && I.kWood ? ' \u00b7 ' + TANDEM[I.tsysK].n : '');
    }
    var e = R.L[u.key]; if (!e) return '';
    var z = e.z;
    return 'Bay ' + (z.b + 1) + (z.side ? (z.side === 'L' ? ' \u00b7 left of split' : ' \u00b7 right of split') : '') + ' \u00b7 ' + r1(z.w) + ' wide \u00b7 ' +
      Math.round(e.y - e.h / 2) + ' mm from the inside floor';
  }
  function setField(st, u, id, v) {
    withS(st); if (!R) return false;
    if (id === 'gdh' || id === 'gdt' || id === 'gdf') {
      var rg7 = R.GR && R.GR.regions[+String(u.key).split(':')[1]]; if (!rg7) return false;
      var G7 = S.grid ? JSON.parse(JSON.stringify(S.grid)) : { nc: R.GR.nc, nr: R.GR.nr, w: R.GR.w.slice(), h: R.GR.h.slice(), vm: {}, hm: {} };
      G7.h = G7.h || []; G7.rt = G7.rt || R.GR.rt.slice(); G7.ct = G7.ct || {};
      if (id === 'gdh') {
        // a front over several rows: its top row takes the change, the other rows keep their heights
        var oth = 0; for (var rr = rg7.r0 + 1; rr <= rg7.r1; rr++) oth += R.GR.hs[rr] + 3;
        var hv = v - oth; if (!(hv >= 60 && v <= 1500)) return 'Height ' + Math.round(oth + 60) + ' to 1500.';
        for (rr = rg7.r0 + 1; rr <= rg7.r1; rr++) if (!(G7.h[rr] > 0)) G7.h[rr] = Math.round(R.GR.hs[rr]);
        G7.h[rg7.r0] = Math.round(hv);
      } else if (id === 'gdf') {          // this front only
        var ck7 = rg7.r0 + ':' + rg7.c0; if (v === G7.rt[rg7.r0]) delete G7.ct[ck7]; else G7.ct[ck7] = v;
      } else {                            // the whole row: every front in it follows
        G7.rt[rg7.r0] = v; Object.keys(G7.ct).forEach(function (k) { if (+k.split(':')[0] === rg7.r0) delete G7.ct[k]; }); G7.vm = {};
      }
      S.grid = G7; return true;
    }
    if (id === 'drAll') {
      S.noDr = S.noDr || {};
      if (v === 'back') { S.noDr = {}; return true; }
      var bayOf = function (k) { var a = String(k).split(':'); if (a[0] === 'door') return +a[1]; var rg = R.GR && R.GR.regions[+a[1]]; if (!rg) return -1; for (var b9 = 0; b9 < R.GR.bays.length; b9++) if (R.GR.bays[b9].indexOf(rg.c0) >= 0) return b9; return -1; };
      var b0 = bayOf(u.key);
      Object.keys(R.DNO || {}).forEach(function (k) { if (v === 'all' || bayOf(k) === b0) { S.noDr[k] = 1; if (S.mat) delete S.mat[k]; } });
      return true;
    }
    if (id === 'fdr') { S.fdr = S.fdr || {}; S.fdr[u.b] = Math.max(0, Math.min(3, +v || 0)); return true; }
    if (id === 'matScope') {
      S.mat = S.mat || {}; var bx2 = matBox(matKind(u), u);
      if (v === 'one') { if (S.mat[u.key] == null) S.mat[u.key] = bx2 ? String(I[bx2] || '') : ''; }
      else delete S.mat[u.key];
      return true;
    }
    if (id === 'mat') {
      S.mat = S.mat || {}; var mv = String(v == null ? '' : v).trim(), bx = matBox(matKind(u), u);
      if (bx && S.mat[u.key] != null) { if (mv) S.mat[u.key] = mv; else delete S.mat[u.key]; return true; }   // this part only
      if (bx) { S.matOut = S.matOut || {}; S.matOut[bx] = mv; I[bx] = mv; delete S.mat[u.key]; return true; }   // written to the item's box
      if (mv) S.mat[u.key] = mv; else delete S.mat[u.key]; return true;
    }
    if (id === 'lw') { var s = S.sp[spOf(u.key).i]; if (!s) return false; s.lw = v > 0 ? v : null; return true; }
    if (id === 'lwc') { var s2 = S.sp[spOf(u.key).i]; if (!s2) return false; s2.lw = null; return true; }
    if (id === 'mpoff' || id === 'mpc') {
      var m = R.MP.filter(function (t) { return t.key === u.key; })[0]; if (!m) return false;
      if (id === 'mpc') { S.mp[m.i].off = null; return true; }
      if (!(v >= 50 && v <= m.z.w - R.P - 50)) return 'Keep at least 50 mm each side: 50 to ' + Math.round(m.z.w - R.P - 50) + '.';
      S.mp[m.i].off = v; return true;
    }
    if (id === 'wc') { var b = +String(u.key).split(':')[1]; S.wc[b] = +v === 2 ? 2 : 1; return true; }
    if (u.move === 'dim') {                   // a door width typed on the 3D (Standard Base Unit)
      var dm = /^d([wj])(\d+)$/.exec(String(id)); if (!dm || !(v >= 0)) return false;
      var di2 = +dm[2]; S.dw = S.dw || [];
      if (v > 0) { if (dm[1] === 'j') { S.dw[di2] = S.dw[di2 + 1] = (v - 3) / 2; } else S.dw[di2] = v; } else S.dw = [];
      return true;
    }
    if (u.move === 'lsh') {
      var sl3 = R.SHL && R.SHL[u.key]; if (!sl3) return false;
      if (id === 'lfx') { sl3.s.fx = +v ? 1 : 0; return true; }
      if (id === 'lh') { if (!(v >= 60 && v <= R.IH - 60)) return '60 to ' + Math.round(R.IH - 60) + ' from the inside floor.'; sl3.s.y = v + R.P / 2; return true; }
      return false;
    }
    if (u.move === 'ld') { if (id === 'ldo' && S.lc) { S.lc.door = v; return true; } return false; }
    if (u.move === 'blind') {
      if (id === 'bs') { S.bs = v === 'R' ? 'R' : 'L'; return true; }
      if (id === 'bw') { if (!(v >= 250 && v <= R.W - 150)) return 'Door width 250 to ' + Math.round(R.W - 150) + '.'; S.bw = v; return true; }
      return false;
    }
    if (u.move === 'fs') {
      var fsi = +String(u.key).split(':')[1], fr = (R.FS || [])[fsi], rr = S.fs && S.fs[fsi]; if (!fr || !rr) return false;
      if (id === 'fnd') { if (v === 'back') { delete rr.nd; return true; } rr.nd = {}; for (var j8 = 0; j8 < fr.c; j8++) rr.nd[j8] = 1; return true; }
      if (id === 'ft') {
        var a = String(v).split(':'); rr.t = a[0]; delete rr.nd;
        if (a[1]) { rr.u = +a[1]; delete rr.h; }
        if (rr.t === 'oven' && !rr.h) rr.h = 595; if (rr.t === 'flap' && !rr.h) rr.h = 120;
        if (!/^(door|drawer|basket)$/.test(rr.t)) delete rr.cols;
        return true;
      }
      if (id === 'fh') { if (!(v >= 60)) return 'At least 60 mm.'; rr.h = v; return true; }
      if (id === 'fha') { if (v === 'share') delete rr.h; else rr.h = Math.round(fr.rh); return true; }
      if (id === 'fc') { var c3 = Math.round(v); if (!(c3 >= 1 && c3 <= 6)) return '1 to 6 side by side.'; rr.cols = c3; delete rr.nd; delete rr.ws; delete rr.big; return true; }
      if (id === 'fadd') {
        var nw = { t: C.kit ? 'drawer' : 'door', u: C.kit ? 2 : 1 }; if (rr.bay != null) nw.bay = rr.bay; if (rr.col != null) nw.col = rr.col;
        var at8 = v === 'dn' ? fsi + 1 : fsi; S.fs.splice(at8, 0, nw); moveMat(function (i) { return i >= at8 ? i + 1 : i; }); return true;
      }
      return false;
    }
    var e = R.L[u.key]; if (!e) return false;
    if (id === 'h') { if (!(v >= 100)) return 'A drawer needs at least 100 mm.'; S.h[u.key] = v; return true; }
    if (id === 'pkl' || id === 'pkr' || id === 'pkt' || id === 'pktl' || id === 'pktr') {          // a joined drawer edits the packing it shares (the lowest drawer's)
      var rt = pkRootE(e) || e, c = pkRaw(rt.key);
      if (/^pkt/.test(id)) {
        if (!(v >= 3 && v <= 50)) return 'Packing thickness: 3 to 50 mm.';
        var tv = Math.abs(v - R.P) < 0.01 ? null : v;
        if (id !== 'pktr') c.tl = tv; if (id !== 'pktl') c.tr = tv;
      }
      else { if (!(v >= 0 && v <= 3)) return 'Packing: 0 to 3 on each side.'; c[id === 'pkl' ? 'l' : 'r'] = Math.round(v); }
      S.pk[rt.key] = c; return true;
    }
    if (id === 'pkj') { var c4 = pkRaw(u.key); c4.j = String(v) === '1'; S.pk[u.key] = c4; return true; }
    if (id === 'fx') { S.fx[u.key] = +v ? 1 : 0; return true; }
    if (id === 'xn') { if (!(v >= 1 && v <= 6)) return '1 to 6 drawers.'; S.xn[u.key] = Math.round(v); return true; }
    if (id === 'xh') { if (!(v >= 100 && v <= 600)) return 'Drawer height 100 to 600.'; S.xh[u.key] = v; return true; }
    if (id === 'xsh') { S.xsh = S.xsh || {}; if (v) S.xsh[u.key] = String(v); else delete S.xsh[u.key]; return true; }
    if (id === 'xm') { S.xm[u.key] = v === 'per' ? 'per' : 'full'; return true; }
    return false;
  }

  /* ── add and remove pieces ───────────────────────────────────────── */
  var PRE = { xb: 'nXb', bd: 'nBd', sd: 'sRows', hs: 'nHs', lk: 'nLk' };
  var FLD = ['y', 'col', 'side', 'pin', 'h', 'fx', 'xn', 'xh', 'xm', 'mz', 'pk', 'xsh'];
  function count(pre) { return pre === 'sh' ? S.shN : cnt(PRE[pre]); }
  function setCount(pre, v) { if (pre === 'sh') S.shN = v; else S.cnt[PRE[pre]] = v; }
  // take piece `key` out: the ones after it move down one number, so every other piece keeps its place
  function removePiece(k) {
    var a = k.split(':'), pre = a[0], ix = +a[1], c = count(pre);
    for (var i = ix; i < c - 1; i++) {
      var x = pre + ':' + i, y = pre + ':' + (i + 1);
      FLD.forEach(function (f) { if (S[f][y] !== undefined) S[f][x] = S[f][y]; else delete S[f][x]; });
    }
    var last = pre + ':' + (c - 1);
    FLD.forEach(function (f) { delete S[f][last]; });
    setCount(pre, c - 1);
  }
  /* Empty (21 Dec): take out every shelf, drawer, split and small partition — the shell, skirting,
     doors and the bays' partitions stay. Wardrobes, sliding wardrobes, cabinets & lofts (not grid units,
     kitchen units or corners: they have their own layout editors). */
  function canEmpty(st, p) { withS(st, p); return !!(R && !R.special && !C.grid && !C.kit && !C.fronts); }
  function empty(st, p) {
    if (!canEmpty(st, p)) return false;
    S.shN = 0; ['nHs', 'nSp', 'nBd', 'sRows', 'nXb', 'nLk'].forEach(function (c) { S.cnt[c] = 0; });
    S.sp = []; S.mp = []; S.zeroHs = true; S.wantSp = false; S.noDs = {};
    FLD.forEach(function (f2) { S[f2] = {}; });
    return true;
  }
  function remove(st, u, p) {
    withS(st, p); if (!R || !u) return false;
    var k = String(u.key), pre = k.split(':')[0];
    if (u.move === 'sp') { S.sp.splice(spOf(k).i, 1); S.cnt.nSp = S.sp.filter(function (t) { return !t.auto; }).length; if (!S.sp.length) S.zeroHs = true; return true; }
    if (u.move === 'mp') { S.mp.splice(+k.split(':')[1], 1); return true; }
    if (pre === 'ds') { S.noDs[k] = 1; return true; }
    if (u.move === 'door' && (pre === 'door' || pre === 'gd')) { S.noDr = S.noDr || {}; S.noDr[k] = 1; if (S.mat) delete S.mat[k]; return true; }   // this door only; the space stays open
    if (u.move === 'gl') { S.glOff = S.glOff || {}; S.glOff[k.slice(3)] = 1; return true; }
    if (u.move === 'gdr') { S.noDr = S.noDr || {}; S.noDr[k] = 1; return true; }       // this drawer only: the space stays open   // the shelf behind a door line: the doors still meet there
    if (u.move === 'lsh' && R.special) { var stR = R.special === 'lc' ? S.lc : S.cy, li = +k.split(':')[1]; if (!stR.sh[li]) return false; stR.sh.splice(li, 1); return true; }
    if (u.move === 'fs') { var ri = +k.split(':')[1]; if (!S.fs || !S.fs[ri]) return false;
      var dj = k.split(':')[2]; if (dj != null) { S.fs[ri].nd = S.fs[ri].nd || {}; S.fs[ri].nd[dj] = 1; if (S.mat) delete S.mat[k]; return true; }      // one door of the row: the space stays open
      S.fs.splice(ri, 1); moveMat(function (i) { return i === ri ? -1 : i > ri ? i - 1 : i; }); return true; }
    if (pre === 'sh' || PRE[pre]) { removePiece(k); return true; }
    return false;
  }
  // Right-click on an empty space: what can be added there.
  function addMenu(st, zk, pt, res, p) {
    withS(st, p); if (!R) return null;
    if (R.special) {
      var yy = Math.round(cl(pt.y - R.y0, 60, R.IH - 60)), nmS = R.special === 'lc' ? 'L shelf' : 'shelf';
      return { title: (R.special === 'lc' ? 'L corner' : 'Cylinder end') + ' \u00b7 ' + yy + ' mm up', list: [
        { id: 'add~lsf~lc~0~' + yy, label: 'Add a fix ' + nmS + ' here' }].concat(R.special === 'lc' ? [{ id: 'add~lsr~lc~0~' + yy, label: 'Add a removable L shelf here (pushed back ' + (+res._push || 20) + ')' }] : []) };
    }
    var z = R.Z[zk]; if (!z) return null;
    var y = cl(pt.y - R.y0, z.seg.lo, z.seg.hi), x = pt.x + R.W / 2;
    var where = 'Bay ' + (z.b + 1) + (z.side ? (z.side === 'L' ? ' · left of ' : ' · right of ') + (z.mp ? 'small partition' : 'split') : '');
    var list = [{ id: 'bd', label: 'Add a big drawer here' }, { id: 'sd', label: 'Add a small drawer row here' }];
    if (z.side) list.push({ id: 'hs', label: 'Add a half shelf here' });
    if (z.mp) {                          // beside a small partition: a full-width fix shelf across the bay, the partition ends at it
      list.push({ id: 'mpsb', label: 'Add a fix shelf here across the bay (small partition below it)' });
      list.push({ id: 'mpsa', label: 'Add a fix shelf here across the bay (small partition above it)' });
    } else if (z.side && z.seg && z.seg.sp) {   // beside a vertical partition (split): same, the partition ends at the shelf
      list.push({ id: 'spsb', label: 'Add a fix shelf here across the bay (vertical partition below it)' });
      list.push({ id: 'spsa', label: 'Add a fix shelf here across the bay (vertical partition above it)' });
    }
    if (!z.side) { list.push({ id: 'shf', label: 'Add a fix shelf here (full depth)' }); list.push({ id: 'shr', label: 'Add a removable shelf here (pushed back ' + (+res._push || 20) + ')' }); }
    if (!z.mp) {
      var below = z.lv.filter(function (q2) { return q2.y + q2.h / 2 <= y + 0.5; }).sort(function (a, c) { return c.y - a.y; })[0];
      var above = z.lv.filter(function (q2) { return q2.y - q2.h / 2 >= y - 0.5; }).sort(function (a, c) { return a.y - c.y; })[0];
      list.push({ id: 'mp', label: 'Add a small partition here (between ' + (below ? below.name.toLowerCase() : 'the floor') + ' and ' + (above ? above.name.toLowerCase() : 'the top') + ')' });
    }
    var GRg = R.GR, grg = null;
    if (GRg) GRg.regions.forEach(function (rg, ri) { if (x >= rg.x - 2 && x <= rg.x + rg.w + 2 && pt.y >= rg.y - 2 && pt.y <= rg.y + rg.h + 2) grg = { rg: rg, ri: ri }; });
    if (GRg) {          // a front layout (Standard Tall Unit / Service Table): the front here becomes a drawer, or its whole row
      if (grg && grg.rg.t !== 'drawer') { list.push({ id: 'gfd:' + grg.rg.r0 + ':' + grg.rg.c0 + ':' + grg.ri, label: 'Make this outer drawer' });
        list.push({ id: 'grd:' + grg.rg.r0, label: 'Make this whole row outer drawers' }); }
    } else if (!z.side && !R.slide) list.push({ id: 'xb', label: 'Add outer drawers here (front in the door line)' });
    list.push({ id: 'lk', label: 'Add a locker here' });
    if (!z.side) list.push({ id: 'sp', label: 'Add a vertical partition here (this space, floor to top of it)' });
    if (C.fam === 'Cabinets & lofts') list = list.filter(function (o) { return !/locker/i.test(o.label); });   // wall cabinets and lofts: drawers yes, lockers no
    if (C.drawers === 'cols') {             // drawer line (TV units): shelves inside an open column, and how many drawers each column has
      var nrz = fdRows(z.b, RAT().length);
      list = list.filter(function (o) { return /shelf/i.test(o.label) && !/across the bay/.test(o.label); });
      [1, 2, 3].forEach(function (nn) { if (nn !== nrz) list.push({ id: 'fdr' + nn, label: (nn === 1 ? '1 drawer' : nn + ' drawers, one above the other,') + ' in this column' }); });
      if (nrz) list.push({ id: 'fdr0', label: 'Make this column open (no drawer)' });
    }
    if (C.kit) {                            // kitchen: no wardrobe drawers or lockers inside; fronts instead
      list = list.filter(function (o) { return !/drawer|locker/i.test(o.label); });
      if (C.kit === 'std' && I.dws) {
        var bK = z.b, dc = Math.min(2, I.dws.length - 2 * bK), kb = (S.bt || {})[bK] || 0, dkk = S.dk || {};
        if (z.side && dc > 1) {
          var dd = 2 * bK + (z.side === 'R' ? 1 : 0), kd = dkk[dd] || 0;
          [[1, 'Add 1 tandem drawer here (door ' + (dd + 1) + ' column, door below)'], [2, 'Add 2 tandem drawers here (door ' + (dd + 1) + ' column)'], [3, 'Add 3 tandem drawers here (door ' + (dd + 1) + ' column)']]
            .forEach(function (a) { if (a[0] !== kd) list.push({ id: 'dk' + dd + '_' + a[0], label: a[1] }); });
          if (kd) list.push({ id: 'dk' + dd + '_0', label: 'Back to a door here' });
        }
        [[1, 'Add 1 tandem drawer (whole bay, door below)'], [2, 'Add 2 tandem drawers (whole bay)'], [3, 'Add 3 tandem drawers (whole bay)']]
          .forEach(function (a) { if (a[0] !== kb) list.push({ id: 'bt' + bK + '_' + a[0], label: a[1] }); });
        if (kb || dkk[2 * bK] || dkk[2 * bK + 1]) list.push({ id: 'bt' + bK + '_0', label: 'Back to doors in this bay' });
      } else if (C.kit !== 'std') {
        list.push({ id: 'ftop_drawer', label: 'Add a tandem drawer at the top' });
        list.push({ id: 'ftop_door', label: 'Add a door at the top' });
      }
    }
    // a door taken out at this place: put just that one back
    (R.DRM || []).filter(function (d) { return x >= d.x - 2 && x <= d.x + d.w + 2 && pt.y >= d.y - 2 && pt.y <= d.y + d.h + 2; })
      .forEach(function (d) { list.unshift({ id: 'dr1:' + d.key, label: d.kind === 'drawer' ? 'Add a drawer here (' + Math.round(d.w) + ' × ' + Math.round(d.h) + ')' : 'Add a door here (door ' + d.no + ', ' + Math.round(d.w) + ' × ' + Math.round(d.h) + ')' }); });
    if (Object.keys(S.noDr || {}).length || (C.kit && (S.fs || []).some(function (r) { return r.nd; }))) list.push({ id: 'drback', label: 'Bring back all removed doors' });
    if (Object.keys(S.glOff || {}).length) list.push({ id: 'glback', label: 'Bring back the shelves behind the door lines' });
    list.forEach(function (o) { o.id = 'add~' + o.id + '~' + zk + '~' + r1(x) + '~' + r1(y); });
    return { title: where + ' · ' + Math.round(y) + ' mm up', list: list };
  }
  function add(st, id, p) {
    withS(st, p); if (!R) return false;
    var a = String(id).split('~'), what = a[1], zk = a[2], x = +a[3], y = +a[4], z = R.Z[zk];
    if (R.special && (what === 'lsf' || what === 'lsr')) { var stS = R.special === 'lc' ? S.lc : S.cy; stS.sh.push({ y: y, fx: what === 'lsf' ? 1 : 0 }); return true; }
    if (!z || a[0] !== 'add') return false;
    var P = R.P;
    if (/^fdr\d$/.test(what)) { S.fdr = S.fdr || {}; S.fdr[z.b] = +what.slice(3); return true; }
    if (what === 'drback') { S.noDr = {}; (S.fs || []).forEach(function (r) { delete r.nd; }); return true; }
    if (/^gf?d:|^grd:/.test(what)) {
      var G6 = S.grid ? JSON.parse(JSON.stringify(S.grid)) : gridDef(), a6 = what.split(':');
      G6.rt = G6.rt || (R.GR ? R.GR.rt.slice() : []); G6.ct = G6.ct || {};
      if (a6[0] === 'gfd') { G6.ct[a6[1] + ':' + a6[2]] = 'drawer'; if (S.noDr) delete S.noDr['gd:' + a6[3]]; }
      else { G6.rt[+a6[1]] = 'drawer'; Object.keys(G6.ct).forEach(function (k) { if (k.split(':')[0] === a6[1]) delete G6.ct[k]; });
        if (S.noDr && R.GR) R.GR.regions.forEach(function (rg, ri) { if (rg.r0 === +a6[1]) delete S.noDr['gd:' + ri]; }); }
      G6.vm = {}; S.grid = G6; return true;
    }
    var d8 = /^dr1:fs:(\d+):(\d+)$/.exec(what);
    if (d8) { var r8 = (S.fs || [])[+d8[1]]; if (!r8 || !r8.nd) return false; delete r8.nd[d8[2]]; if (!Object.keys(r8.nd).length) delete r8.nd; return true; }
    if (/^dr1:/.test(what)) { if (S.noDr) delete S.noDr[what.slice(4)]; return true; }
    if (what === 'glback') { S.glOff = {}; return true; }
    function put(pre, h) {
      var k = pre + ':' + count(pre);
      S.col[k] = z.b; S.side[k] = z.side; S.y[k] = cl(y, z.seg.lo + h / 2, z.seg.hi - h / 2); S.pin[k] = 1;
      if (z.mp) S.mz[k] = { id: z.mp, s: z.side }; else delete S.mz[k];
      setCount(pre, count(pre) + 1);
      return k;
    }
    var I2 = p || {}, km = /^(bt|dk)(\d+)_(\d)$/.exec(what);
    if (km) {
      var o5 = km[1] === 'bt' ? (S.bt = S.bt || {}) : (S.dk = S.dk || {}), ix5 = +km[2], v5 = +km[3];
      if (v5) o5[ix5] = v5; else delete o5[ix5];
      if (km[1] === 'bt') { S.dk = S.dk || {}; delete S.dk[2 * ix5]; delete S.dk[2 * ix5 + 1]; } else if (S.bt) delete S.bt[ix5 >> 1];
      return true;
    }
    if (what === 'ftop_drawer') { S.fs = S.fs || []; S.fs.unshift({ t: 'drawer', u: 2 }); return true; }
    if (what === 'ftop_door') { S.fs = S.fs || []; S.fs.unshift({ t: 'door', u: 1, cols: R.W > 600 ? 2 : 1 }); return true; }
    if (what === 'bd') put('bd', I2.bdH || 200);
    else if (what === 'sd') put('sd', I2.sHt || 150);
    else if (what === 'hs') put('hs', P);
    else if (what === 'mpsb' || what === 'mpsa') {
      // the bay space the small partition stands in: the new shelf goes there, full width
      var m6 = S.mp.filter(function (q) { return q.id === z.mp; })[0]; if (!m6) return false;
      var e6 = m6.on ? R.L[m6.on] : null, bz = e6 ? e6.z : R.Z[m6.zk]; if (!bz) return false;
      var k6 = 'sh:' + count('sh');
      S.col[k6] = bz.b; S.side[k6] = bz.side || null; delete S.mz[k6];
      S.y[k6] = cl(y, bz.seg.lo + P / 2 + 60, bz.seg.hi - P / 2 - 60); S.pin[k6] = 1; S.fx[k6] = 1;
      setCount('sh', count('sh') + 1);
      if (what === 'mpsa') m6.on = k6;     // the partition now stands on the new shelf
    }
    else if (what === 'spsb' || what === 'spsa') {
      // a split vertical has its own fix shelves at its ends: that end moves to the click,
      // and the shelf that was there stays as a plain fix shelf of the bay
      var s7 = z.seg && z.seg.sp; if (!s7) return false;
      function bayShelf(yc) { var k7 = 'sh:' + count('sh'); S.col[k7] = s7.bay; S.side[k7] = null; delete S.mz[k7]; S.y[k7] = yc; S.pin[k7] = 1; S.fx[k7] = 1; setCount('sh', count('sh') + 1); }
      if (what === 'spsb') {
        var nt = Math.round(cl(y - P / 2, s7.vb + SPLIT_MIN, s7.vt - P - 60));
        if (nt >= s7.vt - 1) return false;
        if (s7.vt < R.IH) bayShelf(s7.vt + P / 2);
        s7.vt = nt;
      } else {
        var nb = Math.round(cl(y + P / 2, s7.vb + P + 60, s7.vt - SPLIT_MIN));
        if (nb <= s7.vb + 1) return false;
        if (s7.vb > 0) bayShelf(s7.vb - P / 2);
        s7.vb = nb;
      }
    }
    else if (what === 'shf') S.fx[put('sh', P)] = 1;
    else if (what === 'shr') S.fx[put('sh', P)] = 0;
    else if (what === 'xb') put('xb', (I2.xN || 1) * (I2.xH || 200) + 2 * P);
    else if (what === 'lk') put('lk', (I2.lkH || 400) + 2 * P);
    else if (what === 'mp') {
      var below = z.lv.filter(function (q2) { return q2.y + q2.h / 2 <= y + 0.5; }).sort(function (a2, c) { return c.y - a2.y; })[0];
      var off = cl(x - z.x - P / 2, 50, z.w - P - 50), mid = (z.w - P) / 2;
      S.mp.push({ on: below ? below.key : null, zk: zk, off: Math.abs(off - mid) < 40 ? null : Math.round(off) });
    } else if (what === 'sp') {
      if (!S.sp) S.sp = [];
      S.sp.push({ bay: z.b, vb: z.seg.lo, vt: z.seg.hi, lw: null }); S.cnt.nSp = S.sp.filter(function (t) { return !t.auto; }).length;
    } else return false;
    return true;
  }

  // Bay tag arrows: swap two neighbouring bays — widths, doors and everything inside move together.
  function action(st, id, p) {
    withS(st, p); if (!R) return false;
    var a = String(id).split(':');
    if (a[0] !== 'swap') return false;
    var x = +a[1], y = +a[2], n = R.n; if (y < 0 || y >= n) return false;
    var ra = RAT().slice(), pe = PER() ? PER().slice() : null, t;
    t = ra[x]; ra[x] = ra[y]; ra[y] = t; if (pe) { t = pe[x]; pe[x] = pe[y]; pe[y] = t; }
    S.ratio = ra; S.per = pe;
    var bIn = [p && p.b1 || 0, p && p.b2 || 0];
    if (bIn.slice(0, n - 1).some(function (v) { return v > 0; })) {
      var Bn = R.B.slice(); t = Bn[x]; Bn[x] = Bn[y]; Bn[y] = t;
      if (n > 1) S.cnt.b1 = Math.round(Bn[0]); if (n > 2) S.cnt.b2 = Math.round(Bn[1]);
    }
    if (S.wc) { t = S.wc[x]; S.wc[x] = S.wc[y]; S.wc[y] = t; }
    var lk9 = {}; Object.keys(S.lkh || {}).forEach(function (k) { var m = /^(\d+)(:.*)$/.exec(k), v = S.lkh[k]; if (m) k = (+m[1] === x ? y : +m[1] === y ? x : m[1]) + m[2]; lk9[k] = v; }); S.lkh = lk9;      // locked shelf heights go with their bay
    function sw(v) { return v === x ? y : v === y ? x : v; }
    Object.keys(S.col).forEach(function (k) { S.col[k] = sw(S.col[k]); });
    (S.sp || []).forEach(function (s) { s.bay = sw(s.bay); });
    S.mp.forEach(function (m) { if (m.zk) { var q2 = m.zk.split(':'); q2[0] = String(sw(+q2[0])); m.zk = q2.join(':'); } });
    return true;
  }

  /* Counts typed in the inputs: the 3D follows. Fix / removable shelf counts add or
     take away shelves of that type (the highest-numbered goes first). */
  function onInputChange(st, k, after, before) {
    S = st;
    // a different design arrives from outside (a saved model loaded, undo in the builder):
    // start from it, instead of writing the design on screen back over it
    if (k === 'layout') {
      if (after && after !== save(st)) { var f = fresh(); Object.keys(st).forEach(function (q) { delete st[q]; }); Object.keys(f).forEach(function (q) { st[q] = f[q]; }); }
      return;
    }
    if (COUNTS.indexOf(k) >= 0 && st.cnt[k] != null) {
      var mine = st.cnt[k] === after; delete st.cnt[k];
      if (mine) return;                       // our own write-back arriving
    }
    if (k === 'nHs' && after > 0) st.wantSp = true;
    if (k === 'nSp') { st.wantSp = false; if (after === 0) st.zeroHs = true; }
    if (k === 'nHs' && after === 0) st.zeroHs = false;
    if ((k === 'nFx' || k === 'nRm') && st._R && st.shN != null) {
      var fix = k === 'nFx' ? 1 : 0, L = st._R.L;
      function have() {
        return Object.keys(L).filter(function (kk) { var e = L[kk]; return e.kind === 'shelf' && !(e.z && e.z.side) && kk.indexOf('sh:') === 0 && !!st.fx[kk] === !!fix; })
          .sort(function (a, b) { return +a.slice(3) - +b.slice(3); });
      }
      var hv = have();
      if (after > hv.length) for (var i = hv.length; i < after; i++) { st.fx['sh:' + st.shN] = fix; st.shN++; }
      else if (after < hv.length) {
        var drop = hv.slice(after).reverse();
        drop.forEach(function (kk) { removePiece(kk); });
      }
    }
  }

  function snapshot(st) { var o = {}; Object.keys(st).forEach(function (k) { if (k !== '_R') o[k] = st[k]; }); return JSON.stringify(o); }
  function restore(st, txt) {
    var o = JSON.parse(txt); Object.keys(st).forEach(function (k) { if (k !== '_R') delete st[k]; });
    Object.keys(o).forEach(function (k) { st[k] = o[k]; });
  }

  var DEF = {
    label: 'Wardrobe',
    category: 'wardrobes',
    version: VERSION,
    inputs: INPUTS,
    syncs: true,
    controls: [
      { id: 'dopen', type: 'range', min: 0, max: 100, val: 0, label: 'Door open' },
      { id: 'door', type: 'select', val: 'closed', label: 'Sliding doors', slideOnly: true,
        options: [['closed', 'Closed'], ['0', 'Open door 1'], ['1', 'Open door 2'], ['2', 'Open door 3']] },
      { id: 'draw', type: 'range', min: 0, max: 100, val: 0, label: 'Drawers out' },
      { id: 'op', type: 'range', min: 5, max: 100, val: 34, label: 'Door opacity' }
    ],
    newState: fresh,
    // Cabinets & lofts hang on the wall (31 Dec): the 3D room drops so the underside sits this high — wall cabinets 1450, lofts 2100.
    solve: function (p, st) { var r = solve(p, st); r._push = p.push; if (C && C.hang) r.mount = /loft/i.test(C.name) ? 2100 : 1450; return r; },
    targets: targets, moveTo: moveTo, drag: drag,
    fields: fields, setField: setField, where: where, setShelfW: setShelfW, getFront: getFront, setFront: setFront, resetFront: resetFront,
    remove: remove, empty: empty, canEmpty: canEmpty, addMenu: addMenu, add: add, action: action,
    onInputChange: onInputChange,
    gapInfo: gapInfo, gapSet: gapSet, gapLock: gapLock, gapEqual: gapEqual,
    snapshot: snapshot, restore: restore,
    setGrid: function (st, g) { if (!g) return false; var old9 = st.grid; st.grid = { nc: Math.max(1, Math.min(8, g.nc | 0)), nr: Math.max(1, Math.min(8, g.nr | 0)), w: (g.w || []).slice(0, 8), h: (g.h || []).slice(0, 8), vm: g.vm || {}, hm: g.hm || {} }; if (g.ch) { st.grid.ch = {}; Object.keys(g.ch).forEach(function (k) { if (+g.ch[k] > 0) st.grid.ch[k] = +g.ch[k]; }); } if (g.rt) st.grid.rt = g.rt.slice(0, 8).map(function (t) { return /^(door|drawer|open)$/.test(t) ? t : 'door'; }); if (g.bw) st.grid.bw = g.bw.slice(0, 8);
      if (g.fpb === 1 || g.fpb === 2) st.grid.fpb = g.fpb; if (g.ct) { st.grid.ct = {}; Object.keys(g.ct).forEach(function (k) { if (/^(door|drawer|open)$/.test(g.ct[k])) st.grid.ct[k] = g.ct[k]; }); }
      if (old9 && old9.bs) st.grid.bs = old9.bs;
      if (old9 && (old9.nc !== st.grid.nc || (old9.fpb || 0) !== (st.grid.fpb || 0))) { st.mp = []; st.sp = null; }   // the bays changed: small partitions / splits made for the old bays go
      return true; },
    labels: LBL, hidden: HID, cfg: CFG,
    controlsFor: function (variant) {
      var c = CFG[String(variant || '').toLowerCase()] || CFG['3dw'], sl = c.doors.type === 'slide';
      return DEF.controls.filter(function (o) { return sl ? o.id !== 'dopen' : !o.slideOnly; }).map(function (o) {
        if (o.id !== 'door') return o;
        var r = {}; for (var k in o) r[k] = o[k];
        r.options = o.options.slice(0, c.doors.n + 1); return r;
      });
    }
  };
  window.ASM3D.register('wdg', DEF);
})();
