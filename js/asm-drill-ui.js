/* asm-drill-ui.js — what people see of the drilling (26 Dec 2026). The holes themselves come from asm-drill.js.

     ASMDrill3D     the "Drilling" button on the 3D: boards see-through, every hole in its place, click one for its size
     ASMDrillUI     Ready Items → Export Files → Drilling & CNC: drilling PDF, DXF per panel, Biesse CIX per panel;
                    marks() = the drill mark printed on the stickers (which face, which machine file)

   All of it only while the feature "drilling" is on for this user (asm-features.js). Load after asm-3d-core.js
   and asm-locate.js. */
(function () {
  'use strict';
  function on() { return !!(window.ASMFeatures && ASMFeatures.on('drilling') && window.ECLDrill); }
  function testing() { return document.documentElement.classList.contains('feat-drilling-test'); }
  function ctx() { return window.ASMModule && ASMModule.imageCtx ? ASMModule.imageCtx() : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(m, t) { if (window.showToast) window.showToast(m, t); }
  function nice(t) { t = String(t || '').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); }
  function api(path, body) {
    var c = ctx(), h = Object.assign({}, c.auth || {}); if (body) h['Content-Type'] = 'application/json';
    return fetch(c.api + path, { method: body ? 'POST' : 'GET', headers: h, cache: 'no-store', body: body ? JSON.stringify(body) : undefined }).then(function (r) { return r.json(); });
  }

  /* the factory's own drilling standards for one catalogue (kept for 20 seconds: Match my Size may change them) */
  var SC = {};
  function standards(key) {
    key = key || ''; var c = SC[key]; if (c && Date.now() - c.at < 20000) return c.p;
    c = SC[key] = { at: Date.now(), v: null };
    c.p = api('/new3d/standards?catalogue=' + encodeURIComponent(key)).then(function (j) {
      if (!j || !j.success) throw new Error('The drilling settings could not be read');
      return c.v = { std: Object.assign({}, ECLDrill.STD, j.standards || {}), mine: j.mine || {}, tools: j.drill || {} };
    }).catch(function (e) { delete SC[key]; throw e; });
    return c.p;
  }
  /* one value, as the server works it out: only this item → this family → all my items → the catalogue */
  function reader(S, fam, itemId, inputs) {
    return function (n) {
      var s = S.std[n]; if (!s) return 0;
      var ci = inputs ? inputs[n.toLowerCase()] : undefined, base = ci !== undefined && ci !== '' && ci !== null && isFinite(+ci) ? +ci : s.fam && s.fam[fam] != null ? +s.fam[fam] : +s.v, m = S.mine[n] || {};
      return m['@' + itemId] != null ? +m['@' + itemId] : m[fam] != null ? +m[fam] : m.all != null ? base + (+m.all - +s.v) : base;
    };
  }
  function famOf(rule, res) { return res && res.rules && res.rules.family || (/^wdg:(slwb|sl3)/i.test(rule) ? 'Sliding wardrobes' : 'Wardrobes'); }

  /* ══ the 3D ══ */
  var HEX = { cam: 0xff4433, bolt: 0xff4433, dowel: 0x1fbf6b, conf: 0xb26bff, hinge: 0x2f8fff, pin: 0xff9d1f }, MAT = {}, G3 = null, SP = [], card = null, pick = -1, wait = '';
  function mat(T, k, c, o) { return MAT[k] || (MAT[k] = new T.MeshBasicMaterial(Object.assign({ color: c }, o || {}))); }
  function key3(cur) { try { var i = ASMModule.getInstance(cur.instanceId); return { key: i.catalogueKey || ctx().catalogue, id: i.itemId }; } catch (e) { return { key: (ctx() || {}).catalogue || '', id: '' }; } }
  function can(cur) { return on() && !!cur && cur.code === 'wdg'; }
  /* called by the 3D after it has drawn the item: boards become see-through, the holes are put in as solid pegs */
  function paint(T, group, cur, res, p, view, again) {
    SP = []; if (!can(cur)) return hide();
    var k = key3(cur), c = SC[k.key], rule = cur.code + ':' + (cur.variant || '');
    group.traverse(function (m) { if (!m.isMesh || !m.material) return; if ('zone' in m.userData) { m.material = mat(T, 'zn', 0xffffff, { transparent: true, opacity: 0, depthWrite: false }); return; } { m.material = /^(bigdrawer|runner|knob)$/.test(m.userData.tag) ? mat(T, 'g2', 0x9fb0c0, { transparent: true, opacity: .03, depthWrite: false }) : mat(T, 'g1', 0xc9b79c, { transparent: true, opacity: .13, depthWrite: false, side: T.DoubleSide }); m.renderOrder = 2; } });
    if (!c || !c.v) { if (wait !== k.key) { wait = k.key; standards(k.key).then(function () { wait = ''; again(); }, function (e) { wait = ''; toast(e.message, 'error'); }); } return; }
    var rows = []; try { rows = cur.rowsFn ? cur.rowsFn() || [] : []; } catch (e) { rows = []; }
    var R = ECLDrill.panels({ parts: res.parts, rule: rule, std3d: cur.std3d, W: p.W, H: p.H, D: p.D, P: p.P }, rows, reader(c.v, famOf(rule, res), k.id, cur.inputs));
    G3 = new T.Group(); group.add(G3);
    var count = 0;
    R.solved.boards.forEach(function (b) {
      if (b.door && !view.doors) return;
      var pv = b.p.pivot, g = G3;
      if (pv) { g = new T.Object3D(); g.position.set(pv.x, pv.y, pv.z); g.rotation.y = pv.ry || 0; g.rotation.x = pv.rx || 0; G3.add(g); }
      b.holes.forEach(function (h) {
        var dep = h.dep === 'through' ? b.T + 1 : +h.dep, ax = h.end ? (b.ax === 'x' ? 'y' : 'x') : b.ax, dir = h.end ? -h.end : -h.f; if (b.door) dir = 1;
        var geo = new T.CylinderGeometry(Math.max(5.5, h.dia / 2), Math.max(5.5, h.dia / 2), dep, h.dia > 20 ? 28 : 14)      /* small holes a little bigger than real, to be seen */; if (ax === 'x') geo.rotateZ(Math.PI / 2); else if (ax === 'z') geo.rotateX(Math.PI / 2);
        var m = new T.Mesh(geo, mat(T, h.k, HEX[h.k] || 0xffffff)), q = { x: h.x, y: h.y, z: h.z }; q[ax] += dir * dep / 2;
        m.position.set(q.x - (pv ? pv.x : 0), q.y - (pv ? pv.y : 0), q.z - (pv ? pv.z : 0)); m.renderOrder = 6; g.add(m); count++;
        SP.push({ m: m, h: h, b: b });
      });
      b.grooves.forEach(function (gr) {                                    // the back groove
        var w = b.ax === 'x' ? gr.d : b.x1 - b.x0, hh = b.ax === 'x' ? b.y1 - b.y0 : gr.d, m = new T.Mesh(new T.BoxGeometry(w, hh, gr.z1 - gr.z0), mat(T, 'gv', 0x6d757d, { transparent: true, opacity: .55, depthWrite: false }));
        m.position.set(b.ax === 'x' ? (gr.f > 0 ? b.x1 - w / 2 : b.x0 + w / 2) : (b.x0 + b.x1) / 2, b.ax === 'x' ? (b.y0 + b.y1) / 2 : (gr.f > 0 ? b.y1 - hh / 2 : b.y0 + hh / 2), (gr.z0 + gr.z1) / 2); m.renderOrder = 3; G3.add(m);
      });
    });
    if (pick >= SP.length) pick = -1;
    legend(count, R);
  }
  function legend(n, R) {
    var w = document.querySelector('.asm3d-wrap'); if (!w) return;
    if (!card || !card.isConnected) {
      card = document.createElement('div'); card.className = 'asm3d-drill';
      card.style.cssText = 'position:absolute;left:10px;bottom:48px;z-index:9;max-width:min(330px,calc(100% - 20px));background:rgba(20,23,26,.93);color:#e8eaed;border:1px solid #3a3d42;border-radius:10px;padding:10px 12px;font:13px/1.45 Inter,system-ui,sans-serif';
      ['pointerdown', 'mousedown', 'wheel'].forEach(function (e) { card.addEventListener(e, function (x) { x.stopPropagation(); }); }); w.appendChild(card);
    }
    card.style.display = 'block';
    var s = SP[pick], dot = function (c, t) { return '<span style="white-space:nowrap;margin-right:10px"><i style="display:inline-block;width:9px;height:9px;border-radius:5px;margin-right:5px;background:' + c + '"></i>' + t + '</span>'; };
    if (s) {
      var e = s.h.e || {}, P = s.b.panel, end = e.u <= P.L / 2 ? [e.u, P.ends[0]] : [Math.round((P.L - e.u) * 10) / 10, P.ends[1]];
      card.innerHTML = '<b style="font-size:14px;color:#fff">' + esc(s.h.name) + '</b><br>' + s.h.dia + ' Ø × ' + s.h.dep + (s.h.dep === 'through' ? '' : ' deep') + ' · ' + esc(nice(s.b.tag.replace(/\s*\(.*\)$/, '') || s.b.role)) + '<br>' +
        (e.edge ? 'In the ' + P.ends[e.edge === 'L' ? 0 : 1] + ' edge, middle of the ply' : end[0] + ' from the ' + end[1] + ' end') + ' · ' + e.t + ' from the ' + (P.door ? 'hinge' : 'front') + ' edge<br><span style="color:#9a9da2">Change it in Match my Size → Drilling</span>';
      return;
    }
    card.innerHTML = '<b style="color:#fff">' + (R.skip ? esc(R.notes[0]) : n ? n + ' holes' : 'No holes') + '</b>' + (testing() ? ' <span class="feat-test-badge" style="font:700 9px system-ui;background:#E01E5A;color:#fff;border-radius:4px;padding:1px 4px">TEST</span>' : '') + (n ? ' · click one for its size<br>' + dot('#ff4433', 'Minifix') + dot('#1fbf6b', 'Dowel') + dot('#2f8fff', 'Hinge') + (SP.some(function (x) { return x.h.k === 'pin'; }) ? dot('#ff9d1f', 'Shelf pin') : '') + (SP.some(function (x) { return x.h.k === 'conf'; }) ? dot('#b26bff', 'Confirmat') : '') : '') +
      (R.notes.length && !R.skip ? '<details style="margin-top:6px"><summary style="cursor:pointer;color:#ECB22E">' + R.notes.length + (R.notes.length > 1 ? ' things' : ' thing') + ' to check</summary>' + R.notes.map(function (t) { return '<div style="margin-top:4px;color:#c9cdd2">' + esc(t) + '</div>'; }).join('') + '</details>' : '');
  }
  function hide() { SP = []; pick = -1; if (card) card.style.display = 'none'; }
  /* a click on the 3D: the nearest hole within 14 px. true = it was a hole (or one was let go) */
  function click(T, camera, canvas, x, y, again) {
    var r = canvas.getBoundingClientRect(), best = -1, bd = 14, v = new T.Vector3();
    SP.forEach(function (s, i) { s.m.updateWorldMatrix(true, false); s.m.getWorldPosition(v).project(camera); if (v.z > 1) return; var d = Math.hypot((v.x + 1) / 2 * r.width + r.left - x, (1 - v.y) / 2 * r.height + r.top - y); if (d < bd - .01 || (Math.abs(d - bd) < .01 && false)) { bd = d; best = i; } });
    if (best < 0 && pick < 0) return false;
    pick = best === pick ? -1 : best; again(); if (pick >= 0 && SP[pick]) SP[pick].m.material = mat(T, 'sel', 0xffe600);
    return best >= 0;
  }
  window.ASMDrill3D = { can: can, paint: paint, hide: hide, click: click };

  /* ══ the files ══ */
  var IT = {};                                                            // catalogue|item → its rule code
  function ruleOf(it, key) { var k = key + '|' + it.itemId; return IT[k] || (IT[k] = api('/item/' + encodeURIComponent(it.itemId) + '?catalogue=' + encodeURIComponent(key)).then(function (j) { return j && j.ruleCode || ''; }).catch(function (e) { delete IT[k]; throw e; })); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function safe(t) { return String(t || '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, ''); }
  /* every ready item → its panels with holes. Codes: 02-07A = item 2, row 7 of its cut list, first kind of that row */
  function work(ready, step) {
    var out = [], c = ctx();
    return ready.reduce(function (P, it, ix) {
      return P.then(function () {
        if (step) step(ix, ready.length);
        var key = it.catalogueKey || c.catalogue, o = { ix: ix, name: it.itemName || 'Item', room: it.roomName || '', panels: [], notes: [], bad: [], why: '' }; out.push(o);
        return ruleOf(it, key).then(function (rule) {
          if (!/^wdg:/i.test(rule)) { o.why = 'Not a new 3D item, so it has no drilling.'; return; }
          return Promise.all([api('/calculate', { itemId: it.itemId, catalogue: key, unit: 'mm', inputs: it.inputs }), standards(key)]).then(function (a) {
            var std3d = a[0] && a[0].std3d || null; if (!std3d) { o.why = a[0] && a[0].message || 'Its sizes could not be worked out.'; return; }
            return ASM3D.solveOnly({ ruleCode: rule, inputs: it.inputs, item: (it.itemName || '') + ' ', std3d: std3d }).then(function (q) {
              var val = reader(a[1], famOf(rule, q.res), it.itemId, it.inputs), R = ECLDrill.panels({ parts: q.res.parts, rule: rule, std3d: std3d, W: q.p.W, H: q.p.H, D: q.p.D, P: q.p.P }, it.outputs || [], val);
              o.fmt = val('DR_FMT'); o.tools = a[1].tools; o.notes = R.notes.slice(); if (R.skip) { o.why = R.notes[0]; o.notes = []; return; }
              R.forEach(function (r) {
                if (r.bad || r.over) o.bad.push(nice(r.name) + ': ' + r.why);
                r.sets.forEach(function (s, i) { var code = pad(ix + 1) + '-' + pad(r.row + 1) + (r.sets.length > 1 ? 'ABCDEFGHJKLMNPQRSTUVWXYZ'[i] || i : ''); o.panels.push({ row: r.row, code: code, name: r.name, mat: r.mat, P: s.panel, pieces: s.pieces, two: ECLDrill.hasB(s.panel) }); });
              });
            });
          });
        }).catch(function (e) { o.why = 'Could not be worked out: ' + (e && e.message || e); });
      });
    }, Promise.resolve()).then(function () { return out; });
  }
  /* for the stickers: marks[item][row] = [{ c: file code, f: 'A' | 'AB', n: holes, p: [pieces] }] */
  function marks(ready) {
    if (!on()) return Promise.resolve(null);
    var t = new Promise(function (ok) { setTimeout(function () { ok(null); }, 15000); });
    return Promise.race([t, work(ready).then(function (W) {
      return W.map(function (o) { var m = {}; o.panels.forEach(function (p) { (m[p.row] = m[p.row] || []).push({ c: p.code, f: p.two ? 'AB' : 'A', n: p.P.holes.length, p: p.pieces }); }); return m; });
    })]).catch(function () { return null; });
  }

  function save(data, name, type) { var u = URL.createObjectURL(new Blob([data], { type: type })), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 200); }
  function csv(W) {
    var q = function (c) { c = String(c == null ? '' : c); return /[",\r\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }, L = [['File', 'Room', 'Item', 'Part', 'Length', 'Width', 'Thickness', 'Pieces', 'Hole', 'Dia', 'Depth', 'Drilled in', 'From left end', 'From front edge']];
    W.forEach(function (o) { o.panels.forEach(function (p) { p.P.holes.forEach(function (h) { L.push([p.code, o.room, o.name, p.name, p.P.L, p.P.W, p.P.T, p.pieces.length, h.name, h.dia, h.dep, h.edge ? (h.edge === 'L' ? 'left edge' : 'right edge') : 'face ' + h.face, h.edge ? '' : h.u, h.t]); }); }); });
    return '\ufeff' + L.map(function (r) { return r.map(q).join(','); }).join('\r\n');
  }
  function files(W, kind, title) {
    var F = [], bn = safe(title) || 'DRILLING';
    W.forEach(function (o) { o.panels.forEach(function (p) { (p.two ? ['A', 'B'] : ['A']).forEach(function (f) {
      var nm = p.code + '_' + safe(p.name) + (p.two ? '_FACE_' + f : ''); F.push({ name: nm + (kind === 'cix' ? '.cix' : '.dxf'), text: kind === 'cix' ? ECLDrill.cix(p.P, f, o.tools) : ECLDrill.dxf(p.P, f, p.code + ' ' + p.name) });
    }); }); });
    F.push({ name: 'HOLE_LIST.csv', text: csv(W) });
    save(ECLDrill.zip(F), bn + (kind === 'cix' ? '_CIX' : '_DXF') + '.zip', 'application/zip');
  }
  function pdf(W, title) {
    var win = window.open('', '_blank'); if (!win) { alert('Allow pop-ups for this site to open the drilling PDF.'); return; }
    var C = ECLDrill.COLOR, h = '', n = 0; W.forEach(function (o) { n += o.panels.length; });
    W.forEach(function (o) {
      h += '<section><h2>' + pad(o.ix + 1) + ' · ' + esc([o.room, o.name].filter(Boolean).join(' · ')) + '</h2>' + (o.why ? '<p class="nt">' + esc(o.why) + '</p>' : '') +
        (o.notes.concat(o.bad).length ? '<ul class="nt">' + o.notes.concat(o.bad).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '');
      o.panels.forEach(function (p) {
        var g = ECLDrill.list(p.P);
        h += '<div class="pn"><div class="hd"><b class="cd">' + p.code + '</b><div><b>' + esc(p.name) + '</b> ' + p.P.L + ' × ' + p.P.W + ' × ' + p.P.T + '<br><span>' + esc(p.mat) + ' · ' + p.pieces.length + (p.pieces.length > 1 ? ' pieces' : ' piece') + '</span></div><b class="fc">DRILL FACE ' + (p.two ? 'A + B' : 'A') + '</b></div>' +
          (p.two ? '<div class="f">Face A</div>' : '') + ECLDrill.svg(p.P, 'A', 700, 250) + (p.two ? '<div class="f">Face B: turn the panel over, front edge stays towards you</div>' + ECLDrill.svg(p.P, 'B', 700, 250) : '') +
          '<div class="ls">' + g.map(function (x) { return '<span><i style="background:' + C[x.k] + '"></i>' + esc(x.name) + (x.where === 'face B' ? ' (face B)' : '') + ' <b>' + x.dia + ' Ø × ' + x.dep + '</b> × ' + x.n + '</span>'; }).join('') + p.P.grooves.map(function (x) { return '<span><i style="background:#9aa0a6"></i>Back groove <b>' + x.w + ' wide × ' + x.d + ' deep</b></span>'; }).join('') + '</div></div>';
      });
      h += '</section>';
    });
    win.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Drilling · ' + esc(title) + '</title><style>*{box-sizing:border-box;margin:0}body{font:12px Arial,sans-serif;color:#1d1d1f;background:#e9e9e9}.bar{position:sticky;top:0;display:flex;gap:12px;align-items:center;padding:10px 16px;background:#fff;border-bottom:1px solid #ccc}.bar button{background:#007A5A;color:#fff;border:0;border-radius:5px;padding:8px 18px;font:700 13px Arial;cursor:pointer}.pg{background:#fff;max-width:210mm;margin:10px auto;padding:10mm}h1{font-size:18px;margin-bottom:2px}h2{break-after:avoid;font-size:14px;margin:12px 0 6px;padding:5px 8px;background:#3f0b34;color:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.pn{border:1px solid #bbb;border-radius:5px;padding:7px 9px;margin:0 0 7px;break-inside:avoid}.hd{display:flex;gap:10px;align-items:center;font-size:12px}.hd span{color:#555;font-size:11px}.cd{font-size:16px;border:1.5px solid #222;border-radius:4px;padding:2px 6px}.fc{margin-left:auto;background:#f5b301;color:#3f0b34;border-radius:4px;padding:4px 8px;font-size:11px;white-space:nowrap}.f{font-weight:700;font-size:11px;margin-top:6px}.ls{display:flex;flex-wrap:wrap;gap:3px 14px;font-size:11px;border-top:1px solid #ddd;padding-top:5px}.ls i{display:inline-block;width:8px;height:8px;border-radius:4px;margin-right:4px}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.nt{color:#8a4b00;font-size:11px;margin:4px 0 6px}ul.nt{padding-left:16px}svg{display:block}@page{size:A4;margin:8mm}@media print{.bar{display:none}body{background:#fff}.pg{margin:0;padding:0;max-width:none}}</style></head><body>' +
      '<div class="bar"><b>Drilling drawings · ' + n + ' panels</b><button onclick="window.print()">Print / Save as PDF</button></div><div class="pg"><h1>' + esc(title || 'Drilling drawings') + '</h1><p>All sizes in mm, finished size. Each panel is seen on the face to drill, with its <b style="color:#8a6100">front edge at the bottom</b> (yellow). Sizes on top are from the left end, sizes at the left are from the front edge. Bars at the ends are holes in the edge, in the middle of the ply.</p>' + h + '</div></body></html>');
    win.document.close();
  }

  function open(o) {
    if (!on()) return; var old = document.getElementById('asm-drill-pop'); if (old) old.remove();
    var pop = document.createElement('div'); pop.id = 'asm-drill-pop'; pop.style.cssText = 'position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;font-family:inherit';
    pop.innerHTML = '<div role="dialog" aria-label="Drilling and CNC" style="background:#1E2124;border:1px solid #3A3D42;border-radius:12px;width:560px;max-width:94vw;max-height:88vh;display:flex;flex-direction:column;color:#D1D2D3;font-size:13px"><div style="display:flex;justify-content:space-between;align-items:center;padding:16px 20px;border-bottom:1px solid #3A3D42"><b style="font-size:16px;color:#fff">Drilling &amp; CNC' + (testing() ? ' <span style="font:700 9px system-ui;background:#E01E5A;color:#fff;border-radius:4px;padding:2px 5px;vertical-align:middle">TEST</span>' : '') + '</b><button data-x aria-label="Close" style="background:none;border:0;color:#8A8F98;font-size:20px;cursor:pointer">×</button></div><div data-b style="overflow:auto;padding:14px 20px">Working out the holes…</div><div data-f style="padding:14px 20px;border-top:1px solid #3A3D42;display:none;gap:8px;flex-wrap:wrap"></div></div>';
    document.body.appendChild(pop);
    var body = pop.querySelector('[data-b]'), foot = pop.querySelector('[data-f]');
    pop.onclick = function (e) { if (e.target === pop || e.target.closest('[data-x]')) pop.remove(); };
    work(o.ready, function (i, n) { body.textContent = 'Working out the holes… ' + (i + 1) + ' of ' + n; }).then(function (W) {
      if (!pop.isConnected) return;
      var np = 0, nh = 0; W.forEach(function (x) { x.panels.forEach(function (p) { np += p.pieces.length; nh += p.pieces.length * p.P.holes.length; }); });
      body.innerHTML = '<div style="margin-bottom:8px"><b style="color:#fff">' + np + ' panels, ' + nh + ' holes</b> with your settings from Match my Size → Drilling.</div>' + W.map(function (x) {
        var c = 0, k = 0, nt = x.notes.concat(x.bad); x.panels.forEach(function (p) { c += p.pieces.length; k += p.pieces.length * p.P.holes.length; });
        return '<div style="border-top:1px solid #2E3136;padding:8px 0"><div style="display:flex;gap:10px"><span style="color:#fff">' + pad(x.ix + 1) + ' · ' + esc([x.room, x.name].filter(Boolean).join(' · ')) + '</span><span style="margin-left:auto;white-space:nowrap;color:#9A9DA2">' + (x.why ? '' : c + ' panels · ' + k + ' holes') + '</span></div>' + (x.why ? '<div style="color:#9A9DA2">' + esc(x.why) + '</div>' : '') +
          (nt.length ? '<details><summary style="cursor:pointer;color:#ECB22E">' + nt.length + ' to check</summary>' + nt.map(function (t) { return '<div style="padding:3px 0 0 12px;color:#c9cdd2">' + esc(t) + '</div>'; }).join('') + '</details>' : '') + '</div>'; }).join('') +
        '<div style="margin-top:6px;color:#ECB22E">Drill one unit first and check the fit, before you cut a full job.</div>';
      if (!np) return;
      var fm = 0; W.forEach(function (x) { if (x.fmt) fm = x.fmt; });
      foot.style.display = 'flex';
      [['Drilling PDF', function () { pdf(W, o.title); }], ['DXF files (CNC router)', function () { files(W, 'dxf', o.title); }], ['Biesse files (CIX)', function () { files(W, 'cix', o.title); }]].forEach(function (b, i) {
        var e = document.createElement('button'); e.className = 'asm-btn ' + (i === fm ? 'asm-btn-primary' : 'asm-btn-ghost'); e.textContent = b[0]; e.style.flex = '1 1 150px'; e.onclick = b[1]; foot.appendChild(e);
      });
    }).catch(function (e) { body.textContent = 'Could not work out the holes: ' + (e && e.message || e); });
  }
  window.ASMDrillUI = { on: on, open: open, marks: marks, _work: work };
})();
