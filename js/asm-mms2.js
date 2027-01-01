/* asm-mms2.js — Match my Size, new screen (Dec 2026), for the new 3D items (feature "new3d").

   Built from the approved mock. The customer sets their factory standards once; every new 3D
   item follows them. Sizes come from the server (rules sheet + 3D layout), so this screen and
   the cutlist can never disagree.

   API (asm-new3d.js):
     GET  /asm/new3d/standards?catalogue=   standards (name, catalogue value, per family, meaning) + mine
     POST /asm/new3d/standards               save mine  {NAME: {all | "<family>": value}}
     POST /asm/new3d/explain                 "type my size" → which standard gives that size
     POST /asm/calculate  + standardsPreview  cutlist with unsaved changes, or 'catalogue' for the originals

   Opened from ☰ → Match My Size when the switch is on for this user; the old screen stays one
   click away for items that are not new 3D items. No word "AI" anywhere. */
(function () {
  'use strict';
  var css = [
    '#mm2w{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.55);display:flex;align-items:stretch;justify-content:center}',
    '#mm2{--bg:#1b1e22;--card:#23272c;--line:#363b42;--ink:#e8eaed;--mut:#9aa0a6;--acc:#ECB22E;--blue:#4a90e2;background:var(--bg);color:var(--ink);width:min(1500px,100vw);display:flex;flex-direction:column;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}',
    '#mm2 .hd{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--line)}#mm2 .hd h3{margin:0;font-size:17px}',
    '#mm2 .hd .sp{flex:1}#mm2 .pill{font-size:12px;border-radius:12px;padding:3px 10px;background:#30343a;color:var(--mut)}#mm2 .pill.on{background:#5a4512;color:#ffd36b}',
    '#mm2 button{font:inherit;cursor:pointer}#mm2 .btn{height:34px;padding:0 13px;border:1px solid var(--line);border-radius:7px;background:var(--card);color:var(--ink)}',
    '#mm2 .btn.pri{background:var(--acc);border-color:var(--acc);color:#1a1d21;font-weight:600}#mm2 .btn:disabled{opacity:.45;cursor:default}#mm2 .x{background:none;border:0;color:var(--mut);font-size:22px}',
    '#mm2 .bd{flex:1;min-height:0;display:grid;grid-template-columns:260px minmax(0,1fr);gap:14px;padding:14px 16px;overflow:hidden}',
    '#mm2 .side{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px;overflow:auto}',
    '#mm2 .side select{width:100%;height:34px;background:#14171c;color:var(--ink);border:1px solid var(--line);border-radius:7px;margin-bottom:8px}',
    '#mm2 .li{padding:8px;border-radius:8px;cursor:pointer;color:#d1d5db}#mm2 .li.on{background:#30353c;color:#fff}#mm2 .li:hover{background:#2a2f35}',
    '#mm2 .sh{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);margin:12px 2px 6px}',
    '#mm2 .chip{display:flex;justify-content:space-between;gap:6px;font-size:12.5px;padding:3px 2px}#mm2 .chip b{color:var(--acc)}',
    '#mm2 .main{overflow:auto;padding-right:4px}',
    '#mm2 .modes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:12px}',
    '#mm2 .mode{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px;text-align:left;color:#d1d5db}#mm2 .mode b{display:block;color:#fff}',
    '#mm2 .mode span{font-size:12px;color:var(--mut)}#mm2 .mode.on{border-color:var(--acc);background:rgba(236,178,46,.08)}#mm2 .mode.on b{color:#ffd36b}',
    '#mm2 .jsz{display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#14171c;border:1px solid var(--line);border-radius:8px;padding:8px 10px;margin-bottom:10px;font-size:13px}',
    '#mm2 input[type=number],#mm2 .jsz input{width:76px;height:30px;background:#0f1115;color:#fff;border:1px solid var(--line);border-radius:6px;padding:0 6px;font:inherit}',
    '#mm2 .cohd{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:4px 0 8px}#mm2 .btn.ib{height:30px;padding:0 10px;font-size:13px;white-space:nowrap}#mm2 .apto{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}#mm2 .seg{display:inline-flex;border:1px solid var(--line);border-radius:7px;overflow:hidden}',
    '#mm2 .seg button{border:0;background:var(--card);color:var(--mut);padding:5px 11px}#mm2 .seg button.on{background:var(--acc);color:#1a1d21;font-weight:600}',
    '#mm2 .tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin:6px 0 10px;flex-wrap:wrap}#mm2 .tabs button{border:0;border-bottom:2px solid transparent;background:none;color:var(--mut);padding:8px 14px;font-size:14px;cursor:pointer}#mm2 .tabs button.on{border-bottom-color:var(--acc);color:var(--acc);font-weight:600}#mm2 .tabs .ch{margin-left:6px;font-size:11.5px;color:var(--acc);font-weight:500}',
    '#mm2 .opts{display:grid;grid-template-columns:repeat(auto-fill,minmax(440px,1fr));gap:10px}',
    '#mm2 .opt{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px}#mm2 .opt h4{margin:0 0 8px;font-size:14px;display:flex;gap:8px}',
    '#mm2 .opt h4 .ch{margin-left:auto;font-size:11.5px;color:var(--acc);font-weight:500}',
    '#mm2 .bkw{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap}#mm2 .bkw>div{flex:1 1 200px;min-width:0}',
    '#mm2 .nr{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:3px 0;font-size:13px;color:#cfd4da}#mm2 .nr input.cg{border-color:var(--acc);background:rgba(236,178,46,.12)}',
    '#mm2 .fcap{margin-top:10px;padding:8px 10px;background:rgba(236,178,46,.06);border-radius:6px}#mm2 .fcap .f1{font-size:15px;font-weight:700;color:#ffd36b;white-space:nowrap}',
    '#mm2 .fcap .f2{font-size:13px;color:#cfd4da;margin-top:3px}#mm2 .fcap .f3{font-size:11.5px;color:#8b929b;margin-top:3px}',
    '#mm2 .nt{font-size:12px;color:#f0c24b;margin-top:8px;padding:6px 8px;background:rgba(236,178,46,.08);border-left:2px solid var(--acc);border-radius:4px}',
    '#mm2 .bign{margin:14px 0;padding:14px 16px;font-size:17px;font-weight:700;color:#ffd36b;background:rgba(236,178,46,.12);border:1px solid var(--acc);border-radius:8px}',
    '#mm2 .gbox{background:var(--card);border:1px solid var(--line);border-radius:10px;margin-top:10px;overflow:hidden}',
    '#mm2 .gbh{display:flex;justify-content:space-between;padding:8px 12px;font-weight:600;border-bottom:1px solid var(--line)}#mm2 .gbh span{font-weight:400;color:var(--mut);font-size:12.5px}',
    '#mm2 table{width:100%;border-collapse:collapse;font-size:13px}#mm2 th{font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--mut);font-weight:600;text-align:left;padding:5px 10px}',
    '#mm2 td{padding:5px 10px;border-top:1px solid #2c3036}#mm2 td.og{color:var(--mut)}#mm2 td.nw input{width:84px}#mm2 td.nw input.bl{background:rgba(74,144,226,.18);border-color:#4a90e2}',
    '#mm2 td.nw .v{display:inline-block;min-width:60px}#mm2 td.nw .v.bl{color:#9fc6ff;font-weight:600}',
    '#mm2 .ask td{background:rgba(236,178,46,.08)}#mm2 .ask .q{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
    '#mm2 .why{margin-top:8px;padding-top:8px;border-top:1px solid #3a3420}#mm2 .why .chp{border:1px solid var(--line);background:#1b1e22;color:#d1d5db;border-radius:14px;padding:3px 10px;font-size:12px}',
    '#mm2 .why .chp.on{border-color:var(--acc);color:#ffd36b}#mm2 .why select{height:30px;background:#14171c;color:#ffd36b;border:1px solid var(--acc);border-radius:6px;padding:0 6px}',
    '#mm2 .why input.tx{flex:1;min-width:220px;height:32px;background:#0f1115;color:#fff;border:1px solid var(--line);border-radius:6px;padding:0 8px;font:inherit}#mm2 .why .aq{color:#fff;margin:6px 0}',
    '#mm2 table.st th.go,#mm2 table.st td.go{border-left:1px solid #3a3f46}#mm2 table.st th.gm,#mm2 table.st td.gm{border-left:2px solid #2f9e5b}#mm2 table.st th.gm{color:#7be08a}#mm2 table.st th[colspan]{text-align:center}',
    '#mm2 table.st input.yel{border-color:var(--acc);background:rgba(236,178,46,.16)}#mm2 .lk{font-size:11px;color:#ffd36b;margin-top:2px}#mm2 .lk a{color:#ffd36b}',
    '#mm2 td.act{white-space:nowrap}#mm2 td.act button{width:28px;height:26px;margin-left:4px;border-radius:6px;border:1px solid var(--line);background:#2a2f35;color:#cfd4da}#mm2 td.act button.del{color:#ff6b6b;border-color:#5c2b2b;background:#3a1f22}#mm2 td.act button.sw.on{background:#1f3a5c;border-color:#4a90e2;color:#9fc6ff}',
    '#mm2 tr.hid td{opacity:.45}#mm2 tr.hid td.act{opacity:1}#mm2 .tg{font-size:10.5px;border-radius:9px;padding:1px 7px;background:#30343a;color:var(--mut);margin-left:6px}#mm2 .tg.ok{background:#1f3a29;color:#7be08a}#mm2 .tg.ck{background:#3d2e14;color:#ffd36b}#mm2 .tg.ad{background:#2b2640;color:#c9b8ff}',
    '#mm2 .li{display:flex;justify-content:space-between;align-items:center;gap:6px}#mm2 .srch{width:100%;height:32px;background:#14171c;color:var(--ink);border:1px solid var(--line);border-radius:7px;padding:0 8px;margin-bottom:6px;box-sizing:border-box}',
    '#mm2 .why select.lang{width:auto;max-width:130px;height:28px;margin-left:6px}#mm2 .addbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}#mm2 .uin{display:inline-flex;gap:5px;align-items:center;border:1px dashed #4a90e2;border-radius:7px;padding:2px 7px;margin:0 4px;font-size:12px}#mm2 .uin a{color:#ff8a8a;text-decoration:none}',
    '#mm2 .add{border:1px dashed #4a90e2;border-radius:8px;padding:10px;margin-top:10px;background:#1f2630}#mm2 .add .g{display:grid;grid-template-columns:80px minmax(0,1fr);gap:6px 10px;align-items:center;margin-top:8px;font-size:13px}',
    '#mm2 input.tx2{width:100%;max-width:360px;height:30px;background:#0f1115;color:#fff;border:1px solid var(--line);border-radius:6px;padding:0 8px;font:inherit;box-sizing:border-box}#mm2 .add input.tx{flex:1;min-width:220px;height:32px;background:#0f1115;color:#fff;border:1px solid var(--line);border-radius:6px;padding:0 8px;font:inherit}',
    '#mm2 .card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-top:10px}#mm2 .card ul{margin:4px 0 6px 18px;padding:0;font-size:13px}#mm2 .ots{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:2px 14px;margin-top:6px;font-size:13px}',
    '#mm2 .dlg{position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center}#mm2 .aq{color:#fff;margin:6px 0}#mm2 .q{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
    '#mm2 .hint{color:var(--mut);font-size:12.5px}#mm2 .warn{color:#ffb4b4;font-size:12.5px;margin-top:6px}',
    '#mm2-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#111;color:#fff;padding:9px 14px;border-radius:8px;z-index:100001;font:13px system-ui}',
    '@media(max-width:900px){#mm2 .bd{grid-template-columns:minmax(0,1fr);overflow:auto}#mm2 .opts{grid-template-columns:minmax(0,1fr)}}'
  ].join('\n');
  var sEl = document.createElement('style'); sEl.textContent = css; document.head.appendChild(sEl);

  var S = null;                     // state of the open screen
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function toast(t) { var d = document.createElement('div'); d.id = 'mm2-toast'; d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }
  function ctx() { return window.ASMModule && ASMModule.imageCtx ? ASMModule.imageCtx() : null; }
  function api(path, body) {
    var c = ctx(), h = Object.assign({}, c.auth || {});
    if (body) h['Content-Type'] = 'application/json';
    try { var t = JSON.parse(sessionStorage.getItem('asm_calib_tok') || 'null'); if (t && t.v && t.exp > Date.now()) h['x-calib-token'] = t.v; } catch (e) {}
    return fetch(c.api + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j }; }); });
  }
  function famOf(rule) { var r = rule || '';
    return /^wdg:(slwb|sl3)/i.test(r) ? 'Sliding wardrobes' : /^wdg:(cab|lf|pur|flf)/i.test(r) ? 'Cabinets & lofts' : /^wdg:st/i.test(r) ? 'Service tables' : /^wdg:tv/i.test(r) ? 'TV units' : /^wdg:sd/i.test(r) ? 'Side tables' : /^wdg:tu/i.test(r) ? 'Tall units' : /^wdg:k/i.test(r) ? 'Kitchen base units' : 'Wardrobes'; }

  /* ── standards: catalogue value → family value → saved → unsaved ── */
  function stdOf(n, fam) { var s = S.std[n]; if (!s) return 0;
    var ci = fam === S.fam && S.inputs ? S.inputs[n.toLowerCase()] : undefined;          // the catalogue's own value (hidden box on the item), as the server uses it
    if (ci !== undefined && ci !== '' && ci !== null && isFinite(+ci)) return +ci;
    return s.fam && s.fam[fam] != null ? s.fam[fam] : s.v; }
  // kitchen base units follow these only when they are set on a kitchen unit; an older "All my items" value stays with the other families
  var KIT = 'Kitchen base units', KOWN = ['TB_OVER', 'TOP_OVER', 'BOT_OVER', 'TB_FRONT', 'SH_GAP', 'BK_SCREW', 'BK_INSET', 'BK_THK', 'BK_FLOOR', 'BK_SPLIT', 'BK_JOINT'];
  function kown(n, fam) { return fam === KIT && KOWN.indexOf(n) >= 0; }
  function layer(m, n, fam) {          // "All my items" shifts each family by the same step (as the server does)
    var o = m[n]; if (!o) return null;
    if (fam === S.fam && S.itemId && o['@' + S.itemId] != null) return +o['@' + S.itemId];      // "Only this item" wins
    if (o[fam] != null) return +o[fam];
    if (kown(n, fam)) return null;
    return o.all != null ? stdOf(n, fam) + (+o.all - S.std[n].v) : null;
  }
  var GAPOF = { SH_GAP: 'SHELF_FRONT', PT_GAP: 'PART_FRONT' };
  function catIn(n) { var ci = S.inputs ? S.inputs[n.toLowerCase()] : undefined; return ci !== undefined && ci !== '' && ci !== null && isFinite(+ci); }
  function val(n, fam, mode) {
    var o = GAPOF[n];
    if (o && fam === S.fam && fam !== 'Sliding wardrobes' && S.std[o]) {
      var own = (mode !== 'cat' && (layer(S.draft, n, fam) != null || layer(S.mine, n, fam) != null));
      var old = mode === 'cat' ? catIn(o) : (catIn(o) || layer(S.mine, o, fam) != null || (mode !== 'saved' && layer(S.draft, o, fam) != null));
      if (!own && old) return val(o, fam, mode) - val('CAR_DD', fam, mode) - (+val('BK_SCREW', fam, mode) === 1 ? +val('BK_THK', fam, mode) : +val('BK_INSET', fam, mode) + +val('BK_THK', fam, mode));
    }
    if (n === 'SH_GAP' && fam === KIT && S.std.KB_SHELF) {      // the old "Kitchen shelf = D − this" keeps its size: it becomes the front gap
      var ownK = mode !== 'cat' && (layer(S.draft, n, fam) != null || layer(S.mine, n, fam) != null), oldK = mode === 'cat' ? catIn('KB_SHELF') : catIn('KB_SHELF') || layer(S.mine, 'KB_SHELF', fam) != null;
      if (!ownK && oldK) return val('KB_SHELF', fam, mode) - (+val('BK_SCREW', fam, mode) === 1 ? 0 : +val('BK_INSET', fam, mode)) - +val('BK_THK', fam, mode);
    }
    var c = stdOf(n, fam); if (mode === 'cat') return c;
    var d = layer(S.draft, n, fam); if (d != null && mode !== 'saved') return d;
    var m = layer(S.mine, n, fam); return m != null ? m : c;
  }
  function preview() {           // saved + unsaved, as one {NAME:{…}} for the server
    var o = JSON.parse(JSON.stringify(S.mine || {}));
    Object.keys(S.draft).forEach(function (n) { o[n] = Object.assign({}, o[n] || {}, S.draft[n]); Object.keys(o[n]).forEach(function (f) { if (o[n][f] === null) delete o[n][f]; }); if (!Object.keys(o[n]).length) delete o[n]; });
    return o;
  }
  function idirty() { return !!S.item && JSON.stringify(S.idata || {}) !== (S.idataSaved || '{}'); }
  function dirty() { return Object.keys(S.draft).length > 0 || idirty() || JSON.stringify(S.drill || {}) !== (S.drill0 || '{}'); }
  function setStd(n, v) {
    var ik = '@' + S.itemId, scope = S.scope === 'all' ? 'all' : S.scope === 'item' && S.itemId ? ik : S.fam;
    snap();
    var d = S.draft[n] = Object.assign({}, S.draft[n] || {});
    d[scope] = scope === 'all' ? S.std[n].v + (+v - stdOf(n, S.fam)) : +v;     // "all" is stored as the catalogue value + the step
    if (scope === 'all') { if (kown(n, S.fam)) d[S.fam] = +v; else delete d[S.fam]; }      // set on a kitchen unit: kitchens follow it too
    if (scope !== ik) { if (S.mine[n] && S.mine[n][ik] != null) d[ik] = null; else delete d[ik]; }    // family / all: this item stops having its own value
    var saved = layer(S.mine, n, S.fam), now = layer(S.draft, n, S.fam);
    if (now === (saved != null ? saved : stdOf(n, S.fam)) && Object.keys(d).length === 1) delete S.draft[n];
    S.ask = null;
    recalc();
  }

  // an emptied box: this setting goes back to what it was before (the layer for the chosen "Applies to" is taken off)
  function clearStd(n) {
    var ik = '@' + S.itemId, scope = S.scope === 'all' ? 'all' : S.scope === 'item' && S.itemId ? ik : S.fam;
    snap();
    var d = S.draft[n] = Object.assign({}, S.draft[n] || {});
    var drop = [scope]; if (scope !== ik) drop.push(ik); if (scope === 'all') drop.push(S.fam);
    drop.forEach(function (sc) { if (S.mine[n] && S.mine[n][sc] != null) d[sc] = null; else delete d[sc]; });
    if (!Object.keys(d).length) delete S.draft[n];
    S.ask = null;
    recalc();
  }

  /* ── open / close ── */
  function open(want, instId) {
    var c = ctx(); if (!c) return;
    // opened from an item on the page: show that item's own design (its 3D layout, sizes), not the catalogue sample
    var seed = null;
    try { var inst0 = instId && window.ASMModule && ASMModule.getInstance && ASMModule.getInstance(instId); if (inst0 && inst0.itemId === want && inst0.inputs) seed = { itemId: want, inputs: JSON.parse(JSON.stringify(inst0.inputs)) }; } catch (e) { seed = null; }
    if (c.plan !== 'pro') { ASMModule.showPricing && ASMModule.showPricing(); return; }
    var cat = (c.cats || []).find(function (x) { return x.key === c.catalogue; });
    // your own catalogue, or a custom catalogue shared with you (not the standard one)
    if (!cat || (!cat.mine && cat.standard)) { toast('Match My Size works on your own custom catalogue — open or create one'); if (window.ASMCalibrate) ASMCalibrate.open('cats'); return; }
    S = { key: c.catalogue, name: cat.name, std: {}, mine: {}, draft: {}, hist: [], items: [], famSel: 'Wardrobes', itemId: null, item: null,
          inputs: {}, rows: null, base: null, scope: 'all', tab: 'Carcass', mode: 'opts', ask: null, warn: [], idata: {}, idataSaved: '{}', status: {}, pickTo: {}, view: '', checks: [{}, {}], q: '', seed: seed };
    try { S.lang = localStorage.getItem('asm_ai_lang') || 'English'; } catch (e) { S.lang = 'English'; }
    shell('<div class="hint" style="padding:40px;text-align:center">Loading…</div>');
    Promise.all([api('/new3d/standards?catalogue=' + encodeURIComponent(S.key)), api('/items?catalogue=' + encodeURIComponent(S.key))]).then(function (a) {
      if (!S) return;
      var st = a[0].j, it = a[1].j;
      if (!st.success) { close(); toast('Match My Size is not available'); return; }
      if (!st.ready) { close(); toast('The rules sheet is not uploaded yet'); return; }
      S.std = st.standards || {}; S.mine = st.mine || {}; S.drill = st.drill || {}; S.drill0 = JSON.stringify(S.drill); S.status = st.status || {};
      S.items = ((it && it.items) || []).filter(function (x) { return x.rule; });
      if (!S.items.length) { render(); return; }
      var first = (want && S.items.find(function (x) { return x.id === want; })) || S.items.find(function (x) { return famOf(x.rule) === S.famSel; }) || S.items[0];
      S.famSel = famOf(first.rule); pick(first.id);
    });
  }
  function close() { var w = $('mm2w'); if (w) w.remove(); S = null; }
  function tryClose() {
    if (S && dirty()) { S.closing = true; render(); return; }
    close();
  }
  /* keep the cursor where it was when the screen is redrawn (Tab to the next box keeps working) */
  function fields(root) { return Array.prototype.slice.call(root.querySelectorAll('input,select,textarea,button')); }
  function idOf(el) { return el.tagName + '|' + (el.getAttribute('onchange') || el.getAttribute('oninput') || el.getAttribute('onclick') || el.className || ''); }
  function focusKey(root) {
    var a = document.activeElement; if (!root || !a || !root.contains(a)) return null;
    var id = idOf(a), n = 0, all = fields(root);
    for (var i = 0; i < all.length && all[i] !== a; i++) if (idOf(all[i]) === id) n++;
    return { id: id, n: n, sel: a.tagName === 'INPUT' && a.type !== 'number' ? [a.selectionStart, a.selectionEnd] : null, all: a.tagName === 'INPUT' };
  }
  /* keep each scrolled panel where it was when the screen is redrawn */
  function scrolls(root) {
    var o = {}, any = false; if (!root) return null;
    root.querySelectorAll('*').forEach(function (e) { var k = e.tagName + '.' + e.className; (o[k] = o[k] || []).push([e.scrollTop, e.scrollLeft]); if (e.scrollTop || e.scrollLeft) any = true; });
    return any ? o : null;
  }
  function restoreScrolls(root, o) {
    if (!o) return; var seen = {};
    root.querySelectorAll('*').forEach(function (e) { var k = e.tagName + '.' + e.className, l = o[k]; if (!l) return; var n = seen[k] = (seen[k] || 0) + 1, v = l[n - 1]; if (v && (v[0] || v[1])) { e.scrollTop = v[0]; e.scrollLeft = v[1]; } });
  }
  function restoreFocus(root, k) {
    var m = fields(root).filter(function (e) { return idOf(e) === k.id; })[k.n]; if (!m) return;
    m.focus({ preventScroll: true });
    try { if (k.sel) m.setSelectionRange(k.sel[0], k.sel[1]); else if (k.all && m.select) m.select(); } catch (e) {}
  }
  /* redraw after the cursor has moved (Tab) and after a mouse click has finished, so neither is lost */
  var mouseDown = false;
  window.addEventListener('mousedown', function () { mouseDown = true; }, true);
  window.addEventListener('mouseup', function () { setTimeout(function () { mouseDown = false; if (redrawWait) { redrawWait = false; render(); } }, 0); }, true);
  var redrawWait = false;
  function soon() { if (mouseDown) redrawWait = true; else setTimeout(render, 0); }
  /* new sizes arrive while the person is typing in a box: wait until they leave it */
  function renderSafe() {
    var a = document.activeElement, w = $('mm2w');
    if (w && a && w.contains(a) && a.tagName === 'INPUT' && a.type !== 'checkbox') { S.pending = true; return; }
    render();
  }
  function shell(html) {
    var w = $('mm2w');
    if (!w) { w = document.createElement('div'); w.id = 'mm2w';
      w.addEventListener('focusout', function () { if (S && S.pending) { S.pending = false; soon(); } }); w.innerHTML = '<div id="mm2" role="dialog" aria-label="Match my Size"></div>'; document.body.appendChild(w); }
    var root = $('mm2'), fk = focusKey(root), sc = scrolls(root);
    root.innerHTML = html;
    restoreScrolls(root, sc);
    if (fk) restoreFocus(root, fk);
  }

  function pick(id) {
    S.itemId = id; S.rows = S.base = null; S.ask = null; S.item = null; S.view = ''; S.adding = null; S.addingIn = false; S.applied = 0; S.pickTo = {}; S.applyAsk = null; S.cpin = false;
    S.hist = S.hist.map(function (p) { var x = JSON.parse(p); return JSON.stringify({ d: x.d, i: null }); });     // undo keeps working for standards; this item starts fresh
    var it = S.items.find(function (x) { return x.id === id; });
    S.fam = famOf(it && it.rule);
    render();
    Promise.all([api('/item/' + encodeURIComponent(id) + '?catalogue=' + encodeURIComponent(S.key)), api('/new3d/item?catalogue=' + encodeURIComponent(S.key) + '&itemId=' + encodeURIComponent(id))]).then(function (a) {
      if (!S || S.itemId !== id) return;
      var o = a[0];
      S.item = o.j; S.inputs = {};
      (o.j.inputs || []).forEach(function (d) { S.inputs[d.key] = d.default; });
      var d = (a[1].j && a[1].j.item) || {}; S.from = d.from || ''; delete d.status; delete d.from;
      S.idata = { rows: d.rows || {}, added: d.added || [], inputs: d.inputs || [] }; S.idataSaved = JSON.stringify(S.idata);
      S.idata.inputs.forEach(function (i) { if (!(i.key in S.inputs)) S.inputs[i.key] = i.def; });
      if (S.seed && S.seed.itemId === id) Object.keys(S.seed.inputs).forEach(function (k) { var v = S.seed.inputs[k]; if (v !== undefined && v !== null && v !== '') S.inputs[k] = v; });
      recalc();
    });
  }

  var calcT = null, seq = 0;
  function recalc() {
    soon();                          // after the browser has moved the cursor (Tab) or finished the click
    clearTimeout(calcT);
    calcT = setTimeout(function () {
      if (!S || !S.item) return;
      var my = ++seq, body = { catalogue: S.key, itemId: S.itemId, inputs: Object.assign({}, S.inputs) };
      Promise.all([api('/calculate', Object.assign({ standardsPreview: 'catalogue', itemPreview: {} }, body)), api('/calculate', Object.assign({ standardsPreview: preview(), itemPreview: S.idata, keepRemoved: true }, body))]).then(function (a) {
        if (!S || my !== seq) return;
        if (a[1].j.engine !== 'rules') { S.warn = ['This item is not using the rules sheet yet.']; }
        else S.warn = a[1].j.warnings || [];
        S.base = (a[0].j.outputs || []); S.rows = (a[1].j.outputs || []); S.std3d = a[1].j.std3d || null;
        if (S.view === 'check' && S.checkSets && !(S.ask && S.ask.why && S.ask.why.busy)) loadChecks(true);     // a fix was taken: work the other sizes out again
        renderSafe();
      });
    }, 180);
  }

  /* ── line diagrams (from the mock): each returns svg + caption ── */
  var C3 = { ln: '#e2e5e9', mu: '#9aa0a6', hi: '#ECB22E', hl: '#ffe08a', rd: '#ff6b6b', dm: '#6b7280' };
  function rc(x, y, w, h, c, f) { return '<rect x="' + x + '" y="' + y + '" width="' + Math.max(w, 1) + '" height="' + Math.max(h, 1) + '" fill="' + (f || 'none') + '" stroke="' + (c || C3.ln) + '" stroke-width="1.6"/>'; }
  function tx(x, y, s, c, a) { return '<text x="' + x + '" y="' + y + '" fill="' + (c || C3.mu) + '" font-size="10" text-anchor="' + (a || 'middle') + '">' + s + '</text>'; }
  function dl(x1, y1, x2, y2, c) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + (c || C3.mu) + '" stroke-dasharray="2 2"/>'; }
  function SV(h, body, f1, f2, cap) {
    return { svg: '<svg viewBox="0 0 190 ' + (h + 6) + '" style="width:190px;flex:none">' + body + '</svg>',
      cap: '<div class="fcap"><div class="f1">' + f1 + '</div>' + (f2 ? '<div class="f2">' + f2 + '</div>' : '') + '<div class="f3">' + cap + '</div></div>' };
  }
  function gapCap(n, what) {          // shelf / partition depth = D − door thickness − back inset − back thickness − front gap
    var D = I('d', 580), dd = v('CAR_DD'), sc = +v('BK_SCREW') === 1 && !('left_arm_w' in S.inputs), ins = sc ? 0 : v('BK_INSET'), bt = v('BK_THK'), g = v(n), r = D - dd - ins - bt - g;
    return { svg: '', cap: '<div class="fcap"><div class="f1">' + what + ' depth = ' + D + ' − ' + dd + (sc ? '' : ' − ' + ins) + ' − ' + bt + ' − ' + g + ' = ' + r + '</div>' +
      '<div class="f3">D − door thickness' + (sc ? '' : ' − back inset') + ' − back thickness − front gap' + (sc ? ' · back screwed on: no inset' : '') + '</div></div>' };
  }
  function I(k, d) { var v = +S.inputs[k]; return isFinite(v) && S.inputs[k] !== '' ? v : d; }
  function v(n) { return val(n, S.fam); }
  var DIA = {
    depth: function () { var D = I('d', 580), dd = v('CAR_DD'), sc = 140 / D, b = '';
      b += rc(20, 20, (D - dd) * sc, 70) + '<rect x="' + (20 + (D - dd) * sc) + '" y="16" width="' + Math.max(3, dd * sc) + '" height="78" fill="rgba(236,178,46,.35)" stroke="' + C3.hi + '"/>';
      b += tx(20 + (D - dd) * sc / 2, 60, 'carcass ' + (D - dd), C3.hl) + dl(20, 104, 20 + D * sc, 104) + tx(20 + D * sc / 2, 116, 'D ' + D + ' (with doors)');
      return SV(118, b, 'carcass = D − ' + dd + ' = ' + (D - dd), dd ? 'the door takes the rest' : 'full depth', 'side view'); },
    tb: function () {                  // front view: top / bottom over or between the sides
      var W = I('w', 900), H = I('h', 2000), P = I('ply_thickness', 18), t = ovv('TOP_OVER'), bo = ovv('BOT_OVER'), f = v('TB_FRONT');
      var L = 74, R = 164, T = 14, B = 106, p = 7, b = '', hi = C3.hi, fh = 'rgba(236,178,46,.25)';
      var sy0 = T + (t ? p : 0), sy1 = B - (bo ? p : 0);
      b += rc(L, sy0, p, sy1 - sy0) + rc(R - p, sy0, p, sy1 - sy0);                                   // sides
      b += t ? rc(L, T, R - L, p, hi, fh) : rc(L + p, T, R - L - 2 * p, p, hi, fh);                     // top
      b += bo ? rc(L, B - p, R - L, p, hi, fh) : rc(L + p, B - p, R - L - 2 * p, p, hi, fh);            // bottom
      var tw = t ? W : W - 2 * P, bw = bo ? W : W - 2 * P, sh = H - P * (t + bo), sr = (S.rows || []).filter(function (o) { return o.component === 'LEFT SIDE'; })[0], sk = 0;
      if (sr && bo && +sr.h < sh) { sk = sh - sr.h; sh = +sr.h; }           // the sides stand on the outer bottom: skirting comes off too
      b += tx((L + R) / 2, T - 3, 'top ' + tw, C3.hl) + tx((L + R) / 2, B + 11, 'bottom ' + bw, C3.hl);
      b += dl(L - 6, sy0, L - 6, sy1) + tx(L - 9, (sy0 + sy1) / 2 + 3, 'side ' + sh, C3.ln, 'end');
      return SV(122, b, 'sides = H ' + H + (sk ? ' − ' + r1(sk) : '') + (t + bo ? ' − ' + (t + bo) + '×' + P : '') + ' = ' + sh,
        'top ' + (t ? 'over the sides' : 'between the sides') + ' · bottom ' + (bo ? 'under the sides' : 'between the sides') + (f > 0 ? ' · depth D − ' + f : ''), 'front view');
    },
    lcor: function () {                // top view: the two arms, how the boards are joined, the doors
      var W = I('left_arm_w', 900), R = I('right_arm_w', 900), D = I('d', 560), P = I('ply_thickness', 18), C = D - v('CAR_DD'), j = +v('LC_JOINT'), to = +v('LC_TOP_OVER') === 1, bo = +v('LC_BOT_OVER') === 1, tp = to ? 0 : P, cg = +v('LC_CGAP'), dg = +v('LC_DGAP'), f = 128 / Math.max(W, R), b = '', fh = 'rgba(236,178,46,.25)';
      function q(x, y, w, h, s, fl) { return rc(28 + x * f, 18 + y * f, Math.max(1, w * f), Math.max(1, h * f), s, fl); }
      b += q(W - P, 0, P, C) + q(0, R - P, C, P);        // the end sides, under an outer top
      if (j === 2) b += '<path d="M28 18H' + (28 + (W - tp) * f) + 'V' + (18 + C * f) + 'H' + (28 + C * f) + 'V' + (18 + (R - tp) * f) + 'H28Z" fill="' + fh + '" stroke="' + C3.hi + '"/>';
      else b += j === 1 ? q(0, 0, C, R - tp, C3.hi, fh) + q(C, 0, W - tp - C, C, C3.hi, fh) : q(0, 0, W - tp, C, C3.hi, fh) + q(0, C, C, R - tp - C, C3.hi, fh);
      b += q(D + cg, C + 2, W - D - cg - dg, 18, '#9fc6ff', 'rgba(159,198,255,.4)') + q(C + 2, D + cg, 18, R - D - cg - dg, '#9fc6ff', 'rgba(159,198,255,.4)');
      b += tx(28 + W * f / 2, 12, 'left arm ' + W, C3.hl) + '<text transform="translate(18 ' + (18 + R * f / 2) + ') rotate(-90)" fill="' + C3.hl + '" font-size="10" text-anchor="middle">right arm ' + R + '</text>';
      return SV(156, b, 'doors = ' + r1(W - D - cg - dg) + (R !== W ? ' and ' + r1(R - D - cg - dg) : ''), 'arm ' + W + ' − D ' + D + (cg ? ' − corner ' + cg : '') + ' − end ' + dg, 'top view · ' + (to ? 'outer' : 'inner') + ' top, ' + (bo ? 'outer' : 'inner') + ' bottom · end sides ' + r1(I('h', 720) - (to ? P : 0) - (bo ? I('skirting', 0) + P : 0)) + ' high');
    },
    back: function () { var W = I('w', 1800), P = I('ply_thickness', 18), sc = +v('BK_SCREW') === 1, wm = v('BK_WM'), bt = v('BK_THK') || 6, ins = +v('BK_INSET') || 0,
        L = 20, R = 170, sp = 20, y0 = 30, yb = sc ? y0 - 6 : y0 + Math.max(4, Math.min(56, ins * 1.2)), th = Math.max(4, bt * 0.6), into = Math.max(0, Math.min(P, P - wm)) / P * sp, b = '';
      var gi = sc ? 0 : Math.max(3, into), g0 = yb - 1, g1 = yb + th + 1, y1 = y0 + 86;      // sides, with the groove cut into the inner face
      b += '<path d="M' + L + ' ' + y0 + 'H' + (L + sp) + 'V' + g0 + 'H' + (L + sp - gi) + 'V' + g1 + 'H' + (L + sp) + 'V' + y1 + 'H' + L + 'Z" fill="none" stroke="' + C3.ln + '" stroke-width="2"/>';
      b += '<path d="M' + R + ' ' + y0 + 'H' + (R - sp) + 'V' + g0 + 'H' + (R - sp + gi) + 'V' + g1 + 'H' + (R - sp) + 'V' + y1 + 'H' + R + 'Z" fill="none" stroke="' + C3.ln + '" stroke-width="2"/>';
      if (sc) b += '<rect x="' + L + '" y="' + yb + '" width="' + (R - L) + '" height="' + Math.max(3, bt * 0.6) + '" fill="' + C3.hi + '" opacity=".85"/>' + tx(95, yb - 4, 'screwed on the back', C3.mu);
      else { var x0 = L + sp - gi, x1 = R - sp + gi, yd = y0 - 8;
        b += '<rect x="' + x0 + '" y="' + yb + '" width="' + (x1 - x0) + '" height="' + th + '" fill="' + C3.hi + '" opacity=".85" stroke="' + C3.rd + '" stroke-width="1.2"/>';
        // width minus = outer face of the side → edge of the back, each side
        b += dl(L, yd, x0, yd, C3.rd) + dl(L, yd - 3, L, y0, C3.rd) + dl(x0, yd - 3, x0, yb, C3.rd) + tx((L + x0) / 2, yd - 3, wm, C3.rd);
        b += dl(x1, yd, R, yd, C3.rd) + dl(R, yd - 3, R, y0, C3.rd) + dl(x1, yd - 3, x1, yb, C3.rd) + tx((x1 + R) / 2, yd - 3, wm, C3.rd);
        b += tx(95, yb + th + 14, 'back', C3.hl);
        // back inset: rear edge of the sides → the back
        b += dl(95, y0, 95, yb, '#9fc6ff') + dl(L + sp + 4, y0, R - sp - 4, y0, C3.dm) + tx(99, (y0 + yb) / 2 + 3, 'inset ' + ins, '#9fc6ff', 'start'); }
      b += tx(95, 128, 'front');
      var H = I('h', 2100), SK = I('skirting', 0), fl = +v('BK_FLOOR') === 1, hm = sc ? 0 : v('BK_HM'), bw = sc ? W : W - 2 * wm, bh = H - (fl ? 0 : SK) - 2 * hm;
      var ht = 'H ' + H + (SK && !fl ? ' − skirting ' + SK : '') + (hm ? ' − 2×' + hm : '') + ' = ' + bh;
      return SV(124, b, 'back = ' + bw + ' × ' + bh,
        'width ' + (sc ? 'W = ' + W + ' (screwed on)' : 'W − 2×' + wm + ' = ' + bw) + '<br>height ' + ht,
        (sc ? 'no groove' : Math.max(0, P - wm) + ' mm into each side groove (' + P + ' ply − ' + wm + ')') + ' · ' + bt + ' mm back · top view, front is down'); },
    split: function () { var W = I('w', 1800), H = I('h', 2100), SK = I('skirting', 0), sc = +v('BK_SCREW') === 1, fl = +v('BK_FLOOR') === 1, wm = sc ? 0 : v('BK_WM'), hm = sc ? 0 : v('BK_HM'),
        sp = v('BK_SPLIT'), jn = v('BK_JOINT'), lift = fl ? 0 : SK, bw = W - 2 * wm, bh = H - 2 * hm - lift, n = Math.max(1, Math.ceil(bw / sp)), pw = Math.round(bw / n) - (n > 1 ? jn : 0), b = '';
      var s2 = Math.min(120 / W, 96 / H), cw = W * s2, ch = H * s2, x0 = 20 + (120 - cw) / 2, y0 = 8, sk = SK ? Math.max(SK * s2, 4) : 0, g = sc ? 0 : 4;
      b += rc(x0, y0, cw, ch, C3.dm);
      if (SK) b += '<rect x="' + x0 + '" y="' + (y0 + ch - sk) + '" width="' + cw + '" height="' + sk + '" fill="rgba(107,114,128,.35)" stroke="' + C3.dm + '"/>';
      var bx = x0 + g, by = y0 + g, bwp = cw - 2 * g, bhp = ch - (fl ? 0 : sk) - 2 * g;
      for (var i = 0; i < n; i++) b += rc(bx + i * bwp / n, by, bwp / n - (n > 1 ? 1 : 0), bhp, C3.hi, 'rgba(236,178,46,.25)');
      for (var j = 1; j < n; j++) b += '<line x1="' + (bx + j * bwp / n) + '" y1="' + by + '" x2="' + (bx + j * bwp / n) + '" y2="' + (by + bhp) + '" stroke="' + C3.rd + '" stroke-width="2"/>';
      b += tx(bx + bwp / 2, by + bhp / 2 + 3, n > 1 ? n + ' × ' + pw : String(pw), C3.hl);
      b += dl(x0, y0 + ch + 8, x0 + cw, y0 + ch + 8) + tx(x0 + cw / 2, y0 + ch + 19, 'W ' + W);
      b += dl(x0 + cw + 8, by, x0 + cw + 8, by + bhp) + tx(x0 + cw + 11, by + bhp / 2 + 3, String(bh), C3.hl, 'start');
      if (SK) b += tx(x0 - 3, y0 + ch - sk / 2 + 3, 'skirting', C3.mu, 'end');
      return SV(y0 + ch + 22, b, 'back = ' + (n > 1 ? n + ' × ' + pw : pw) + ' × ' + bh,
        'height H' + (sc ? '' : ' − 2×' + hm) + (lift ? ' − skirting' : ' (down behind the skirting)') + ' = ' + bh + (n > 1 ? ' · split (red) above ' + sp + (jn ? ' · joint −' + jn : '') : ''), 'back, seen from behind'); },
    shelf: function () { var D = I('d', 580), f = v('SHELF_FRONT'), pu = I('shelf_push', 20), cl = v('SH_CLEAR'), sc = 140 / D, b = '';
      b += rc(20, 10, D * sc, 104) + rc(26, 42, (D - f) * sc - 6, 6, C3.hi, 'rgba(236,178,46,.25)') + rc(26 + pu * sc, 80, (D - f - pu) * sc - 6, 6, '#9fc6ff', 'rgba(159,198,255,.2)');
      b += dl(20 + (D - f) * sc, 38, 20 + D * sc, 38) + tx(18 + D * sc - 4, 32, '−' + f, C3.hl, 'end') + tx(26 + pu * sc, 100, 'pushed ' + pu, '#9fc6ff', 'start');
      return SV(118, b, 'fix shelf = D − ' + f + ' = ' + (D - f), 'removable = ' + (D - f - pu) + ' · width = space − ' + cl, 'side view · front is right'); },
    track: function () { var D = I('d', 600), pt = v('PART_FRONT'), f = v('SHELF_FRONT'), sc = 140 / D, b = '';
      b += rc(20, 10, D * sc, 100) + '<rect x="' + (20 + (D - pt) * sc) + '" y="12" width="' + pt * sc + '" height="96" fill="rgba(255,107,107,.18)"/>';
      b += rc(22, 30, (D - pt) * sc - 2, 10, '#cfd4da', 'rgba(207,212,218,.12)') + tx(22, 26, 'partition', '#cfd4da', 'start') + rc(22, 70, (D - f) * sc - 2, 6, C3.hi, 'rgba(236,178,46,.25)') + tx(22, 66, 'shelf', C3.hl, 'start');
      return SV(118, b, 'partition = D − ' + pt + ' = ' + (D - pt), 'shelf = D − ' + f + ' = ' + (D - f), 'side view · front is right'); },
    sgap: function () { return gapCap('SH_GAP', 'shelf'); },
    pgap: function () { return gapCap('PT_GAP', 'partition'); },
    door: function () {               // the real door sizes come from this item's cut list (MY SIZE)
      var H = +I('h', 2000), SK = +I('skirting', 0) || 0, W = I('w', 1800), g = v('DOOR_GAP'), hg = v('DOOR_HG'), n = S.item && S.item.doors || 2, b = '';
      var dr = (S.rows || []).filter(function (o) { return /^DOOR\s*\d/i.test(o.component || ''); }), d0 = dr[0];
      if (dr.length) n = dr.reduce(function (t, o) { return t + (+o.qty || 1); }, 0);
      var w = 140 / n, dw = d0 ? +d0.w : null, dh = d0 ? +d0.h : null;
      for (var i = 0; i < n; i++) b += rc(25 + i * w + 1, 14, w - 3, 92, '#9fc6ff', 'rgba(159,198,255,.2)');
      if (d0) { b += tx(25 + w / 2, 62, dw + ' × ' + dh, '#cfe3ff') + dl(169, 14, 169, 106) + dl(26, 10, 25 + w - 2, 10) + tx(25 + w / 2, 8, dw, '#9fc6ff'); }
      return SV(112, b, 'door = W ÷ doors − ' + g + (dw != null ? ' = ' + dw : ''),
        dh != null && dh === H - SK - hg ? 'door height = H − skirting + ' + (-hg) + ' = ' + H + ' − ' + SK + ' + ' + (-hg) + ' = ' + dh
          : 'door height = space + ' + (-hg) + (dh != null ? ' = ' + (dh + hg) + ' + ' + (-hg) + ' = ' + dh : ''), 'front view · sizes from this item\'s cut list'); },
    slide: function () { var W = I('w', 1800), P = I('ply_thickness_lrtb_shelves', 18), ov = v('SL_OV'), dh = v('SL_DH'), n = /sl3/.test(S.item && S.item.ruleCode || '') ? 3 : 2,
        dw = (W - 2 * P + (n - 1) * ov) / n, sc = 150 / W, ovp = Math.max(ov ? 4 : 0, ov * sc * 3), w = (138 + (n - 1) * ovp) / n, b = '';
      b += rc(20, 6, 150, 112, C3.dm) + '<line x1="26" y1="14" x2="164" y2="14" stroke="' + C3.mu + '" stroke-width="2"/><line x1="26" y1="104" x2="164" y2="104" stroke="' + C3.mu + '" stroke-width="2"/>';
      for (var i = 0; i < n; i++) b += rc(26 + i * (w - ovp), 17, w, 84, '#9fc6ff', i % 2 ? 'rgba(159,198,255,.28)' : 'rgba(159,198,255,.14)');
      for (var j = 1; j < n && ov; j++) b += '<rect x="' + (26 + j * (w - ovp)) + '" y="17" width="' + ovp + '" height="84" fill="rgba(255,107,107,.35)"/>';
      return SV(122, b, 'door = (W − ' + 2 * P + (ov ? ' + ' + (n - 1) * ov : '') + ') ÷ ' + n + ' = ' + r1(dw), 'height = H − skirting − ' + 2 * P + ' − ' + dh, 'front view' + (ov ? ' · red = overlap' : '')); },
    border: function () { var W = I('w', 1800), H = I('h', 2400), on = +v('SL_BORDER') === 1, bt = v('SL_BT'), bs = v('SL_BS'), b = rc(30, 6, 130, 110, '#9fc6ff', 'rgba(159,198,255,.1)');
      if (!on) return SV(122, b + tx(95, 64, 'no borders', C3.dm), 'No borders', 'doors without a frame', 'front view');
      var t = Math.min(18, Math.max(5, bt * .12)), sd = Math.min(14, Math.max(4, bs * .12));
      b += '<rect x="30" y="6" width="' + sd + '" height="110" fill="rgba(236,178,46,.45)"/><rect x="' + (160 - sd) + '" y="6" width="' + sd + '" height="110" fill="rgba(236,178,46,.45)"/>';
      b += '<rect x="' + (30 + sd) + '" y="6" width="' + (130 - 2 * sd) + '" height="' + t + '" fill="rgba(236,178,46,.75)"/><rect x="' + (30 + sd) + '" y="' + (116 - t) + '" width="' + (130 - 2 * sd) + '" height="' + t + '" fill="rgba(236,178,46,.75)"/>';
      return SV(122, b, 'top & bottom = ' + bt + ' × ' + (W - 2 * bs), '(W − 2×' + bs + ') · sides = ' + bs + ' × ' + H, 'front view of the frame'); },
    facia: function () { var h = 200, fh = v('FAC_HT'), fg = v('FAC_GAP'), b = rc(20, 20, 150, 80, C3.dm) + rc(24, 24 + fh, 142 - fg, 72 - fh, C3.hi, 'rgba(236,178,46,.25)');
      return SV(106, b, 'facia = drawer ht − ' + fh, 'width = opening − packing − ' + fg, 'front view'); },
    dcut: function () { var bh = I('big_drawer_ht', 200), sh = I('small_drawer_ht', 150), bk = v('BOX_LOW'), sb = v('BOX_LOW_SMALL'), fr = v('FRONT_LOW'), sd = v('SIDE_SHORT'), bt = v('BOT_DED'), D = I('d', 580), b = '';
      // the shelf depth the cut list uses: sliding wardrobes D − shelf front, the others D − door − back inset − back − front gap
      var sdp = S.fam === 'Sliding wardrobes' ? D - v('SHELF_FRONT') : D - v('CAR_DD') - (+v('BK_SCREW') === 1 ? 0 : v('BK_INSET')) - v('BK_THK') - v('SH_GAP');
      var sc = 100 / Math.max(bh, sh);
      function box(x, h, cut, lab) { var H = h * sc, y0 = 112 - H, hb = Math.max(4, (h - cut) * sc), hf = Math.max(3, (h - fr) * sc);
        return '<rect x="' + x + '" y="' + y0 + '" width="60" height="' + H + '" fill="none" stroke="' + C3.dm + '" stroke-dasharray="3 2"/>' + rc(x + 4, 112 - hb, 52, hb, C3.hi, 'rgba(236,178,46,.22)') + rc(x + 14, 112 - hf, 32, hf, '#9fc6ff', 'rgba(159,198,255,.2)') +
          '<line x1="' + (x + 62) + '" y1="' + y0 + '" x2="' + (x + 62) + '" y2="' + (112 - hb) + '" stroke="' + C3.rd + '" stroke-width="2"/>' + tx(x + 30, y0 - 4, lab) + tx(x + 66, y0 + (H - hb) / 2 + 4, '−' + cut, C3.rd, 'start'); }
      b += box(6, bh, bk, 'big ' + bh) + box(96, sh, sb, 'small ' + sh);
      return SV(118, b, 'back & sides = ' + bh + ' − ' + bk + ' = ' + (bh - bk), 'small: ' + sh + ' − ' + sb + ' = ' + (sh - sb) + ' · front = ht − ' + fr, 'sides = shelf ' + sdp + ' − ' + sd + ' = ' + (sdp - sd) + ' · bottom − ' + bt + ' each way'); },
    chan: function () { var ch = v('CHANNEL'), g = Math.min(14, Math.max(3, ch * .3)), b = rc(20, 14, 8, 92) + rc(162, 14, 8, 92);
      b += '<rect x="28" y="24" width="' + g + '" height="72" fill="rgba(255,107,107,.45)"/><rect x="' + (162 - g) + '" y="24" width="' + g + '" height="72" fill="rgba(255,107,107,.45)"/>' + rc(28 + g, 24, 134 - 2 * g, 72, '#9fc6ff', 'rgba(159,198,255,.2)') + tx(95, 64, 'box', '#9fc6ff');
      return SV(112, b, 'box = opening − ' + ch, r1(ch / 2) + ' each side for the channel', 'front view · inside the opening'); }
  };

  /* option cards: the standards grouped as the workshop thinks of them */
  var CARDS = [
    { t: 'Carcass depth', g: 'Carcass', not: /^wdg:kcy$/i, k: ['CAR_DD'], dia: 'depth', fam: ['Wardrobes', 'Tall units', 'Cabinets & lofts', 'Service tables', 'TV units', 'Side tables', 'Kitchen base units'], noteK: 'Tandem bottom and back sizes follow the tandem system picked on the item (Hettich, Blum, Häfele, Ebco, Espro, Grass).' },
    { t: 'Top & bottom', g: 'Carcass', not: /^wdg:klc$/i, k: ['TOP_OVER', 'BOT_OVER', 'TB_FRONT'], dia: 'tb', fam: ['Wardrobes', 'Tall units', 'Cabinets & lofts', 'Service tables', 'TV units', 'Side tables', 'Kitchen base units'], note: 'Outer top: top runs the full width over the sides. Outer bottom: bottom runs the full width and the sides stand on it (side = H − skirting − ply). Depth 0 = same as the sides.', noteK: 'Units with top strips have no outer top.', not: /^wdg:(klc|kcy)$/i },
    { t: 'L corner', g: 'Carcass', k: ['LC_TOP_OVER', 'LC_BOT_OVER', 'LC_JOINT', 'LC_CGAP', 'LC_DGAP', 'LC_SKB'], dia: 'lcor', only: /^wdg:klc$/i, note: 'These work on the L corner base unit only. Inner = between the two end sides; outer = over (under) them, the end sides get 1 ply shorter. Joint: how the top, bottom and shelves are cut.' },
    { t: 'Back', g: 'Back', k: ['BK_INSET', 'BK_WM', 'BK_HM', 'BK_THK', 'BK_FLOOR'], only: /^wdg:klc$/i, groove: 1, note: 'Back A runs into the corner, back B stops against it. The L corner always has a groove back.' },
    { t: 'Back', g: 'Back', not: /^wdg:(klc|kcy)$/i, k: ['BK_SCREW', 'BK_INSET', 'BK_WM', 'BK_HM', 'BK_THK', 'BK_FLOOR'], dia: 'back' },
    { t: 'Split back', g: 'Back', not: /^wdg:(klc|kcy)$/i, k: ['BK_SPLIT', 'BK_JOINT'], dia: 'split' },
    { t: 'Shelves', g: 'Shelves', not: /^wdg:kcy$/i, k: ['SH_GAP', 'SH_CLEAR'], dia: 'sgap', fam: ['Wardrobes', 'Tall units', 'Cabinets & lofts', 'Service tables', 'TV units', 'Side tables', 'Kitchen base units'], note: 'Door thickness is on the Carcass tab, back inset and thickness on the Back tab. Removable shelf push is set per item (Shelf push).' },
    { t: 'Shelves', g: 'Shelves', k: ['SHELF_FRONT', 'SH_CLEAR'], dia: 'shelf', fam: 'Sliding wardrobes', note: 'Removable shelf push is set per item (Shelf push).' },
    { t: 'Track space', g: 'Carcass', k: ['PART_FRONT'], dia: 'track', fam: 'Sliding wardrobes' },
    { t: 'Doors', g: 'Doors', k: ['DOOR_GAP', 'DOOR_HG'], dia: 'door', fam: ['Wardrobes', 'Tall units', 'Cabinets & lofts', 'Service tables'] },
    { t: 'Drawers in front', g: 'Drawers', k: ['FR_BOX_LOW', 'CHANNEL'], fam: ['Service tables', 'TV units', 'Side tables'], note: 'Box ht = facia ht − this. Box width = inside width − channel gap − 2 × board.' },
    { t: 'Glass in doors', g: 'Doors', k: ['GL_GAP', 'GL_PROF'], fam: 'Cabinets & lofts', note: 'Used when the item has a glass door (Glass Gala filled in).' },
    { t: 'Sliding doors', g: 'Doors', k: ['SL_OV', 'SL_DH', 'SL_DH_WH'], dia: 'slide', fam: 'Sliding wardrobes' },
    { t: 'Borders', g: 'Doors', k: ['SL_BORDER', 'SL_BT', 'SL_BS'], dia: 'border', fam: 'Sliding wardrobes' },
    { t: 'Drawer facia', g: 'Drawers', k: ['FAC_HT', 'FAC_GAP'], dia: 'facia', fam: ['Wardrobes', 'Sliding wardrobes'] },
    { t: 'Big drawer', g: 'Drawers', k: ['BOX_LOW', 'FRONT_LOW', 'SIDE_SHORT', 'BOT_DED'], dia: 'dcut', fam: ['Wardrobes', 'Sliding wardrobes'], lb: { BOX_LOW: 'DWR back & DWR sides height = drawer ht − this', FRONT_LOW: 'DWR front height = drawer ht − this', SIDE_SHORT: 'DWR sides length = shelf depth − this', BOT_DED: 'DWR bottom = box size − this (each way)' }, note: 'DWR front, DWR sides and DWR bottom are the same for big and small drawers. Number of packing boards can be updated in the 3D.' },
    { t: 'Small drawers', g: 'Drawers', k: ['BOX_LOW_SMALL', 'FRONT_LOW', 'SIDE_SHORT', 'CTR_SHORT', 'BOT_DED'], fam: ['Wardrobes', 'Sliding wardrobes'], lb: { BOX_LOW_SMALL: 'DWR back & DWR sides height = drawer ht − this', FRONT_LOW: 'DWR front height = drawer ht − this', SIDE_SHORT: 'DWR sides length = shelf depth − this', CTR_SHORT: 'DWR centre length = shelf depth − this', BOT_DED: 'DWR bottom = box size − this (each way)' }, note: 'Two small drawers in one row, with a DWR centre between them (full drawer height).' },
    { t: 'Drawer channel gap', g: 'Drawers', k: ['CHANNEL'], dia: 'chan', fam: ['Wardrobes', 'Sliding wardrobes'] },
    { t: 'Lockers', g: 'Drawers', k: ['LK_FILL', 'LK_DW', 'LK_DH'], fam: ['Wardrobes', 'Sliding wardrobes'] },
    { t: 'Outer drawers', g: 'Drawers', k: ['OX_FH', 'OX_BACK', 'OX_SIDE', 'BOT_DED'], lb: { OX_FH: 'Outer DWR front = front ht − this', OX_BACK: 'DWR back & DWR sides height = ht between 2 shelves − this', OX_SIDE: 'DWR sides length = shelf depth − this', BOT_DED: 'DWR bottom = box size − this (each way)' }, fam: ['Wardrobes', 'Sliding wardrobes'] },
    { t: 'Bottom wheel drawers', g: 'Drawers', k: ['WH_FH', 'WH_BOX', 'WH_SIDE', 'WH_CTR'], fam: ['Wardrobes', 'Sliding wardrobes'] }
  ];
  var CHECK = ['SL_BORDER', 'BK_FLOOR', 'TB_OVER', 'TOP_OVER', 'BOT_OVER'];
  var OVER = { TOP_OVER: 'BOT_OVER', BOT_OVER: 'TOP_OVER' };      // the old TB_OVER switch = both ticked
  function ovv(k, m) { return +val(k, S.fam, m) === 1 || (S.std.TB_OVER && +val('TB_OVER', S.fam, m) === 1) ? 1 : 0; }
  var NEG = { DOOR_HG: 1 };
  function shw(n, x) { if (/^DR_/.test(n) && window.ASMDrill) return ASMDrill.show(n, x); return NEG[n] ? (x ? -x : 0) : x; }      // typed as "+ this" (door longer), stored as the rules sheet's "− this"
  var SHORT = { LC_TOP_OVER: 'Top', LC_BOT_OVER: 'Bottom', LC_JOINT: 'Joint', DOOR_HG: 'Door height = space + this', SH_GAP: 'Front gap (shelves & partitions)', PT_GAP: 'Front gap', CAR_DD: 'Door thickness (carcass depth = D − this)', TOP_OVER: 'Outer top (top over the sides)', BOT_OVER: 'Outer bottom (bottom under the sides)', TB_OVER: 'Top & bottom over the sides', TB_FRONT: 'Top & bottom depth = D − this', BK_INSET: 'Back groove inset', BK_WM: 'Width minus (each side)', BK_HM: 'Height minus (top & bottom)', BK_THK: 'Thickness', BK_FLOOR: 'Down behind the skirting', BK_SPLIT: 'Split above width', BK_JOINT: 'Joint, minus per piece', LC_CGAP: 'Door gap in the corner (each door)', LC_DGAP: 'Door gap at the end side', LC_SKB: 'Skirting behind the carcass front', SL_BORDER: 'Borders provided' };
  var SEG = { BK_SCREW: [[0, 'Groove back'], [1, 'Screw back']], LC_JOINT: [[0, '2 pieces, left arm full'], [1, '2 pieces, right arm full'], [2, '1 L piece (no joint)']], LC_TOP_OVER: [[0, 'Inner top'], [1, 'Outer top']], LC_BOT_OVER: [[0, 'Inner bottom'], [1, 'Outer bottom']] };
  var GROOVE_ONLY = ['BK_INSET', 'BK_WM', 'BK_HM'];
  var TABS = ['Carcass', 'Back', 'Drawers', 'Doors', 'Shelves'];
  /* Drilling tab (asm-mms-drill.js, 26 Dec): its standards are named DR_…, saved like the others. The server sends
     them only while the feature "drilling" is on for this user, so without it there is no tab. */
  function drillOn() { return !!(window.ASMDrill && S.std.DR_CAR); }
  function dh() {
    var it = (S.items || []).filter(function (x) { return x.id === S.itemId; })[0];
    return { v: v, cat: function (n) { return val(n, S.fam, 'cat'); }, I: I, fam: S.fam, rule: it && it.rule || '', esc: esc, over: ovv, id: S.itemId, name: it && it.name || '',
      inputs: S.inputs, std3d: S.std3d, rows: S.rows && S.rows.filter(function (o) { return !(o.my && o.my.del); }), tools: S.drill };
  }
  function tabsFor() { var c = cardsFor(); return TABS.filter(function (t) { return c.some(function (x) { return x.g === t; }); }).concat(drillOn() ? ['Drilling'] : []); }
  function tabCount(t) { if (t === 'Drilling') return ASMDrill.count(dh()); var seen = {}, n = 0; cardsFor().forEach(function (c) { if (c.g !== t) return; c.k.forEach(function (k) { if (seen[k] || !S.std[k]) return; seen[k] = 1; if (val(k, S.fam) !== val(k, S.fam, 'cat')) n++; }); }); return n; }
  function tabsHTML() { var ts = tabsFor(); if (ts.indexOf(S.tab) < 0) S.tab = ts[0];
    return '<div class="tabs">' + ts.map(function (t) { var n = tabCount(t); return '<button class="' + (t === S.tab ? 'on' : '') + '" onclick="ASMMMS2._tab(\'' + t + '\')">' + t + (n ? '<span class="ch">' + n + ' changed</span>' : '') + '</button>'; }).join('') + '</div>'; }
  function cardsFor() { var it = (S.items || []).filter(function (x) { return x.id === S.itemId; })[0], rc = it && it.rule || '';
    return CARDS.filter(function (c) { var f = c.fam; if ((c.only && !c.only.test(rc)) || (c.not && c.not.test(rc))) return false; return (!f || f === S.fam || (Array.isArray(f) && f.indexOf(S.fam) >= 0)) && c.k.some(function (k) { return S.std[k]; }); }); }

  /* ── render ── */
  function render() {
    if (!S) return;
    var fams = ['Wardrobes', 'Sliding wardrobes', 'Tall units', 'Cabinets & lofts', 'Service tables', 'TV units', 'Side tables', 'Kitchen base units'];
    var list = S.items.filter(function (x) { return famOf(x.rule) === S.famSel; });
    var chips = Object.keys(S.mine).concat(Object.keys(S.draft)).filter(function (n, i, a) { return a.indexOf(n) === i && S.std[n]; }).map(function (n) {
      var c = stdOf(n, S.fam), now = val(n, S.fam);
      return now !== c ? '<div class="chip"><span>' + esc(SHORT[n] && NEG[n] ? SHORT[n] : S.std[n].label || n) + '</span><b>' + shw(n, c) + ' → ' + shw(n, now) + '</b></div>' : '';
    }).join('') || '<div class="hint">Same as the catalogue.</div>';
    var h = '<div class="hd"><h3>Match my Size · ' + esc(S.name) + '</h3><span class="pill ' + (dirty() ? 'on' : '') + '">' + (dirty() ? 'Unsaved changes' : 'No unsaved changes') + '</span><span class="sp"></span>' +

      '<button class="btn" onclick="ASMMMS2._undo()" ' + (S.hist.length ? '' : 'disabled') + '>Undo</button>' +
      '<button class="btn pri" onclick="ASMMMS2._save()" ' + (dirty() ? '' : 'disabled') + '>Save to my catalogue</button><button class="x" onclick="ASMMMS2._close()" aria-label="Close">×</button></div>';
    if (S.pinAsk) h += pinHTML();
    if (S.leaveTo) h += '<div class="bign" style="margin:10px 16px;font-size:14px">This item has unsaved changes. <button class="btn pri" onclick="ASMMMS2._leave(\'save\')">Save and go</button> <button class="btn" onclick="ASMMMS2._leave(1)">Leave without saving</button> <button class="btn" onclick="ASMMMS2._leave(0)">Stay</button></div>';
    if (S.closing) h += '<div class="bign" style="margin:10px 16px">You have unsaved changes. <button class="btn pri" onclick="ASMMMS2._save(true)">Save and close</button> <button class="btn" onclick="ASMMMS2._discard()">Close without saving</button> <button class="btn" onclick="ASMMMS2._stay()">Keep editing</button></div>';
    h += '<div class="bd"><div class="side"><select onchange="ASMMMS2._fam(this.value)">' + fams.map(function (f) { return '<option ' + (f === S.famSel ? 'selected' : '') + '>' + f + '</option>'; }).join('') + '</select>' +
      '<input class="srch" placeholder="Search item…" value="' + esc(S.q || '') + '" oninput="ASMMMS2._q(this.value)">' +
      '<div class="hint" style="margin:0 2px 6px">Calibrated ' + list.filter(function (x) { return (S.status || {})[x.id] === 'ok'; }).length + ' / ' + list.length + '</div>' +
      (list.length ? list.filter(function (x) { return !S.q || x.name.toLowerCase().indexOf(S.q.toLowerCase()) >= 0; }).map(function (x) { return '<div class="li ' + (x.id === S.itemId ? 'on' : '') + '" onclick="ASMMMS2._pick(\'' + esc(x.id) + '\')"><span>' + esc(x.name) + '</span>' + tag(x) + '</div>'; }).join('') : '<div class="hint">No new 3D items here yet.</div>') +
      '<div class="sh">My factory standards</div>' + chips + '</div><div class="main">';
    if (!S.items.length) { shell(h + '<div class="hint">This catalogue has no new 3D items yet.</div></div></div>'); return; }
    h += '<div class="modes">' + [['opts', 'Common options', 'Set how your workshop builds — every item follows.'], ['size', 'Type my sizes', 'Type your size for any part; we find the standard behind it.']].map(function (m) {
      return '<button class="mode ' + (S.mode === m[0] ? 'on' : '') + '" onclick="ASMMMS2._mode(\'' + m[0] + '\')"><b>' + m[1] + '</b><span>' + m[2] + '</span></button>'; }).join('') + '</div>';
    if (S.item && S.mode === 'opts') h += tabsHTML();
    if (S.item) {
      h += '<div class="jsz"><b>' + esc(S.item.name) + '</b>' + tag({ id: S.itemId }) + '<span class="hint">Sample size</span>' + [['w', 'W'], ['left_arm_w', 'Left arm'], ['right_arm_w', 'Right arm'], ['h', 'H'], ['d', 'D (with doors)'], ['skirting', 'Skirting']].concat((S.idata.inputs || []).map(function (i) { return [i.key, i.label]; })).filter(function (a) { return a[0] in S.inputs; }).map(function (a) {
        return '<label>' + esc(a[1]) + ' <input type="number" value="' + esc(S.inputs[a[0]]) + '" onchange="ASMMMS2._in(\'' + a[0] + '\',this.value)"></label>'; }).join(' ') +
        (S.mode === 'opts' ? '' : itemBtns()) + '</div>';
      if ((S.status || {})[S.itemId] === 'check') h += '<div class="bign" style="font-size:14px">Copied from ' + esc(S.from || 'another item') + ' — please check the sizes. <button class="btn pri" onclick="ASMMMS2._looks()">Looks right ✓</button>' + (S.cpin ? ' <input type="password" id="mm2-cpin" placeholder="PIN" maxlength="8" style="width:100px;height:30px" onkeydown="if(event.key===\'Enter\')ASMMMS2._looks()">' : '') + '</div>';
      if (S.mode === 'opts') {
        h += optsHTML();
        if (S.tab !== 'Drilling') h += '<div class="bign">⚠ Please check the cutlist and adjust the rest of the parts manually if required.</div>';
        if (S.tab !== 'Drilling') { h += S.warn.map(function (w) { return '<div class="warn">' + esc(w) + '</div>'; }).join('');
        h += tableHTML(); }
      } else if (S.view === 'check') h += checkHTML();
      else if (S.view === 'save') h += saveHTML();
      else if (S.view === 'done') h += doneHTML();
      else {
        h += '<div class="hint" style="margin:2px 0 8px">Type your size in <b style="color:#7be08a">My size</b>. We find the standard behind it; if none, it is kept for this item 🔒 and you can tell us why. ⇄ swaps W and H, the bin removes a part.</div>';
        h += '<div class="bign">⚠ Please check the cutlist and adjust the rest of the parts manually if required.</div>';
        h += S.warn.map(function (w) { return '<div class="warn">' + esc(w) + '</div>'; }).join('');
        h += tableHTML() + addHTML();
        h += '<div class="q" style="margin-top:12px;justify-content:flex-end"><button class="btn pri" onclick="ASMMMS2._check()">Check at other sizes →</button></div>';
      }
    } else h += '<div class="hint">Loading the item…</div>';
    h += dupHTML() + rstHTML() + delHTML();
    shell(h + '</div></div>');
  }
  function optsHTML() {
    var h = '<div class="cohd"><b title="How your workshop builds">Common options</b><span class="apto"><span class="hint">Applies to</span><div class="seg"><button class="' + (S.scope === 'item' ? 'on' : '') + '" onclick="ASMMMS2._scope(\'item\')">Only this item</button><button class="' + (S.scope === 'fam' ? 'on' : '') + '" onclick="ASMMMS2._scope(\'fam\')">Only ' + esc(S.fam) + '</button><button class="' + (S.scope === 'all' ? 'on' : '') + '" onclick="ASMMMS2._scope(\'all\')">All my items</button></div></span><span class="sp" style="flex:1"></span>' + itemBtns().replace('margin-left:auto;', '') + '</div>';
    if (S.tab === 'Drilling') return h + ASMDrill.html(dh());
    h += '<div class="opts">';
    cardsFor().filter(function (c) { return c.g === S.tab; }).forEach(function (c) {
      var body = '', nch = 0;
      c.k.forEach(function (k) {
        var s = S.std[k]; if (!s) return;
        var now = OVER[k] ? ovv(k) : val(k, S.fam), cg = now !== (OVER[k] ? ovv(k, 'cat') : val(k, S.fam, 'cat')); if (cg) nch++;
        if (!c.groove && GROOVE_ONLY.indexOf(k) >= 0 && S.std.BK_SCREW && +val('BK_SCREW', S.fam) === 1) return;
        if (SEG[k]) { body += '<div class="seg" style="margin:2px 0 8px">' + SEG[k].map(function (o) { return '<button class="' + (+now === o[0] ? 'on' : '') + '" onclick="ASMMMS2._set(\'' + k + '\',' + o[0] + ')">' + o[1] + '</button>'; }).join('') + '</div>'; return; }
        if (CHECK.indexOf(k) >= 0) body += '<label class="nr"><span><input type="checkbox" ' + (+now === 1 ? 'checked' : '') + ' onchange="ASMMMS2._set(\'' + k + '\',this.checked?1:0)"> ' + esc((c.lb && c.lb[k]) || SHORT[k] || s.label || k) + '</span></label>';
        else body += '<div class="nr"><span>' + esc((c.lb && c.lb[k]) || SHORT[k] || s.label || k) + '</span><input type="number" class="' + (cg ? 'cg' : '') + '" value="' + (NEG[k] ? (now ? -now : 0) : now) + '" onchange="ASMMMS2._set(\'' + k + '\',' + (NEG[k] ? 'this.value===\'\'?\'\':-this.value' : 'this.value') + ')"></div>';
      });
      var d = c.dia && DIA[c.dia] ? DIA[c.dia]() : null;
      h += '<div class="opt"><h4>' + esc(c.t) + (nch ? '<span class="ch">' + nch + ' changed</span>' : '') + '</h4>' + (d ? '<div class="bkw"><div>' + body + d.cap + '</div>' + d.svg + '</div>' : body) + (c.note ? '<div class="nt">' + esc(c.note) + '</div>' : '') + (c.noteK && S.fam === KIT ? '<div class="nt">' + esc(c.noteK) + '</div>' : '') + '</div>';
    });
    if (!cardsFor().length) h += '<div class="hint">This unit follows its own size only — no common options for it. Use Type my sizes for a part.</div>';
    return h + '</div>';
  }
  function key(o) { return (o.subItem || '') + '|' + o.component; }
  function rid(o) { return (o.cellRefs && o.cellRefs.w) || key(o); }
  function irows() { S.idata.rows = S.idata.rows || {}; return S.idata.rows; }
  function snap() { S.hist.push(JSON.stringify({ d: S.draft, i: S.idata })); if (S.hist.length > 80) S.hist.shift(); }
  var QCH = ['Follows doors', 'Follows drawers', 'Fixed number'];

  /* ── the sizes table: original (catalogue) · my size (standards + this item's own changes) ── */
  function tableHTML() {
    if (!S.rows || !S.base) return '<div class="hint" style="margin-top:10px">Working out the sizes…</div>';
    return sizeTables(S.rows, S.base, S.mode === 'size' ? 'edit' : 'view', -1);
  }
  function sizeTables(rowsIn, baseIn, how, setN) {
    var seen = {}, rows = rowsIn.map(function (o, i) { var k = key(o), n = seen[k] = (seen[k] || 0) + 1; return { o: o, k: k, n: n - 1, i: i }; });
    var bseen = {}, bmap = {}; baseIn.forEach(function (o) { var k = key(o), n = bseen[k] = (bseen[k] || 0) + 1; bmap[k + '#' + (n - 1)] = o; });
    var groups = []; rows.forEach(function (r) { var g = r.o.subItem || 'Carcass, doors and shelves'; var G = groups.find(function (x) { return x.g === g; }); if (!G) groups.push(G = { g: g, rows: [] }); G.rows.push(r); });
    var edit = how === 'edit', chk = how === 'check';
    return groups.map(function (G) {
      var nch = G.rows.filter(function (r) { var b = bmap[r.k + '#' + r.n]; return !b || b.w !== r.o.w || b.h !== r.o.h || b.qty !== r.o.qty || (r.o.my && r.o.my.del); }).length;
      return '<div class="gbox"><div class="gbh">' + esc(G.g) + '<span>' + G.rows.length + ' parts' + (nch ? ' · <b style="color:#9fc6ff">' + nch + ' changed</b>' : '') + '</span></div><table class="st">' +
        '<thead><tr><th></th><th></th><th class="go" colspan="2">Original size</th><th class="gm" colspan="2">' + (chk ? 'With your changes' : 'My size') + '</th><th></th>' + (edit ? '<th></th>' : '') + '</tr>' +
        '<tr><th>Part</th><th>Qty</th><th class="go">W</th><th class="go">H</th><th class="gm">W</th><th class="gm">H</th><th>Material</th>' + (edit ? '<th></th>' : '') + '</tr></thead><tbody>' +
        G.rows.map(function (r) {
          var b = bmap[r.k + '#' + r.n] || { w: '—', h: '—', qty: '—' }, o = r.o, my = o.my || {}, del = !!my.del, ad = o.added != null;
          var cr = chk ? ((S.checks[setN] || {})[r.i] || {}) : null;
          function cell(f) {
            var c = b[f] !== o[f] ? 'bl' : '', lock = my[f] && !my.swap ? my[f] : (my.swap ? my[f === 'w' ? 'h' : 'w'] : null);
            if (chk) { var cv = cr[f]; return '<input type="number" class="' + (cv != null ? 'yel' : c) + '" value="' + (cv != null ? cv : o[f]) + '" onchange="ASMMMS2._chk(' + setN + ',' + r.i + ',\'' + f + '\',this.value)">' + (cv != null ? ' <span class="hint">⟳</span>' : ''); }
            if (!edit || del || ad) return '<span class="v ' + c + '">' + o[f] + '</span>';
            return '<input type="number" class="' + (lock ? 'yel' : c) + '" value="' + o[f] + '" onchange="ASMMMS2._type(' + r.i + ',\'' + f + '\',this.value)">' +
              (lock === 'mm' ? '<div class="lk">🔒 my size <a href="#" onclick="ASMMMS2._undoCell(' + r.i + ',\'' + f + '\');return false">↶ undo</a></div>' :
               lock === 'formula' ? '<div class="lk">⚙ own formula <a href="#" onclick="ASMMMS2._undoCell(' + r.i + ',\'' + f + '\');return false">✕ remove</a></div>' : '');
          }
          function qty() {
            if (!edit || del || ad) return '<span>' + o.qty + '</span>';
            return '<input type="number" min="0" step="1" style="width:56px" class="' + (my.q ? 'yel' : (b.qty !== o.qty ? 'bl' : '')) + '" value="' + o.qty + '" onchange="ASMMMS2._type(' + r.i + ',\'q\',this.value)">' +
              (my.q ? '<div class="lk">🔒 <a href="#" onclick="ASMMMS2._undoCell(' + r.i + ',\'q\');return false">↶ undo</a></div>' : '');
          }
          var act = !edit ? '' : '<td class="act">' + (ad ? '<button class="del" title="Remove this added part" onclick="ASMMMS2._unadd(' + o.added + ')">' + BIN + '</button>' :
            del ? '<button class="sw" title="Put it back" onclick="ASMMMS2._del(' + r.i + ',0)">↺</button>' :
            '<button class="sw ' + (my.swap ? 'on' : '') + '" title="Swap W ↔ H for this part only" onclick="ASMMMS2._swap(' + r.i + ')">⇄</button><button class="del" title="Remove from the cutlist (can be put back)" onclick="ASMMMS2._del(' + r.i + ',1)">' + BIN + '</button>') + '</td>';
          var ask = S.ask && S.ask.i === r.i && S.ask.set === setN ? askHTML() : '';
          return '<tr class="' + (del ? 'hid' : '') + '"><td>' + esc(o.component) + (ad ? ' <span class="tg ad">added</span>' : '') + (del ? ' <span class="tg">removed</span>' : '') + '</td><td>' + qty() + '</td>' +
            '<td class="og go">' + (ad ? '—' : b.w) + '</td><td class="og">' + (ad ? '—' : b.h) + '</td><td class="nw gm">' + cell('w') + '</td><td class="nw">' + cell('h') + '</td><td class="og">' + esc(o.color || '') + '</td>' + act + '</tr>' + ask;
        }).join('') + '</tbody></table></div>';
    }).join('');
  }
  var BIN = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>';

  /* ── the box under a typed size: the standard behind it, or "why is it different?" ── */
  var CHIPS = ['Groove', 'Gap', 'Packing', 'Board thickness', 'Our standard'];
  var LANGS = [['English', 'en-IN'], ['Hinglish', 'hi-IN'], ['Hindi', 'hi-IN'], ['Marathi', 'mr-IN'], ['Gujarati', 'gu-IN'], ['Tamil', 'ta-IN'], ['Telugu', 'te-IN'], ['Kannada', 'kn-IN'], ['Malayalam', 'ml-IN'], ['Bengali', 'bn-IN'], ['Punjabi', 'pa-IN']];
  function langCode() { var l = LANGS.find(function (x) { return x[0] === (S.lang || 'English'); }); return l ? l[1] : 'en-IN'; }
  function optRows(list, set) {
    if (set) return '<div class="q" style="margin:3px 0">' + (list.length > 1 ? 'Are these your standards? ' : 'Is this your standard? ') + list.map(function (o) { return '<b style="color:#fff">' + esc(o.label) + '</b> <span style="color:var(--mut);text-decoration:line-through">' + o.from + '</span> → <b style="color:#7be08a">' + o.to + '</b>'; }).join(' · ') +
      '<span class="sp" style="flex:1"></span><button class="btn pri" onclick="ASMMMS2._takeAll(\'all\')">Yes, all my items</button><button class="btn" onclick="ASMMMS2._takeAll(\'fam\')">Only ' + esc(S.fam) + '</button></div>';
    return list.map(function (o, ix) {
      return '<div class="q" style="margin:3px 0">Is this your standard? <b style="color:#fff">' + esc(o.label) + '</b> <span style="color:var(--mut);text-decoration:line-through">' + o.from + '</span> → <b style="color:#7be08a">' + o.to + '</b>' +
        '<span class="sp" style="flex:1"></span><button class="btn pri" onclick="ASMMMS2._take(' + ix + ',\'all\')">Yes, all my items</button><button class="btn" onclick="ASMMMS2._take(' + ix + ',\'fam\')">Only ' + esc(S.fam) + '</button></div>'; }).join('');
  }
  function whyHTML() {
    var a = S.ask, o = a.row, w = a.why || {}, mic = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    var F = a.f === 'q' ? 'qty' : a.f === 'h' ? 'H' : 'W';
    var h = '<div class="why"><div class="q"><span class="hint">Why is <b style="color:#fff">' + esc(o.component) + ' ' + F + '</b> different?</span>' +
      (a.f === 'q' ? QCH : CHIPS).map(function (c) { return '<button class="chp ' + (w.chip === c ? 'on' : '') + '" onclick="ASMMMS2._chip(\'' + c + '\')">' + c + '</button>'; }).join('') +
      '<select class="lang" title="Language for questions and answers" onchange="ASMMMS2._lang(this.value)">' + LANGS.map(function (l) { return '<option' + (l[0] === (S.lang || 'English') ? ' selected' : '') + '>' + l[0] + '</option>'; }).join('') + '</select></div>';
    (w.hist || []).forEach(function (x) { h += '<div class="hint" style="margin-top:4px">' + esc(x.q) + ' → <b style="color:#ffd36b">' + esc(x.a) + '</b></div>'; });
    if (w.busy) h += '<div class="aq">Working it out…</div>';
    else if (w.err) h += '<div class="aq" style="color:#ff8a8a">' + esc(w.err) + '</div>';
    else if (w.options) h += (w.explain ? '<div class="aq">' + esc(w.explain) + '</div>' : '') + optRows(w.options, true);
    else if (w.formula != null) h += '<div class="aq">' + (w.explain ? esc(w.explain) + '<br>' : '') + 'For this item: <b style="color:#ffd36b">' + F + ' = ' + esc(w.formula) + '</b> → ' + w.value + ' <span style="color:#7be08a">✓ matches</span></div>' +
      '<div class="q"><button class="btn pri" onclick="ASMMMS2._useFormula()">Use this for this item</button></div>';
    else if (w.offset != null) h += '<div class="aq">' + (w.explain ? esc(w.explain) + '<br>' : '') + 'Kept as <b style="color:#ffd36b">rules size ' + (w.offset < 0 ? '− ' : '+ ') + Math.abs(w.offset) + ' mm</b> for this item <span style="color:#7be08a">✓</span></div>';
    else if (w.q) h += '<div class="aq">' + esc(w.q) + '</div><div class="q">' + (w.qo || []).map(function (x, ix) { return '<button class="btn" onclick="ASMMMS2._answer(' + ix + ')">' + esc(x) + '</button>'; }).join('') + '</div>';
    h += '<div class="q" style="margin-top:6px"><input class="tx" id="mm2-why" value="' + esc(w.text || '') + '" oninput="ASMMMS2._wtext(this.value)" placeholder="' + (w.q ? 'Type your answer, then press Enter' : 'Describe in your words, then press Enter — e.g. gap 2 mm: (W − 40 − 40) ÷ 2 − 2') + '" onkeydown="if(event.key===\'Enter\'){event.preventDefault();ASMMMS2._why(this.value)}">' +
      (mic ? '<button class="btn" title="Speak" onclick="ASMMMS2._mic(\'mm2-why\')">🎤</button>' : '') +
      '<button class="btn" onclick="ASMMMS2._why(document.getElementById(\'mm2-why\').value)">Check ✓</button></div></div>';
    return h;
  }
  function askHTML() {
    var a = S.ask, top;
    if (a.busy) top = '<div class="q">Finding the standard behind this size…</div>';
    else if (a.options && a.options.length) top = optRows(a.options);
    else top = '<div class="q">' + (a.f === 'q' ? 'Quantity kept as <b style="color:#ffd36b">' + a.typed + '</b> for this item' : 'No single standard makes this part ' + a.typed + '. Kept as <b style="color:#ffd36b">my size</b> for this item') + ' 🔒 — tell us why below so it follows the size.</div>';
    return '<tr class="ask"><td colspan="8">' + top + whyHTML() + '<div class="q" style="margin-top:6px"><button class="btn" onclick="ASMMMS2._noask()">Close</button></div></td></tr>';
  }

  /* ── actions on a row ── */
  function realF(o, f) { return f !== 'q' && o.my && o.my.swap ? (f === 'w' ? 'h' : 'w') : f; }
  function setRow(id, fn) { snap(); var rs = irows(), r = Object.assign({}, rs[id] || {}); fn(r); if (Object.keys(r).length) rs[id] = r; else delete rs[id]; }
  function type(i, f, value) {
    var o = S.rows[i]; if (!o) return;
    if (value === '' || value == null) return undoCell(i, f);           // emptied: back to the original size
    if (isNaN(+value)) return render();
    var v = +value, rf = realF(o, f), id = rid(o), seen = 0;
    for (var j = 0; j < i; j++) if (key(S.rows[j]) === key(o)) seen++;
    var ruleNow = f === 'q' ? (o.orig ? o.orig.qty : o.qty) : (o.orig ? o.orig[rf] : o[f]);
    // keep it as my size straight away (it shows 🔒); the box below finds the standard or the formula behind it
    setRow(id, function (r) { if (f === 'q') { delete r.qf; r.q = v; } else { delete r[rf + 'f']; r[rf + 'd'] = Math.round((v - ruleNow) * 10) / 10; if (!r[rf + 'd']) delete r[rf + 'd']; } });
    S.ask = { i: i, f: rf, shown: f, set: -1, typed: v, id: id, row: o, nth: seen, busy: f !== 'q' };
    recalc();
    if (f === 'q') return;
    api('/new3d/explain', { catalogue: S.key, itemId: S.itemId, inputs: S.inputs, part: o.component, sub: o.subItem || '', nth: seen, field: rf, typed: v, preview: preview() }).then(function (x) {
      if (!S || !S.ask || S.ask.id !== id) return;
      S.ask.busy = false; S.ask.options = (x.j && x.j.options) || []; render();
    });
  }
  function undoCell(i, f) {
    var o = S.rows[i]; if (!o) return; var rf = realF(o, f);
    setRow(rid(o), function (r) { if (f === 'q') { delete r.q; delete r.qf; } else { delete r[rf + 'd']; delete r[rf + 'f']; } });
    if (S.ask && S.ask.id === rid(o)) S.ask = null;
    recalc();
  }
  function take(ix, scope) {
    var a = S.ask, o = a && a.options && a.options[ix]; if (!o) return;
    clearOwn(a);
    var keep = S.scope; S.scope = scope === 'all' ? 'all' : 'fam'; setStd(o.name, o.to); S.scope = keep;
    toast(o.label + ' is now ' + o.to);
  }
  function clearOwn(a) { setRow(a.id, function (r) { if (a.f === 'q') { delete r.q; delete r.qf; } else { delete r[a.f + 'd']; delete r[a.f + 'f']; } }); }
  function why(text) {
    var a = S.ask; if (!a) return; var w = a.why = a.why || { hist: [] };
    text = String(text || '').trim();
    if (!text && !w.chip) { toast('Describe why, or pick a reason'); return; }
    if (w.q) w.hist.push({ q: w.q, a: text || w.chip });
    if (!w.hist.length) w.first = text;
    w.text = ''; w.busy = true; w.err = w.options = w.formula = w.offset = null; render();
    var own = JSON.parse(JSON.stringify(S.idata)); if (own.rows && own.rows[a.id]) { var r = own.rows[a.id]; delete r[a.f + 'd']; delete r[a.f + 'f']; if (a.f === 'q') { delete r.q; delete r.qf; } }
    api('/new3d/ask', { catalogue: S.key, itemId: S.itemId, inputs: S.inputs, part: a.row.component, sub: a.row.subItem || '', nth: a.nth, field: a.f, typed: a.typed, points: a.points || [],
      preview: preview(), item: own, chip: w.chip || '', note: (w.hist.length ? w.first : text) || '', lang: S.lang || 'English', history: w.hist }).then(function (x) {
      if (!S || S.ask !== a) return;
      var j = x.j || {}; w.busy = false; w.q = null; w.qo = null;
      if (!j.success) w.err = j.message || j.error || 'Could not check right now';
      else if (j.question) { w.q = j.question; w.qo = j.options || []; }
      else if (j.options) { w.options = j.options; w.explain = j.explain || ''; }
      else if (j.itemFormula != null) { w.formula = j.itemFormula; w.value = j.value; w.explain = j.explain || ''; }
      else if (j.offset != null) { w.offset = j.offset; w.explain = j.explain || ''; setRow(a.id, function (r) { delete r[a.f + 'f']; r[a.f + 'd'] = j.offset; }); recalc(); return; }
      else { w.q = j.question; w.qo = j.options || []; }
      render();
    });
  }
  function useFormula() {
    var a = S.ask, w = a && a.why; if (!w || w.formula == null) return;
    setRow(a.id, function (r) { if (a.f === 'q') { delete r.q; r.qf = String(w.formula); } else { delete r[a.f + 'd']; r[a.f + 'f'] = String(w.formula); } });
    S.ask = null; toast('Saved as this item\'s own formula — save to keep it'); recalc();
  }
  function mic(id) {
    var R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return;
    var r = new R(); r.lang = langCode(); r.interimResults = false;
    toast('Listening…');
    r.onresult = function (e) { var t = e.results[0][0].transcript, el = $(id); if (el) { el.value = (el.value ? el.value + ' ' : '') + t; el.dispatchEvent(new Event('input')); el.focus(); } };
    r.onerror = function () { toast('Could not hear — try again'); };
    r.start();
  }

  /* ── add a part / an input box (this item only) ── */
  function addHTML() {
    var p = S.adding, u = S.addingIn, h = '<div class="addbar"><button class="btn" onclick="ASMMMS2._adding(1)">+ Add a part</button><button class="btn" onclick="ASMMMS2._addingIn(1)">+ Add an input box</button>' +
      ((S.idata.inputs || []).length ? '<span class="hint">Your boxes: ' + S.idata.inputs.map(function (i) { return '<span class="uin">' + esc(i.label) + ' <code>' + i.key.toUpperCase() + '</code> <a href="#" onclick="ASMMMS2._delIn(\'' + i.key + '\');return false">✕</a></span>'; }).join('') + '</span>' : '') + '</div>';
    if (u) h += '<div class="add"><b>New input box</b> <span class="hint">— shows in the builder\'s input area for this item; use its name in formulas</span><div class="q" style="margin-top:6px">' +
      '<label>Label <input class="tx2" id="mm2-il" placeholder="e.g. Lofts"></label><label>Default <input type="number" id="mm2-id" value="1"></label>' +
      '<button class="btn pri" onclick="ASMMMS2._addIn()">Add</button><button class="btn" onclick="ASMMMS2._addingIn(0)">Cancel</button></div></div>';
    if (p) {
      var w = p.why || {}, mic = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
      h += '<div class="add"><b>New part</b> <span class="hint">— sizes are formulas, so they follow the item size. Names: W, H, D, P (board), SK (skirting), NDOOR, NBAY' + ((S.idata.inputs || []).map(function (i) { return ', ' + i.key.toUpperCase(); }).join('')) + ', and any standard</span>' +
        '<div class="g"><span>Name</span><div><input class="tx2" value="' + esc(p.name || '') + '" oninput="ASMMMS2._pf(\'name\',this.value)" placeholder="e.g. LOFT SHELF"></div>' +
        '<span>Group</span><div><input class="tx2" value="' + esc(p.sub || '') + '" oninput="ASMMMS2._pf(\'sub\',this.value)" placeholder="Added parts"></div>' +
        '<span>W =</span><div><input class="tx2" value="' + esc(p.wf || '') + '" oninput="ASMMMS2._pf(\'wf\',this.value)" placeholder="e.g. W-2*P"></div>' +
        '<span>H =</span><div><input class="tx2" value="' + esc(p.hf || '') + '" oninput="ASMMMS2._pf(\'hf\',this.value)" placeholder="e.g. D-50"></div>' +
        '<span>Qty =</span><div><input class="tx2" value="' + esc(p.qf || '1') + '" oninput="ASMMMS2._pf(\'qf\',this.value)"></div>' +
        '<span>Material</span><div><input class="tx2" value="' + esc(p.mat || '') + '" oninput="ASMMMS2._pf(\'mat\',this.value)" placeholder="inside laminate"></div></div>' +
        '<div class="q" style="margin-top:8px"><span class="hint">Or describe it:</span><input class="tx" id="mm2-pd" placeholder="e.g. loft shelf, full inside width, 50 less than depth, one per bay" onkeydown="if(event.key===\'Enter\'){event.preventDefault();ASMMMS2._partAsk(this.value)}">' +
        (mic ? '<button class="btn" onclick="ASMMMS2._mic(\'mm2-pd\')">🎤</button>' : '') + '<button class="btn" onclick="ASMMMS2._partAsk(document.getElementById(\'mm2-pd\').value)">Work it out</button></div>' +
        ((w.hist || []).map(function (x) { return '<div class="hint">' + esc(x.q) + ' → <b style="color:#ffd36b">' + esc(x.a) + '</b></div>'; }).join('')) +
        (w.busy ? '<div class="aq">Working it out…</div>' : w.err ? '<div class="aq" style="color:#ff8a8a">' + esc(w.err) + '</div>' : w.q ? '<div class="aq">' + esc(w.q) + '</div><div class="q">' + (w.qo || []).map(function (x, ix) { return '<button class="btn" onclick="ASMMMS2._partAns(' + ix + ')">' + esc(x) + '</button>'; }).join('') + '</div>' : w.done ? '<div class="aq">' + esc(w.done) + '</div>' : '') +
        '<div class="q" style="margin-top:8px"><button class="btn pri" onclick="ASMMMS2._addPart()">Add this part</button><button class="btn" onclick="ASMMMS2._adding(0)">Cancel</button></div></div>';
    }
    return h;
  }
  function partAsk(text) {
    var p = S.adding; if (!p) return; var w = p.why = p.why || { hist: [] };
    text = String(text || '').trim(); if (!text) return;
    if (w.q) w.hist.push({ q: w.q, a: text }); else w.first = text;
    w.busy = true; w.err = w.q = null; render();
    api('/new3d/ask', { mode: 'part', catalogue: S.key, itemId: S.itemId, inputs: S.inputs, item: S.idata, preview: preview(), name: p.name || '', note: w.first || text, lang: S.lang || 'English', history: w.hist }).then(function (x) {
      if (!S || S.adding !== p) return;
      var j = x.j || {}; w.busy = false;
      if (!j.success) w.err = j.message || j.error || 'Could not work it out';
      else if (j.question) { w.q = j.question; w.qo = j.options || []; }
      else if (j.part) { p.name = p.name || j.part.name; p.wf = j.part.wf; p.hf = j.part.hf; p.qf = j.part.qf || '1'; w.done = (j.explain ? j.explain + ' — ' : '') + 'at this size: ' + j.part.w + ' × ' + j.part.h + ' × ' + j.part.q + '. Check and press Add this part.'; }
      else { w.q = j.question; w.qo = j.options || []; }
      render();
    });
  }
  function addPart() {
    var p = S.adding; if (!p) return;
    if (!p.name || !p.wf || !p.hf) { toast('Give a name and both sizes'); return; }
    snap(); S.idata.added = (S.idata.added || []).concat([{ name: String(p.name).toUpperCase(), sub: p.sub || '', wf: p.wf, hf: p.hf, qf: p.qf || '1', mat: p.mat || '' }]);
    S.adding = null; toast('Part added — check its sizes in the table'); recalc();
  }
  function addIn() {
    var l = (($('mm2-il') || {}).value || '').trim(), d = +(($('mm2-id') || {}).value || 0);
    var k = 'u_' + l.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30);
    if (!l || k === 'u_') { toast('Give the box a label'); return; }
    if ((S.idata.inputs || []).some(function (i) { return i.key === k; })) { toast('There is already a box with that name'); return; }
    snap(); S.idata.inputs = (S.idata.inputs || []).concat([{ key: k, label: l, def: d }]); S.inputs[k] = d; S.addingIn = false;
    toast('Use ' + k.toUpperCase() + ' in a formula'); recalc();
  }

  /* ── check at two other sizes ── */
  function checkSizes() {
    var a = Object.assign({}, S.inputs), b = Object.assign({}, S.inputs);
    if ('w' in a) a.w = (+S.inputs.w || 0) + 200;
    if ('h' in b) b.h = (+S.inputs.h || 0) + 300; else if ('d' in b) b.d = (+S.inputs.d || 0) + 60;
    return [a, b];
  }
  function loadChecks(keep) {
    if (!keep) { S.view = 'check'; S.checks = [{}, {}]; S.checkSets = null; S.ask = null; render(); }
    var sets = checkSizes();
    Promise.all(sets.map(function (inp) {
      var body = { catalogue: S.key, itemId: S.itemId, inputs: inp };
      return Promise.all([api('/calculate', Object.assign({ standardsPreview: 'catalogue', itemPreview: {} }, body)), api('/calculate', Object.assign({ standardsPreview: preview(), itemPreview: S.idata }, body))]);
    })).then(function (all) {
      if (!S || S.view !== 'check') return;
      S.checkSets = all.map(function (a, n) { return { inputs: sets[n], base: a[0].j.outputs || [], rows: a[1].j.outputs || [] }; });
      if (keep) S.checkSets.forEach(function (c, n) { var cs = S.checks[n] || {}; Object.keys(cs).forEach(function (i) { var o = c.rows[i]; Object.keys(cs[i]).forEach(function (f) { if (o && Math.abs(o[f] - cs[i][f]) <= 0.5) delete cs[i][f]; }); if (!Object.keys(cs[i]).length) delete cs[i]; }); });
      renderSafe();
    });
  }
  function checkHTML() {
    var h = '<div class="card"><b>Check at other sizes</b> <span class="hint">— worked out with your changes. If a size is wrong, type the right one: we find a rule that fits every size.</span></div>';
    if (!S.checkSets) return h + '<div class="hint" style="margin-top:10px">Working out the sizes…</div>';
    S.checkSets.forEach(function (c, n) {
      h += '<div class="sh" style="margin-top:14px">Size ' + (n + 2) + ': W ' + c.inputs.w + ' · H ' + c.inputs.h + ' · D ' + c.inputs.d + '</div>' + sizeTables(c.rows, c.base, 'check', n);
    });
    return h + '<div class="q" style="margin-top:12px;justify-content:space-between"><button class="btn" onclick="ASMMMS2._view(\'\')">← Back to my sizes</button><button class="btn pri" onclick="ASMMMS2._view(\'save\')">All correct →</button></div>';
  }
  function chk(n, i, f, v) {
    var c = S.checkSets && S.checkSets[n]; if (!c) return; var o = c.rows[i]; if (!o) return;
    if (v === '' || v == null || isNaN(+v)) {                        // emptied: this check size goes back to what the item gives
      if (S.checks[n] && S.checks[n][i]) { delete S.checks[n][i][f]; if (!Object.keys(S.checks[n][i]).length) delete S.checks[n][i]; }
      if (S.ask && S.ask.set === n && S.ask.i === i) S.ask = null;
      return render();
    }
    (S.checks[n][i] = S.checks[n][i] || {})[f] = +v;
    // the same part at the sample size: its size there must stay as it is
    var k = key(o), nth = 0; for (var j = 0; j < i; j++) if (key(c.rows[j]) === k) nth++;
    var m = 0, main = null; S.rows.forEach(function (x, ix) { if (key(x) === k) { if (m === nth) main = ix; m++; } });
    if (main == null) return;
    var mo = S.rows[main], rf = realF(mo, f);
    S.ask = { i: i, set: n, f: rf, typed: mo[f], id: rid(mo), row: mo, nth: nth, points: [{ inputs: c.inputs, typed: +v }], options: [], why: { hist: [], chip: '', text: '' } };
    render();
    why('At ' + ['w', 'h', 'd'].map(function (x) { return x.toUpperCase() + ' ' + c.inputs[x]; }).join(', ') + ' this part should be ' + v);
  }

  /* ── save, and copy to other items ── */
  function tok() { try { var t = JSON.parse(sessionStorage.getItem('asm_calib_tok') || 'null'); return t && t.v && t.exp > Date.now() ? t.v : ''; } catch (e) { return ''; } }
  function unlock(pin) {
    return api('/calibrate/unlock', { pin: pin }).then(function (o) {
      if (o.s === 200 && o.j.token) { try { sessionStorage.setItem('asm_calib_tok', JSON.stringify({ v: o.j.token, exp: Date.now() + 8 * 3600000 - 60000 })); } catch (e) {} return true; }
      if (o.j.error === 'NO_PIN') { toast('Set a calibration PIN first'); if (window.ASMCalibrate) ASMCalibrate.open('pin'); } else toast(o.j.error || 'Wrong PIN'); return false;
    });
  }
  function save(andClose, then) {
    var body = { catalogue: S.key, mine: preview(), token: tok() }, dr1 = JSON.stringify(S.drill || {});
    if (dr1 !== (S.drill0 || '{}')) body.drill = S.drill;
    if (S.item) body.itemId = S.itemId, body.item = Object.assign({}, S.idata, { status: 'ok' });
    toast('Saving…');
    api('/new3d/standards', body).catch(function (err) {
      toast('Could not reach the server — is the API running? (' + (err && err.message || err) + ')'); return null;
    }).then(function (o) {
      if (!o) return;
      if (!S) return;
      if (o.s === 401 && o.j.error === 'PIN_REQUIRED') { S.pinAsk = { andClose: andClose, then: then }; render(); var p = $('mm2-pin'); if (p) { p.scrollIntoView({ block: 'center' }); p.focus(); } toast('Enter your PIN to save'); return; }
      if (!o.j.success) { toast(o.j.error || o.j.message || ('Could not save (error ' + o.s + ')')); return; }
      S.mine = o.j.mine || {}; S.status = o.j.status || S.status; S.draft = {}; S.hist = []; S.closing = false; S.pinAsk = null;
      S.idataSaved = JSON.stringify(S.idata); S.drill0 = dr1;
      toast('Saved — your standards and this item\'s sizes');
      try { ASMModule.recalcAll && ASMModule.recalcAll(); } catch (e) {}
      if (then) return then();
      if (andClose) close(); else { S.view = S.view === 'save' ? 'done' : S.view; render(); recalc(); }
    });
  }
  function pinHTML() {
    return '<div class="bign" style="margin:10px 16px;font-size:14px">Enter your PIN to save <span class="hint">— your password for changing settings</span> <input type="password" id="mm2-pin" inputmode="numeric" maxlength="8" style="width:120px;height:30px" onkeydown="if(event.key===\'Enter\')ASMMMS2._pin()"> <button class="btn pri" onclick="ASMMMS2._pin()">Unlock & save</button> <button class="btn" onclick="ASMMMS2._pinX()">Cancel</button></div>';
  }
  function others() { return S.items.filter(function (x) { return x.id !== S.itemId && famOf(x.rule) === S.fam; }); }
  function sel(x) { return S.pickTo[x.id] != null ? S.pickTo[x.id] : (S.status || {})[x.id] !== 'ok'; }
  function saveHTML() {
    var d = S.idata, rs = d.rows || {}, own = [];
    Object.keys(rs).forEach(function (k) { var r = rs[k], nm = k.replace(/^rule:/, '').split('|').filter(Boolean).slice(0, 2).join(' · ');
      if (r.wd != null || r.hd != null) own.push(nm + ': my size (' + [r.wd != null ? 'W ' + (r.wd > 0 ? '+' : '') + r.wd : '', r.hd != null ? 'H ' + (r.hd > 0 ? '+' : '') + r.hd : ''].filter(Boolean).join(', ') + ' mm)');
      if (r.wf || r.hf) own.push(nm + ': own formula ' + [r.wf ? 'W = ' + r.wf : '', r.hf ? 'H = ' + r.hf : ''].filter(Boolean).join(', '));
      if (r.q != null || r.qf) own.push(nm + ': qty ' + (r.qf || r.q));
      if (r.swap) own.push(nm + ': W ↔ H swapped'); if (r.del) own.push(nm + ': removed'); });
    (d.added || []).forEach(function (a) { own.push('New part: ' + a.name); }); (d.inputs || []).forEach(function (i) { own.push('New input box: ' + i.label); });
    var ch = Object.keys(S.draft).map(function (n) { return esc(NEG[n] && SHORT[n] ? SHORT[n] : (S.std[n] && S.std[n].label) || n) + ': ' + shw(n, stdOf(n, S.fam)) + ' → ' + shw(n, val(n, S.fam)); });
    var ot = others();
    var h = '<div class="card"><h4 style="margin:0 0 6px">Save ' + esc(S.item.name) + '</h4>' +
      '<div><b>My factory standards</b> <span class="hint">— every item follows them</span></div>' + (ch.length ? '<ul>' + ch.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '<div class="hint">no changes</div>') +
      '<div style="margin-top:8px"><b>This item only</b></div>' + (own.length ? '<ul>' + own.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<div class="hint">nothing</div>');
    if (own.length && ot.length) h += '<div style="margin-top:10px"><b>Also copy this item\'s own changes to</b> <span class="hint">(' + ot.filter(sel).length + ' selected — each one is marked "check")</span> <a href="#" onclick="ASMMMS2._toAll(1);return false">all</a> · <a href="#" onclick="ASMMMS2._toAll(0);return false">none</a></div>' +
      '<div class="ots">' + ot.map(function (x) { return '<label><input type="checkbox" ' + (sel(x) ? 'checked' : '') + ' onchange="ASMMMS2._to(\'' + esc(x.id) + '\',this.checked)"> ' + esc(x.name) + ' ' + tag(x) + '</label>'; }).join('') + '</div>';
    h += '<div class="q" style="margin-top:12px;justify-content:space-between"><button class="btn" onclick="ASMMMS2._check()">← Check sizes</button><span class="q"><button class="btn" onclick="ASMMMS2._saveItem(0)">Save · next item</button>' +
      (own.length && ot.length ? '<button class="btn pri" onclick="ASMMMS2._applyAsk()">Save & copy to selected</button>' : '') + '</span></div></div>';
    if (S.applyAsk) { var to = ot.filter(sel);
      h += '<div class="dlg"><div class="card" style="width:min(520px,92vw)"><h4 style="margin:0 0 6px">Copy to ' + to.length + ' other item' + (to.length === 1 ? '' : 's') + '?</h4><div class="hint">This item\'s own changes:</div><ul>' + own.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '<div class="hint">will be copied to:</div><ul>' + to.map(function (x) { return '<li>' + esc(x.name) + '</li>'; }).join('') + '</ul><div class="hint">Each of them will be marked <span class="tg ck">check</span> — open them later and confirm their sizes.</div>' +
        '<div class="q" style="margin-top:8px"><label>PIN <input type="password" id="mm2-apin" inputmode="numeric" maxlength="8" style="width:120px" placeholder="if asked" onkeydown="if(event.key===\'Enter\')ASMMMS2._apply()"></label></div>' +
        (S.applyAsk.err ? '<div class="warn">' + esc(S.applyAsk.err) + '</div>' : '') +
        '<div class="q" style="margin-top:10px;justify-content:flex-end"><button class="btn" onclick="ASMMMS2._applyX()">Cancel</button><button class="btn pri" ' + (to.length ? '' : 'disabled') + ' onclick="ASMMMS2._apply()">' + (S.applyAsk.busy ? 'Saving…' : 'Yes, save & copy') + '</button></div></div></div>'; }
    return h;
  }
  function apply() {
    var pin = (($('mm2-apin') || {}).value || '').trim();
    var go = function () {
      S.applyAsk = { busy: true }; render();
      save(false, function () {
        var ids = others().filter(sel).map(function (x) { return x.id; });
        api('/new3d/apply', { catalogue: S.key, fromItemId: S.itemId, itemIds: ids, token: tok() }).then(function (a) {
          if (!S) return; S.applyAsk = null;
          if (!a.j.success) { toast(a.j.error || 'Saved, but could not copy'); S.view = 'done'; render(); return; }
          ids.forEach(function (id) { S.status[id] = 'check'; }); S.applied = a.j.updated || ids.length; S.view = 'done'; render();
        });
      });
    };
    if (!pin) return go();
    if (!/^\d{4,8}$/.test(pin)) { S.applyAsk = { err: 'Enter your 4–8 digit PIN' }; return render(); }
    unlock(pin).then(function (ok) { if (!S) return; if (!ok) { S.applyAsk = { err: 'Wrong PIN — try again' }; return render(); } go(); });
  }
  function doneHTML() {
    var next = S.items.find(function (x) { return x.id !== S.itemId && famOf(x.rule) === S.famSel && (S.status || {})[x.id] !== 'ok'; });
    return '<div class="card"><h4 style="margin:0;color:#7be08a">✓ ' + esc(S.item.name) + ' saved</h4><p class="hint">' + (S.applied ? 'Copied to ' + S.applied + ' item(s). They are marked "check" — open each one and confirm its sizes.' : 'Pick the next item on the left.') + '</p>' +
      (next ? '<button class="btn pri" onclick="ASMMMS2._pick(\'' + esc(next.id) + '\')">Next: ' + esc(next.name) + ' →</button>' : '') + '</div>';
  }
  /* ── Duplicate item / Reset to standard (15 Dec) ── */
  function dlgPin(id) { return '<div class="q" style="margin-top:8px"><label>PIN <input type="password" id="' + id + '" inputmode="numeric" maxlength="8" style="width:120px" placeholder="if asked"></label></div>'; }
  function withPin(id, box, go) {             // unlock first when a PIN was typed, then go()
    var pin = (($(id) || {}).value || '').trim();
    if (!pin) { if (tok()) return go(); box.err = 'Enter your PIN'; return render(); }
    if (!/^\d{4,8}$/.test(pin)) { box.err = 'Enter your 4–8 digit PIN'; return render(); }
    unlock(pin).then(function (ok) { if (!S) return; if (!ok) { box.err = 'Wrong PIN — try again'; return render(); } go(); });
  }
  function dupHTML() {
    var d = S.dup; if (!d || !S.item) return '';
    return '<div class="dlg"><div class="card" style="width:min(460px,92vw)"><h4 style="margin:0 0 6px">Duplicate item</h4>' +
      '<div class="hint">Makes a copy of "' + esc(S.item.name) + '" with all its saved settings. The copy goes in the same category and you can change it any way you like — the original stays as it is.</div>' +
      '<div style="margin-top:10px;font-size:13px">New item name</div><input class="tx2" id="mm2-dname" value="' + esc(d.name) + '" maxlength="80" oninput="ASMMMS2._dupName(this.value)" onkeydown="if(event.key===\'Enter\')ASMMMS2._dup()">' +
      (dirty() ? '<div class="hint" style="margin-top:6px">You have unsaved changes — they are saved first, then copied.</div>' : '') +
      dlgPin('mm2-dpin') + (d.err ? '<div class="warn">' + esc(d.err) + '</div>' : '') +
      '<div class="q" style="margin-top:10px;justify-content:flex-end"><button class="btn" onclick="ASMMMS2._dupX()">Cancel</button><button class="btn pri" onclick="ASMMMS2._dup()">' + (d.busy ? 'Copying…' : dirty() ? 'Save and duplicate' : 'Create copy') + '</button></div></div></div>';
  }
  function dup() {
    var d = S.dup; if (!d || d.busy) return;
    var name = String(($('mm2-dname') || {}).value || d.name || '').replace(/\s+/g, ' ').trim(); d.name = name;
    if (!name) { d.err = 'Enter a name'; return render(); }
    if (S.items.some(function (x) { return String(x.name).trim().toLowerCase() === name.toLowerCase(); })) { d.err = 'That name is taken. Try another.'; return render(); }
    withPin('mm2-dpin', d, function () {
      var from = S.itemId;
      var go = function () {
        d.busy = true; d.err = ''; render();
        api('/new3d/duplicate', { catalogue: S.key, fromItemId: from, name: name, token: tok() }).then(function (o) {
          if (!S) return; d.busy = false;
          if (o.s === 401) { d.err = 'Enter your PIN'; return render(); }
          if (!o.j.success) { d.err = o.j.message || o.j.error || 'Could not duplicate the item'; return render(); }
          var nid = o.j.itemId;
          if (S.status[from]) S.status[nid] = S.status[from];
          try { ASMModule.useCatalogue && ASMModule.useCatalogue(S.key, true); } catch (e) {}      // the copy shows on the main screen too
          api('/items?catalogue=' + encodeURIComponent(S.key)).then(function (a) {
            if (!S) return;
            S.items = ((a.j && a.j.items) || []).filter(function (x) { return x.rule; });
            S.dup = null; toast('Copy made: ' + name);
            var it = S.items.find(function (x) { return x.id === nid; });
            if (it) { S.famSel = famOf(it.rule); S.q = ''; pick(nid); } else render();
          });
        });
      };
      if (dirty()) save(false, go); else go();
    });
  }
  function rstHTML() {
    var r = S.rst; if (!r || !S.item) return '';
    var ik = '@' + S.itemId, n = Object.keys(S.mine).filter(function (k) { return S.mine[k] && S.mine[k][ik] != null; }).length,
      d = S.idata || {}, own = Object.keys(d.rows || {}).length + (d.added || []).length + (d.inputs || []).length;
    return '<div class="dlg"><div class="card" style="width:min(460px,92vw)"><h4 style="margin:0 0 6px">Reset "' + esc(S.item.name) + '" to standard?</h4>' +
      '<div style="font-size:13px">This removes this item\'s own changes:</div><ul>' +
      '<li>"Only this item" settings: ' + n + '</li><li>Part sizes, formulas, added parts and boxes: ' + own + '</li>' + (idirty() ? '<li>Your unsaved changes on this item</li>' : '') + '</ul>' +
      '<div class="hint">Your "All my items" and family settings stay, so the item still follows them. Other items are not changed. This can\'t be undone.</div>' +
      dlgPin('mm2-rpin') + (r.err ? '<div class="warn">' + esc(r.err) + '</div>' : '') +
      '<div class="q" style="margin-top:10px;justify-content:flex-end"><button class="btn" onclick="ASMMMS2._rstX()">Cancel</button><button class="btn" style="border-color:#e5534b;color:#ff8b85" onclick="ASMMMS2._rst()">' + (r.busy ? 'Resetting…' : 'Reset item') + '</button></div></div></div>';
  }
  function rst() {
    var r = S.rst; if (!r || r.busy) return;
    withPin('mm2-rpin', r, function () {
      var id = S.itemId, ik = '@' + id;
      r.busy = true; r.err = ''; render();
      api('/new3d/reset-item', { catalogue: S.key, itemId: id, token: tok() }).then(function (o) {
        if (!S) return; r.busy = false;
        if (o.s === 401) { r.err = 'Enter your PIN'; return render(); }
        if (!o.j.success) { r.err = o.j.error || 'Could not reset the item'; return render(); }
        S.mine = o.j.mine || {}; S.status = o.j.status || {};
        Object.keys(S.draft).forEach(function (n) { delete S.draft[n][ik]; if (!Object.keys(S.draft[n]).length) delete S.draft[n]; });
        S.rst = null; toast('Reset to standard');
        try { ASMModule.recalcAll && ASMModule.recalcAll(); } catch (e) {}
        if (S.itemId === id) pick(id); else render();
      });
    });
  }
  function delHTML() {
    var r = S.del; if (!r || !S.item) return '';
    return '<div class="dlg"><div class="card" style="width:min(460px,92vw)"><h4 style="margin:0 0 6px">Delete "' + esc(S.item.name) + '"?</h4>' +
      '<div style="font-size:13px">This copy and its own settings are deleted. The original item is not changed.</div>' +
      '<div class="hint" style="margin-top:6px">Saved projects that use this copy can\'t open it any more. This can\'t be undone.</div>' +
      dlgPin('mm2-xpin') + (r.err ? '<div class="warn">' + esc(r.err) + '</div>' : '') +
      '<div class="q" style="margin-top:10px;justify-content:flex-end"><button class="btn" onclick="ASMMMS2._delX()">Cancel</button><button class="btn" style="border-color:#e5534b;color:#ff8b85" onclick="ASMMMS2._delCopy()">' + (r.busy ? 'Deleting…' : 'Delete copy') + '</button></div></div></div>';
  }
  function del() {
    var r = S.del; if (!r || r.busy) return;
    withPin('mm2-xpin', r, function () {
      var id = S.itemId;
      r.busy = true; r.err = ''; render();
      api('/new3d/delete-copy', { catalogue: S.key, itemId: id, token: tok() }).then(function (o) {
        if (!S) return; r.busy = false;
        if (o.s === 401) { r.err = 'Enter your PIN'; return render(); }
        if (!o.j.success) { r.err = o.j.message || o.j.error || 'Could not delete the copy'; return render(); }
        var back = o.j.copyOf, ik = '@' + id;
        Object.keys(S.mine).forEach(function (n) { if (S.mine[n]) delete S.mine[n][ik]; });
        Object.keys(S.draft).forEach(function (n) { delete S.draft[n][ik]; if (!Object.keys(S.draft[n]).length) delete S.draft[n]; });
        delete S.status[id]; S.idataSaved = JSON.stringify(S.idata);
        try { ASMModule.useCatalogue && ASMModule.useCatalogue(S.key, true); } catch (e) {}
        S.items = S.items.filter(function (x) { return x.id !== id; }); S.del = null; toast('Copy deleted');
        var next = S.items.find(function (x) { return x.id === back; }) || S.items.find(function (x) { return famOf(x.rule) === S.famSel; }) || S.items[0];
        if (next) { S.famSel = famOf(next.rule); pick(next.id); } else { S.itemId = null; S.item = null; render(); }
      });
    });
  }
  function itemBtns() {
    if (!S.item) return '';
    return '<span style="margin-left:auto;display:inline-flex;gap:8px"><button class="btn ib" onclick="ASMMMS2._dupAsk()" title="Make a copy of this item with a new name">⧉ Duplicate item</button><button class="btn ib" onclick="ASMMMS2._rstAsk()" title="Remove this item\'s own changes">↺ Reset to standard</button>' +
        (S.item.copyOf ? '<button class="btn ib" style="border-color:#e5534b;color:#ff8b85" onclick="ASMMMS2._delAsk()" title="Delete this copy">🗑 Delete copy</button>' : '') + '</span>';
  }
  function tag(x) { var s = (S.status || {})[x.id]; return s === 'ok' ? '<span class="tg ok">✓</span>' : s === 'check' ? '<span class="tg ck">check</span>' : ''; }
  function looksRight() {
    api('/new3d/item-ok', { catalogue: S.key, itemId: S.itemId, token: tok() }).then(function (o) {
      if (!S) return;
      if (o.s === 401) { var pin = (($('mm2-cpin') || {}).value || '').trim(); if (pin) { unlock(pin).then(function (ok) { if (ok) looksRight(); }); return; } S.cpin = true; render(); return; }
      if (!o.j.success) { toast(o.j.error || 'Could not save'); return; }
      S.status[S.itemId] = 'ok'; S.cpin = false; toast('Marked as done');
      var next = S.items.find(function (x) { return (S.status || {})[x.id] === 'check'; }); if (next) pick(next.id); else render();
    });
  }

  if (window.ASMDrill) ASMDrill.onChange(function () { if (S && S.tab === 'Drilling') renderSafe(); });
  window.ASMMMS2 = {
    _tool: function (k, t) { t = String(t || '').trim(); S.drill = Object.assign({}, S.drill); if (t) S.drill[k] = t; else delete S.drill[k]; soon(); },
    open: open,
    _close: tryClose, _discard: close, _stay: function () { S.closing = false; render(); },
    _fam: function (f) { S.famSel = f; var l = S.items.filter(function (x) { return famOf(x.rule) === f; }); if (l.length) pick(l[0].id); else render(); },
    _dupAsk: function () { if (!S.item) return; S.dup = { name: S.item.name + ' - copy' }; render(); var i = $('mm2-dname'); if (i) { i.focus(); i.select(); } },
    _dupName: function (v) { if (S.dup) { S.dup.name = v; if (S.dup.err) { S.dup.err = ''; render(); var i = $('mm2-dname'); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); } } } },
    _dup: dup, _dupX: function () { S.dup = null; render(); },
    _delAsk: function () { if (!S.item || !S.item.copyOf) return; S.del = {}; render(); }, _delCopy: del, _delX: function () { S.del = null; render(); },
    _rstAsk: function () { if (!S.item) return; S.rst = {}; render(); }, _rst: rst, _rstX: function () { S.rst = null; render(); },
    _pick: function (id) { if (S.item && idirty() && !window.__mm2Leave) { S.leaveTo = id; render(); return; } pick(id); },
    _leave: function (go) { var id = S.leaveTo; S.leaveTo = null; if (go === 'save') save(false, function () { pick(id); }); else if (go) pick(id); else render(); },
    _q: function (v) { S.q = v; render(); },
    _mode: function (m) { S.mode = m; S.ask = null; S.view = ''; render(); },
    _view: function (v) { S.view = v; S.ask = null; render(); }, _check: function () { loadChecks(); },
    _scope: function (s) { S.scope = s; render(); },
    _tab: function (t) { S.tab = t; render(); },
    _set: function (k, v) { if (v === '' || v == null) { clearStd(k); if (OVER[k] && S.std.TB_OVER) clearStd('TB_OVER'); return; } if (isNaN(+v)) return render();
      if (OVER[k] && S.std.TB_OVER && +val('TB_OVER', S.fam) === 1) { setStd('TB_OVER', 0); setStd(OVER[k], 1); }      // split the old switch into its two ticks
      setStd(k, v); },
    _in: function (k, v) { if (v === '' || isNaN(+v) || +v <= 0) return render(); S.inputs[k] = +v; recalc(); },      // a size can't be empty: show it again
    _undo: function () { var p = S.hist.pop(); if (p == null) return; var x = JSON.parse(p); S.draft = x.d || {}; S.idata = x.i || S.idata; S.ask = null; recalc(); },
    _save: function (c) { save(c); }, _saveItem: function () { save(false, function () { S.view = 'done'; render(); }); },
    _type: type, _take: take, _why: why, _undoCell: undoCell, _useFormula: useFormula, _mic: mic, _chk: chk,
    _swap: function (i) { var o = S.rows[i]; if (!o) return; setRow(rid(o), function (r) { if (r.swap) delete r.swap; else r.swap = 1; }); recalc(); },
    _del: function (i, on) { var o = S.rows[i]; if (!o) return; setRow(rid(o), function (r) { if (on) r.del = 1; else delete r.del; }); if (S.ask && S.ask.i === i) S.ask = null; recalc(); },
    _unadd: function (ix) { snap(); S.idata.added = (S.idata.added || []).filter(function (_, i) { return i !== ix; }); recalc(); },
    _adding: function (on) { S.adding = on ? { qf: '1' } : null; if (on) S.addingIn = false; render(); },
    _addingIn: function (on) { S.addingIn = !!on; if (on) S.adding = null; render(); },
    _pf: function (k, v) { if (S.adding) S.adding[k] = v; },
    _partAsk: partAsk, _partAns: function (ix) { var w = S.adding && S.adding.why; if (w && w.qo) partAsk(w.qo[ix]); },
    _addPart: addPart, _addIn: addIn,
    _delIn: function (k) { snap(); S.idata.inputs = (S.idata.inputs || []).filter(function (i) { return i.key !== k; }); delete S.inputs[k]; recalc(); },
    _chip: function (c) { var a = S.ask; if (!a) return; a.why = a.why || { hist: [] }; a.why.chip = a.why.chip === c ? '' : c; render(); },
    _lang: function (l) { S.lang = l; try { localStorage.setItem('asm_ai_lang', l); } catch (e) {} },
    _wtext: function (t) { var a = S.ask; if (!a) return; a.why = a.why || { hist: [] }; a.why.text = t; },
    _answer: function (ix) { var w = S.ask && S.ask.why; if (w && w.qo) why(w.qo[ix]); },
    _takeAll: function (scope) { var a = S.ask, w = a && a.why; if (!w || !w.options) return; clearOwn(a); var keep = S.scope; S.scope = scope === 'all' ? 'all' : 'fam'; w.options.forEach(function (o) { setStd(o.name, o.to); }); S.scope = keep; toast('Standards updated'); },
    _noask: function () { S.ask = null; render(); },
    _pin: function () { var v = (($('mm2-pin') || {}).value || '').trim(); if (!/^\d{4,8}$/.test(v)) { toast('Enter your 4–8 digit PIN'); return; } unlock(v).then(function (ok) { if (ok && S && S.pinAsk) { var p = S.pinAsk; S.pinAsk = null; save(p.andClose, p.then); } }); },
    _pinX: function () { S.pinAsk = null; render(); },
    _to: function (id, on) { S.pickTo[id] = on; render(); }, _toAll: function (on) { others().forEach(function (x) { S.pickTo[x.id] = !!on; }); render(); },
    _applyAsk: function () { S.applyAsk = {}; render(); var p = $('mm2-apin'); if (p) p.focus(); }, _applyX: function () { S.applyAsk = null; render(); }, _apply: apply,
    _looks: looksRight
  };
})();
