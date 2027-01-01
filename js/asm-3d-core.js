/* asm-3d-core.js — the engine kernel for the live 3D view in Size Builder.
   Exposes window.ASM3D.

   What it owns
     · the registry  — a rule file calls ASM3D.register(code, def) whenever it
       happens to load, so load order stops mattering
     · lazy loading  — Three.js and one rule-engine file per category are fetched
       only when a 3D-capable item is actually opened
     · one renderer  — a single WebGL context and canvas, reused for every item,
       because browsers cap the number of live contexts
     · input mapping — SBS input keys → the values a rule engine asked for
     · parts → meshes, hover, pointer-capture drag, annotations, the render loop

   What it does NOT own
     · appearance  → asm-3d-room.js
     · annotations → asm-3d-notations.js
     · any rule    → js/rule-engines/<category>.js

   Public API
     ASM3D.available(ruleCode)       is there an engine for this rule code
     ASM3D.open(el, ctx)             mount the viewer into el; ctx = {ruleCode, inputs, item}
     ASM3D.update(inputs)            new SBS values for the item already open
     ASM3D.close()                   unmount, keep the renderer alive
     ASM3D.resize()                  call after the container changes size
     ASM3D.register(code, def)       called by rule files
*/
window.ASM3D = (function () {
  'use strict';

  var THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  var ORBIT_URL = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js';

  var REG = {};              // ruleCode → rule definition
  var loading = {};          // url → promise, so nothing is fetched twice
  var cssDone = false;
  var THREE = null;

  /* ── viewer singletons ───────────────────────────────────────────── */
  var gridBtn = null, gridEl = null, gridOpen = false;
  var root = null, wrap = null, host = null, canvas = null, labHost = null,
      notesEl = null, noteBtn = null, hudEl = null, barEl = null, infoEl = null, frontEl = null;
  // Right-click menu, and the badge naming what is selected. There is no hover
  // widget: hovering used to arm a part and disable the orbit, which made the
  // view feel sticky and fought the drag. Interaction is now explicit — click
  // to select, right-click for the move options, drag for height.
  var cardClosedKey = null;    // the selection card the user hid with ×
  var menuEl = null, badgeEl = null, mvEl = null, lastXY = null, bar2El = null, sizeEl = null, moreEl = null, viewBtn = null;
  var renderer = null, scene = null, camera = null, controls = null,
      group = null, roomG = null, annG = null, selG = null;
  var labels = [], movables = [], zoneHits = [], tagHost = null, tagEls = [];
  var hist = [], histBusy = false;          // undo (engines with snapshot/restore)
  var looping = false, _wired = false;

  /* ── current item ────────────────────────────────────────────────── */
  var cur = null;            // {code, def, state, inputs, res, ui}
  var view = { room: true, real: false, dim: true, mat: false, doors: true, zones: false, gaps: false, shw: false, drill: false };
  try { view.gaps = localStorage.getItem('asm3d_gaps') === '1'; view.shw = localStorage.getItem('asm3d_shw') === '1'; } catch (e) {}

  /* ── loaders ─────────────────────────────────────────────────────── */

  function injectCss() {
    if (cssDone || !window.ASM3D_CSS) return;
    var s = document.createElement('style');
    s.id = 'asm3d-style';
    s.textContent = window.ASM3D_CSS;
    document.head.appendChild(s);
    cssDone = true;
  }

  function script(url) {
    if (loading[url]) return loading[url];
    loading[url] = new Promise(function (ok, fail) {
      var s = document.createElement('script');
      s.src = url; s.async = false;
      s.onload = function () { ok(); };
      s.onerror = function () { delete loading[url]; fail(new Error('load failed: ' + url)); };
      document.head.appendChild(s);
    });
    return loading[url];
  }

  function loadThree() {
    if (THREE) return Promise.resolve(THREE);
    return script(THREE_URL).then(function () {
      return script(ORBIT_URL);
    }).then(function () {
      THREE = window.THREE;
      if (!THREE || !THREE.OrbitControls) throw new Error('Three.js did not initialise');
      return THREE;
    });
  }

  // Pulls in the one category file that owns this rule code, cache-busted by the
  // manifest version so a rule fix reaches browsers the moment it is deployed.
  function loadRule(code) {
    if (REG[code]) return Promise.resolve(REG[code]);
    var M = window.ASM3D_RULES;
    if (!M || !M.files || !M.files[code])
      return Promise.reject(new Error('no rule engine registered for "' + code + '"'));
    // A code may name ONE file or a LIST: shared carcass code first, the engine
    // itself last. They load in order, because the engine reads what the
    // shared files put on the window.
    var list = M.files[code];
    if (typeof list === 'string') list = [list];
    var base = M.base || 'js/rule-engines/', v = '?v=' + (M.version || '1');
    return list.reduce(function (chain, f) {
      return chain.then(function () { return script(base + f + v); });
    }, Promise.resolve()).then(function () {
      if (!REG[code]) throw new Error('"' + list[list.length - 1] + '" did not register "' + code + '"');
      return REG[code];
    });
  }

  /* ── input mapping ───────────────────────────────────────────────── */

  // Master Sheet labels become input keys by lowercasing and collapsing every
  // run of non-alphanumerics to '_' — the same rule the parser uses.
  function norm(k) { return String(k).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); }

  function resolve(spec, inputs) {
    var src = {}, p = {};
    Object.keys(inputs || {}).forEach(function (k) { src[norm(k)] = inputs[k]; });
    Object.keys(spec || {}).forEach(function (name) {
      var d = spec[name], raw;
      for (var i = 0; i < d.from.length; i++) {
        var k = norm(d.from[i]);
        if (src[k] !== undefined && src[k] !== null && src[k] !== '') { raw = src[k]; break; }
      }
      if (d.type === 'str') { p[name] = (raw === undefined) ? d.def : String(raw); return; }
      var v = parseFloat(raw);
      if (!isFinite(v)) v = d.def;
      if (d.round) v = Math.round(v);
      if (d.min != null) v = Math.max(d.min, v);
      if (d.max != null) v = Math.min(d.max, v);
      p[name] = v;
    });
    return p;
  }

  /* ── the viewer shell ────────────────────────────────────────────── */

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function buildShell(mount) {
    if (wrap && wrap.parentElement === mount) return;
    injectCss();
    // root stacks the viewer and the toolbar; the toolbar is NOT inside the
    // 3D view any more. Floating over the model it covered the thing it was
    // there to control, and on a phone it covered most of it.
    root = el('div', 'asm3d-root');
    wrap = el('div', 'asm3d-wrap');
    host = el('div', 'asm3d-host');
    // The renderer is bound to ONE canvas for the life of the page. Making a
    // fresh one here on a remount left the renderer drawing into the old,
    // detached canvas — the view came back blank after Image → 3D → Image → 3D.
    if (!canvas) canvas = document.createElement('canvas');
    host.appendChild(canvas);
    labHost = el('div', 'asm3d-labels');
    hudEl = el('div', 'asm3d-hud');
    notesEl = el('div', 'asm3d-notes');
    barEl = el('div', 'asm3d-bar');
    menuEl = el('div', 'asm3d-menu');
    mvEl = el('div', 'asm3d-mvbox');
    mvEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    mvEl.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Escape') hideMove();
      if (e.key === 'Enter' && e.target.dataset.dir) moveBy(+e.target.dataset.dir, e.target);
    });
    badgeEl = el('div', 'asm3d-sel');
    badgeEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    if (!document.getElementById('asm3d-card-css')) {
      var cs = document.createElement('style'); cs.id = 'asm3d-card-css';
      cs.textContent = '.asm3d-sel.asm3d-card{pointer-events:auto;position:relative}' +
        '@media (max-width:700px),(pointer:coarse){.asm3d-card{max-width:calc(100vw - 24px);max-height:55vh;overflow:auto;-webkit-overflow-scrolling:touch}' +
        '.asm3d-card .asm3d-crw button{min-height:34px;font-size:13px}.asm3d-card input{height:34px;font-size:14px}' +
        '.asm3d-card .asm3d-crw .asm3d-step button{min-height:0;height:16px;width:30px;font-size:10px}}' +
        '.asm3d-card .asm3d-cx{position:absolute;top:4px;right:6px;background:none;border:0;color:#8B8E94;font-size:15px;cursor:pointer;line-height:1}' +
        '.asm3d-card .asm3d-wh{color:#C9D3DD;font-size:11px}' +
        '.asm3d-card .asm3d-crw{display:flex;align-items:center;gap:6px;margin-top:6px;flex-wrap:wrap}' +
        '.asm3d-card table.asm3d-ftbl{border-collapse:collapse;margin-top:8px;width:100%;table-layout:fixed}' +
        '.asm3d-card .asm3d-ftbl th,.asm3d-card .asm3d-ftbl td{border:1px solid #3A3D42;padding:3px 4px;font-size:11.5px;text-align:center}' +
        '.asm3d-card .asm3d-ftbl th{color:#8A93A0;font-weight:600;background:#1E2125}' +
        '.asm3d-card .asm3d-ftbl td.lb{text-align:left;color:#AEB7C1;width:34%}' +
        '.asm3d-card .asm3d-ftbl input{width:100%;box-sizing:border-box;height:26px;text-align:right;padding:0 5px}' +
        '.asm3d-card .asm3d-ftbl button{height:26px;width:100%;padding:0 4px;background:#2A2D31;border:1px solid #3A3D42;border-radius:5px;color:#E8E8E8;cursor:pointer;font-size:11px;white-space:nowrap}' +
        '.asm3d-card .asm3d-ftbl button.on{border-color:#4DA3FF;color:#4DA3FF;font-weight:700}' +
        '.asm3d-card .asm3d-ftbl .ch{display:flex;gap:4px}.asm3d-card .asm3d-ftbl .ch button{flex:1;width:auto;min-width:0}' +
        '.asm3d-card .asm3d-crw:has(.asm3d-step){flex-wrap:nowrap}' +
        '.asm3d-card .asm3d-crw span.asm3d-step{display:inline-flex;flex-direction:column;gap:2px;width:auto;flex:none}' +
        '.asm3d-card .asm3d-crw .asm3d-step button{height:13px;width:22px;padding:0;font-size:8px;line-height:11px}' +
        '.asm3d-card .asm3d-crw span{display:inline;width:86px;margin:0;color:#AEB7C1;font-size:11px}' +
        '.asm3d-card input{width:64px;height:26px;background:#222529;color:#fff;border:1px solid #3A3D42;border-radius:5px;padding:0 6px;font:inherit}' +
        '.asm3d-card .asm3d-crw button{height:26px;padding:0 9px;background:#2A2D31;border:1px solid #3A3D42;border-radius:5px;color:#E8E8E8;cursor:pointer;font-size:11.5px}' +
        '.asm3d-card .asm3d-crw button.on{border-color:#4DA3FF;color:#4DA3FF;font-weight:700}.asm3d-card .asm3d-crw button.rm{color:#ff8b8b}' +
        '.asm3d-card .asm3d-cms{font-size:11px;color:#7BE08A;margin-top:4px}.asm3d-card .asm3d-cms.bad{color:#ff8b8b}';
      document.head.appendChild(cs);
    }
    // The notes are behind a button. Printed in full they covered the model,
    // and the ones that matter are the ones you go and read.
    noteBtn = el('button', 'asm3d-notebtn', '');
    noteBtn.style.display = 'none';
    noteBtn.onclick = function (e) {
      e.stopPropagation();
      var on = notesEl.classList.toggle('open');
      noteBtn.classList.toggle('on', on);
    };

    // The figures and the selection go UNDER the view, not over it. Floating
    // at the corners they sat on top of the model, and on a phone the
    // selection card covered the part it was describing.
    infoEl = el('div', 'asm3d-info');
    infoEl.appendChild(hudEl); infoEl.appendChild(badgeEl);

    tagHost = el('div', 'asm3d-tags');
    // Standard Tall Unit: the "Front layout" button and its editor (doors across and down, sizes, merges)
    gridBtn = el('button', 'asm3d-gridbtn', 'Front layout');
    gridBtn.style.cssText = 'display:none;position:absolute;left:12px;top:60px;z-index:30;height:32px;padding:0 12px;border-radius:7px;border:1px solid #4DA3FF;background:#1b1e22;color:#4DA3FF;font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer';
    gridBtn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    gridBtn.onclick = function (e) { e.stopPropagation(); gridOpen = true; drawGrid(); };
    gridEl = el('div', 'asm3d-grid');
    gridEl.style.cssText = 'display:none;position:absolute;inset:0;z-index:20;background:#16191c;color:#e8eaed;overflow:auto;padding:10px 12px;font:13px Inter,system-ui,sans-serif';
    ['pointerdown', 'wheel', 'keydown', 'mousedown'].forEach(function (ev) { gridEl.addEventListener(ev, function (x) { x.stopPropagation(); }); });
    wrap.appendChild(gridBtn); wrap.appendChild(gridEl);
    wrap.appendChild(host); wrap.appendChild(labHost); wrap.appendChild(tagHost);
    wrap.appendChild(noteBtn); wrap.appendChild(notesEl);
    wrap.appendChild(menuEl); wrap.appendChild(mvEl);
    frontEl = el('div', 'asm3d-front'); frontEl.style.display = 'none'; wrap.appendChild(frontEl);
    // New layout (html.ui3d): a second bar for undo / reset / full screen and a size box for full screen.
    // In the old layout CSS hides both.
    bar2El = el('div', 'asm3d-bar2');
    sizeEl = el('div', 'asm3d-size');
    root.appendChild(wrap); root.appendChild(infoEl); root.appendChild(barEl); root.appendChild(bar2El); root.appendChild(sizeEl);
    mount.innerHTML = '';
    mount.appendChild(root);

    initThree();
    // The canvas is reused across mounts, so its listeners must be attached
    // exactly once — otherwise every reopen stacks another copy of them.
    if (!_wired) { wireInput(); _wired = true; }
  }

  function initThree() {
    if (renderer) { host.appendChild(canvas); return; }
    /* preserveDrawingBuffer so the canvas can be read back as an image after
       the frame has been presented — without it toDataURL comes back blank on
       most drivers, and the PDF needs a picture of the view the user framed. */
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true,
                                         preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;              // no shadows, deliberate
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111318);
    camera = new THREE.PerspectiveCamera(40, 2, 10, 60000);
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    // remember the view per item: a re-render of the page re-opens the 3D at the same angle
    controls.addEventListener('change', function () {
      if (cur && cur.instanceId) lastCam = { id: cur.instanceId, p: camera.position.toArray(), t: controls.target.toArray() };
    });
    controls.enableDamping = false;                  // no drift after the hand stops
    controls.maxPolarAngle = Math.PI * 0.495;        // never orbit under the floor
    group = new THREE.Group(); scene.add(group);
    selG = new THREE.Group(); scene.add(selG);
    roomG = new THREE.Group(); scene.add(roomG);
    annG = new THREE.Group(); scene.add(annG);
    window.ASM3DRoom.lights(THREE, scene);
    if (!looping) { looping = true; loop(); }
  }

  function loop() {
    requestAnimationFrame(loop);
    if (!renderer || !wrap || !wrap.isConnected) return;
    controls.update();
    window.ASM3DNotes.sync(labels, camera, canvas);
    renderer.render(scene, camera);
    syncTags();
  }
  /* Tags an engine asks for (a wardrobe's BAY 1 ◀ ▶): HTML over the canvas, kept on their point. */
  function syncTags() {
    if (!tagEls.length || !canvas) return;
    var w = canvas.clientWidth, h = canvas.clientHeight, v = new THREE.Vector3();
    tagEls.forEach(function (t) {
      v.set(t.p.x, t.p.y, t.p.z).project(camera);
      t.el.style.left = ((v.x + 1) / 2 * w) + 'px'; t.el.style.top = ((1 - v.y) / 2 * h) + 'px';
      t.el.style.display = (v.z > 1) ? 'none' : '';
    });
  }
  function buildTags(res) {
    if (!tagHost) return;
    tagHost.innerHTML = ''; tagEls = [];
    (res.tags || []).forEach(function (t) {
      var d = el('div', 'asm3d-tag');
      (t.acts || []).forEach(function (a) {
        if (a.text) { d.appendChild(el('span', null, a.text)); return; }
        var b = el('button', null, a.label); if (a.title) b.title = a.title;
        b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        b.onclick = function (e) {
          e.stopPropagation();
          if (!cur.def.action) return;
          change(function () { return cur.def.action(cur.state, a.id, cur.p); });
        };
        d.appendChild(b);
      });
      tagHost.appendChild(d); tagEls.push({ el: d, p: { x: t.x, y: t.y, z: t.z } });
    });
    syncTags();
  }
  /* Front layout editor (Standard Tall Unit). Draws the front from res.grid; every change goes through the
     engine (setGrid) like any other 3D change, so it is undone, saved and written back the same way. */
  function setG(fn) {
    var g = cur && cur.res && cur.res.grid; if (!g) return;
    var G = { nc: g.nc, nr: g.nr, w: g.w.slice(), h: g.h.slice(), vm: JSON.parse(JSON.stringify(g.vm)), hm: JSON.parse(JSON.stringify(g.hm)) };
    if (g.fronts || g.typed) { G.rt = (g.rt || []).slice(); G.bw = (g.bw || []).slice(); G.ct = JSON.parse(JSON.stringify(g.ct || {})); if (g.fpb) G.fpb = g.fpb; }
    G.ch = JSON.parse(JSON.stringify(g.ch || {}));
    fn(G);
    change(function () { return cur.def.setGrid(cur.state, G); });
    if (cur.res.grid && cur.res.grid.warns.some(function (w) { return /rectangle/.test(w); })) { change(function () { return cur.def.setGrid(cur.state, { nc: g.nc, nr: g.nr, w: g.w, h: g.h, vm: g.vm, hm: g.hm }); }); }
    drawGrid();
  }
  /* Heights typed in a front's own box. The mark travels in G.ch beside the height ('col:row0:t' = 1), so it is saved,
     undone and cleared with it; the engine reads only 'col:row0'. */
  function typedH(g, c, r0) { return +((g.ch || {})[c + ':' + r0 + ':t']) > 0; }
  function drawGrid() {
    var g = cur && cur.res && cur.res.grid; if (!gridEl || !g || !gridOpen) { if (gridEl) gridEl.style.display = 'none'; return; }
    gridEl.style.display = 'block';
    var W = g.W, H = g.H, SK = g.SK, fw = Math.max(240, wrap.clientWidth - 190), fh = Math.max(260, wrap.clientHeight - 170);
    var k = Math.min(fw / W, fh / (H + 40), 0.5), X = function (v) { return 40 + v * k; }, Y = function (v) { return 70 + (H - v) * k; };
    var FR = !!g.fronts, TY = FR || !!g.typed, svg = '<svg width="' + (X(W) + (TY ? 200 : 110)) + '" height="' + (Y(0) + (FR ? 90 : TY ? 52 : 16)) + '" style="display:block">';
    svg += '<rect x="' + X(0) + '" y="' + Y(H) + '" width="' + W * k + '" height="' + H * k + '" fill="none" stroke="#9aa3ad"/>';
    if (SK) svg += '<rect x="' + X(0) + '" y="' + Y(SK) + '" width="' + W * k + '" height="' + SK * k + '" fill="#353b41"/>';
    g.regions.forEach(function (rg) {
      var rc = rg.t === 'drawer' ? ['#f5b301', '#f5b301', ''] : rg.t === 'open' ? ['none', '#9aa3ad', ' stroke-dasharray="5 4"'] : ['#7cc4ff', '#2f7cf6', ''];
      svg += '<rect x="' + X(rg.x) + '" y="' + Y(rg.y + rg.h) + '" width="' + rg.w * k + '" height="' + rg.h * k + '" fill="' + rc[0] + '" fill-opacity=".2" stroke="' + rc[1] + '"' + rc[2] + '/>';
      var big = TY && rg.c0 === rg.c1 && rg.h * k >= 90, ly = big ? Y(rg.y + rg.h) + 16 : Y(rg.y + rg.h / 2) - 10;
      if (TY && rg.w * k > 50) svg += '<text x="' + X(rg.x + rg.w / 2) + '" y="' + ly + '" text-anchor="middle" font-size="11" fill="' + rc[1] + '">' + (rg.t === 'door' ? 'DOOR ' + rg.no : rg.t === 'drawer' ? 'Drawer' : 'Open') + '</text>';
      if (rg.w * k > 70) svg += '<text x="' + X(rg.x + rg.w / 2) + '" y="' + (big ? ly + 14 : Y(rg.y + rg.h / 2) + 4) + '" text-anchor="middle" font-size="11" fill="#e8eaed">' + Math.round(rg.w) + ' × ' + Math.round(rg.h) + '</text>';
    });
    var r, c;
    for (r = 0; r < g.nr; r++) for (c = 0; c + 1 < g.nc; c++) {
      var xm = X(g.xs[c + 1] - 1.5), y1 = Y(g.ys[r] + g.hs[r]), y2 = Y(g.ys[r]);
      // a partition (white): click it to join the fronts across it — top or bottom row(s); the partition stays below (above) them
      if (g.bayOf[c] !== g.bayOf[c + 1] || (g.auto || []).some(function (a) { return a.c === c && r >= a.r0 && r <= a.r1; })) { svg += '<line x1="' + xm + '" y1="' + y1 + '" x2="' + xm + '" y2="' + y2 + '" stroke="#fff" stroke-width="3"/>' +
        '<line data-k="hm:' + r + ':' + c + '" x1="' + xm + '" y1="' + (y1 + 3) + '" x2="' + xm + '" y2="' + (y2 - 3) + '" stroke="transparent" stroke-width="18" style="cursor:pointer"><title>Partition: click to join these two fronts across it (top or bottom row)</title></line>'; continue; }
      var m = g.hm[r + ':' + c];
      svg += '<line x1="' + xm + '" y1="' + (y1 + 3) + '" x2="' + xm + '" y2="' + (y2 - 3) + '" stroke="' + (m ? '#e8251a' : '#2f7cf6') + '" stroke-width="3" stroke-dasharray="' + (m ? '4 4' : '') + '"/>' +
        '<line data-k="hm:' + r + ':' + c + '" x1="' + xm + '" y1="' + (y1 + 3) + '" x2="' + xm + '" y2="' + (y2 - 3) + '" stroke="transparent" stroke-width="18" style="cursor:pointer"/>';
    }
    // a column with its own front heights: one line between each two of its fronts (click it to join them)
    var ownCol = []; for (c = 0; c < g.nc; c++) ownCol.push(Object.keys(g.ch || {}).some(function (kk) { return +kk.split(':')[0] === c && +g.ch[kk] > 0; }) &&
      !g.regions.some(function (q) { return q.c0 <= c && q.c1 >= c && q.c0 !== q.c1; }));
    for (c = 0; c < g.nc; c++) if (ownCol[c]) {
      var crs = g.regions.filter(function (q) { return q.c0 === c; }).sort(function (a, b) { return a.r0 - b.r0; });
      for (var qi = 0; qi + 1 < crs.length; qi++) {
        var yq = Y(crs[qi].y - 1.5), xa = X(g.xs[c]) + 3, xb = X(g.xs[c] + g.ws[c]) - 3;
        svg += '<line x1="' + xa + '" y1="' + yq + '" x2="' + xb + '" y2="' + yq + '" stroke="#2f7cf6" stroke-width="3"/>' +
          '<line data-jn="' + c + ':' + crs[qi].r0 + ':' + crs[qi + 1].r0 + '" x1="' + xa + '" y1="' + yq + '" x2="' + xb + '" y2="' + yq + '" stroke="transparent" stroke-width="18" style="cursor:pointer"><title>Join these two fronts</title></line>';
      }
    }
    for (r = 0; r + 1 < g.nr; r++) for (c = 0; c < g.nc; c++) {
      if (ownCol[c]) continue;
      var ym = Y(g.ys[r] - 1.5), x1 = X(g.xs[c]), x2 = X(g.xs[c] + g.ws[c]), m2 = g.vm[c + ':' + r];
      svg += '<line x1="' + (x1 + 3) + '" y1="' + ym + '" x2="' + (x2 - 3) + '" y2="' + ym + '" stroke="' + (m2 ? '#e8251a' : '#2f7cf6') + '" stroke-width="3" stroke-dasharray="' + (m2 ? '4 4' : '') + '"/>' +
        '<line data-k="vm:' + c + ':' + r + '" x1="' + (x1 + 3) + '" y1="' + ym + '" x2="' + (x2 - 3) + '" y2="' + ym + '" stroke="transparent" stroke-width="18" style="cursor:pointer"/>';
    }
    svg += '</svg>';
    var box = 'position:absolute;width:62px;padding:3px;border:1.5px solid #f5b301;border-radius:6px;background:#1b1e22;color:#fff;font:700 12px ui-monospace,monospace;text-align:center';
    var ins = '';
    g.ws.forEach(function (w, i) { ins += '<input data-w="' + i + '" type="number" value="' + (g.w[i] > 0 ? g.w[i] : '') + '" placeholder="' + Math.round(w) + '" title="Door width w' + (i + 1) + ' — empty shares what is left" style="' + box + ';left:' + (X(g.xs[i] + w / 2) - 31) + 'px;top:' + (Y(H) - 34) + 'px">'; });
    g.hs.forEach(function (h, i) { ins += '<input data-h="' + i + '" type="number" value="' + (g.h[i] > 0 ? g.h[i] : '') + '" placeholder="' + Math.round(h) + '" title="Row height h' + (i + 1) + ' — empty shares what is left" style="' + box + ';left:' + (X(W) + 12) + 'px;top:' + (Y(g.ys[i] + h / 2) - 12) + 'px">'; });
    if (TY) {
      // each row: doors, drawers or open; under the front (service table): the bay widths (empty = equal bays)
      g.hs.forEach(function (h, i) { var t = (g.rt || [])[i] || 'door'; ins += '<select data-rt="' + i + '" title="What this row is" style="position:absolute;left:' + (X(W) + 82) + 'px;top:' + (Y(g.ys[i] + h / 2) - 13) + 'px;width:96px;max-width:96px;min-width:0;height:28px;margin:0;padding:0 6px;font-size:12px;box-sizing:border-box;border:1.5px solid #f5b301;border-radius:6px;background:#1b1e22;color:#fff">' + [['door', 'Doors'], ['drawer', 'Drawers'], ['open', 'Open']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === t ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; });
      // each front: as its row, or its own Doors / Drawer / Open
      g.regions.forEach(function (rg) {
        if (rg.w * k < 70 || rg.h * k < 44) return;
        var ck = rg.r0 + ':' + rg.c0, cv = (g.ct || {})[ck] || '';
        ins += '<select data-ct="' + ck + '" title="This front only" style="position:absolute;left:' + (X(rg.x + rg.w / 2) - 42) + 'px;top:' + (Y(rg.y + rg.h / 2) + 12) + 'px;width:84px;max-width:84px;min-width:0;height:22px;margin:0;padding:0 4px;font-size:11px;box-sizing:border-box;border:1px solid #5b6570;border-radius:5px;background:#1b1e22;color:#cfd6dd">' +
          [['', 'As row'], ['door', 'Door'], ['drawer', 'Drawer'], ['open', 'Open']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === cv ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
      });
      if (FR) g.bays.forEach(function (cs, b) { var x0 = g.xs[cs[0]] - 1.5, bwid = cs.reduce(function (a, c2) { return a + g.ws[c2] + 3; }, 0); ins += '<input data-bw="' + b + '" type="number" value="' + ((g.bw || [])[b] > 0 ? g.bw[b] : '') + '" placeholder="' + Math.round(bwid) + '" title="Bay ' + (b + 1) + ' width — empty shares what is left" style="' + box + ';left:' + (X(x0 + bwid / 2) - 31) + 'px;top:' + (Y(0) + 12) + 'px">'; });
    }
    if (TY) {                                // in each front (one column wide): its own height, this column only
      g.regions.forEach(function (rg) {
        if (rg.c0 !== rg.c1 || rg.h * k < 40 || rg.w * k < 60) return;
        ins += '<input data-chk="' + rg.c0 + ':' + rg.r0 + '" type="number" value="' + (typedH(g, rg.c0, rg.r0) ? Math.round(rg.h * 10) / 10 : '') + '" placeholder="' + Math.round(rg.h) + '" title="Height of this front, this column only. A typed height stays fixed; the others share what is left. Clear it to make it automatic." style="' + box + ';width:54px;height:22px;padding:1px;font-size:11.5px;left:' + (rg.h * k >= 90 ? X(rg.x + rg.w / 2) - 27 : X(rg.x + rg.w) - 60) + 'px;top:' + (rg.h * k >= 90 ? Y(rg.y + rg.h / 2) - 16 : Y(rg.y + rg.h) + 4) + 'px' + (typedH(g, rg.c0, rg.r0) ? ';border-color:#7BE08A' : '') + '">';
      });
    }
    if (TY) {                                // under each front column: how many fronts are stacked in it (equal heights)
      var rqTop = Y(0) + (FR ? 50 : 12), rqMax = FR ? 4 : 8;
      for (c = 0; c < g.nc; c++) {
        var nq = g.regions.filter(function (q) { return q.c0 <= c && q.c1 >= c; }).length;
        ins += '<input data-rq="' + c + '" type="number" min="1" max="' + rqMax + '" value="' + nq + '" title="Fronts stacked in this column — their heights split equally" style="' + box + ';left:' + (X(g.xs[c] + g.ws[c] / 2) - 31) + 'px;top:' + rqTop + 'px">';
      }
      ins += '<div style="position:absolute;left:' + (X(W) + 12) + 'px;top:' + (rqTop + 4) + 'px;font-size:12px;font-weight:700;color:#e8eaed;letter-spacing:.3px">ROW QTY</div>';
      if (FR) ins += '<div style="position:absolute;left:' + (X(W) + 12) + 'px;top:' + (Y(0) + 16) + 'px;font-size:12px;font-weight:700;color:#e8eaed;letter-spacing:.3px">BAY WIDTH</div>';
    }
    var bt = 'height:30px;padding:0 10px;border:1px solid #3A3D42;border-radius:6px;background:#2A2D31;color:#e8eaed;cursor:pointer';
    gridEl.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><b style="font-size:14px">Front layout</b>' +
      '<label>' + (FR ? 'Fronts across' : 'Doors Column') + ' <input id="g3nc" type="number" min="1" max="8" value="' + g.nc + '" style="width:52px;' + box.replace('position:absolute;', '') + '"></label>' +
      '<label>' + (TY ? 'Rows' : 'Doors down') + ' <input id="g3nr" type="number" min="1" max="' + (FR ? 4 : 8) + '" value="' + g.nr + '" style="width:52px;' + box.replace('position:absolute;', '') + '"></label>' +
      (FR ? '<label>Fronts per bay <select id="g3fpb" style="height:28px;width:118px;max-width:118px;min-width:0;margin:0;padding:0 6px;font-size:12px;border:1.5px solid #f5b301;border-radius:6px;background:#1b1e22;color:#fff">' + [['0', 'Auto (' + g.fpbNow + ')'], ['1', '1'], ['2', '2']].map(function (o) { return '<option value="' + o[0] + '"' + (+o[0] === (g.fpb || 0) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' : '') +
      '<button id="g3eq" style="' + bt + '">Equal sizes</button><button id="g3um" style="' + bt + '">Unmerge all</button><span style="flex:1"></span><button id="g3ok" style="' + bt + ';background:#2f7cf6;border-color:#2f7cf6;color:#fff">Show 3D →</button></div>' +
      '<div style="font-size:12px;color:#9aa3ad;margin:6px 0 4px">Empty boxes share what is left · type a width or height to fix it · click a blue line to merge two doors (red dashed = merged, click again to split) · white lines are partitions between bays' + (FR ? ' · every 2 fronts make a bay · pick Doors / Drawers / Open for each row · bay widths under the front' : TY ? ' · pick Doors / Drawers / Open for each row, or for one front' : '') + (TY ? ' · the box inside a front sets its height in that column only (green = typed, stays fixed · clear it to make it automatic)' : '') + '</div>' +
      '<div style="position:relative">' + svg + ins + '</div>' +
      '<div style="color:#ff8b8b;font-size:12.5px;margin-top:6px">' + g.warns.join('<br>') + '</div>';
    function nInt(v) { return Math.max(1, Math.min(8, Math.round(+v || 1))); }
    gridEl.querySelector('#g3nr').onchange = function (e) { var v = nInt(e.target.value); if (FR) v = Math.min(4, v); setG(function (G) { G.nr = v; G.h = []; G.vm = {}; G.hm = {}; G.ch = {}; if (G.rt) { G.rt = G.rt.slice(0, v); while (G.rt.length < v) G.rt.push('door'); } }); };
    gridEl.querySelector('#g3nc').onchange = function (e) { var v = nInt(e.target.value); setG(function (G) { G.nc = v; G.w = []; G.hm = {}; G.vm = {}; G.ch = {}; if (G.bw) G.bw = []; }); };
    gridEl.querySelector('#g3eq').onclick = function () { setG(function (G) { G.w = []; G.h = []; G.ch = {}; if (G.bw) G.bw = []; }); };
    var fpbEl = gridEl.querySelector('#g3fpb'); if (fpbEl) fpbEl.onchange = function () { var v = +fpbEl.value; setG(function (G) { if (v) G.fpb = v; else delete G.fpb; G.bw = []; G.hm = {}; }); };
    Array.prototype.forEach.call(gridEl.querySelectorAll('select[data-ct]'), function (sl) { sl.onchange = function () { var k2 = sl.dataset.ct; setG(function (G) { G.ct = G.ct || {}; if (sl.value) G.ct[k2] = sl.value; else delete G.ct[k2]; if (!Object.keys(G.ch || {}).length) G.vm = {}; }); }; });
    Array.prototype.forEach.call(gridEl.querySelectorAll('select[data-rt]'), function (sl) { sl.onchange = function () { var i = +sl.dataset.rt; setG(function (G) { G.rt = G.rt || []; G.rt[i] = sl.value; if (!Object.keys(G.ch || {}).length) G.vm = {}; }); }; });
    Array.prototype.forEach.call(gridEl.querySelectorAll('input[data-bw]'), function (inp) {
      inp.onkeydown = function (e) { if (e.key === 'Enter') inp.blur(); };
      inp.onchange = function () { var v = +inp.value, b = +inp.dataset.bw; setG(function (G) { G.bw = G.bw || []; G.bw[b] = v > 0 ? v : null; }); };
    });
    Array.prototype.forEach.call(gridEl.querySelectorAll('input[data-rq]'), function (inp) {
      inp.onkeydown = function (e) { if (e.key === 'Enter') inp.blur(); };
      inp.onchange = function () {
        var i = +inp.dataset.rq, kq = Math.max(1, Math.min(FR ? 4 : 8, Math.round(+inp.value || 1)));
        setG(function (G) {
          var nr0 = G.nr, cc, rr;
          function colRegs(x) { return g.regions.filter(function (q) { return q.c0 <= x && q.c1 >= x; }).sort(function (a, b) { return a.r0 - b.r0; }); }
          if (kq > nr0) {                    // more rows: every other column keeps its fronts (the new rows join its bottom one)
            for (cc = 0; cc < G.nc; cc++) if (cc !== i) {
              var cr = colRegs(cc); if (cr.some(function (q) { return q.c0 !== q.c1; })) continue;
              cr.forEach(function (q, qi) { if (qi < cr.length - 1) G.ch[cc + ':' + q.r0] = Math.round(q.h * 10) / 10; else delete G.ch[cc + ':' + q.r0]; });
              for (rr = nr0 - 1; rr < kq - 1; rr++) G.vm[cc + ':' + rr] = true;
            }
            G.rt = G.rt || []; while (G.rt.length < kq) G.rt.push(G.rt[G.rt.length - 1] || 'door');
            G.nr = kq; G.h = [];
          }
          var nrN = G.nr, base = Math.floor(nrN / kq), extraR = nrN % kq, r0q = 0, FHq = g.FT0 - g.FB0, eachH = Math.round((FHq - 3 * (kq - 1)) / kq * 10) / 10;
          Object.keys(G.vm).forEach(function (kk) { if (+kk.split(':')[0] === i) delete G.vm[kk]; });
          Object.keys(G.hm).forEach(function (kk) { var a2 = kk.split(':'); if (+a2[1] === i || +a2[1] + 1 === i) delete G.hm[kk]; });
          Object.keys(G.ch).forEach(function (kk) { if (+kk.split(':')[0] === i) delete G.ch[kk]; });
          for (var q2 = 0; q2 < kq; q2++) {
            var span = base + (q2 < extraR ? 1 : 0);
            for (rr = r0q; rr < r0q + span - 1; rr++) G.vm[i + ':' + rr] = true;
            G.ch[i + ':' + r0q] = eachH;     // every front of this column the same height
            r0q += span;
          }
        });
      };
    });
    Array.prototype.forEach.call(gridEl.querySelectorAll('input[data-chk]'), function (inp) {
      inp.onkeydown = function (e) { if (e.key === 'Enter') inp.blur(); };
      inp.onchange = function () {
        var a3 = inp.dataset.chk.split(':'), cc = +a3[0], r0 = +a3[1], v = +inp.value || 0;
        var cr = g.regions.filter(function (q) { return q.c0 <= cc && q.c1 >= cc; }).sort(function (a, b) { return a.r0 - b.r0; });
        if (cr.some(function (q) { return q.c0 !== q.c1; })) return drawGrid();
        // typed heights stay; the fronts of this column not typed share what is left equally
        var avail = g.FT0 - g.FB0 - 3 * (cr.length - 1), H1 = {}, left = avail, free = [];
        cr.forEach(function (q) {
          var h = q.r0 === r0 ? (v > 0 ? v : 0) : typedH(g, cc, q.r0) ? (+(g.ch || {})[cc + ':' + q.r0] || q.h) : 0;
          if (h) { H1[q.r0] = h; left -= h; } else free.push(q);
        });
        if (v > 0 && !free.length) { alert('One front in a column has to stay automatic: it takes the height that is left. Clear another height in this column first.'); return drawGrid(); }
        if (v > 0 && left < 60 * free.length) { alert('This front can be at most ' + Math.max(0, Math.floor(left + v - 60 * free.length)) + ' mm in this column.'); return drawGrid(); }
        setG(function (G) {
          Object.keys(G.ch).forEach(function (kk) { if (+kk.split(':')[0] === cc) delete G.ch[kk]; });
          var any = free.length < cr.length, noRowH = !(G.h || []).some(function (x) { return x > 0; });
          var even = any && noRowH && free.every(function (q) { return q.r1 - q.r0 === free[0].r1 - free[0].r0; });
          cr.forEach(function (q) {
            var k1 = cc + ':' + q.r0;
            if (H1[q.r0]) { G.ch[k1] = Math.round(H1[q.r0] * 10) / 10; G.ch[k1 + ':t'] = 1; }
            else if (!even && !(any && q === free[free.length - 1])) G.ch[k1] = Math.round(left / free.length * 10) / 10;      // else the engine gives it its share, also after H changes
          });
        });
      };
    });
    Array.prototype.forEach.call(gridEl.querySelectorAll('line[data-jn]'), function (l) {
      l.onclick = function () {                // join two fronts of a column with its own heights: one front, their heights added
        var a4 = l.dataset.jn.split(':').map(Number), cc = a4[0], ra = a4[1], rb = a4[2];
        var qa = g.regions.filter(function (q) { return q.c0 === cc && q.r0 === ra; })[0], qb = g.regions.filter(function (q) { return q.c0 === cc && q.r0 === rb; })[0];
        if (!qa || !qb) return;
        setG(function (G) {
          for (var rr = qa.r0; rr < qb.r1; rr++) G.vm[cc + ':' + rr] = true;
          G.ch[cc + ':' + ra] = Math.round((qa.h + qb.h + 3) * 10) / 10; delete G.ch[cc + ':' + rb];
          var wasT = typedH(g, cc, ra) || typedH(g, cc, rb); delete G.ch[cc + ':' + ra + ':t']; delete G.ch[cc + ':' + rb + ':t'];
          // a typed one joined: the joined front is typed too, unless it is the last one left to take the rest
          if (g.regions.some(function (q) { return q.c0 === cc && q !== qa && q !== qb && !typedH(g, cc, q.r0); })) { if (wasT) G.ch[cc + ':' + ra + ':t'] = 1; }
          else if (g.regions.some(function (q) { return q.c0 === cc && q !== qa && q !== qb; })) delete G.ch[cc + ':' + ra];
        });
      };
    });
    gridEl.querySelector('#g3um').onclick = function () { setG(function (G) { G.vm = {}; G.hm = {}; G.ch = {}; }); };
    gridEl.querySelector('#g3ok').onclick = function () { gridOpen = false; gridEl.style.display = 'none'; };
    Array.prototype.forEach.call(gridEl.querySelectorAll('input[data-w],input[data-h]'), function (inp) {
      inp.onkeydown = function (e) { if (e.key === 'Enter') inp.blur(); };
      inp.onchange = function () { var v = +inp.value, isW = inp.dataset.w != null, i = +(isW ? inp.dataset.w : inp.dataset.h); setG(function (G) { (isW ? G.w : G.h)[i] = v > 0 ? v : null; }); };
    });
    Array.prototype.forEach.call(gridEl.querySelectorAll('line[data-k]'), function (l) {
      l.onclick = function () { var a = l.dataset.k.split(':'), key = a[1] + ':' + a[2]; setG(function (G) { var M = a[0] === 'hm' ? G.hm : G.vm; M[key] = !M[key]; }); };
    });
  }
  /* One change made in the 3D (menu, move box, tag, delete): remembered for undo,
     rebuilt and written back. fn returns true when something changed. */
  function remember() {
    if (!cur || !cur.def || !cur.def.snapshot || histBusy) return;
    var ins = {}; Object.keys(cur.def.inputs || {}).forEach(function (k) { ins[k] = cur.p ? cur.p[k] : undefined; });
    hist.push({ s: cur.def.snapshot(cur.state), ins: ins });
    if (hist.length > 200) hist.shift();
  }
  function change(fn) {
    if (!cur || !cur.def) return false;
    remember();
    var ok = false;
    try { ok = fn(); } catch (e) { ok = false; }
    if (ok === true) { rebuild(); syncBack(); paintSel(); return true; }
    if (cur.def.snapshot) hist.pop();
    return ok;
  }
  function undo() {
    if (!cur || !cur.def || !cur.def.restore || !hist.length) return false;
    var h = hist.pop();
    histBusy = true;
    try {
      cur.def.restore(cur.state, h.s);
      var io = {};
      Object.keys(h.ins).forEach(function (k) {
        var now = cur.p ? cur.p[k] : undefined;
        if (h.ins[k] !== undefined && now !== h.ins[k]) io[k] = h.ins[k];
      });
      cur.state._restoring = true;
      if (Object.keys(io).length) writeBack(io);
      cur.state._restoring = false;
      sel = null; hideMenu(); hideMove();
      rebuild(); syncBack(); paintSel();
    } finally { histBusy = false; }
    return true;
  }

  /* ── toolbar ─────────────────────────────────────────────────────── */

  function toggle(label, key, on) {
    var b = el('button', on ? 'on' : null, label);
    b.setAttribute('data-k', key);
    b.onclick = function () {
      view[key] = !view[key];
      b.classList.toggle('on', view[key]);
      if (key === 'real') b.textContent = view.real ? 'Realistic' : 'Schematic';
      if (key === 'gaps' || key === 'shw') {
        try { localStorage.setItem('asm3d_' + key, view[key] ? '1' : '0'); } catch (e) {}
        // the tags sit inside the unit: take the doors off so they can be read
        if (view[key] && view.doors) { view.doors = false; var db = barEl.querySelector('[data-k="doors"]'); if (db) db.classList.add('on'); }
      }
      if (key === 'doors' && view.doors) offTags();
      rebuild();
    };
    return b;
  }

  // doors back on: the shelf height / width tags go off (they sit inside the unit)
  function offTags() {
    ['gaps', 'shw'].forEach(function (k) {
      if (!view[k]) return; view[k] = false;
      var b = barEl.querySelector('[data-k="' + k + '"]'); if (b) b.classList.remove('on');
      try { localStorage.setItem('asm3d_' + k, '0'); } catch (e) {}
    });
  }
  function ctlsOf(def, variant) { return def.controlsFor ? def.controlsFor(variant) : (def.controls || []); }
  function buildBar(def) {
    barEl.innerHTML = '';
    barEl.appendChild(toggle(view.real ? 'Realistic' : 'Schematic', 'real', view.real));
    barEl.appendChild(toggle('Room', 'room', view.room));
    barEl.appendChild(toggle('Dims', 'dim', view.dim));
    barEl.appendChild(toggle('Materials', 'mat', view.mat));
    if (view.gaps || view.shw) view.doors = false;     // shelf heights / widths are read with the doors off
    var dT = toggle('Hide doors', 'doors', !view.doors);       // "on" = doors hidden
    dT.onclick = function () {
      view.doors = !view.doors; dT.classList.toggle('on', !view.doors);
      if (view.doors) offTags();
      rebuild();
    };
    barEl.appendChild(dT);
    barEl.appendChild(toggle('Shelf heights', 'gaps', view.gaps));
    barEl.appendChild(toggle('Shelf widths', 'shw', view.shw));
    if (window.ASMDrill3D && ASMDrill3D.can(cur)) barEl.appendChild(toggle('Drilling', 'drill', view.drill)); else view.drill = false;      // holes in the 3D (asm-drill-ui.js), 26 Dec
    var frB = toggle('Front layout', 'front', view.front); frB.style.display = 'none'; frB.style.cssText += ';background:#2f7cf6;color:#fff;border-color:#2f7cf6;border-radius:6px'; barEl.appendChild(frB);   // kitchen base units only (shown by syncFront)
    if (TOUCHDEV && cur && cur.def && cur.def.addMenu) {
      var ab = el('button', addMode ? 'on' : null, '+ Add'); ab.setAttribute('data-k', 'add');
      ab.title = 'Then tap inside the item where you want to add something';
      ab.onclick = function () { setAddMode(!addMode); };
      barEl.appendChild(ab);
    }
    var rst = el('button', 'asm3d-old', 'Reset view');
    rst.onclick = frameCamera;
    barEl.appendChild(rst);
    var fls = el('button', 'asm3d-old asm3d-oldfull', '\u2922 Full');   // phones / tablets: the new layout's Full button is not shown there
    fls.title = 'Full screen 3D (or double tap the 3D)'; fls.onclick = function () { setFull(!isFull()); };
    barEl.appendChild(fls);
    // the engine's sliders: in a row in the old layout, behind "View" in the new one
    moreEl = el('span', 'asm3d-more');
    viewBtn = el('button', 'asm3d-viewbtn', 'View \u25be');
    viewBtn.onclick = function (e) { e.stopPropagation(); var on = moreEl.classList.toggle('open'); viewBtn.classList.toggle('on', on); };
    moreEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    buildBar2();

    // controls the rule engine asked for (door slide, opacity, …)
    cur.ui = {};
    (ctlsOf(def, cur.variant)).forEach(function (c) {
      cur.ui[c.id] = c.val;
      // a pick-one control (e.g. where the 5-door's small bay sits)
      if (c.type === 'select') {
        var sb = el('span', 'asm3d-ctl');
        sb.appendChild(el('span', 'lb', c.label));
        var sel = document.createElement('select');
        sel.className = 'asm3d-pick';
        (c.options || []).forEach(function (o) {
          var op = document.createElement('option');
          op.value = o[0]; op.textContent = o[1];
          if (o[0] === c.val) op.selected = true;
          sel.appendChild(op);
        });
        sel.addEventListener('change', function () { cur.ui[c.id] = sel.value; rebuild(); });
        sb.appendChild(sel);
        moreEl.appendChild(sb);
        return;
      }
      // door open / drawers out: one button each on the bar (open ↔ closed), no slider
      if (c.id === 'dopen' || c.id === 'draw') {
        var tb = el('button', c.val ? 'on' : null, c.id === 'dopen' ? 'Open doors' : 'Drawers out');
        tb.setAttribute('data-k', c.id);
        tb.onclick = function () {
          var on = !(cur.ui[c.id] > 0); cur.ui[c.id] = on ? 100 : 0; tb.classList.toggle('on', on);
          if (c.id === 'dopen' && on && !view.doors) { view.doors = true; var hb = barEl.querySelector('[data-k="doors"]'); if (hb) hb.classList.remove('on'); }
          rebuild();
        };
        var gk = barEl.querySelector('[data-k="gaps"]'); barEl.insertBefore(tb, gk);
        return;
      }
      // A <button> wrapper swallows the pointer drag, so the slider never
      // moved. It lives in a span styled to match the other toolbar buttons.
      var b = el('span', 'asm3d-ctl');
      var lab = el('span', 'lb', c.label);
      var out = el('span', 'val', String(c.val));
      var r = document.createElement('input');
      r.type = 'range'; r.min = c.min; r.max = c.max; r.value = c.val;
      b.appendChild(lab); b.appendChild(r); b.appendChild(out);
      r.addEventListener('input', function () {
        cur.ui[c.id] = +r.value;
        out.textContent = r.value;
        rebuild();
      });
      moreEl.appendChild(b);
    });
    if (moreEl.children.length) { barEl.appendChild(viewBtn); barEl.appendChild(moreEl); }
  }

  /* New layout: undo, reset and full screen at the top right of the 3D. */
  function isFull() { return !!root && (document.fullscreenElement === root || root.classList.contains('asm3d-full')); }
  function setFull(on) {
    if (!root) return;
    if (on) {
      if (root.requestFullscreen) root.requestFullscreen().catch(function () { root.classList.add('asm3d-full'); paintFull(); });
      else root.classList.add('asm3d-full');
    } else {
      root.classList.remove('asm3d-full');
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
    }
    setTimeout(function () { paintFull(); resize(); }, 80);
  }
  function paintFull() {
    var f = isFull(), fb = bar2El && bar2El.querySelector('[data-k="full"]');
    if (fb) { fb.textContent = f ? '\u2921 Exit full' : '\u2922 Full'; fb.classList.toggle('on', f); }
    var ob = barEl && barEl.querySelector('.asm3d-oldfull'); if (ob) { ob.textContent = f ? '\u2921 Exit full' : '\u2922 Full'; ob.classList.toggle('on', f); }
    if (root) root.classList.toggle('asm3d-isfull', f);
    if (gridBtn) gridBtn.style.top = f ? '104px' : '60px';
    if (gridOpen) drawGrid();
    paintSize();
  }
  function buildBar2() {
    bar2El.innerHTML = '';
    var u = el('button', 'asm3d-undo', '\u21b6');
    u.title = 'Undo (Ctrl+Z)';
    u.onclick = function () { if (cur && cur.def && cur.def.restore && hist.length) undo(); };
    var r = el('button', null, '\u27f2 Reset'); r.title = 'Reset view'; r.onclick = frameCamera;
    var f = el('button', null, '\u2922 Full'); f.setAttribute('data-k', 'full'); f.title = 'Full screen 3D (F) \u00b7 Esc to leave';
    f.onclick = function () { setFull(!isFull()); };
    // Empty (21 Dec): every shelf and drawer out — the shell, skirting, doors and partitions stay (Undo brings them back)
    var em = el('button', 'asm3d-empty', 'Empty');
    em.title = 'Take out all shelves and drawers \u2014 keeps the shell, skirting, doors and partitions (Ctrl+Z to undo)';
    em.onclick = function () { if (cur && cur.def && cur.def.empty) change(function () { return cur.def.empty(cur.state, cur.p); }); };
    bar2El.appendChild(em); bar2El.appendChild(u); bar2El.appendChild(r); bar2El.appendChild(f);
    paintUndo();
  }
  function paintUndo() {
    var u = bar2El && bar2El.querySelector('.asm3d-undo');
    if (u) u.disabled = !(cur && cur.def && cur.def.restore && hist.length);
    var em = bar2El && bar2El.querySelector('.asm3d-empty'), can = false;
    try { can = !!(cur && cur.def && cur.def.empty && cur.def.canEmpty && cur.state && cur.p && cur.def.canEmpty(cur.state, cur.p)); } catch (e) { can = false; }
    if (em) em.style.display = can ? '' : 'none';
  }
  /* In full screen the input column is gone: W / H / D stay editable here. They write into the
     item's own input boxes, so everything else (units, write-back, the cut list) works as before. */
  function paintSize() {
    if (!sizeEl) return;
    var id = cur && cur.instanceId;
    if (!isFull() || !id) { sizeEl.innerHTML = ''; return; }
    var keys = ['w', 'h', 'd'], html = '';
    keys.forEach(function (k) {
      var src = document.getElementById('in_' + id + '_' + k);
      if (src) html += '<label>' + k.toUpperCase() + '<input type="number" data-k="' + k + '" value="' + src.value + '"></label>';
    });
    sizeEl.innerHTML = html;
    sizeEl.querySelectorAll('input').forEach(function (inp) {
      inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
      inp.addEventListener('change', function () {
        var src = document.getElementById('in_' + id + '_' + inp.dataset.k);
        if (!src) return;
        src.value = inp.value;
        src.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });
  }

  /* ── build ───────────────────────────────────────────────────────── */

  function clearGroup(g) {
    for (var i = g.children.length - 1; i >= 0; i--) {
      var c = g.children[i]; g.remove(c);
      if (c.geometry) c.geometry.dispose();
    }
  }

  var _edge = null, _edgeSoft = null, _doorEdge = null, _zoneMat = null,
      _selMat = null, _selFill = null;
  function edgeMats() {
    if (!_selMat) {
      // depthTest off: the selected part is usually behind a door or a side
      // panel, and an outline you cannot see is the same as no selection.
      _selMat = new THREE.LineBasicMaterial({ color: 0x4DA3FF, depthTest: false,
                                              transparent: true, opacity: 1 });
      _selFill = new THREE.MeshBasicMaterial({ color: 0x4DA3FF, depthTest: false,
                                               transparent: true, opacity: 0.45 });
    }
    if (!_edge) {
      _edge = new THREE.LineBasicMaterial({ color: 0x2b2f36, transparent: true, opacity: 0.55 });
      _edgeSoft = new THREE.LineBasicMaterial({ color: 0x5a5148, transparent: true, opacity: 0.22 });
      _doorEdge = new THREE.LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.9 });
      _zoneMat = new THREE.LineBasicMaterial({ color: 0xECB22E, transparent: true, opacity: 0.5 });
    }
  }

  /* one board with slots cut out of its front edge (gola): pt.cuts = [{lo, hi, dp}] — lo / hi from the board's
     bottom, dp deep. One solid piece; faces grouped like a box (+x −x +y −y +z −z) so faces() materials fit. */
  function slotGeo(pt) {
    var w = pt.w / 2, h = pt.h / 2, d = pt.d / 2, c = [[-d, -h]], g = [[], [], [], [], [], []];     // outline as [z, y]
    function to(z, y) { var l = c[c.length - 1]; if (Math.abs(l[0] - z) > 0.01 || Math.abs(l[1] - y) > 0.01) c.push([z, y]); }
    to(d, -h);
    pt.cuts.forEach(function (q) { if (q.lo < 0.01) c.pop(); to(d, q.lo - h); if (q.lo < 0.01) c.pop(); to(d - q.dp, q.lo - h); to(d - q.dp, q.hi - h); if (q.hi < pt.h - 0.01) to(d, q.hi - h); });
    var lastQ = pt.cuts[pt.cuts.length - 1]; if (lastQ.hi < pt.h - 0.01) to(d, h);
    to(-d, h);
    function uv(z, y) { return [(z + d) / pt.d, (y + h) / pt.h]; }
    var pts = c.map(function (a) { return new THREE.Vector2(a[0], a[1]); });
    THREE.ShapeUtils.triangulateShape(pts, []).forEach(function (t) {
      [[w, 0, [t[2], t[1], t[0]]], [-w, 1, t]].forEach(function (s) {
        s[2].forEach(function (i) { var u = uv(c[i][0], c[i][1]); g[s[1]].push([s[0], c[i][1], c[i][0], s[0] > 0 ? 1 : -1, 0, 0, s[0] > 0 ? 1 - u[0] : u[0], u[1]]); });
      });
    });
    c.forEach(function (a, i) {
      var b = c[(i + 1) % c.length], dz = b[0] - a[0], dy = b[1] - a[1], ny = Math.abs(dz) > Math.abs(dy) ? (dz > 0 ? -1 : 1) : 0, nz = ny ? 0 : (dy > 0 ? 1 : -1), k = ny ? (ny > 0 ? 2 : 3) : (nz > 0 ? 4 : 5);
      function v(x, q) { var u = uv(q[0], q[1]); return [x, q[1], q[0], 0, ny, nz, x > 0 ? 1 : 0, ny ? u[0] : u[1]]; }
      g[k].push(v(-w, a), v(w, a), v(w, b), v(-w, a), v(w, b), v(-w, b));
    });
    var pos = [], nor = [], tex = [], geo = new THREE.BufferGeometry(), at = 0;
    g.forEach(function (l, m) { l.forEach(function (q) { pos.push(q[0], q[1], q[2]); nor.push(q[3], q[4], q[5]); tex.push(q[6], q[7]); }); if (l.length) geo.addGroup(at, l.length, m); at += l.length; });
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
    return geo;
  }

  function meshFor(pt, p, mode) {
    var g, m;
    if (pt.shape === 'cyl-z') {
      g = new THREE.CylinderGeometry(pt.w / 2, pt.w / 2, pt.d, 18);
      g.rotateX(Math.PI / 2);
      m = new THREE.Mesh(g, window.ASM3DRoom.material(THREE, 'knob', mode));
    } else if (pt.shape === 'cyl-x') {
      g = new THREE.CylinderGeometry(pt.h / 2, pt.h / 2, pt.w, 16);
      g.rotateZ(Math.PI / 2);
      m = new THREE.Mesh(g, window.ASM3DRoom.material(THREE, 'rod', mode));
    } else {
      g = pt.cuts && pt.cuts.length ? slotGeo(pt) : new THREE.BoxGeometry(Math.max(pt.w, 1), Math.max(pt.h, 1), Math.max(pt.d, 1));
      m = new THREE.Mesh(g, (pt.role === 'door')
        ? window.ASM3DRoom.material(THREE, 'door', mode, cur.ui.op)
        : window.ASM3DRoom.faces(THREE, pt, p.H, mode, cur.ui.op));
    }
    m.position.set(pt.x, pt.y, pt.z);
    return { mesh: m, geo: g };
  }

  function rebuild() {
    paintUndo();
    if (!cur || !cur.def) return;
    var p = cur.p = resolve(cur.def.inputs, cur.inputs);
    Object.keys(cur.ui || {}).forEach(function (k) { p[k] = cur.ui[k]; });
    p._variant = cur.variant || '';     // from the rule code, e.g. "cab:4h"
    p._item = cur.itemName || '';       // the catalogue name, for engines that
                                        // infer their variant from it
    p._raw = cur.inputs || {};          // all inputs as typed — the "gen" engine
                                        // (user-designed items) evaluates its own formulas
    if (cur.std3d) p._std = cur.std3d;  // the cut list's own values (new 3D items), so the 3D matches it

    var res;
    try {
      res = cur.def.solve(p, cur.state);
    } catch (err) {
      notesEl.innerHTML = '<div class="asm3d-note err">Rule engine "' + cur.code +
        '" failed: ' + (err && err.message ? err.message : err) + '</div>';
      return;
    }
    cur.res = res;

    var mode = view.real ? 'real' : 'schem';
    edgeMats();
    clearGroup(group);
    movables = []; zoneHits = [];

    // Closed doors hide what is behind them: an inside drawer's handle sticks out 40mm, which put it
    // through the door. Collect each shut door's face and skip handles (not on a door) behind it.
    var shut = !view.doors ? [] : res.parts.filter(function (pt) {
      return pt.role === 'door' && !(pt.pivot && (pt.pivot.ry || pt.pivot.rx));
    }).map(function (pt) {
      var pv = pt.pivot || { x: 0, y: 0, z: 0 }, cx = pv.x + pt.x, cy = pv.y + pt.y, cz = pv.z + pt.z;
      return { x0: cx - pt.w / 2, x1: cx + pt.w / 2, y0: cy - pt.h / 2, y1: cy + pt.h / 2, zb: cz - (pt.d || 18) / 2 };
    });
    function hidden(pt) {
      return shut.some(function (r) {
        return pt.x >= r.x0 && pt.x <= r.x1 && pt.y >= r.y0 && pt.y <= r.y1 && pt.z + (pt.d || 0) / 2 > r.zb - 0.5;
      });
    }
    res.parts.forEach(function (pt) {
      if (pt.role === 'zone') {                 // an empty space: right-click there to add a piece
        var zg = new THREE.BoxGeometry(Math.max(pt.w, 1), Math.max(pt.h, 1), Math.max(pt.d, 1));
        var zm = new THREE.Mesh(zg, _zoneMat || (_zoneMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })));
        zm.position.set(pt.x, pt.y, pt.z); zm.userData = { zone: pt.zone }; zm.visible = true;
        group.add(zm); zoneHits.push(zm); return;
      }
      if (pt.role === 'door' && !view.doors) return;
      if (pt.role === 'knob' && pt.pivot && !view.doors) return;
      if (pt.role === 'knob' && !pt.pivot && shut.length && hidden(pt)) return;
      var built = meshFor(pt, p, mode);
      var m = built.mesh;
      m.userData = { tag: pt.tag || pt.role, move: pt.move, key: pt.key,
                     lo: pt.lo, hi: pt.hi, lineYs: pt.lineYs, noV: pt.noV, noL: pt.noL,
                     row: pt.row, note: pt.note };
      var edge = new THREE.LineSegments(new THREE.EdgesGeometry(built.geo),
        (pt.role === 'door') ? _doorEdge : (mode === 'real' ? _edgeSoft : _edge));
      edge.position.copy(m.position);

      if (pt.pivot) {                         // hinged door: rotate about its stile
        var piv = new THREE.Object3D();
        piv.position.set(pt.pivot.x, pt.pivot.y, pt.pivot.z);
        piv.rotation.y = pt.pivot.ry || 0;
        piv.rotation.x = pt.pivot.rx || 0;   // flap / hydraulic doors
        piv.add(m); piv.add(edge);
        group.add(piv);
      } else {
        group.add(m); group.add(edge);
      }
      if (pt.move) movables.push(m);
    });

    if (window.ASMDrill3D) { if (view.drill) ASMDrill3D.paint(THREE, group, cur, res, p, view, rebuild); else ASMDrill3D.hide(); }

    // A rule engine returns `mount` when its item hangs rather than stands.
    window.ASM3DRoom.build(THREE, roomG, { W: p.W, H: p.H, D: p.D, show: view.room,
                                           mount: res.mount || 0 });
    scene.background = view.room
      ? window.ASM3DRoom.sky(THREE)
      : new THREE.Color(0x111318);

    var gapL = gapList(res); gapBar(gapL.gaps);
    labels = window.ASM3DNotes.build(THREE, annG, labHost, {
      W: p.W, H: p.H, D: p.D, zF: p.D / 2,
      showDim: view.dim, showMat: view.mat,
      callouts: (res.callouts && res.callouts.length) ? res.callouts : (view.mat ? matCallouts(res) : []), dims: res.dims || [],
      gaps: gapL.gaps, eqs: gapL.eqs, picking: gapMode,
      onLock: function (g, on) { gapDo(function () { return cur.def.gapLock(cur.state, [g.id], on); }); },
      onEqual: function (ids) { gapDo(function () { return cur.def.gapEqual(cur.state, ids, false); }); },
      onSelect: function () { gapMode = true; gapPick = []; rebuild(); },
      onPick: function (g) { gapMode = true; var i = gapPick.indexOf(g.id); if (i < 0) gapPick.push(g.id); else gapPick.splice(i, 1); rebuild(); },
      onGap: (cur && cur.def && cur.def.drag) ? gapTo : null,
      widths: (view.shw && !view.doors) ? shelfWidths(res) : [],
      onShw: (cur && cur.def && cur.def.setShelfW) ? shwTo : null,
      // W / H / D typed on the 3D go to the item's own size boxes (engines that name them)
      onEdit: (cur && cur.def && cur.def.inputs && cur.def.inputs.W && cur.def.inputs.H && cur.def.inputs.D) ? function (k, v) {
        if (/^([WHD]|WR)$/.test(k)) { var o = {}; o[k] = v; writeBack(o); return; }     // WR: the L corner's right arm
        // a size the engine owns (a door width of the Standard Base Unit)
        if (cur.def.setField) { var ok = change(function () { return cur.def.setField(cur.state, { move: 'dim', key: k }, k, v, cur.res); }); if (typeof ok === 'string') { notesEl.insertAdjacentHTML('afterbegin', '<div class="asm3d-note warn">' + ok + '</div>'); } }
      } : null
    });
    syncFront();

    buildTags(res);
    paintSel();
    hudEl.innerHTML = res.hud || '';
    if (gridBtn) { gridBtn.style.display = res.grid && cur.def.setGrid ? '' : 'none'; gridBtn.style.top = isFull() ? '104px' : '60px'; }
    if (res.grid && cur.def.setGrid && !cur.gridShown) { cur.gridShown = true; gridOpen = true; }      // a Standard Tall Unit opens on its front layout
    if (gridOpen) { if (res.grid) drawGrid(); else { gridOpen = false; gridEl.style.display = 'none'; } }
    var ns = res.notes || [];
    notesEl.innerHTML = ns.map(function (n) {
      return '<div class="asm3d-note ' + n[0] + '">' + n[1] + '</div>';
    }).join('');
    // The button takes the worst severity and says how many there are.
    var worst = ns.some(function (n) { return n[0] === 'err'; }) ? 'err'
              : ns.some(function (n) { return n[0] === 'warn'; }) ? 'warn' : 'ok';
    noteBtn.className = 'asm3d-notebtn ' + worst + (notesEl.classList.contains('open') ? ' on' : '');
    noteBtn.innerHTML = (worst === 'ok' ? '\u2713' : '\u26a0') + ' ' + ns.length;
    noteBtn.title = ns.length + ' note' + (ns.length === 1 ? '' : 's') + ' \u2014 click to read';
    noteBtn.style.display = ns.length ? 'block' : 'none';
    if (!ns.length) notesEl.classList.remove('open');
  }

  function frameCamera() {
    if (!cur || !cur.p) return;
    var p = cur.p;
    if (document.documentElement.classList.contains('ui3d') || (wrap && wrap.clientWidth < 900)) {
      // new layout, and every phone / tablet: fit the unit to the view (about 80% of the height or width), seen a little from the right
      var fov = camera.fov * Math.PI / 180, asp = Math.max(0.3, camera.aspect || 1.6), tn = Math.tan(fov / 2);
      var dist = Math.max((p.H * 1.55) / (2 * tn), (p.W * 1.35) / (2 * tn * asp)) + p.D / 2;
      var dx = 0.32, dy = 0.12, dz = 1, n = Math.sqrt(dx * dx + dy * dy + dz * dz);
      controls.target.set(0, p.H * 0.56, p.D * 0.2);
      camera.position.set(dist * dx / n, p.H * 0.56 + dist * dy / n, p.D * 0.2 + dist * dz / n);
      controls.update();
      return;
    }
    controls.target.set(0, p.H * 0.42, 0);
    camera.position.set(p.W * 0.85, p.H * 0.62, p.D + p.W * 1.6 + 2600);
    controls.update();
  }

  function resize() {
    hideMenu();
    if (!renderer || !wrap) return;
    var r = wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / Math.max(1, r.height);
    camera.updateProjectionMatrix();
  }

  /* ── selection + right-click menu ─────────────────────────────────
     The hover arrows are a quick nudge; the menu is the explicit one. A click
     selects a part (blue outline, kept across rebuilds by matching move+key,
     because every rebuild throws the meshes away), then a right-click lists the
     places the RULE ENGINE says that part may go — the core knows nothing about
     quarters or bays, it only renders def.targets() and calls def.moveTo(). */

  var sel = null;          // {move, key, tag, …} — the selected part's userData

  function sameAsSel(u) {
    return !!(sel && u && u.move === sel.move && String(u.key) === String(sel.key));
  }

  function paintSel() {
    if (!selG) return;
    clearGroup(selG);
    if (badgeEl) badgeEl.style.display = 'none';
    if (!sel) return;
    edgeMats();
    var n = 0;
    // A pair that moves together (two small drawers, say) shares one move+key,
    // so both light up and it is clear what the menu will shift.
    movables.forEach(function (m) {
      if (!sameAsSel(m.userData) || !m.geometry) return;
      n++;
      // A glowing skin over the part — a thin shelf gives an outline almost
      // nothing to draw, so the fill is what actually reads at a glance.
      // The geometry is CLONED: clearGroup() disposes what it removes, and
      // sharing the part's own geometry would destroy the part itself the next
      // time the selection changed without a rebuild.
      var g = m.geometry.clone();
      g.computeBoundingBox();
      var bb = g.boundingBox, PAD = 10;
      function gr(a, b) { var d = Math.max(0.001, b - a); return (d + PAD) / d; }
      var sc = [gr(bb.min.x, bb.max.x), gr(bb.min.y, bb.max.y), gr(bb.min.z, bb.max.z)];
      var fill = new THREE.Mesh(g, _selFill);
      // world place: a hinged door lives inside its pivot, so its own position is not where it is drawn
      m.updateWorldMatrix(true, false);
      var wp = m.getWorldPosition(new THREE.Vector3()), wq = m.getWorldQuaternion(new THREE.Quaternion());
      fill.position.copy(wp); fill.quaternion.copy(wq);
      fill.scale.set(sc[0], sc[1], sc[2]);
      fill.renderOrder = 998;
      selG.add(fill);
      var ln = new THREE.LineSegments(new THREE.EdgesGeometry(g), _selMat);
      ln.position.copy(wp); ln.quaternion.copy(wq);
      ln.scale.set(sc[0], sc[1], sc[2]);
      ln.renderOrder = 999;
      selG.add(ln);
    });
    if (badgeEl && n) {
      // The selection card (as in the approved mock): what it is, where it stands, its cut sizes,
      // and its settings with Remove / Undo — in the card itself. × hides it until another piece is picked.
      var skey = (sel.move || '') + '|' + (sel.key || '');
      if (cardClosedKey && cardClosedKey !== skey) cardClosedKey = null;
      if (cardClosedKey === skey) { badgeEl.style.display = 'none'; return; }
      var cur2 = movables.filter(function (m) { return sameAsSel(m.userData); })[0];
      var note = cur2 && cur2.userData.note;
      var tbl = cutTable(), flds = sel.move === 'info' ? [] : engFields();
      var where = ''; try { where = cur.def && cur.def.where ? (cur.def.where(cur.state, sel, cur.res) || '') : ''; } catch (e) { where = ''; }
      var canRm = !!(cur.def && cur.def.remove && sel.move !== 'info');
      var esc2 = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
      badgeEl.innerHTML = '<button class="asm3d-cx" title="Hide this card (click the piece to open it again)" aria-label="Hide">\u00d7</button>' +
        '<b>' + (sel.tag || sel.move) + '</b>' + (where ? '<span class="asm3d-wh">' + esc2(where) + '</span>' : '') +
        '<span>' + (sel.move === 'info' ? 'carcass board \u2014 its cut size is below' : (cur.def && cur.def.where ? 'drag up/down \u00b7 drag sideways to another bay \u00b7 right-click for an exact place'
          : 'right-click to move' + (sel.lo != null ? ' \u00b7 drag for height' : '')) + (canRm ? ' \u00b7 Delete to remove' : '')) + '</span>' +
        (tbl || (note ? '<em>' + note + '</em>' : '')) +
        fldsHtml(flds, function (f, i) {
          if (f.type === 'choice') return '<div class="asm3d-crw"><span>' + f.label + '</span>' + f.options.map(function (o) {
            return '<button class="' + (String(f.value) === String(o[0]) ? 'on' : '') + '" data-cch="' + i + '" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
          if (f.type === 'html') return '<div class="asm3d-dia">' + f.html + '</div>';
          if (f.type === 'text') return '<div class="asm3d-crw"><span>' + f.label + '</span><input type="text"' + (f.lam ? ' data-lam="1" data-lam-change="1" autocomplete="off"' : '') + ' data-cfld="' + i + '" data-txt="1" placeholder="' + esc2(f.placeholder || '') + '" value="' + esc2(f.value || '') + '" style="width:130px"><button data-cset="' + i + '">Set</button></div>';
          return '<div class="asm3d-crw"><span>' + f.label + '</span><input type="text" inputmode="decimal" data-cfld="' + i + '" value="' + (f.mm ? fmt(f.value) : f.value) + '">' +
            '<span class="asm3d-step"><button data-cstep="' + i + '" data-d="1" title="Up" aria-label="Up">\u25b2</button><button data-cstep="' + i + '" data-d="-1" title="Down" aria-label="Down">\u25bc</button></span>' +
            '<button data-cset="' + i + '">Set</button></div>';
        }) +
        (canRm ? '<div class="asm3d-crw"><button class="rm" data-crm="1">Remove</button>' + (cur.def.restore ? '<button data-cundo="1">Undo</button>' : '') + '</div>' : '') +
        '<div class="asm3d-cms"></div>' +
        '';
      badgeEl.classList.add('asm3d-card');
      badgeEl.style.display = 'block';
      var msg = function (t, bad) { var m = badgeEl.querySelector('.asm3d-cms'); if (m) { m.textContent = t; m.classList.toggle('bad', !!bad); } };
      badgeEl.querySelector('.asm3d-cx').onclick = function () { cardClosedKey = skey; badgeEl.style.display = 'none'; };
      // a table row's Set: every box of the row, as one change (one Undo)
      Array.prototype.forEach.call(badgeEl.querySelectorAll('[data-csetrow]'), function (bt) {
        bt.onclick = function () {
          var ids = bt.dataset.csetrow.split(',').map(Number), err = null;
          var ok = change(function () {
            var any = false;
            ids.forEach(function (i) {
              var f = flds[i], inp = badgeEl.querySelector('input[data-cfld="' + i + '"]'); if (!inp || err) return;
              var v = f.mm ? toMM(String(inp.value).trim()) : parseFloat(inp.value);
              if (!isFinite(v)) { err = f.label + ': enter a number'; return; }
              if (Math.abs(v - (+f.value)) < 0.001) return;
              var r = cur.def.setField(cur.state, sel, f.id, v, cur.res);
              if (r === true) any = true; else err = typeof r === 'string' ? r : 'Could not set ' + f.label;
            });
            return err ? false : any;
          });
          if (err) msg(err, true); else if (ok === true) msg(bt.dataset.row + ' set');
        };
      });
      Array.prototype.forEach.call(badgeEl.querySelectorAll('[data-cset]'), function (bt) {
        bt.onclick = function () {
          var f = flds[+bt.dataset.cset], inp = badgeEl.querySelector('input[data-cfld="' + bt.dataset.cset + '"]');
          var v = f.type === 'text' ? String(inp.value).trim() : f.mm ? toMM(String(inp.value).trim()) : parseFloat(inp.value);
          var ok = change(function () { return cur.def.setField(cur.state, sel, f.id, v, cur.res); });
          if (ok !== true) msg(typeof ok === 'string' ? ok : 'Could not set that', true); else msg(f.label + ' set');
        };
      });
      // ▲ / ▼ beside a number: one step (1 for a count, 10 mm for a size) and it is set straight away
      Array.prototype.forEach.call(badgeEl.querySelectorAll('[data-cstep]'), function (bt) {
        bt.onclick = function () {
          var i = bt.dataset.cstep, f = flds[+i], inp = badgeEl.querySelector('input[data-cfld="' + i + '"]');
          var cur0 = f.mm ? toMM(String(inp.value).trim()) : parseFloat(inp.value); if (!isFinite(cur0)) cur0 = +f.value || 0;
          var v = cur0 + (+bt.dataset.d) * (f.mm ? 10 : 1);
          var ok = change(function () { return cur.def.setField(cur.state, sel, f.id, v, cur.res); });
          if (ok !== true) msg(typeof ok === 'string' ? ok : 'Could not set that', true);
        };
      });
      // a material picked from the laminate list sets it straight away
      Array.prototype.forEach.call(badgeEl.querySelectorAll('input[data-txt]'), function (inp) {
        inp.addEventListener('change', function () { var bt = badgeEl.querySelector('[data-cset="' + inp.dataset.cfld + '"]'); if (bt) bt.click(); });
      });
      Array.prototype.forEach.call(badgeEl.querySelectorAll('input[data-cfld]'), function (inp) {
        inp.addEventListener('keydown', function (e) {
          e.stopPropagation(); if (e.key !== 'Enter') return;
          var bt = badgeEl.querySelector('[data-cset="' + inp.dataset.cfld + '"]');
          if (!bt) bt = Array.prototype.filter.call(badgeEl.querySelectorAll('[data-csetrow]'), function (b) { return b.dataset.csetrow.split(',').indexOf(inp.dataset.cfld) >= 0; })[0];
          if (bt) bt.click();
        });
      });
      Array.prototype.forEach.call(badgeEl.querySelectorAll('[data-cch]'), function (bt) {
        bt.onclick = function () { var f = flds[+bt.dataset.cch]; change(function () { return cur.def.setField(cur.state, sel, f.id, bt.dataset.v, cur.res); }); };
      });
      var rmb = badgeEl.querySelector('[data-crm]'); if (rmb) rmb.onclick = function () { removeSel(); };
      var unb = badgeEl.querySelector('[data-cundo]'); if (unb) unb.onclick = function () { undo(); };
    }
  }

  /* Card fields (22 Dec): consecutive fields with the same .tbl are drawn as one table, like a sheet —
     .row names the row, each number is a cell, one Set per row; a choice puts its buttons in the cells. */
  function fldsHtml(flds, one) {
    var out = '', i = 0;
    while (i < flds.length) {
      var f = flds[i];
      if (!f.tbl) { out += one(f, i); i++; continue; }
      var rows = [], by = {}, j = i;
      while (j < flds.length && flds[j].tbl === f.tbl) {
        var g = flds[j], rk = g.row || g.label;
        if (!by[rk]) { by[rk] = { label: rk, ix: [] }; rows.push(by[rk]); }
        by[rk].ix.push(j); j++;
      }
      var nc = 2;
      out += '<table class="asm3d-ftbl">' + (f.head ? '<tr>' + f.head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr>' : '') +
        rows.map(function (r) {
          var h = '<tr><td class="lb">' + r.label + '</td>';
          var g0 = flds[r.ix[0]];
          if (g0.type === 'choice') {
            return h + '<td colspan="3"><div class="ch">' + g0.options.map(function (o) {
              return '<button class="' + (String(g0.value) === String(o[0]) ? 'on' : '') + '" data-cch="' + r.ix[0] + '" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></td></tr>';
          }
          for (var c = 0; c < nc; c++) {
            var k = r.ix[c];
            h += k == null ? '<td></td>' : '<td><input type="text" inputmode="decimal" data-cfld="' + k + '" value="' + (flds[k].mm ? fmt(flds[k].value) : flds[k].value) + '" title="' + flds[k].label + '"></td>';
          }
          return h + '<td><button data-csetrow="' + r.ix.join(',') + '" data-row="' + r.label + '">Set</button></td></tr>';
        }).join('') + '</table>';
      i = j;
    }
    return out;
  }

  /* The rows of the item's cut list that belong to the selected piece: a sub item (a drawer, a locker)
     or named rows (a shelf width group, a side). Sizes come from the live cut list, edits included. */
  // material names already used in this item's boxes, offered when a part gets its own material
  // a front (door, drawer front) sits in front of the inside: a part behind it is picked first,
  // so shelves and drawers stay easy to grab; the front is picked where nothing is behind it
  var FRONTS = { door: 1, fs: 1, ld: 1 };
  /* Touch screens (Android / iPhone) have no right-click: a long-press (½ s without moving) or "+ Add" and
     then a tap opens the same menu. A drag on a part that is not selected turns the view; tap a part first
     to select it, then drag it. */
  var lastPT = 'mouse', lpTimer = null, lpXY = null, lpFired = false, addMode = false;
  var TOUCHDEV = (typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches) || ('ontouchstart' in window);
  function setAddMode(on) {
    addMode = !!on; var b = barEl && barEl.querySelector('[data-k="add"]'); if (b) b.classList.toggle('on', addMode);
    if (addMode && notesEl) { try { notesEl.insertAdjacentHTML('afterbegin', '<div class="asm3d-note ok">Tap inside the item where you want to add something</div>'); } catch (e) {} }
  }
  function lpCancel() { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } }
  function fireContext(x, y) {
    var ev; try { ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y }); } catch (err) { return; }
    ev._ours = true; canvas.dispatchEvent(ev);
  }
  function pickHits(h) {
    if (h.length && FRONTS[h[0].object.userData.move]) {
      var o = h.filter(function (x) { return !FRONTS[x.object.userData.move] && !x.object.userData.zone; })[0];
      if (o) return [o].concat(h.filter(function (x) { return x !== o; }));
    }
    return h;
  }
  function matNames() {
    var seen = {}, out = [];
    Object.keys((cur && cur.inputs) || {}).forEach(function (k) {
      var v = cur.inputs[k]; if (typeof v !== 'string') return; v = v.trim();
      if (!v || !isNaN(+v) || v.length > 40 || /^(yes|no|wall|visible|left|right|skirting|doors?|full|strips?)\b/i.test(v) || /\//.test(v) || /^\{/.test(v) || k === 'layout_3d') return;
      if (!seen[v.toLowerCase()]) { seen[v.toLowerCase()] = 1; out.push(v); }
    });
    return out;
  }
  function cutTable() {
    var ref = cur && cur.res && cur.res.cut && sel && cur.res.cut[sel.key];
    var rows = cur && cur.rowsFn ? (function () { try { return cur.rowsFn() || []; } catch (e) { return []; } })() : [];
    if (!rows.length || !sel) return '';
    // rules-sheet rows (new 3D items) name the 3D pieces they are cut for
    var byKey = rows.filter(function (o) { return o.keys && o.keys.indexOf(sel.key) >= 0 && +o.qty > 0; });
    if (!ref && !byKey.length) return '';
    var up = function (s) { return String(s || '').trim().toUpperCase(); }, want = ((ref && ref.rows) || []).map(up);
    var got = byKey.length ? byKey : rows.filter(function (o) {
      if (ref.sub) return up(o.subItem) === up(ref.sub);
      return !o.subItem && want.indexOf(up(o.component)) >= 0;
    }).filter(function (o) { return +o.qty > 0; });
    if (!got.length) return '';
    var f = function (v) { return v == null || v === '' ? '-' : fmt(+v); };
    return '<table class="asm3d-pk"><tr><th>Part</th><th>Size</th><th>Qty</th></tr>' + got.map(function (o) {
      return '<tr><td>' + String(o.component).replace(/</g, '&lt;') + '</td><td>' + f(o.w) + ' \u00d7 ' + f(o.h) + '</td><td>' + o.qty + '</td></tr>';
    }).join('') + '</table>' + ((byKey.length ? /SHELF/.test(got.map(function (o) { return o.component; }).join()) : (ref.rows && /SHELF/.test(want.join()))) ? '<span>Qty = all pieces of this size in the item</span>' : '');
  }
  /* ── Materials (21 Dec): new-3D engines send no callouts, so they are made here from the cut list:
     one leader per material, from its biggest visible part to a label beside the unit. ── */
  var lastMat = '';
  function matCallouts(res) {
    var rows = cur && cur.rowsFn ? (function () { try { return cur.rowsFn() || []; } catch (e) { return []; } })() : [];
    var groups = {}, order = [];
    (res && res.parts || []).forEach(function (pt) {
      if (pt.key == null || pt.key === '' || /^(zone|knob)$/.test(pt.role)) return;
      if (!view.doors && /door|flap|shutter/i.test(pt.role + ' ' + (pt.tag || ''))) return;
      var key = String(pt.key), row = rows.filter(function (o) { return o.keys && o.keys.indexOf(key) >= 0 && +o.qty > 0; })[0];
      var m = row ? String(row.color || row.material || '').trim() : '';
      if (!m) return;
      var g = groups[m.toUpperCase()];
      if (!g) { g = groups[m.toUpperCase()] = { m: m, pt: pt, a: 0, names: {} }; order.push(g); }
      var a = (pt.w || 0) * (pt.h || 0); if (a > g.a) { g.a = a; g.pt = pt; }
      var nm = String(pt.tag || pt.role).replace(/\s*\(.*\)\s*$/, '').replace(/\s*\d+$/, '').toLowerCase();
      g.names[nm] = (g.names[nm] || 0) + 1;
    });
    var W = (cur && cur.res && cur.p) ? cur.p.W : 0, out = [], side = { l: 0, r: 0 };
    order.slice(0, 8).forEach(function (g) {
      var pt = g.pt, left = pt.x < 0, s = left ? 'l' : 'r', n = side[s]++;
      var hw = Math.max(W, Math.abs(pt.x) * 2 + (pt.w || 0)) / 2;
      var names = Object.keys(g.names).sort(function (a, b) { return g.names[b] - g.names[a]; }).slice(0, 2).join(', ');
      var top = (res.H || (cur && cur.p && cur.p.H) || 2000);
      out.push({ text: g.m + ' \u00b7 ' + names,
        from: [pt.x, pt.y, pt.z + (pt.d || 0) / 2 + 1],
        to: [(left ? -1 : 1) * (hw + 260), top - 120 - n * 190, pt.z + (pt.d || 0) / 2] });
    });
    lastMat = out.map(function (c) { return c.text; }).join('|');
    return out;
  }
  function rowsChanged() {
    if (sel && cur) paintSel();
    // material labels come from the cut list too: redraw them when it changed
    if (cur && view.mat && cur.res && !(cur.res.callouts && cur.res.callouts.length)) { var was = lastMat; matCallouts(cur.res); if (lastMat !== was) { rebuild(); return; } }
    // the cut widths come with the cut list: redraw the width tags when they changed
    // (30 Dec fix: shelfWidths() itself sets lastShw, so it must be read first — before, this never redrew
    //  and the tags kept the sizes of an earlier cut list, e.g. typing ply 2 → 20 left the "2" widths)
    if (cur && view.shw && !view.doors && cur.res) { var was2 = lastShw; shelfWidths(cur.res); if (lastShw !== was2) rebuild(); }
  }

  /* ── Shelf widths (15 Dec): every shelf's cut width (from the cut list; the 3D board width
     until the cut list has come back) on its front edge. Typing one moves the partition beside it. ── */
  var lastShw = '';
  function shwSig(a) { return a.map(function (s) { return s.key + ':' + s.text; }).join('|'); }
  function shelfWidths(res) {
    var rows = cur && cur.rowsFn ? (function () { try { return cur.rowsFn() || []; } catch (e) { return []; } })() : [];
    var out = [];
    (res && res.parts || []).forEach(function (pt) {
      if (!(pt.role === 'shelf' || pt.role === 'halfshelf') || pt.pivot || !(pt.w > 60)) return;
      if (!/shelf/i.test(String(pt.tag || ''))) return;          // drawer and locker boards are not shelves
      var key = pt.move === 'lv' && pt.key != null ? String(pt.key) : null;
      var row = key ? rows.filter(function (o) { return o.keys && o.keys.indexOf(key) >= 0 && +o.qty > 0 && /SHELF/i.test(String(o.component || '')); })[0] : null;
      // the cut list's side that runs along the shelf (W or H, whichever is nearer the board's width)
      var cw = row ? (Math.abs(+row.w - pt.w) <= Math.abs(+row.h - pt.w) ? +row.w : +row.h) : pt.w; if (!(cw > 0)) cw = pt.w;
      var x0 = pt.x - pt.w / 2, x1 = pt.x + pt.w / 2;
      out.push({ key: key, x0: x0 + 4, x1: x1 - 4, lx: x0 + pt.w * 0.68, y: pt.y + pt.h / 2 + 22, z: pt.z + pt.d / 2 + 2,
                 text: String(Math.round(cw * 10) / 10), cut: cw, w: pt.w });
    });
    lastShw = shwSig(out);
    return out;
  }
  /* ── Front layout (16 Dec): the editor panel for kitchen base units. It shows what the engine has
     (getFront) after every rebuild and sends each change back (setFront), so 3D, cut list and panel agree. ── */
  function syncFront() {
    var fb = barEl && barEl.querySelector('[data-k="front"]');
    var fl = null;
    try { fl = cur && cur.def && cur.def.getFront && window.ASM3DFront ? cur.def.getFront(cur.state) : null; } catch (e) { fl = null; }
    if (fb) fb.style.display = fl ? '' : 'none';
    if (!frontEl) return;
    if (!fl || !view.front) { frontEl.style.display = 'none'; return; }
    window.ASM3DFront.render(frontEl, fl, {
      set: function (o) {
        remember();
        var ok = cur.def.setFront(cur.state, o);
        if (ok !== true) { if (cur.def.snapshot) hist.pop(); return ok || 'That front does not fit.'; }
        rebuild(); syncBack(); paintSel();
        return true;
      },
      reset: function () { remember(); cur.def.resetFront(cur.state); rebuild(); syncBack(); paintSel(); },
      close: function () { view.front = false; var b = barEl.querySelector('[data-k="front"]'); if (b) b.classList.remove('on'); frontEl.style.display = 'none'; }
    });
  }
  function shwTo(s, v) {
    if (!s.key || !cur || !cur.def || !cur.def.setShelfW) return;
    var want = v - s.cut; if (Math.abs(want) < 0.5) return;
    function boardW() { var p0 = (cur.res && cur.res.parts || []).filter(function (pt) { return (pt.role === 'shelf' || pt.role === 'halfshelf') && String(pt.key) === s.key && /shelf/i.test(String(pt.tag || '')); })[0]; return p0 ? p0.w : null; }
    var w0 = boardW(); if (w0 == null) return;
    remember();
    var dx = want, msg = null;
    for (var pass = 0; pass < 3; pass++) {
      var ok = cur.def.setShelfW(cur.state, s.key, dx);
      if (typeof ok === 'string' || ok !== true) { msg = typeof ok === 'string' ? ok : null; if (pass === 0) { if (cur.def.snapshot) hist.pop(); if (msg && notesEl) notesEl.insertAdjacentHTML('afterbegin', '<div class="asm3d-note warn">' + msg + '</div>'); return; } break; }
      rebuild();
      var w1 = boardW(); if (w1 == null) break;
      dx = want - (w1 - w0); if (Math.abs(dx) < 0.5) break;
    }
    rebuild(); syncBack(); paintSel();
    if (msg && notesEl) notesEl.insertAdjacentHTML('afterbegin', '<div class="asm3d-note warn">' + msg + '</div>');
  }

  function select(u) {
    if (u && u.move) {
      if (sameAsSel(u)) { paintSel(); return; }
      sel = { move: u.move, key: u.key, tag: u.tag, lo: u.lo, hi: u.hi,
              lineYs: u.lineYs, noV: u.noV, noL: u.noL, row: u.row, note: u.note };
    } else {
      if (!sel) { hideMenu(); return; }
      sel = null;
    }
    hideMenu();
    paintSel();
  }

  /* ── move-by box ─────────────────────────────────────────────────
     Opens beside the hand when a shelf is released after a drag, or clicked.
     "Up by / Down by" a typed distance, in the unit chosen at the top. */
  function unitAbbr() {
    try { return { mm: 'mm', cm: 'cm', m: 'm', in: 'in', in_frac: 'in', ft_in: 'ft-in', ft_in_frac: 'ft-in' }[UNITS.get()] || 'mm'; }
    catch (e) { return 'mm'; }
  }
  function toMM(v) {
    try { if (window.UNITS && UNITS.toMM) return +UNITS.toMM(v); } catch (e) {}
    return parseFloat(v);
  }
  function fmt(mm) {
    try { if (window.UNITS && UNITS.fromMM) return UNITS.fromMM(mm); } catch (e) {}
    return String(Math.round(mm));
  }
  function selMesh() {
    for (var i = 0; i < movables.length; i++) if (sameAsSel(movables[i].userData)) return movables[i];
    return null;
  }
  function engFields() {
    if (!sel || !cur || !cur.def || !cur.def.fields) return [];
    try { return cur.def.fields(cur.state, sel, cur.res) || []; } catch (e) { return []; }
  }
  function canMoveBy() {
    if (!sel || !cur || !cur.def || !cur.def.drag || sel.noV || sel.lo == null) return false;
    var u = selMesh() && selMesh().userData;
    return !!u && !(u.lineYs && u.lineYs.length);       // drawers snap to rows: no free distance
  }
  function hideMove() { if (mvEl) { mvEl.style.display = 'none'; mvEl.innerHTML = ''; } }
  function showMove(cx, cy) {
    var flds = engFields(), canMv = canMoveBy();
    var canRm = !!(cur && cur.def && cur.def.remove && sel && sel.move !== 'info');
    if (!mvEl || !wrap || (!canMv && !flds.length && !canRm)) { hideMove(); return; }
    var u = unitAbbr();
    mvEl.innerHTML =
      '<div class="hd"><b>' + (sel.tag || 'Shelf') + (canMv ? ' \u00b7 move by' : '') + '</b><span>' + u + '</span>' +
      '<button class="x" title="Close">\u2715</button></div>' +
      (canMv ? '<div class="rw"><span>Up by</span><input type="text" inputmode="decimal" data-dir="1" placeholder="0">' +
      '<button data-go="1">Move \u2191</button></div>' +
      '<div class="rw"><span>Down by</span><input type="text" inputmode="decimal" data-dir="-1" placeholder="0">' +
      '<button data-go="-1">Move \u2193</button></div>' : '') +
      flds.map(function (f, i) {
        if (f.type === 'choice') {
          return '<div class="rw"><span>' + f.label + '</span>' + f.options.map(function (o) {
            return '<button class="ch' + (String(f.value) === String(o[0]) ? ' on' : '') + '" data-ch="' + i + '" data-v="' + o[0] + '">' + o[1] + '</button>';
          }).join('') + '</div>';
        }
        return '<div class="rw"><span>' + f.label + '</span><input type="text" inputmode="decimal" data-fld="' + i + '" value="' +
          (f.mm ? fmt(f.value) : f.value) + '"><button data-set="' + i + '">Set</button></div>';
      }).join('') +
      (cur.def.remove && sel.move !== 'info' ? '<div class="rw"><button class="rm" data-rm="1">Remove</button>' +
        (cur.def.restore ? '<button data-undo="1">Undo</button>' : '') + '<span class="k">Delete · Ctrl+Z</span></div>' : '') +
      '<div class="ms">' + (canMv ? 'Enter = move \u00b7 ' : '') + 'Esc = close</div>';
    mvEl.querySelector('.x').onclick = hideMove;
    Array.prototype.forEach.call(mvEl.querySelectorAll('[data-set]'), function (b) {
      b.onclick = function () {
        var f = flds[+b.dataset.set], inp = mvEl.querySelector('input[data-fld="' + b.dataset.set + '"]');
        var v = f.mm ? toMM(String(inp.value).trim()) : parseFloat(inp.value);
        var ms = mvEl.querySelector('.ms');
        var ok = change(function () { return cur.def.setField(cur.state, sel, f.id, v, cur.res); });
        if (ok === true) { if (ms) { ms.textContent = f.label + ' set'; ms.classList.remove('bad'); } }
        else if (ms) { ms.textContent = (typeof ok === 'string') ? ok : 'Could not set that'; ms.classList.add('bad'); }
      };
    });
    // a typed value applies on Enter as well as on Set
    Array.prototype.forEach.call(mvEl.querySelectorAll('input[data-fld]'), function (inp) {
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = mvEl.querySelector('[data-set="' + inp.dataset.fld + '"]'); if (b) b.click(); } });
    });
    Array.prototype.forEach.call(mvEl.querySelectorAll('[data-ch]'), function (b) {
      b.onclick = function () {
        var f = flds[+b.dataset.ch], xy = { x: cx, y: cy };
        if (change(function () { return cur.def.setField(cur.state, sel, f.id, b.dataset.v, cur.res); }) === true) showMove(xy.x, xy.y);
      };
    });
    var rmb = mvEl.querySelector('[data-rm]'); if (rmb) rmb.onclick = function () { removeSel(); };
    var unb = mvEl.querySelector('[data-undo]'); if (unb) unb.onclick = function () { hideMove(); undo(); };
    Array.prototype.forEach.call(mvEl.querySelectorAll('[data-go]'), function (b) {
      b.onclick = function () { moveBy(+b.dataset.go, mvEl.querySelector('input[data-dir="' + b.dataset.go + '"]')); };
    });
    var pr = wrap.getBoundingClientRect();
    mvEl.style.display = 'block';
    mvEl.style.left = '0px'; mvEl.style.top = '0px';
    var mw = mvEl.offsetWidth, mh = mvEl.offsetHeight;
    var x = (cx - pr.left) + 22, y = (cy - pr.top) - mh / 2;
    if (x + mw > pr.width - 4) x = (cx - pr.left) - mw - 22;
    mvEl.style.left = Math.max(4, Math.min(pr.width - mw - 4, x)) + 'px';
    mvEl.style.top = Math.max(4, Math.min(pr.height - mh - 4, y)) + 'px';
  }
  /* A shelf gap typed on the 3D: the piece above moves (or, if it can't, the one below),
     measured and corrected like the move box, so the gap really becomes the typed number. */
  /* Shelf spaces (29 Dec): typed heights lock, "= Equal" under each bay, or pick some boxes and make them equal.
     The engine does the work (gapInfo / gapSet / gapLock / gapEqual); an engine without them keeps the plain boxes. */
  var gapPick = [], gapMode = false, gapEl = null, gapT = 0;      // gapMode: Select is on
  function gapList(res) {
    var gs = (view.gaps && !view.doors && window.ASM3DNotes.shelfGaps) ? window.ASM3DNotes.shelfGaps(res) : [];
    if (!gs.length || !cur.def.gapInfo) { gapPick = []; gapMode = false; return { gaps: gs, eqs: [] }; }
    var inf = cur.def.gapInfo(cur.state, gs), col = {}, eqs = [], have = {};
    gs.forEach(function (g, i) {
      var f = inf[i]; if (!f || have[f.id]) return; have[f.id] = 1;
      g.id = f.id; g.locked = f.locked; g.run = f.run; g.picked = gapPick.indexOf(f.id) >= 0;
      var k = Math.round(g.x); (col[k] = col[k] || []).push(g);
    });
    gapPick = gapPick.filter(function (id) { return have[id]; });
    Object.keys(col).forEach(function (k) {
      var c = col[k], runs = {}; c.forEach(function (g) { if (!g.locked) runs[g.run] = (runs[g.run] || 0) + 1; });
      if (!Object.keys(runs).some(function (r) { return runs[r] > 1; })) return;
      var all = gs.filter(function (g) { return Math.round(g.x) === +k; }), lo = Math.min.apply(null, all.map(function (g) { return g.y0; }));
      eqs.push({ x: +k, y: Math.min(lo - 60, 20), z: all[0].z, ids: c.map(function (g) { return g.id; }) });
    });
    return { gaps: gs, eqs: eqs };
  }
  function gapSay(t) {
    var m = wrap.querySelector('.asm3d-gmsg'); if (!m) { m = document.createElement('div'); m.className = 'asm3d-gmsg'; m.setAttribute('role', 'status'); wrap.appendChild(m); }
    m.style.cssText = 'position:absolute;left:50%;top:70px;transform:translateX(-50%);z-index:26;max-width:min(420px,92%);background:#7a1f2b;color:#fff;border-radius:9px;padding:9px 13px;font:600 13px Inter,system-ui,sans-serif;box-shadow:0 6px 18px #0008';
    m.textContent = t; clearTimeout(gapT); gapT = setTimeout(function () { m.remove(); }, 5000);
  }
  function gapDo(fn) { var ok = change(fn); if (ok !== true) { rebuild(); if (typeof ok === 'string') gapSay(ok); } return ok; }
  function gapBar(gs) {
    var s = gs.filter(function (g) { return g.picked; });
    if (!gapMode) { if (gapEl) { gapEl.remove(); gapEl = null; } return; }
    if (!gapEl) { gapEl = document.createElement('div'); gapEl.className = 'asm3d-gsel'; ['pointerdown', 'mousedown', 'wheel'].forEach(function (ev) { gapEl.addEventListener(ev, function (e) { e.stopPropagation(); }); }); }
    if (gapEl.parentNode !== wrap) wrap.appendChild(gapEl);
    var tot = s.reduce(function (a, g) { return a + g.gap; }, 0), allLk = s.length > 0 && s.every(function (g) { return g.locked; }), B = 'border:0;border-radius:8px;padding:7px 12px;font:800 13px Inter,system-ui,sans-serif;cursor:pointer;';
    gapEl.style.cssText = 'position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:25;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;align-items:center;width:max-content;max-width:96%;background:#1b1e23;border:1px solid #ECB22E;border-radius:12px;color:#fff;font:600 13px Inter,system-ui,sans-serif;padding:8px 10px;box-shadow:0 6px 20px #000a';
    gapEl.innerHTML = (s.length ? '<span>' + s.length + (s.length > 1 ? ' spaces' : ' space') + ' · <b style="color:#ECB22E">' + Math.round(tot) + '</b> total</span>' : '<span>Tap the heights you want equal</span>') +
      (s.length > 1 ? '<button type="button" data-g="eq" style="' + B + 'background:#ECB22E;color:#1b1e23">= Make equal (' + Math.round(tot / s.length) + ')</button>' : s.length ? '<span style="color:#b9c0c8">Tap one more</span>' : '') +
      (s.length ? '<button type="button" data-g="lk" style="' + B + 'background:#34383e;color:#fff">' + (allLk ? 'Unlock' : 'Lock') + '</button>' : '') + '<button type="button" data-g="x" aria-label="Clear selection" style="' + B + 'background:#34383e;color:#fff">✕</button>';
    var ids = s.map(function (g) { return g.id; });
    gapEl.onclick = function (e) {
      var b = e.target.closest('[data-g]'), a = b && b.dataset.g; if (!a) return;
      if (a === 'x') { gapPick = []; gapMode = false; rebuild(); return; }
      var keep = gapPick.slice(); gapPick = []; gapMode = false;
      if (gapDo(function () { return a === 'eq' ? cur.def.gapEqual(cur.state, ids, true) : cur.def.gapLock(cur.state, ids, !allLk); }) !== true) { gapPick = keep; gapMode = true; rebuild(); }
    };
  }
  function gapTo(g, v) {
    if (g.id && cur.def.gapSet) { gapDo(function () { return cur.def.gapSet(cur.state, g.id, v); }); return; }
    var want = v - g.gap; if (Math.abs(want) < 0.5) return;
    function find(u) { for (var i = 0; i < movables.length; i++) { var d0 = movables[i].userData; if (u && d0.move === u.move && String(d0.key) === String(u.key) && !d0.noV && d0.lo != null && !(d0.lineYs && d0.lineYs.length)) return movables[i]; } return null; }
    var tries = [[g.up, want], [g.dn, -want]], done = false;
    remember();
    for (var t = 0; t < tries.length && !done; t++) {
      var u = tries[t][0], w = tries[t][1], m = find(u); if (!m) continue;
      var c0 = m.position.y, target = c0 + w, d = { move: u.move, key: u.key, lo: m.userData.lo, hi: m.userData.hi };
      for (var pass = 0; pass < 3; pass++) {
        cur.def.drag(cur.state, d, target); rebuild();
        m = find(u); if (!m) break;
        var got = m.position.y - c0; if (Math.abs(got - w) < 0.5) break;
        target += (w - got); d.lo = m.userData.lo; d.hi = m.userData.hi;
      }
      m = find(u); if (m && Math.abs(m.position.y - c0) > 0.5) done = true;
    }
    syncBack();
    if (!done && notesEl) notesEl.insertAdjacentHTML('afterbegin', '<div class="asm3d-note warn">That gap can\u2019t change — nothing next to it can move.</div>');
  }
  function moveBy(dir, input) {
    var ms = mvEl && mvEl.querySelector('.ms');
    function say(t, bad) { if (ms) { ms.textContent = t; ms.classList.toggle('bad', !!bad); } }
    var mm = toMM(String(input && input.value || '').trim());
    if (!(mm > 0)) { say('Enter a distance first', true); if (input) input.focus(); return; }
    var m = selMesh(); if (!m || !canMoveBy()) { hideMove(); return; }
    var c0 = m.position.y, want = dir * mm;
    var d = { move: sel.move, key: sel.key, lo: m.userData.lo, hi: m.userData.hi, lineYs: m.userData.lineYs };
    // The engine is handed a height in its own terms; measure what moved and
    // correct once, so the shelf really travels the typed distance.
    var target = c0 + want;
    remember();
    for (var pass = 0; pass < 3; pass++) {
      cur.def.drag(cur.state, d, target);
      rebuild();
      m = selMesh(); if (!m) break;
      var got = m.position.y - c0;
      if (Math.abs(got - want) < 0.5) break;
      target += (want - got);
      d.lo = m.userData.lo; d.hi = m.userData.hi;
    }
    m = selMesh();
    var moved = m ? m.position.y - c0 : 0;
    if (m) { sel.lo = m.userData.lo; sel.hi = m.userData.hi; }
    if (input) input.value = '';
    syncBack();
    if (Math.abs(moved) < 0.5) say('Can\u2019t go further ' + (dir > 0 ? 'up' : 'down'), true);
    else if (Math.abs(Math.abs(moved) - mm) >= 0.5) say('Stopped at the limit: moved ' + fmt(Math.abs(moved)) + ' ' + unitAbbr(), true);
    else say('Moved ' + (dir > 0 ? 'up ' : 'down ') + fmt(mm) + ' ' + unitAbbr());
  }

  function hideMenu() { if (menuEl) { menuEl.style.display = 'none'; menuEl.innerHTML = ''; } }

  function showMenu(e) {
    if (!menuEl || !sel || !cur || !cur.def) return;
    var list = [];
    if (cur.def.targets) {
      try { list = cur.def.targets(cur.state, sel, cur.res, cur.p) || []; }
      catch (err) { list = []; }
    }
    menuEl.innerHTML = '';
    var h = el('div', 'hd', 'Move \u00b7 ' + (sel.tag || sel.move));
    menuEl.appendChild(h);
    if (!list.length && !cur.def.remove) {
      menuEl.appendChild(el('div', 'none', 'This part has nowhere else to go.'));
    } else {
      list.forEach(function (o) {
        var b = el('button', (o.current ? 'cur' : null), o.label +
          (o.current ? ' <span class="tick">\u25cf here</span>' : ''));
        if (o.disabled || o.current) b.disabled = true;
        b.onclick = function () {
          hideMenu();
          if (!cur.def.moveTo) return;
          change(function () { return cur.def.moveTo(cur.state, sel, o.id, cur.res); });
        };
        menuEl.appendChild(b);
      });
    }
    if (cur.def.remove && sel.move !== 'info') {
      var rb = el('button', 'rm', 'Remove this part');
      rb.onclick = function () { hideMenu(); removeSel(); };
      menuEl.insertBefore(rb, menuEl.children[1] || null);
    }
    // Placed against the wrapper, then pulled back inside it if it would spill.
    var pr = wrap.getBoundingClientRect();
    menuEl.style.display = 'block';
    menuEl.style.left = '0px'; menuEl.style.top = '0px';
    var mw = menuEl.offsetWidth, mh = menuEl.offsetHeight;
    var x = e.clientX - pr.left, y = e.clientY - pr.top;
    menuEl.style.left = Math.max(4, Math.min(pr.width - mw - 4, x)) + 'px';
    menuEl.style.top = Math.max(4, Math.min(pr.height - mh - 4, y)) + 'px';
  }

  function removeSel() {
    if (!sel || !cur || !cur.def || !cur.def.remove || sel.move === 'info') return;
    var u = sel;
    if (change(function () { return cur.def.remove(cur.state, u, cur.p); }) === true) { sel = null; hideMove(); paintSel(); }
  }
  function showAddMenu(e, zk, pt) {
    if (!menuEl || !cur || !cur.def || !cur.def.addMenu) return;
    var m = null;
    try { m = cur.def.addMenu(cur.state, zk, pt, cur.res, cur.p); } catch (err) { m = null; }
    if (!m || !m.list || !m.list.length) { hideMenu(); return; }
    menuEl.innerHTML = '';
    menuEl.appendChild(el('div', 'hd', m.title || 'Add'));
    m.list.forEach(function (o) {
      var b = el('button', null, o.label);
      b.onclick = function () { hideMenu(); change(function () { return cur.def.add(cur.state, o.id, cur.p); }); };
      menuEl.appendChild(b);
    });
    var pr = wrap.getBoundingClientRect();
    menuEl.style.display = 'block'; menuEl.style.left = '0px'; menuEl.style.top = '0px';
    var mw = menuEl.offsetWidth, mh = menuEl.offsetHeight;
    menuEl.style.left = Math.max(4, Math.min(pr.width - mw - 4, e.clientX - pr.left)) + 'px';
    menuEl.style.top = Math.max(4, Math.min(pr.height - mh - 4, e.clientY - pr.top)) + 'px';
  }

  var ray = null, mouse = null;

  /* ── drag ────────────────────────────────────────────────────────── */
  /* The viewer can sit inside an iframe or a scrolled panel, where a mouseup
     released outside never arrives and the drag would stay live for ever.
     Pointer capture guarantees the release, and the extra listeners below are
     belt and braces for the cases capture itself is lost. */

  var dragging = null, dragPtr = null, dragPending = false, downXY = null;
  var dPlane = null, dPt = null, dNorm = null;

  /* A drag that changed an input (the drawer line → hanger space) is written back to the item,
     so the cutlist follows the 3D. The view (asm-3d-view.js) puts it into the input box. */
  /* Engine input names → the item's real input keys. `raw` marks a count (no unit conversion). */
  function mapOut(def, inputs, io) {
    var out = [];
    Object.keys(io || {}).forEach(function (name) {
      var spec = def.inputs && def.inputs[name], from = (spec && spec.from) || [name];
      var have = Object.keys(inputs || {}), key = null;
      from.some(function (f) { key = have.find(function (k) { return k.toLowerCase() === String(f).toLowerCase(); }) || null; return !!key; });
      if (key) out.push({ key: key, value: io[name], raw: !!(spec && spec.raw) });
    });
    return out;
  }
  var _writing = false;      // a write-back re-enters update(); it must not start another one
  function writeBack(io) {
    var list = mapOut(cur.def, cur.inputs, io);
    _writing = true;
    try {
      list.forEach(function (d) {
        if (cur.def.syncs) d.quiet = true;        // a count the 3D changed: no "hanger space" toast
        try { window.dispatchEvent(new CustomEvent('asm3d:input', { detail: d })); } catch (e) {}
      });
    } finally { _writing = false; }
  }
  /* Engines with `syncs: true` keep hidden inputs in step with the 3D after EVERY change
     (menu, move box, typed values), not only at the end of a drag. */
  function syncBack() {
    if (!_writing && cur && cur.def && cur.def.syncs && cur.res && cur.res.inputsOut) writeBack(cur.res.inputsOut);
  }
  function endDrag() {
    if (!dragging && dragPtr === null) return;
    if (dragging && cur && cur.def) {
      try { rebuild(); var io = cur.res && cur.res.inputsOut; if (io) writeBack(io); } catch (e) {}
    }
    if (dragging && lastXY) {
      var dd = dragging, xy = lastXY;
      lastXY = null;
      setTimeout(function () {
        for (var i = 0; i < movables.length; i++) {
          var u = movables[i].userData;
          if (u.move === dd.move && String(u.key) === String(dd.key)) { select(u); break; }
        }
        if (!(cur && cur.def && cur.def.where)) showMove(xy.x, xy.y);
      }, 0);
    }
    dragging = null; dragPending = false;
    canvas.style.cursor = '';
    controls.enabled = true;
    if (dragPtr !== null) {
      try { canvas.releasePointerCapture(dragPtr); } catch (e) { /* already gone */ }
      dragPtr = null;
    }
  }

  function refreshDragRefs() {
    if (!dragging) return;
    for (var i = 0; i < movables.length; i++) {
      var u = movables[i].userData;
      if (u.move === dragging.move && String(u.key) === String(dragging.key)) {
        dragging.lo = u.lo; dragging.hi = u.hi; dragging.lineYs = u.lineYs;
        return;
      }
    }
  }

  function castAt(e) {
    var r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(mouse, camera);
  }

  function wireInput() {
    ray = new THREE.Raycaster(); mouse = new THREE.Vector2();
    dPlane = new THREE.Plane(); dPt = new THREE.Vector3(); dNorm = new THREE.Vector3();

    // Cursor only — nothing is armed and the orbit is never disabled by a
    // hover, so the view stays free until a press actually lands on a part.
    canvas.addEventListener('mousemove', function (e) {
      if (dragging || e.buttons !== 0) return;
      castAt(e);
      var h = pickHits(ray.intersectObjects(movables, false));
      canvas.style.cursor = h.length ? (h[0].object.userData.noV ? 'pointer' : 'ns-resize') : '';
    });

    // Double click (mouse) or double tap (touch) anywhere on the 3D: go full screen / come back.
    canvas.addEventListener('dblclick', function (e) { e.preventDefault(); setFull(!isFull()); });
    var tapT = 0, tapX = 0, tapY = 0, tapDown = null;
    canvas.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') tapDown = { x: e.clientX, y: e.clientY, t: Date.now() }; });
    canvas.addEventListener('pointerup', function (e) {
      if (e.pointerType !== 'touch' || !tapDown) return;
      var moved = Math.hypot(e.clientX - tapDown.x, e.clientY - tapDown.y) > 12, held = Date.now() - tapDown.t > 350;
      tapDown = null;
      if (moved || held) { tapT = 0; return; }
      var now = Date.now();
      if (now - tapT < 320 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 40) { tapT = 0; setFull(!isFull()); return; }
      tapT = now; tapX = e.clientX; tapY = e.clientY;
    });
    canvas.addEventListener('pointerdown', function (e) {
      hideMenu(); hideMove(); lastXY = null;
      if (notesEl) { notesEl.classList.remove('open'); }
      if (noteBtn) { noteBtn.classList.remove('on'); }
      // Where the press started, so pointerup can tell a click from a drag.
      downXY = { x: e.clientX, y: e.clientY };
      lastPT = e.pointerType || 'mouse'; lpFired = false; lpCancel();
      if (e.button !== 0) return;
      if (lastPT === 'touch' && e.isPrimary) {
        lpXY = { x: e.clientX, y: e.clientY };
        lpTimer = setTimeout(function () { lpTimer = null; lpFired = true; controls.enabled = true; if (dragging) endDrag(); fireContext(lpXY.x, lpXY.y); }, 500);
      }
      // Raycast at the press itself. Nothing is armed by hovering any more, so
      // a press can only ever pick up the part actually under the pointer.
      castAt(e);
      var hit = pickHits(ray.intersectObjects(movables, false));
      if (!hit.length) { controls.enabled = true; return; }   // orbit the room
      var obj = hit[0].object, u = obj.userData;
      // noV parts (a full-height vertical, a drawer pinned to its row) have no
      // height to drag, so the press is left to OrbitControls and only the
      // click-to-select on pointerup applies.
      if (!u.move || u.noV) { controls.enabled = true; return; }
      // touch: only the part already selected is dragged; anything else, the finger turns the view
      if (lastPT === 'touch' && !(sel && sel.move === u.move && sel.key === u.key)) { controls.enabled = true; return; }
      if (lastPT === 'touch') lpCancel();          // holding the selected part starts a drag, not a long-press
      e.preventDefault(); e.stopPropagation();   // capture phase: beat OrbitControls
      controls.enabled = false;
      camera.getWorldDirection(dNorm);
      dPlane.setFromNormalAndCoplanarPoint(dNorm, obj.position.clone());
      dragging = { move: u.move, key: u.key, lo: u.lo, hi: u.hi, lineYs: u.lineYs };
      dragPtr = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* unsupported */ }
      canvas.style.cursor = 'grabbing';
    }, true);

    canvas.addEventListener('pointermove', function (e) {
      if (lpTimer && lpXY && Math.abs(e.clientX - lpXY.x) + Math.abs(e.clientY - lpXY.y) > 10) lpCancel();
      if (!dragging) return;
      if (e.buttons === 0) { endDrag(); return; }   // released where we never heard
      lastXY = { x: e.clientX, y: e.clientY };
      castAt(e);
      if (!ray.ray.intersectPlane(dPlane, dPt)) return;
      if (!dragging._mem) { dragging._mem = true; remember(); }    // undo goes back to before the drag
      if (cur.def.drag) cur.def.drag(cur.state, dragging, dPt.y, dPt.x);
      if (!dragPending) {                            // one rebuild per frame
        dragPending = true;
        requestAnimationFrame(function () {
          dragPending = false;
          if (!dragging) return;
          rebuild(); refreshDragRefs();
        });
      }
    });

    // A press that did not travel is a click, and a click selects. Registered
    // before endDrag so the selection is set whatever endDrag clears.
    canvas.addEventListener('pointerup', function (e) {
      lpCancel();
      if (lpFired) { lpFired = false; downXY = null; return; }   // the long-press already opened the menu
      if (e.button !== 0 || !downXY) return;
      var moved = Math.abs(e.clientX - downXY.x) + Math.abs(e.clientY - downXY.y);
      downXY = null;
      if (moved > (lastPT === 'touch' ? 12 : 5)) return;          // that was a drag
      if (addMode) { setAddMode(false); fireContext(e.clientX, e.clientY); return; }
      if (view.drill && window.ASMDrill3D && ASMDrill3D.click(THREE, camera, canvas, e.clientX, e.clientY, rebuild)) { select(null); return; }
      castAt(e);
      var h = pickHits(ray.intersectObjects(movables, false));
      // NOTHING is stopped here. OrbitControls listens for pointermove and
      // pointerup on the DOCUMENT, not on the canvas, so swallowing this event
      // left its drag armed and the model kept orbiting with the bare mouse.
      select(h.length ? h[0].object.userData : null);
      // engines whose selection card holds the settings (new 3D items) do not need the pop-up as well
      if (h.length && !(cur && cur.def && cur.def.where)) showMove(e.clientX, e.clientY);
    });

    canvas.addEventListener('pointercancel', function () { lpCancel(); });
    // iPhone: no callout / text selection on a long-press over the 3D
    canvas.style.webkitTouchCallout = 'none'; canvas.style.webkitUserSelect = 'none'; canvas.style.userSelect = 'none'; canvas.style.touchAction = 'none';
    canvas.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      if (lastPT === 'touch' && !e._ours) return;    // the phone's own long-press menu: ours is opened by the timer
      castAt(e);
      var all = ray.intersectObjects(movables.concat(zoneHits), false), h = [];
      // what the right-click is for: a part inside (shelf, drawer …) in front of the empty space behind it,
      // else that empty space (through doors, fronts and carcass boards), else a front / board itself
      var uIn = function (x) { var u = x.object.userData; return !u.zone && !FRONTS[u.move] && u.move !== 'info'; };
      var pIn = all.filter(uIn)[0], zIn = all.filter(function (x) { return x.object.userData.zone; })[0];
      if (pIn && (!zIn || pIn.distance <= zIn.distance + 1)) h = [pIn];
      else if (zIn) h = [zIn];
      else h = all;
      if (h.length && h[0].object.userData.zone) {        // an empty space: what can go there
        select(null);
        return showAddMenu(e, h[0].object.userData.zone, h[0].point);
      }
      if (h.length) select(h[0].object.userData);   // right-click also selects
      if (!sel) { hideMenu(); return; }
      if (sel.move === 'info') { hideMenu(); showMove(e.clientX, e.clientY); return; }
      showMenu(e);
    });

    document.addEventListener('fullscreenchange', function () { if (root && !document.fullscreenElement) root.classList.remove('asm3d-full'); paintFull(); setTimeout(resize, 60); });
    document.addEventListener('pointerdown', function (e) {
      if (!moreEl || !moreEl.classList.contains('open') || moreEl.contains(e.target) || (viewBtn && viewBtn.contains(e.target))) return;
      moreEl.classList.remove('open'); if (viewBtn) viewBtn.classList.remove('on');
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { hideMenu(); hideMove(); select(null); if (root && root.classList.contains('asm3d-full')) setFull(false); }
      var tg = e.target && e.target.tagName, typing = tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT' || (e.target && e.target.isContentEditable);
      if (typing || !cur || !wrap || !wrap.isConnected) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel && cur.def.remove) { e.preventDefault(); removeSel(); }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && String(e.key).toLowerCase() === 'z' && cur.def.restore && hist.length) { e.preventDefault(); undo(); }
      if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey && document.documentElement.classList.contains('ui3d') &&
          root && root.offsetParent !== null) { e.preventDefault(); setFull(!isFull()); }
    });
    window.addEventListener('scroll', hideMenu, true);

    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('lostpointercapture', endDrag);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    // A button released anywhere, including over another element or outside
    // the window, must not leave the drag armed.
    window.addEventListener('mouseup', endDrag);
    window.addEventListener('blur', endDrag);
    document.addEventListener('visibilitychange', function () { if (document.hidden) endDrag(); });
    window.addEventListener('resize', resize);
  }

  /* ── public API ──────────────────────────────────────────────────── */

  // A Master Sheet rule cell may name a variant: "cab:4h" loads the "cab"
  // engine and hands it "4h", so one engine can cover a family of items.
  function splitRule(code) {
    var c = String(code || '').trim().toLowerCase();
    var i = c.indexOf(':');
    return (i < 0) ? { code: c, arg: '' } : { code: c.slice(0, i), arg: c.slice(i + 1) };
  }

  function register(code, def) {
    if (!code || !def || typeof def.solve !== 'function') return;
    REG[code] = def;
  }

  function available(code) {
    if (!code) return false;
    var base = splitRule(code).code;
    if (REG[base]) return true;
    var M = window.ASM3D_RULES;
    return !!(M && M.files && M.files[base]);
  }

  function msg(mount, title, body) {
    injectCss();
    mount.innerHTML = '<div class="asm3d-wrap"><div class="asm3d-msg"><div><b>' +
      title + '</b>' + (body || '') + '</div></div></div>';
  }

  function spinner(mount, text) {
    injectCss();
    mount.innerHTML = '<div class="asm3d-wrap"><div class="asm3d-msg"><div>' +
      '<div class="asm3d-spin"></div>' + text + '</div></div></div>';
  }

  /* ctx = { ruleCode, inputs, item }  — inputs is the flat SBS key/value object */
  var lastCam = null;
  function open(mount, ctx) {
    if (!mount) return Promise.resolve(false);
    var code = ctx && ctx.ruleCode;
    if (!available(code)) {
      msg(mount, 'No 3D for this item',
        'Add a rule code in the Master Sheet to switch this item to a live 3D model.');
      return Promise.resolve(false);
    }
    spinner(mount, 'Loading 3D…');
    var rule = splitRule(code);
    return loadThree()
      .then(function () { return loadRule(rule.code); })
      .then(function (def) {
        gapPick = []; gapMode = false;
        cur = { code: rule.code, variant: rule.arg, itemName: ctx.item || '', rowsFn: ctx.rows || null, instanceId: ctx.instanceId || null,
                def: def, inputs: ctx.inputs || {}, std3d: ctx.std3d || null,
                state: def.newState ? def.newState() : {}, ui: {} };
        buildShell(mount);
        buildBar(def);
        resize();
        hist = [];
        rebuild();
        if (lastCam && lastCam.id && lastCam.id === cur.instanceId) {
          camera.position.fromArray(lastCam.p); controls.target.fromArray(lastCam.t); controls.update();
        } else frameCamera();
        syncBack();                 // a syncing engine puts its hidden inputs right on open
        return true;
      })
      .catch(function (err) {
        msg(mount, 'Could not load the 3D view',
          '<span style="font-size:11px;opacity:.8">' +
          (err && err.message ? err.message : String(err)) + '</span>');
        return false;
      });
  }

  /* New SBS values for the item already open. Only keys whose value actually
     changed are reported to the rule engine, so it can reset any interaction
     state that the change invalidates (half-shelf placement, for one). */
  function update(inputs) {
    if (!cur || !cur.def) return;
    var before = resolve(cur.def.inputs, cur.inputs);
    cur.inputs = inputs || {};
    var after = resolve(cur.def.inputs, cur.inputs);
    if (isFull() && sizeEl && !sizeEl.contains(document.activeElement)) paintSize();
    if (cur.def.onInputChange) {
      Object.keys(after).forEach(function (k) {
        if (before[k] !== after[k]) cur.def.onInputChange(cur.state, k, after[k], before[k]);
      });
    }
    rebuild();
    syncBack();
  }

  /* The solved parts of an item WITHOUT a viewer — for the 2D elevations.
     When this very item is open in the 3D view its live result is returned
     instead, so a shelf the user dragged there shows in the drawings too.
     Rule engines are pure geometry: no Three.js is needed for this. */
  function solveOnly(ctx) {
    var code = ctx && ctx.ruleCode;
    if (!available(code)) return Promise.reject(new Error('no 3D rule for this item'));
    var rule = splitRule(code);
    return loadRule(rule.code).then(function (def) {
      if (!def.rawInputs && cur && cur.def === def && cur.res && cur.itemName === (ctx.item || '') &&
          JSON.stringify(resolve(def.inputs, cur.inputs)) === JSON.stringify(resolve(def.inputs, ctx.inputs || {}))) {
        return { res: cur.res, p: cur.p, live: true };
      }
      var p = resolve(def.inputs, ctx.inputs || {});
      ctlsOf(def, rule.arg).forEach(function (c) { p[c.id] = c.val; });
      p._variant = rule.arg;
      p._item = ctx.item || '';
      p._raw = ctx.inputs || {};
      if (ctx.std3d) p._std = ctx.std3d;
      var st = def.newState ? def.newState() : {};
      return { res: def.solve(p, st), p: p, live: false, def: def, state: st };
    });
  }

  /* For an engine with `syncs: true`: solve the item WITHOUT a viewer and return the inputs the
     solve would write back, as [{key, value, raw}]. Empty when nothing needs to change. */
  function syncInputs(ctx) {
    var code = ctx && ctx.ruleCode;
    if (!available(code)) return Promise.resolve([]);
    var rule = splitRule(code);
    return loadRule(rule.code).then(function (def) {
      if (!def.syncs) return [];
      var p = resolve(def.inputs, ctx.inputs || {});
      ctlsOf(def, rule.arg).forEach(function (c) { p[c.id] = c.val; });
      p._variant = rule.arg; p._item = ctx.item || ''; p._raw = ctx.inputs || {};
      var res = def.solve(p, def.newState ? def.newState() : {});
      return mapOut(def, ctx.inputs || {}, res && res.inputsOut);
    });
  }

  function close() {
    endDrag();
    hideMenu(); hideMove(); sel = null;
    if (group) clearGroup(group);
    if (selG) clearGroup(selG);
    if (roomG) clearGroup(roomG);
    if (annG) clearGroup(annG);
    if (labHost) labHost.innerHTML = '';
    labels = []; movables = [];
    if (root && root.parentElement) root.parentElement.removeChild(root);
    cur = null;
  }

  /* A PNG of the view exactly as it stands — same camera, same door/drawer
     positions, and with the dimension and material labels painted in.

     Those labels are HTML divs sitting OVER the canvas, not geometry in the
     scene, so toDataURL on its own returns the model with every chip missing:
     the yellow dimension lines come out, the 2000 / 520 figures on them do
     not, and neither do the material callouts. They are drawn back on here,
     at the same screen positions, in the same colours. */
  function roundRect(cx, x, y, w, h, r) {
    if (cx.roundRect) { cx.beginPath(); cx.roundRect(x, y, w, h, r); return; }
    cx.beginPath();
    cx.moveTo(x + r, y);
    cx.arcTo(x + w, y, x + w, y + h, r);
    cx.arcTo(x + w, y + h, x, y + h, r);
    cx.arcTo(x, y + h, x, y, r);
    cx.arcTo(x, y, x + w, y, r);
    cx.closePath();
  }

  function snapshot(maxW) {
    if (!renderer || !scene || !camera || !canvas) return '';
    try {
      renderer.render(scene, camera);
      var k = (maxW && canvas.width > maxW) ? maxW / canvas.width : 1;
      var cv = document.createElement('canvas');
      cv.width = Math.round(canvas.width * k);
      cv.height = Math.round(canvas.height * k);
      var cx = cv.getContext('2d');
      // the WebGL canvas draws straight onto the 2D one: synchronous, with no
      // Image decode to wait on (an <img> from a data URL is not decoded when
      // src is assigned, which would have produced a blank picture)
      cx.drawImage(canvas, 0, 0, cv.width, cv.height);

      var cr = canvas.getBoundingClientRect();
      var sx = cr.width ? cv.width / cr.width : 1;
      var sy = cr.height ? cv.height / cr.height : 1;
      if (labHost) {
        Array.prototype.forEach.call(labHost.children, function (e) {
          var txt = (e.textContent || '').trim();
          if (!txt) return;
          var cs = window.getComputedStyle(e);
          if (cs.display === 'none' || cs.visibility === 'hidden') return;
          var r = e.getBoundingClientRect();
          if (!r.width || !r.height) return;
          var x = (r.left - cr.left) * sx, y = (r.top - cr.top) * sy;
          var w = r.width * sx, h = r.height * sy;
          if (x + w < 0 || y + h < 0 || x > cv.width || y > cv.height) return;
          var dim = e.classList.contains('dim');
          cx.fillStyle = dim ? 'rgba(17,19,26,.86)' : 'rgba(255,255,255,.95)';
          cx.strokeStyle = dim ? 'rgba(236,178,46,.55)' : 'rgba(0,0,0,.28)';
          cx.lineWidth = Math.max(1, sx);
          roundRect(cx, x, y, w, h, 4 * sx);
          cx.fill(); cx.stroke();
          var fpx = (parseFloat(cs.fontSize) || 11) * sy;
          cx.fillStyle = dim ? '#ECB22E' : '#1A1D21';
          cx.font = '700 ' + fpx.toFixed(1) + 'px ' +
                    (dim ? 'ui-monospace, Menlo, Consolas, monospace'
                         : 'system-ui, Arial, sans-serif');
          cx.textBaseline = 'middle';
          cx.textAlign = 'center';
          cx.fillText(txt, x + w / 2, y + h / 2);
        });
      }
      return cv.toDataURL('image/png');
    } catch (e) { return ''; }
  }

  /* Thumbnail for a saved model: the inside, doors off, no labels or measurements,
     as a small JPEG. The user's own view (doors on/off) is put back afterwards. */
  function thumb(maxW) {
    if (!renderer || !scene || !camera || !canvas || !cur) return '';
    var hadDoors = view.doors, annV = annG ? annG.visible : true, selV = selG ? selG.visible : true;
    try {
      if (hadDoors) { view.doors = false; rebuild(); }
      if (annG) annG.visible = false;
      if (selG) selG.visible = false;
      renderer.render(scene, camera);
      var w = Math.min(maxW || 320, canvas.width), k = w / canvas.width;
      var cv = document.createElement('canvas');
      cv.width = Math.round(canvas.width * k); cv.height = Math.round(canvas.height * k);
      cv.getContext('2d').drawImage(canvas, 0, 0, cv.width, cv.height);
      return cv.toDataURL('image/jpeg', 0.72);
    } catch (e) { return ''; }
    finally {
      if (annG) annG.visible = annV;
      if (selG) selG.visible = selV;
      if (hadDoors) { view.doors = true; rebuild(); }
    }
  }

  return {
    register: register, available: available, thumb: thumb,
    open: open, update: update, close: close, resize: resize,
    rebuild: rebuild, frame: frameCamera,
    setStd: function (v) { if (!cur) return; if (JSON.stringify(cur.std3d || null) === JSON.stringify(v || null)) return; cur.std3d = v || null; rebuild(); }, snapshot: snapshot,
    solveOnly: solveOnly, syncInputs: syncInputs, rowsChanged: rowsChanged,
    get current() { return cur; }
  };
})();