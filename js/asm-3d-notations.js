/* asm-3d-notations.js — dimension lines and material callouts for the SBS 3D viewer.
   Exposes window.ASM3DNotes. Knows nothing about furniture rules: it is handed a
   plain spec and draws it, so it can be deployed on its own whenever only the
   annotation style changes.

   spec = {
     W, H, D      overall size of the item (mm)
     zF           front face z (usually D/2)
     showDim      draw the overall W / H / D dimension lines
     showMat      draw the material callouts
     callouts: [ { from:[x,y,z], to:[x,y,z], text:'LEFT SIDE - 18MM MDF' }, ... ]
     dims:     [ { axis:'x'|'y'|'z', a, b, at:[..], text } ]   optional extras
   }

   Only the OVERALL width, height and depth are dimensioned by default — internal
   structure is deliberately left undimensioned (it would bury the model in text).
   A rule engine that really wants an internal dimension adds it via spec.dims. */
window.ASM3DNotes = (function () {
  'use strict';
  (function () {
    if (typeof document === 'undefined' || document.getElementById('asm3d-ed-css')) return;
    var st = document.createElement('style'); st.id = 'asm3d-ed-css';
    st.textContent = '.asm3d-labels .lb.ed{pointer-events:auto;display:flex;align-items:center;gap:3px;background:none;border:0;padding:0}' +
      '.asm3d-labels .lb.ed b{font:800 10px Inter,system-ui,sans-serif;color:#1b1e23;background:#ECB22E;border-radius:4px;padding:2px 5px}' +
      '.asm3d-labels .lb.ed input{width:66px;background:#1b1e23;border:1.5px solid #ECB22E;color:#fff;border-radius:6px;font:700 12px ui-monospace,monospace;text-align:center;padding:3px 2px}' +
      '@media (max-width:900px){.asm3d-labels .lb.ed b{font-size:9px;padding:1px 4px}.asm3d-labels .lb.ed input{width:48px;font-size:11px;padding:2px 1px;border-width:1px;border-radius:5px}}' +
      '.asm3d-labels .lb.ed input:focus{outline:none;border-color:#fff;box-shadow:0 0 0 3px #ECB22E55}' +
      '.asm3d-labels .lb.ed input::-webkit-inner-spin-button{display:none}' +
      '.asm3d-labels .lb.gap.ed input{width:52px;border-color:#1F6FD1;background:#1F6FD1;border-radius:10px;padding:2px 2px;font-size:11px}' +
      '.asm3d-labels .lb.gap.ed input:focus{background:#1b1e23;border-color:#fff;box-shadow:0 0 0 3px #1F6FD155}' +
      '.asm3d-labels .lb.gap.lk input{background:#0d3f86;border-color:#ffd24a}.asm3d-labels .lb.gap.pk input{background:#ECB22E;border-color:#fff;color:#1b1e23}' +
      '.asm3d-labels .lb.gap.ed{box-shadow:none}.asm3d-labels .lb.gap .lkb{all:unset;position:absolute;left:calc(100% + 3px);top:50%;transform:translateY(-50%);cursor:pointer;width:20px;height:20px;border-radius:10px;background:#fff;color:#1F6FD1;font:900 12px system-ui;display:grid;place-items:center;pointer-events:auto;box-shadow:0 1px 4px #0006}.asm3d-labels .lb.gap .lkb:hover{background:#dbe9ff}.asm3d-labels .lb.gap.lk .lkb{background:#0d3f86;color:#ffd24a}.asm3d-labels .lb.gap.pm input{cursor:pointer}.asm3d-labels .lb.gap.pm .lkb{background:#fff;color:#1b1e23;border:2px solid #ECB22E;box-sizing:border-box}.asm3d-labels .lb.gap.pk .lkb{background:#ECB22E}.asm3d-labels .lb.gap .lkb:focus-visible{box-shadow:0 0 0 2px #fff}' +
      '.asm3d-labels .lb.eqb{pointer-events:auto;background:none;border:0;padding:0}.asm3d-labels .lb.eqb button{all:unset;cursor:pointer;background:#fff;color:#1F6FD1;border:1.5px solid #1F6FD1;border-radius:11px;font:800 11px Inter,system-ui,sans-serif;padding:3px 9px;white-space:nowrap;box-shadow:0 1px 5px #0005}' +
      '.asm3d-labels .lb.eqb button+button{display:block;margin:4px auto 0;width:max-content;background:#1b1e23;color:#ECB22E;border-color:#ECB22E}.asm3d-labels .lb.eqb button:hover{background:#1F6FD1;color:#fff}.asm3d-labels .lb.eqb button:focus-visible{box-shadow:0 0 0 3px #1F6FD188}' +
      '.asm3d-labels .lb.shw.ed input{width:52px;border-color:#12A37F;background:#12A37F;border-radius:10px;padding:2px 2px;font-size:11px}' +
      '.asm3d-labels .lb.shw.ed input:focus{background:#1b1e23;border-color:#fff;box-shadow:0 0 0 3px #12A37F55}';
    document.head.appendChild(st);
  })();

  var TICK = 90;            // half-length of the end ticks, mm
  var _dimMat = null, _leadMat = null;

  function dimMat(THREE) {
    if (!_dimMat) _dimMat = new THREE.LineBasicMaterial(
      { color: 0xE8251A });
    return _dimMat;
  }
  var _gapMat = null;
  function gapMat(THREE) {
    if (!_gapMat) _gapMat = new THREE.LineBasicMaterial({ color: 0x1F6FD1, transparent: true, opacity: 0.95 });
    return _gapMat;
  }
  var _shwMat = null;
  function shwMat(THREE) {
    if (!_shwMat) _shwMat = new THREE.LineBasicMaterial({ color: 0x12A37F, transparent: true, opacity: 0.95 });
    return _shwMat;
  }
  function leadMat(THREE) {
    if (!_leadMat) _leadMat = new THREE.LineBasicMaterial(
      { color: 0x2b2f36, transparent: true, opacity: 0.6 });
    return _leadMat;
  }

  function clear(group) {
    for (var i = group.children.length - 1; i >= 0; i--) {
      var c = group.children[i]; group.remove(c);
      if (c.geometry) c.geometry.dispose();
    }
  }

  /* Builds the 3D line work and the HTML label elements.
     Returns the label array, which sync() then positions every frame. */
  function build(THREE, group, host, spec) {
    clear(group);
    if (host) host.innerHTML = '';
    var labels = [];
    if (!spec) return labels;

    var W = spec.W, H = spec.H, D = spec.D;
    var zF = (spec.zF != null) ? spec.zF : D / 2;
    var pts = [], lead = [];

    function V(x, y, z) { return new THREE.Vector3(x, y, z); }
    function label(v, text, kind, key, lab, gap) { labels.push({ v: v, t: text, k: kind, key: key, lab: lab, gap: gap }); }

    // vertical dimension at (x, z), running y0 → y1
    function dimV(x, z, y0, y1, txt, tk, key) {
      var T = tk || TICK;
      pts.push(V(x, y0, z), V(x, y1, z));
      pts.push(V(x - T, y0, z), V(x + T, y0, z));
      pts.push(V(x - T, y1, z), V(x + T, y1, z));
      label(V(x, (y0 + y1) / 2, z), txt, 'dim', key);
    }
    // horizontal dimension at (y, z), running x0 → x1
    function dimH(y, z, x0, x1, txt, key, lab) {
      pts.push(V(x0, y, z), V(x1, y, z));
      pts.push(V(x0, y - TICK, z), V(x0, y + TICK, z));
      pts.push(V(x1, y - TICK, z), V(x1, y + TICK, z));
      label(V((x0 + x1) / 2, y, z), txt, 'dim', key, lab);
    }
    // depth dimension at (x, y), running z0 → z1
    function dimZ(x, y, z0, z1, txt, key, lab) {
      pts.push(V(x, y, z0), V(x, y, z1));
      pts.push(V(x, y - TICK, z0), V(x, y + TICK, z0));
      pts.push(V(x, y - TICK, z1), V(x, y + TICK, z1));
      label(V(x, y, (z0 + z1) / 2), txt, 'dim', key, lab);
    }

    if (spec.showDim) {
      var zd = zF + 260;
      // W over the top, by the bay names (an engine that places its own W, like the L corner, skips this one)
      if (!(spec.dims || []).some(function (d) { return d.key === 'W'; })) dimH(H + 270, zF + 30, -W / 2, W / 2, String(Math.round(W)), 'W');
      dimV(-(W / 2) - 360, zd, 0, H, String(Math.round(H)), null, 'H');
      dimZ((W / 2) + 360, 60, -D / 2, D / 2, String(Math.round(D)), 'D');

      (spec.dims || []).forEach(function (d) {
        var p = d.at || [0, 0, zd];
        // a shelf-height dimension sits inside the unit: short ticks
        if (d.axis === 'y')      dimV(p[0], p[2], d.a, d.b, d.text, d.kind === 'gap' ? 35 : 0);
        else if (d.axis === 'z') dimZ(p[0], p[1], d.a, d.b, d.text, d.key, d.lab);
        else                     dimH(p[1], p[2], d.a, d.b, d.text, d.key, d.lab);
      });
    }

    // clear shelf gaps: a blue dimension line shelf-to-shelf with end ticks, tag in the middle
    var gapPts = [];
    (spec.gaps || []).forEach(function (g) {
      if (g.y0 != null && g.y1 != null) {
        gapPts.push(V(g.x, g.y0, g.z), V(g.x, g.y1, g.z));
        gapPts.push(V(g.x - 30, g.y0, g.z), V(g.x + 30, g.y0, g.z));
        gapPts.push(V(g.x - 30, g.y1, g.z), V(g.x + 30, g.y1, g.z));
      }
      label(V(g.x, g.y, g.z), g.text, 'gap', null, null, (g.up || g.dn) ? g : null);
    });

    // shelf widths (15 Dec): a teal line along each shelf's front edge, the cut width on it
    var shwPts = [];
    (spec.widths || []).forEach(function (s) {
      shwPts.push(V(s.x0, s.y, s.z), V(s.x1, s.y, s.z));
      shwPts.push(V(s.x0, s.y - 25, s.z), V(s.x0, s.y + 25, s.z), V(s.x1, s.y - 25, s.z), V(s.x1, s.y + 25, s.z));
      labels.push({ v: V(s.lx, s.y, s.z), t: s.text, k: 'shw', shw: s });
    });

    if (spec.showMat) {
      (spec.callouts || []).forEach(function (c) {
        if (!c || !c.text) return;
        var a = c.from, b = c.to;
        lead.push(V(a[0], a[1], a[2]), V(b[0], b[1], b[2]));
        label(V(b[0], b[1], b[2]), c.text, 'mat');
      });
    }

    if (pts.length)
      group.add(new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(pts), dimMat(THREE)));
    if (shwPts.length)
      group.add(new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(shwPts), shwMat(THREE)));
    (spec.eqs || []).forEach(function (q) { label(V(q.x, q.y, q.z), '', 'eqb', q.ids); });
    if (gapPts.length)
      group.add(new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(gapPts), gapMat(THREE)));
    if (lead.length)
      group.add(new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(lead), leadMat(THREE)));

    if (host) {
      labels.forEach(function (l) {
        var e = document.createElement('div');
        e.className = 'lb ' + l.k;
        if (l.shw && l.shw.key && spec.onShw) {  // a shelf width: type the cut width, the partition beside it moves
          e.className += ' ed';
          e.innerHTML = '<input type="number" value="' + l.t + '" aria-label="Shelf width" title="Shelf cut width — type a new one, the partition beside it moves">';
          var si = e.querySelector('input'), ss = l.shw;
          ['pointerdown', 'mousedown', 'wheel', 'keydown', 'keyup'].forEach(function (ev) { si.addEventListener(ev, function (x) { x.stopPropagation(); if (ev === 'keydown' && x.key === 'Enter') si.blur(); }); });
          si.addEventListener('focus', function () { si.select(); });
          si.addEventListener('change', function () { var v = +si.value; if (v > 0 && Math.round(v) !== Math.round(+l.t)) spec.onShw(ss, v); else si.value = l.t; });
        } else if (l.gap && spec.onGap) {            // a shelf gap: type the clear height, the shelf above (or below) moves
          e.className += ' ed';
          e.innerHTML = '<input type="number" value="' + l.t + '" aria-label="Clear height" title="Clear height — type a new one, the shelf above moves">';
          var gi = e.querySelector('input'), gg = l.gap;
          if (gg.id) {                                // a space of the engine: lock, pick (Shift + click, long press on touch)
            var LK = gg.locked, lb = document.createElement('button'); lb.type = 'button'; lb.className = 'lkb';
            if (LK) e.className += ' lk';
            if (gg.picked) e.className += ' pk';
            if (spec.picking) {                       // Select is on: a tap on the box (or its circle) picks it
              e.className += ' pm'; gi.readOnly = true; gi.title = 'Tap to pick this space'; lb.setAttribute('aria-label', gg.picked ? 'Picked' : 'Pick this space'); lb.textContent = gg.picked ? '\u2713' : '';
              [gi, lb].forEach(function (q) { q.addEventListener('mousedown', function (x) { x.preventDefault(); }); q.addEventListener('click', function (x) { x.stopPropagation(); x.preventDefault(); spec.onPick(gg); }); });
            } else {
              gi.title = LK ? 'Locked. Type a new height, or tap the lock to free it.' : 'Clear height: type one and it stays locked.';
              lb.title = LK ? 'Locked. Click to unlock.' : 'Not locked. Click to lock this height.'; lb.setAttribute('aria-label', LK ? 'Unlock this height' : 'Lock this height');
              lb.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"' + (LK ? ' fill="currentColor"' : '') + '/><path d="' + (LK ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.5-2') + '"/></svg>';
              lb.addEventListener('click', function (x) { x.stopPropagation(); spec.onLock(gg, !LK); });
              gi.addEventListener('mousedown', function (x) { if (x.shiftKey) { x.preventDefault(); gi.blur(); spec.onPick(gg); } });      // shortcut
            }
            ['pointerdown', 'mousedown'].forEach(function (ev) { lb.addEventListener(ev, function (x) { x.stopPropagation(); }); });
            e.appendChild(lb);
            gi.addEventListener('contextmenu', function (x) { x.preventDefault(); });
          }
          ['pointerdown', 'mousedown', 'wheel', 'keydown', 'keyup'].forEach(function (ev) { gi.addEventListener(ev, function (x) { x.stopPropagation(); if (ev === 'keydown' && x.key === 'Enter') gi.blur(); }); });
          gi.addEventListener('focus', function () { gi.select(); });
          gi.addEventListener('change', function () { var v = +gi.value; if (v > 0 && Math.round(v) !== Math.round(+l.t)) spec.onGap(gg, v); else gi.value = l.t; });
        } else if (l.k === 'eqb') {                  // under a bay: make its unlocked spaces equal
          e.innerHTML = '<button type="button" title="Make the unlocked heights of this bay equal">= Equal</button>' + (spec.picking ? '' : '<button type="button" class="slb" title="Pick only some spaces, then make them equal">Select</button>');
          var eb = e.firstChild, ids9 = l.key, sb9 = e.querySelector('.slb');
          ['pointerdown', 'mousedown'].forEach(function (ev) { e.addEventListener(ev, function (x) { x.stopPropagation(); }); });
          if (sb9) sb9.addEventListener('click', function (x) { x.stopPropagation(); spec.onSelect(); });
          eb.addEventListener('click', function (x) { x.stopPropagation(); spec.onEqual(ids9); });
        } else if (l.key && spec.onEdit) {           // W / H / D: type a new size right on the 3D
          e.className += ' ed';
          e.innerHTML = '<b>' + (l.lab || l.key) + '</b><input type="number" value="' + l.t + '" aria-label="' + (l.lab || l.key) + '"' + (/^d[wj]/.test(l.key) ? ' title="Door width — type one, the others share the rest. 0 = equal doors."' : '') + '>';
          var inp = e.querySelector('input');
          ['pointerdown', 'mousedown', 'wheel', 'keydown', 'keyup'].forEach(function (ev) { inp.addEventListener(ev, function (x) { x.stopPropagation(); if (ev === 'keydown' && x.key === 'Enter') inp.blur(); }); });
          inp.addEventListener('focus', function () { inp.select(); });
          inp.addEventListener('change', function () { var v = +inp.value; if ((v > 0 || (v === 0 && /^d[wj]/.test(l.key))) && Math.round(v) !== Math.round(+l.t)) spec.onEdit(l.key, v); else inp.value = l.t; });
        } else e.textContent = l.t;
        host.appendChild(e);
        l.el = e;
      });
    }
    return labels;
  }

  /* Projects each label to screen space. Called once per animation frame by the
     core. The canvas may be inset inside its wrapper, so the canvas rect is
     offset against the parent rect rather than assumed to fill it. */
  function sync(labels, camera, canvas) {
    if (!labels || !labels.length || !canvas) return;
    var r = canvas.getBoundingClientRect();
    var pr = canvas.parentElement.getBoundingClientRect();
    var ox = r.left - pr.left, oy = r.top - pr.top;
    for (var i = 0; i < labels.length; i++) {
      var l = labels[i]; if (!l.el) continue;
      var v = l.v.clone().project(camera);
      if (v.z > 1) { l.el.style.display = 'none'; continue; }
      l.el.style.display = 'block';
      l.el.style.transform = 'translate(-50%,-50%) translate(' +
        ((v.x * 0.5 + 0.5) * r.width + ox).toFixed(1) + 'px,' +
        ((-v.y * 0.5 + 0.5) * r.height + oy).toFixed(1) + 'px)';
    }
  }

  /* Clear height between shelves in each bay — the same numbers the
     Elevations tab prints (asm-elevations.js frontDims). Pure geometry from
     res.parts; doors are ignored. Returns [{x, y, z, text}] in mm. */
  var DOOR_ROLES = { door: 1, border: 1, glass: 1 };
  function shelfGaps(res) {
    var bs = [];
    (res && res.parts || []).forEach(function (pt) {
      if (DOOR_ROLES[pt.role] || pt.role === 'knob' || pt.role === 'rod' || pt.pivot) return;
      var w = pt.w, h = pt.h, d = pt.d;
      if (pt.shape || !(w > 0 && h > 0 && d > 0)) return;
      bs.push({ x0: pt.x - w / 2, x1: pt.x + w / 2, y0: pt.y - h / 2, y1: pt.y + h / 2,
                z0: pt.z - d / 2, z1: pt.z + d / 2, mv: pt.move && pt.key != null && !pt.noV ? { move: pt.move, key: pt.key } : null });
    });
    if (!bs.length) return [];
    var y0 = Infinity, y1 = -Infinity;
    bs.forEach(function (b) { y0 = Math.min(y0, b.y0); y1 = Math.max(y1, b.y1); });
    var H = y1 - y0;
    var verts = bs.filter(function (b) {
      return (b.x1 - b.x0) <= 40 && (b.y1 - b.y0) >= 0.45 * H && (b.z1 - b.z0) >= 100;
    }).sort(function (a, b) { return a.x0 - b.x0; });
    var cols = [];
    verts.forEach(function (v) {
      var l = cols[cols.length - 1];
      if (l && v.x0 <= l.x1 + 1) l.x1 = Math.max(l.x1, v.x1); else cols.push({ x0: v.x0, x1: v.x1 });
    });
    var horiz = bs.filter(function (b) {
      return (b.y1 - b.y0) <= 40 && (b.x1 - b.x0) >= 80 && (b.z1 - b.z0) >= 100;
    });
    var out = [];
    for (var i = 0; i + 1 < cols.length; i++) {
      var a = cols[i].x1, b = cols[i + 1].x0;
      if (b - a <= 60) continue;
      var cx = (a + b) / 2, lx = a + (b - a) * 0.3;
      var hs = horiz.filter(function (h) { return h.x0 <= cx && h.x1 >= cx; })
        .sort(function (p, q) { return p.y0 - q.y0; });
      for (var j = 0; j + 1 < hs.length; j++) {
        var g0 = hs[j].y1, g1 = hs[j + 1].y0;
        if (g1 - g0 < 90) continue;
        out.push({ x: lx, y: (g0 + g1) / 2, y0: g0, y1: g1, z: Math.max(hs[j].z1, hs[j + 1].z1) - 20,
                   text: String(Math.round(g1 - g0)), gap: g1 - g0, up: hs[j + 1].mv, dn: hs[j].mv });
      }
    }
    return out;
  }

  return { build: build, sync: sync, clear: clear, shelfGaps: shelfGaps };
})();
