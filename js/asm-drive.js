/* asm-drive.js — the "hands" of the demo assistant (and later the Help assistant), 31 Dec 2026.
   Reads the Cutlist Builder screen and does one action at a time on it, always through the same
   functions a user's click uses (ASMModule.*), and points at things with a yellow ring.

     ASMDrive.screen(full)   → plain object: what is open, its inputs, missing laminate, ready items, targets
     ASMDrive.act(args)      → Promise<'ok: …' | 'error: …'>   args = { action, item, w, h, d, key, value, view, target, text }
     ASMDrive.point(el, text) / ASMDrive.unpoint()
   Needs: app-asm.js (ASMModule), asm-mms2.js (ASMMMS2) for Match my Size. */
(function () {
  'use strict';
  var M = function () { return window.ASMModule; };
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function visible(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; }

  /* ── the ring ── */
  var ring, tip, ringFor = null, ringT = null;
  function ensure() {
    if (ring) return;
    var st = document.createElement('style');
    st.textContent = '#asmdr-ring{position:fixed;z-index:100050;border:3px solid #ECB22E;border-radius:8px;pointer-events:none;box-shadow:0 0 0 4px rgba(236,178,46,.25);transition:all .2s}' +
      '#asmdr-ring:after{content:"";position:absolute;inset:-9px;border:2px solid #ECB22E;border-radius:12px;animation:asmdrP 1.2s infinite}' +
      '@keyframes asmdrP{0%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.12)}}' +
      '#asmdr-tip{position:fixed;z-index:100051;background:#ECB22E;color:#1D1C1D;font:700 13px/1.35 system-ui,sans-serif;padding:7px 11px;border-radius:8px;max-width:260px;pointer-events:none;box-shadow:0 6px 18px rgba(0,0,0,.4)}';
    document.head.appendChild(st);
    ring = document.createElement('div'); ring.id = 'asmdr-ring'; tip = document.createElement('div'); tip.id = 'asmdr-tip';
    ring.style.display = tip.style.display = 'none'; document.body.appendChild(ring); document.body.appendChild(tip);
    window.addEventListener('resize', place); document.addEventListener('scroll', place, true);
  }
  function place() {
    if (!ringFor || !ring || ring.style.display === 'none') return;
    if (!document.body.contains(ringFor)) { unpoint(); return; }
    var r = ringFor.getBoundingClientRect();
    ring.style.left = (r.left - 4) + 'px'; ring.style.top = (r.top - 4) + 'px'; ring.style.width = (r.width + 8) + 'px'; ring.style.height = (r.height + 8) + 'px';
    var tx = r.right + 12, ty = r.top; if (tx + 270 > innerWidth) { tx = Math.max(8, Math.min(r.left, innerWidth - 270)); ty = r.bottom + 10; } if (ty + 60 > innerHeight) ty = Math.max(8, r.top - 50);
    tip.style.left = tx + 'px'; tip.style.top = ty + 'px';
  }
  function point(el, text, ms) {
    ensure(); if (!el) return; ringFor = el;
    try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
    ring.style.display = 'block'; tip.style.display = text ? 'block' : 'none'; tip.textContent = text || ''; place();
    clearTimeout(ringT); ringT = setTimeout(unpoint, ms || 9000);
  }
  function unpoint() { ringFor = null; if (ring) ring.style.display = tip.style.display = 'none'; }

  /* ── reading the screen ── */
  function openCard() { return $$('#asm-sbs-body .asm-sbs-item').filter(function (c) { return /^sbs_/.test(c.id); })[0] || null; }
  function rowsOf(card) {
    return $$('.asm-input-row', card).filter(function (r) { return !r.classList.contains('asm-input-fill'); }).map(function (r) {
      var lab = $('label', r), c = $('select', r) || $('input[type=number]', r) || $('input[type=checkbox]', r) || $('input', r);
      return { row: r, label: lab ? lab.textContent.trim() : '', el: c };
    }).filter(function (x) { return x.label && x.el; });
  }
  function valOf(el) { return el.type === 'checkbox' ? (el.checked ? 'yes' : 'no') : el.value; }
  function catalogueItems() { try { return (M().imageCtx().items || []); } catch (e) { return []; } }
  function targets() {
    var out = {};
    var add = function (name, el) { if (el && visible(el) && !out[name]) out[name] = el; };
    var card = openCard();
    add('catalogue', $('#asm-catalogue-list')); add('catalogue search', $('#asm-cat-search')); add('ready items', $('#asm-ris-list'));
    if (card) {
      add('inputs', $('.asm-input-row', card) && $('.asm-input-row', card).parentElement); add('cutlist table', $('#out_' + card.id)); add('3d view', $('#diagram_' + card.id));
      rowsOf(card).forEach(function (r) { add('input ' + r.label, r.el); });
    }
    $$('#asm-fullpage button, #asm-fullpage a.asm-btn').forEach(function (b) { var t = b.textContent.replace(/\s+/g, ' ').trim(); if (t && t.length < 32 && visible(b)) add(t, b); });
    return out;
  }
  function find(name) {
    var t = targets(), n = norm(name); if (!n) return null;
    var keys = Object.keys(t), k = keys.find(function (x) { return norm(x) === n; }) || keys.find(function (x) { return norm(x).indexOf(n) === 0; }) || keys.find(function (x) { return norm(x).indexOf(n) >= 0; });
    return k ? t[k] : null;
  }
  function screen(full) {
    var page = $('#asm-fullpage'), open = !!(page && page.style.display !== 'none');
    var card = openCard(), item = null;
    if (card) {
      var inst = M().getInstance ? M().getInstance(card.id) : null;
      item = { name: inst ? inst.itemName : ($('.asm-sbs-item-head', card) || {}).textContent, inputs: rowsOf(card).map(function (r) { return r.label + ' = ' + valOf(r.el); }),
        missing_laminate_rows: $$('.asm-nolam', card).length, parts: inst && inst.outputs ? inst.outputs.length : null };
    }
    var cat = catalogueItems(), byCat = {};
    cat.forEach(function (c) { (byCat[c.category || 'Other'] = byCat[c.category || 'Other'] || []).push(c.name); });
    var s = { cutlist_builder_open: open, open_item: item, ready_items: $$('#asm-ris-list [onclick*="reopenReady"]').length,
      targets_you_can_highlight: Object.keys(targets()).slice(0, 60) };
    if (full || !item) s.catalogue = byCat;
    if (document.getElementById('mm2-root') || document.querySelector('[id^="mm2-"]')) s.match_my_size_open = true;
    return s;
  }

  /* ── actions ── */
  function itemByName(name) {
    if (!name) return null;
    var n = norm(name), list = catalogueItems();
    return list.find(function (c) { return norm(c.name) === n; }) || list.find(function (c) { return norm(c.name).indexOf(n) >= 0; }) ||
      list.find(function (c) { var w = n.split(' '); return w.every(function (x) { return norm(c.name).indexOf(x) >= 0; }); }) || null;
  }
  async function ensureOpen() {
    var p = $('#asm-fullpage'); if (!p || p.style.display === 'none') { await M().openASM(); await wait(700); }
    for (var i = 0; i < 20 && !catalogueItems().length; i++) await wait(300);   // the catalogue loads after the page opens
  }
  function setRow(r, value) {
    var el = r.el, v = String(value);
    if (el.tagName === 'SELECT') {
      var o = Array.prototype.slice.call(el.options).find(function (x) { return norm(x.value) === norm(v) || norm(x.textContent) === norm(v); });
      if (!o) return 'error: "' + r.label + '" can be: ' + Array.prototype.slice.call(el.options).map(function (x) { return x.value; }).join(', ');
      el.value = o.value; v = o.value; el.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (el.type === 'checkbox') {
      el.checked = /^(1|yes|true|on|haan|ha)$/i.test(v); el.dispatchEvent(new Event('change', { bubbles: true }));
    } else { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
    point(el, r.label + ' = ' + v, 4000);
    return 'ok: ' + r.label + ' = ' + v;
  }
  async function act(a) {
    a = a || {}; var m = M(); if (!m) return 'error: the app is not loaded';
    var card = openCard(), id = card && card.id;
    try {
      switch (a.action) {
        case 'open_item': {
          await ensureOpen(); card = openCard();
          if (card) return 'error: "' + (m.getInstance(card.id) || {}).itemName + '" is still open. Save it (save_item) or close it (close_item) first.';
          var it = itemByName(a.item); if (!it) return 'error: no item named "' + a.item + '". Call get_screen with what=catalogue for the names.';
          var pre = {}; ['w', 'h', 'd'].forEach(function (k) { if (+a[k] > 0) pre[k] = +a[k]; });
          await m.addToSBS(it.id, pre); await wait(600); card = openCard();
          if (!card) return 'error: the item did not open (plan or network). Try again.';
          point(card, it.name, 4000);
          return 'ok: opened ' + it.name + '. Inputs now: ' + rowsOf(card).slice(0, 12).map(function (r) { return r.label + '=' + valOf(r.el); }).join(', ');
        }
        case 'set_input': {
          if (!card) return 'error: no item is open';
          var rows = rowsOf(card), k = norm(a.key);
          var r = rows.find(function (x) { return norm(x.label) === k; }) || rows.find(function (x) { return norm(x.label).indexOf(k) === 0; }) || rows.find(function (x) { return norm(x.label).indexOf(k) >= 0; });
          if (!r) return 'error: no input "' + a.key + '". Inputs: ' + rows.map(function (x) { return x.label; }).join(', ');
          var res = setRow(r, a.value); await wait(400); return res;
        }
        case 'show_view': {
          if (!card) return 'error: no item is open';
          var f = { '3d': 'show3DView', elevations: 'showElevView', sizes: 'showOutView', image: 'showImageView' }[a.view];
          if (!f || !m[f]) return 'error: unknown view'; m[f](id); await wait(500); point($('#diagram_' + id) || card, null, 3000); return 'ok: showing ' + a.view;
        }
        case 'highlight': {
          var el = find(a.target); if (!el) return 'error: no "' + a.target + '" on the screen now. Targets: ' + Object.keys(targets()).slice(0, 40).join(', ');
          point(el, a.text || a.target); return 'ok: pointing at ' + a.target;
        }
        case 'save_item': {
          if (!card) return 'error: no item is open';
          var miss = $$('.asm-nolam', card).length; var nm = (m.getInstance(id) || {}).itemName;
          await m.saveToReady(id); await wait(500);
          if (openCard() && openCard().id === id) return 'error: not saved yet' + (miss ? ' — ' + miss + ' rows need a laminate (red "Select laminate").' : '. Check the screen for a message.');
          point($('#asm-ris-list'), null, 3000); return 'ok: ' + nm + ' saved to Ready items';
        }
        case 'close_item': { if (!card) return 'ok: nothing is open'; m.removeFromSBS(id); await wait(400); return openCard() ? 'ok: a box asks the person to confirm closing' : 'ok: closed'; }
        case 'open_mms': {
          if (!window.ASMMMS2) return 'error: Match my Size is not available on this account';
          var inst = card && m.getInstance(id); window.ASMMMS2.open(inst ? inst.itemId : undefined, id || undefined); await wait(900);
          return 'ok: Match my Size is open' + (inst ? ' for ' + inst.itemName : '') + '. The person can see the tabs (Carcass, Doors, Drawers, Shelves, Drilling, Defaults).';
        }
        case 'export_optimizer': {
          if (!$$('#asm-ris-list [onclick*="reopenReady"]').length) return 'error: Ready items is empty. Save an item first.';
          m.exportReady(); await wait(800); return 'ok: sent Ready items to the Optimizer (if some rows had no laminate, a box asks the person first)';
        }
        case 'export_pdf': {
          if (!$$('#asm-ris-list [onclick*="reopenReady"]').length) return 'error: Ready items is empty. Save an item first.';
          m.exportToPDF(); await wait(800); return 'ok: cutlist PDF is being made';
        }
        case 'end_demo': { if (window.ASMDemo) window.ASMDemo.end('agent'); return 'ok: ending'; }
      }
      return 'error: unknown action ' + a.action;
    } catch (e) { return 'error: ' + (e && e.message || e); }
  }
  window.ASMDrive = { screen: screen, act: act, point: point, unpoint: unpoint };
})();
