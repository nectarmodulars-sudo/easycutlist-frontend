/* asm-mms-drill.js — Match my Size → "Drilling" tab (26 Dec 2026).
   The factory's drilling standards (DR_…, saved like the other standards) and a live drawing of the holes
   in every panel of the sample item. The holes come from asm-drill.js, the same engine as the 3D, the
   drilling PDF, the CNC files and the stickers, so what is checked here is what gets drilled.
   Shown only while the feature "drilling" is on for this user. Drilling never changes a cut size. */
(function () {
  'use strict';
  var STD = window.ECLDrill.STD;
  var JT = [[1, 'Minifix + dowels'], [2, 'Dowels only'], [3, 'Confirmat screws'], [0, 'No drilling']];
  var PICK = { DR_CAR: JT, DR_SHF: JT, DR_PRT: JT, DR_HSCR: [[0, 'Cup only'], [1, 'Cup + 2 holes 45 × 9.5'], [2, 'Cup + 2 holes 48 × 6']] };
  var TICK = { DR_GRV: 1, DR_PIN: 1 };
  var CARDS = [
    { t: 'Drilling type', k: ['DR_CAR', 'DR_SHF', 'DR_PRT'], note: 'Pick how each joint is made. "No drilling" leaves the joint blank.' },
    { t: 'Minifix', k: ['DR_CAMD', 'DR_CAMX', 'DR_CAM', 'DR_BLT', 'DR_BLTD', 'DR_EDG'], d: 'mfx', use: 1 },
    { t: 'Dowels', k: ['DR_DW', 'DR_DWF', 'DR_DWE', 'DR_STEP'], d: 'dow', use: 2 },
    { t: 'Position along the depth', k: ['DR_FRONT', 'DR_BACK', 'DR_THIRD', 'DR_SHIFT'], d: 'pos' },
    { t: 'Hinges', k: ['DR_CUP', 'DR_CUPD', 'DR_CUPE', 'DR_HEND', 'DR_PLT', 'DR_HSCR', 'DR_H2', 'DR_H3', 'DR_H4'], d: 'hin', door: 1 },
    { t: 'Back groove and shelf pins', k: ['DR_GRV', 'DR_GEND', 'DR_PIN', 'DR_PINF', 'DR_PIND'], d: 'grv' }
  ];
  var COL = { cam: '#ff7b6b', bolt: '#ff7b6b', dowel: '#5fd38a', conf: '#c9a0ff', hinge: '#6fb1ff', pin: '#ffb454', groove: '#9aa0a6' };
  var UI = { item: '', panel: '', face: 'A', sel: -1 };
  function r1(v) { return Math.round(v * 10) / 10; }

  /* sizes of the sample unit for the small drawings on the cards */
  function unit(h) {
    var W = h.I('w', 900), H = h.I('h', 2000), D = h.I('d', 580), P = h.I('ply_thickness', 18), SK = h.I('skirting', 0), slide = h.fam === 'Sliding wardrobes';
    var CD = D - (slide ? 0 : h.v('CAR_DD')), to = h.over('TOP_OVER'), bo = h.over('BOT_OVER'), scr = +h.v('BK_SCREW') === 1;
    var bi = scr ? 0 : h.v('BK_INSET'), bt = h.v('BK_THK') || 6, gd = scr ? 0 : Math.max(0, P - h.v('BK_WM')), front = slide ? h.v('SHELF_FRONT') || 0 : h.v('SH_GAP') || 0;
    var kit = /^wdg:k/i.test(h.rule), doors = !slide && !/^wdg:(kop|kwe|kdr|khob|kov|st|tv|sd)/i.test(h.rule), part = W > 1000;
    return { W: W, H: H, D: D, P: P, SK: SK, CD: CD, to: to, bo: bo, bi: bi, bt: bt, gd: gd, ref: scr ? 0 : bi + bt, sd: CD - (scr ? bt : bi + bt) - front, sf: front, doors: doors, part: part, kit: kit, slide: slide,
      bay: part ? (W - 3 * P) / 2 : W - 2 * P, doorH: r1(H - SK - 4), doorW: r1(W / (W > 600 ? 2 : 1) - 3) };
  }
  function places(h, len, ref) { return ECLDrill.places(h.v, len, ref); }
  function camDep(h, P) { return r1(P / 2 + h.v('DR_CAMX')); }
  function hinges(h, H) { return ECLDrill.hinges(h.v, H); }

  /* ── small drawings on the cards ── */
  var T = function (x, y, t, c, a) { return '<text x="' + x + '" y="' + y + '" fill="' + (c || '#9aa0a6') + '" font-size="10" text-anchor="' + (a || 'middle') + '">' + t + '</text>'; };
  var Rc = function (x, y, w, h, c, f) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + (f || 'none') + '" stroke="' + (c || '#e2e5e9') + '" stroke-width="1.4"/>'; };
  var Ln = function (a, b, c, d, k) { return '<line x1="' + a + '" y1="' + b + '" x2="' + c + '" y2="' + d + '" stroke="' + (k || '#9aa0a6') + '" stroke-dasharray="2 2"/>'; };
  function out(svg, hh, a, b, c) { return { svg: '<svg viewBox="0 0 200 ' + hh + '" style="width:200px;flex:none">' + svg + '</svg>', cap: '<div class="fcap"><div class="f1" style="white-space:normal">' + a + '</div>' + (b ? '<div class="f2">' + b + '</div>' : '') + (c ? '<div class="f3">' + c + '</div>' : '') + '</div>' }; }
  var DRAW = {
    mfx: function (h) { var P = h.I('ply_thickness', 18), k = 2.4, cd = camDep(h, P), cm = h.v('DR_CAM'), bd = h.v('DR_BLTD'), x = 30 + P * k, y = 34, b = '';
      b += Rc(30, 8, P * k, 104) + Rc(x, y, 200 - x - 6, P * k);
      b += Rc(x - bd * k, y + P * k / 2 - h.v('DR_BLT') * k / 2, bd * k, h.v('DR_BLT') * k, COL.bolt, 'rgba(255,123,107,.35)');
      b += Rc(x, y + P * k / 2 - h.v('DR_EDG') * k / 2, cm * k, h.v('DR_EDG') * k, COL.bolt, 'rgba(255,123,107,.18)');
      b += Rc(x + (cm - h.v('DR_CAMD') / 2) * k, y, h.v('DR_CAMD') * k, cd * k, '#ffd36b', 'rgba(236,178,46,.45)');
      b += Ln(x, y + P * k + 12, x + cm * k, y + P * k + 12) + T(x + cm * k / 2, y + P * k + 24, cm) + T(x + cm * k, y - 6, 'cam ' + h.v('DR_CAMD') + ' Ø × ' + cd, '#ffe08a') + T(30 + P * k / 2, 122, 'side') + T(178, y + P * k + 24, 'bottom');
      return out(b, 126, 'cam depth = ' + P + ' ÷ 2 + ' + h.v('DR_CAMX') + ' = ' + cd, 'hole in the edge = ' + h.v('DR_EDG') + ' Ø × ' + cm + ' (same as the cam distance)', 'cut through the joint'); },
    dow: function (h) { var P = h.I('ply_thickness', 18), k = 2.4, f = h.v('DR_DWF'), e = h.v('DR_DWE'), d = h.v('DR_DW'), x = 30 + P * k, y = 30, t = f + e, n = Math.floor((t - 1) / 5) * 5, b = Rc(30, 8, P * k, 88) + Rc(x, y, 200 - x - 6, P * k);
      b += Rc(x - f * k, y + (P - d) * k / 2, t * k, d * k, COL.dowel, 'rgba(95,211,138,.3)') + T(x - f * k / 2, y - 4, f, COL.dowel) + T(x + e * k / 2, y - 4, e, COL.dowel);
      return out(b, 100, f + ' + ' + e + ' = ' + t + ' → dowel up to ' + d + ' × ' + n, '', 'cut through the joint'); },
    pos: function (h) { var U = unit(h), p = places(h, U.CD, U.ref), k = 176 / U.CD, b = Rc(12, 22, 176, 40), X = function (t) { return 12 + t * k; };
      if (U.ref) b += Rc(X(U.CD - U.ref), 22, U.bt * k, 40, COL.groove, 'rgba(154,160,166,.4)');
      p.m.forEach(function (t) { b += '<circle cx="' + X(t) + '" cy="42" r="5" fill="' + COL.bolt + '"/>' + T(X(t), 76, r1(t), COL.bolt); }); p.d.forEach(function (t) { b += '<circle cx="' + X(t) + '" cy="42" r="3.4" fill="' + COL.dowel + '"/>'; });
      b += T(12, 14, 'front', 0, 'start') + T(188, 14, 'back', 0, 'end');
      return out(b, 82, p.m.length + ' minifix + ' + p.d.length + ' dowels on ' + r1(U.CD) + ' depth', 'from the front: ' + p.m.map(r1).join(' · '), 'red = minifix, green = dowel' + (U.ref ? ', grey = back groove' : '')); },
    hin: function (h) { var U = unit(h), H = U.doorH, a = hinges(h, H), k = 116 / H, b = Rc(60, 6, 56, 116); a.forEach(function (v) { b += '<circle cx="70" cy="' + (122 - v * k) + '" r="5" fill="none" stroke="' + COL.hinge + '" stroke-width="2"/>' + T(52, 125 - v * k, v, COL.hinge, 'end'); });
      return out(b, 128, 'door ' + H + ' → ' + a.length + ' hinges', 'above ' + h.v('DR_H4') + ' → 5 hinges', 'plate: 2 holes 5 Ø, 32 apart'); },
    grv: function (h) { var U = unit(h); return { svg: '', cap: '<div class="fcap"><div class="f1" style="white-space:normal">' + (U.ref ? 'groove ' + U.bt + ' wide × ' + r1(U.gd) + ' deep, ' + U.bi + ' from the back' : 'screwed back: no groove') + '</div><div class="f3">Groove size comes from the Back tab. Pin rows: 5 Ø, 32 apart.</div></div>' }; }
  };

  /* ── the tab ── */
  function used(h, t) { return ['DR_CAR', 'DR_SHF', 'DR_PRT'].some(function (k) { var x = +h.v(k); return t === 1 ? x === 1 : x === 1 || x === 2; }); }
  function cards(h) { var U = unit(h); return CARDS.filter(function (c) { return (!c.door || U.doors) && (!c.use || used(h, c.use)); }); }
  function count(h) { var n = 0; Object.keys(STD).forEach(function (k) { if (h.v(k) !== h.cat(k)) n++; }); return n; }
  function box(h, k) {
    var now = +h.v(k), cg = now !== +h.cat(k), st = 'height:30px;background:#0f1115;color:#fff;border:1px solid ' + (cg ? 'var(--acc)' : 'var(--line)') + ';border-radius:6px;padding:0 6px';
    var lab = '<span>' + h.esc(STD[k].label) + '</span>';
    if (TICK[k]) return '<label class="nr"><span><input type="checkbox" ' + (now ? 'checked' : '') + ' onchange="ASMMMS2._set(\'' + k + '\',this.checked?1:0)"> ' + h.esc(STD[k].label) + '</span></label>';
    if (PICK[k]) return '<label class="nr">' + lab + '<select style="' + st + '" onchange="ASMMMS2._set(\'' + k + '\',this.value)">' + PICK[k].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === now ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>';
    return '<label class="nr">' + lab + '<input type="number" step="any" class="' + (cg ? 'cg' : '') + '" value="' + now + '" onchange="ASMMMS2._set(\'' + k + '\',this.value)"></label>';
  }
  function html(h) {
    var o = check(h) + '<div class="opts" style="margin-top:10px">' + cards(h).map(function (c) {
      var n = c.k.filter(function (k) { return +h.v(k) !== +h.cat(k); }).length, d = c.d ? DRAW[c.d](h) : { svg: '', cap: '' };
      return '<div class="opt"><h4>' + c.t + (n ? '<span class="ch">' + n + ' changed</span>' : '') + '</h4><div class="bkw"><div>' + c.k.map(function (k) { return box(h, k); }).join('') + d.cap + '</div>' + d.svg + '</div>' + (c.note ? '<div class="nt">' + c.note + '</div>' : '') + '</div>';
    }).join('') + machine(h) + '</div>';
    return o;
  }
  var FMT = [[0, 'Drilling drawing (PDF)'], [1, 'CNC router (DXF)'], [2, 'Biesse (CIX)']];
  function machine(h) {
    var fm = +h.v('DR_FMT'), ds = [['v' + h.v('DR_CAMD'), h.v('DR_CAMD') + ' Ø from the face', '15MM_VERTICAL'], ['v' + h.v('DR_BLT'), h.v('DR_BLT') + ' Ø from the face', '10MM_VERTICAL'], ['v' + h.v('DR_DW'), h.v('DR_DW') + ' Ø from the face', '8MM_VERTICAL'], ['v' + h.v('DR_CUP'), h.v('DR_CUP') + ' Ø hinge cup', '35MMHINGESTOOL'], ['v5', '5 Ø from the face', '5MM_VERTICAL'], ['h' + h.v('DR_DW'), h.v('DR_DW') + ' Ø in the edge', '8MM_HORI'], ['g', 'Groove cutter', '9MM_ROUTY']], seen = {}, T = h.tools || {};
    if (+h.v('DR_EDG') !== +h.v('DR_DW')) ds.push(['h' + h.v('DR_EDG'), h.v('DR_EDG') + ' Ø in the edge', '']);
    return '<div class="opt"><h4>My machine</h4><label class="nr"><span>File for the machine</span><select style="height:30px;background:#0f1115;color:#fff;border:1px solid var(--line);border-radius:6px" onchange="ASMMMS2._set(\'DR_FMT\',this.value)">' + FMT.map(function (f) { return '<option value="' + f[0] + '"' + (fm === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></label>' +
      (fm !== 2 ? '' : ds.filter(function (d) { if (seen[d[0]]) return false; return seen[d[0]] = 1; }).map(function (d) { return '<label class="nr"><span>' + d[1] + '</span><input class="tx2" style="width:180px" maxlength="40" placeholder="' + (d[2] ? 'like ' + d[2] : '') + '" value="' + h.esc(T[d[0]] || '') + '" onchange="ASMMMS2._tool(\'' + d[0] + '\',this.value)"></label>'; }).join('') + '<div class="nt">Type the tool names exactly as they are on the machine. Empty = the machine picks the drill by its Ø.</div>') +
      (fm === 1 ? '<div class="nt">A flat router cannot drill the panel edges. In the DXF those holes are on layers of their own (DRILL_H_…), and they are in the drilling PDF.</div>' : '') +
      '<div class="nt">Get the files from Ready Items → Export Files → Drilling &amp; CNC.</div></div>';
  }

  /* the sample item, solved by the 3D engine with the sizes on this screen; solved again only when something changed */
  var CA = { key: '', m: null, busy: '' };
  function model(h) {
    if (!h.rows) return null;
    var key = JSON.stringify([h.rule, h.inputs, h.std3d]);
    if (CA.key === key) return CA.m;
    if (CA.busy !== key) { CA.busy = key;
      ASM3D.solveOnly({ ruleCode: h.rule, inputs: Object.assign({}, h.inputs), item: h.name + ' ', std3d: h.std3d }).then(function (o) {
        CA.key = key; CA.m = { parts: o.res.parts, rule: h.rule, std3d: h.std3d, W: o.p.W, H: o.p.H, D: o.p.D, P: o.p.P }; re();
      }, function () { CA.key = key; CA.m = { fail: 1 }; re(); }); }
    return null;
  }
  function wrap(t) { return '<div class="gbox"><div class="gbh">Check the holes</div><div class="hint" style="padding:12px">' + t + '</div></div>'; }
  function nice(t) { t = String(t).toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); }
  function check(h) {
    var m = model(h); if (!m) return wrap('Working out the holes…');
    if (m.fail) return wrap('The 3D of this item could not be opened.');
    var R = ECLDrill.panels(m, h.rows, h.v), L = [];
    if (R.skip) return wrap(R.notes[0]);
    R.forEach(function (r) { r.sets.forEach(function (st, i) { var twin = R.filter(function (q) { return q.name === r.name && q.sets.length; }).length > 1;
      L.push({ id: r.row + '.' + i, P: st.panel, n: nice(r.name) + (twin ? ' ' + st.panel.L : '') + (r.sets.length > 1 ? ' ' + 'ABCDEFGHJK'[i] : ''), q: st.pieces.length }); }); });
    if (!L.length) return wrap('No holes in this item with these settings.');
    if (UI.item !== h.id) { UI.item = h.id; UI.panel = ''; UI.sel = -1; UI.face = 'A'; }
    var c = L.filter(function (x) { return x.id === UI.panel; })[0] || L.filter(function (x) { return /side/i.test(x.n); })[0] || L[0]; UI.panel = c.id;
    var two = ECLDrill.hasB(c.P); if (!two) UI.face = 'A';
    var p = ECLDrill.face(c.P, UI.face), all = p.holes.concat(UI.face === 'A' ? p.edges : []), VW = 1100, k = Math.min((VW - 90) / p.L, 300 / p.W), w = p.L * k, hh = p.W * k, x0 = 60 + (VW - 90 - w) / 2, X = function (u) { return x0 + u * k; }, Y = function (t) { return 14 + hh - t * k; }, b = '';
    b += '<rect x="' + x0 + '" y="14" width="' + w + '" height="' + hh + '" fill="#2b2f35" stroke="#e2e5e9" stroke-width="1.5"/><line x1="' + x0 + '" y1="' + (14 + hh) + '" x2="' + (x0 + w) + '" y2="' + (14 + hh) + '" stroke="#ECB22E" stroke-width="5"/>';
    p.grooves.forEach(function (g) { b += '<rect x="' + X(g.u0) + '" y="' + Y(g.t1) + '" width="' + (g.u1 - g.u0) * k + '" height="' + Math.max(3, g.w * k) + '" fill="rgba(154,160,166,.55)"/><text x="' + (x0 + w / 2) + '" y="' + (Y(g.t0) + 13) + '" fill="#9aa0a6" font-size="11" text-anchor="middle">back groove ' + g.w + ' × ' + g.d + ' deep</text>'; });
    p.notch.forEach(function (g) { b += '<rect x="' + X(g.u0) + '" y="' + Y(g.dp) + '" width="' + (g.u1 - g.u0) * k + '" height="' + (g.dp * k + 3) + '" fill="#16191c" stroke="#e2e5e9"/>'; });
    all.forEach(function (q, i) {
      var cl = COL[q.k], on = UI.sel === i, a = ' style="cursor:pointer" onclick="ASMDrill._sel(' + i + ')"><title>' + q.name + ' ' + q.dia + ' Ø × ' + q.dep + '</title>';
      if (q.edge) { var ln = Math.max(9, q.dep * k); b += '<rect x="' + (q.edge === 'L' ? X(0) : X(p.L) - ln) + '" y="' + (Y(q.t) - 4) + '" width="' + ln + '" height="8" rx="2" fill="' + cl + '" stroke="' + (on ? '#fff' : 'none') + '" stroke-width="2"' + a + '</rect>'; }
      else { var r = Math.max(q.k === 'pin' ? 2.2 : 4, q.dia * k / 2), ring = q.k === 'cam' || q.cup; b += '<circle cx="' + X(q.u) + '" cy="' + Y(q.t) + '" r="' + (ring ? Math.max(6, r) : r) + '" fill="' + (ring ? 'rgba(0,0,0,.35)' : cl) + '" stroke="' + (on ? '#fff' : cl) + '" stroke-width="' + (on ? 3 : 2) + '"' + a + '</circle>'; }
    });
    b += '<text x="' + (x0 + w / 2) + '" y="' + (hh + 36) + '" fill="#ffd36b" font-size="13" text-anchor="middle">' + p.L + '</text><text x="' + (x0 - 10) + '" y="' + (18 + hh / 2) + '" fill="#ffd36b" font-size="13" text-anchor="end">' + p.W + '</text><text x="' + x0 + '" y="' + (hh + 36) + '" fill="#9aa0a6" font-size="12">' + p.ends[0] + '</text><text x="' + (x0 + w) + '" y="' + (hh + 36) + '" fill="#9aa0a6" font-size="12" text-anchor="end">' + p.ends[1] + '</text>';
    var q = all[UI.sel], line = !q ? 'Click a hole to see its size and place.' : '<b style="color:#fff">' + q.name + '</b> · ' + q.dia + ' Ø × ' + q.dep + (q.dep === 'through' ? '' : ' deep') + ' · ' + (q.edge ? 'in the ' + p.ends[q.edge === 'L' ? 0 : 1] + ' edge, middle of the ply' : (q.u <= p.L / 2 ? q.u + ' from the ' + p.ends[0] : r1(p.L - q.u) + ' from the ' + p.ends[1]) + ' end') + ' · ' + q.t + ' from the ' + (p.door ? 'hinge' : 'front') + ' edge';
    var G = ECLDrill.list(c.P), btn = function (on, js, t) { return '<button class="' + (on ? 'on' : '') + '" onclick="' + js + '">' + t + '</button>'; };
    return '<div class="gbox"><div class="gbh" style="align-items:center;gap:10px;flex-wrap:wrap">Check the holes<div class="seg" style="flex-wrap:wrap">' + L.map(function (x) { return btn(x.id === c.id, "ASMDrill._panel('" + x.id + "')", h.esc(x.n) + (x.q > 1 ? ' ×' + x.q : '')); }).join('') + '</div>' +
      (two ? '<div class="seg">' + btn(UI.face === 'A', "ASMDrill._face('A')", 'Face A') + btn(UI.face === 'B', "ASMDrill._face('B')", 'Face B') + '</div>' : '') + '<span style="margin-left:auto">Drilling does not change any cut size</span></div>' +
      '<div style="padding:10px 12px;overflow-x:auto"><svg viewBox="0 0 ' + VW + ' ' + (hh + 46) + '" style="width:100%;min-width:640px;max-height:400px;display:block" role="img" aria-label="' + h.esc(c.n) + ' with its holes">' + b + '</svg></div>' +
      '<div class="hint" style="padding:0 12px 10px">' + line + ' <span style="color:var(--acc)">Yellow line = ' + (p.door ? 'hinge' : 'front') + ' edge.</span></div>' + (R.notes.length ? '<div class="nt" style="margin:0 12px 10px">' + R.notes.map(h.esc).join('<br>') + '</div>' : '') +
      '<div style="display:flex;flex-wrap:wrap;gap:6px 18px;padding:8px 12px 12px;border-top:1px solid var(--line);font-size:13px">' + G.map(function (g) { return '<span style="white-space:nowrap"><span style="display:inline-block;width:10px;height:10px;border-radius:5px;margin-right:6px;background:' + COL[g.k] + '"></span>' + g.name + ' <b>' + g.dia + ' Ø × ' + g.dep + '</b> · ' + g.n + ' pcs' + (g.where === 'face B' ? ' (face B)' : '') + '</span>'; }).join('') + '</div></div>';
  }
  var re = function () {};
  // a choice in the list of my standards: its words, not its number
  function show(n, x) { var L = PICK[n] || (n === 'DR_FMT' ? FMT : null), o = L && L.filter(function (q) { return q[0] === +x; })[0]; return o ? String(o[1]).replace(/^.*\((.*)\)$/, '$1') : TICK[n] ? (+x ? 'yes' : 'no') : x; }
  window.ASMDrill = { STD: STD, html: html, count: count, show: show, onChange: function (f) { re = f; },
    _panel: function (p) { UI.panel = p; UI.sel = -1; UI.face = 'A'; re(); }, _face: function (f) { UI.face = f; UI.sel = -1; re(); }, _sel: function (i) { UI.sel = UI.sel === i ? -1 : i; re(); } };
})();
