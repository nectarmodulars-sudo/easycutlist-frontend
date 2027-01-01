/* asm-export.js — Ready Items → Optimizer (with the Replace / Add question)
   and Ready Items → Export Files (PDF, CSV, Excel, .saw, Factory CSV).
   Load BEFORE app-asm.js.

   Split out of app-asm.js.

       const E = ASMExport.create({ getReady, getOrderName, showToast, trackAsm,
                                    closeASM, exportToPDF });
 */

(function () {
  'use strict';

  /* ── Missing laminate (21 Dec) ──────────────────────────────────────────
     A panel row with no laminate (blank, or the catalogue's "MATERIAL") would
     reach the optimizer as its own material and make extra sheets. The builder
     marks it red (app-asm.js); here, before Export Optimizer, a popup lists the
     items that have such rows, one laminate per item, or open an item to set
     each part. Skip sends them anyway as "UNASSIGNED" (shown red in the optimizer). */
  const UNASSIGNED = 'UNASSIGNED';
  function lamOf(o) { return String((o && (o.material || o.color)) || '').trim(); }
  function notCut(o) { return /not cut/i.test(lamOf(o)); }           // hardware rows (gola profile, carousel, glass door): in the cut list, never on a sheet
  function isPanel(o) { return o && o.w > 0 && o.h > 0 && o.qty > 0 && !notCut(o); }
  function badLam(v) { v = String(v || '').trim(); return !v || /^(material|colou?r)$/i.test(v); }   // "COLOR" is an old placeholder too
  function missing(o) { return isPanel(o) && badLam(lamOf(o)); }
  function count(outs) { return (outs || []).reduce((a, o) => a + (missing(o) ? 1 : 0), 0); }
  window.ASMLam = { missing: missing, count: count, UNASSIGNED: UNASSIGNED };

  const RECENT = 'ecl_lam_recent';
  function recent() { try { return JSON.parse(localStorage.getItem(RECENT) || '[]'); } catch (e) { return []; } }
  function pushRecent(list) {
    let r = recent();
    list.forEach(v => { r = [v].concat(r.filter(x => x.toLowerCase() !== v.toLowerCase())); });
    try { localStorage.setItem(RECENT, JSON.stringify(r.slice(0, 12))); } catch (e) {}
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  (function css() {
    if (document.getElementById('asm-nolam-css')) return;
    const st = document.createElement('style'); st.id = 'asm-nolam-css';
    st.textContent = [
      '.asm-cell.asm-nolam,#asm-fullpage .asm-cell.asm-nolam{background:rgba(224,30,90,.14)!important;border:1px solid #E01E5A!important;color:#FF6B8E!important}',
      '.asm-cell.asm-nolam::placeholder{color:#FF6B8E;opacity:1;font-weight:600}',
      '.asm-lam-badge{display:inline-block;background:rgba(224,30,90,.16);color:#FF6B8E;border:1px solid #E01E5A;border-radius:6px;font-size:11px;font-weight:700;padding:3px 8px;margin-right:6px;white-space:nowrap}',
      '#asm-lam-pop{position:fixed;inset:0;z-index:10004;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center}',
      '#asm-lam-pop .lp-box{background:#1A1D21;border:1px solid #3A3D42;border-radius:12px;width:560px;max-width:94vw;max-height:88vh;display:flex;flex-direction:column;color:#D1D2D3;font-size:13px}',
      '#asm-lam-pop .lp-hd{padding:14px 18px;background:#222529;border-bottom:1px solid #3A3D42;border-radius:12px 12px 0 0}',
      '#asm-lam-pop .lp-hd h3{margin:0;color:#FF6B8E;font-size:15px}',
      '#asm-lam-pop .lp-hd p{margin:4px 0 0;color:#9A9DA2;font-size:12px}',
      '#asm-lam-pop .lp-body{overflow:auto;padding:6px 18px}',
      '#asm-lam-pop .lp-it{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:8px;align-items:center;padding:8px 0;border-top:1px solid #2E3136}',
      '#asm-lam-pop .lp-it:first-child{border-top:none}',
      '#asm-lam-pop .lp-nm{cursor:pointer;user-select:none;color:#fff}',
      '#asm-lam-pop .lp-nm .s{color:#9A9DA2;font-size:12px}',
      '#asm-lam-pop .lp-parts{background:#222529;border-radius:8px;padding:4px 10px 8px 22px;margin:0 0 8px}',
      '#asm-lam-pop .lp-pt{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:8px;align-items:center;padding:4px 0}',
      '#asm-lam-pop .lp-pt .s{color:#9A9DA2;font-size:11px;margin-left:6px}',
      '#asm-lam-pop input,#asm-lam-pop select{width:100%;box-sizing:border-box;background:#121416;border:1px solid #45454D;border-radius:6px;color:#fff;padding:6px 8px;font-size:13px}',
      '#asm-lam-pop input.empty{border-color:#E01E5A}',
      '#asm-lam-pop .lp-ft{padding:12px 18px;background:#222529;border-top:1px solid #3A3D42;border-radius:0 0 12px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px}',
      '#asm-lam-pop .lp-left{color:#9A9DA2;font-size:12px}'
    ].join('\n');
    document.head.appendChild(st);
  })();

  function create(ctx) {
    // ========================================================================
    // EXPORT TO PROJECT (push panels into EasyCutList's panel list)
    // ========================================================================

    let skipLam = false;
    function exportReady() {
      if (ctx.getReady().length === 0) {
        ctx.showToast('No items to export', 'error');
        return;
      }

      // Check if addPanel function exists (from app-data.js)
      if (typeof window.addPanel !== 'function') {
        ctx.showToast('EasyCutList panel system not found', 'error');
        return;
      }

      // Parts with no laminate → the popup first (Apply & Optimize / Skip come back here)
      if (!skipLam && ctx.getReady().some(it => count(it.outputs) > 0)) { showLamModal(); return; }
      skipLam = false;

      // Optimizer already holds panels (earlier work, or an earlier export of
      // this same project) → ask, never mix silently. Replace is the default.
      const existing = (typeof window.panelCount === 'function') ? window.panelCount() : 0;
      if (existing > 0) { showExportChoiceModal(existing); return; }
      _doExport(false);
    }

    function showLamModal() {
      const ready = ctx.getReady();
      const items = ready.map((it, ix) => ({ it, ix, parts: (it.outputs || []).map((o, oi) => ({ o, oi })).filter(p => missing(p.o)) }))
        .filter(x => x.parts.length);
      const val = {};                       // 'ix:oi' -> typed laminate
      const open = {};
      const total = items.reduce((a, x) => a + x.parts.length, 0);
      let old = document.getElementById('asm-lam-pop'); if (old) old.remove();
      const pop = document.createElement('div'); pop.id = 'asm-lam-pop';
      const codes = [];
      recent().concat(((window.ASMLaminates && ASMLaminates.list()) || []).map(l => l.code)).forEach(c => {
        c = String(c || '').trim(); if (c && !badLam(c) && !codes.some(x => x.toLowerCase() === c.toLowerCase())) codes.push(c);
      });
      const dl = '<datalist id="asm-lam-dl">' + codes.map(c => '<option value="' + esc(c) + '">').join('') + '</datalist>';
      const itemName = it => [it.roomName, it.itemName].filter(Boolean).join(' \u00b7 ') || 'Item';
      const others = ix => ready.map((it, j) => ({ it, j })).filter(x => x.j !== ix && (x.it.outputs || []).some(o => isPanel(o) && !badLam(lamOf(o))));

      function itemVal(x) {
        const vs = x.parts.map(p => val[x.ix + ':' + p.oi] || '');
        const u = vs.filter((v, i) => vs.indexOf(v) === i);
        return u.length === 1 ? { v: u[0], mixed: false } : { v: '', mixed: true };
      }
      function left() { return items.reduce((a, x) => a + x.parts.filter(p => !(val[x.ix + ':' + p.oi] || '').trim()).length, 0); }
      function draw() {
        const body = items.map(x => {
          const iv = itemVal(x), op = !!open[x.ix];
          let h = '<div class="lp-it"><span class="lp-nm" data-tg="' + x.ix + '">' + (op ? '\u25be ' : '\u25b8 ') + esc(itemName(x.it)) +
            ' <span class="s">\u00b7 ' + x.parts.length + ' part' + (x.parts.length > 1 ? 's' : '') + '</span></span>' +
            '<input list="asm-lam-dl" data-iv="' + x.ix + '" value="' + esc(iv.v) + '" placeholder="' + (iv.mixed && x.parts.some(p => val[x.ix + ':' + p.oi]) ? 'Mixed' : 'Select laminate') + '" class="' + (iv.v ? '' : 'empty') + '"></div>';
          if (op) {
            h += '<div class="lp-parts">' + x.parts.map(p => {
              const k = x.ix + ':' + p.oi, o = p.o;
              return '<div class="lp-pt"><span>' + esc(o.component || 'Part') + '<span class="s">' + Math.round(o.w) + ' \u00d7 ' + Math.round(o.h) + (o.qty > 1 ? ' \u00b7 ' + o.qty + ' pcs' : '') + (o.subItem ? ' \u00b7 ' + esc(o.subItem) : '') + '</span></span>' +
                '<input list="asm-lam-dl" data-pv="' + k + '" value="' + esc(val[k] || '') + '" placeholder="Select laminate" class="' + (val[k] ? '' : 'empty') + '"></div>';
            }).join('');
            const ot = others(x.ix);
            if (ot.length) h += '<div class="lp-pt" style="margin-top:4px"><span class="s" style="margin:0">Copy from another item (same part names)</span><select data-cp="' + x.ix + '"><option value="">Copy from\u2026</option>' +
              ot.map(y => '<option value="' + y.j + '">' + esc(itemName(y.it)) + '</option>').join('') + '</select></div>';
            h += '</div>';
          }
          return h;
        }).join('');
        const n = left();
        pop.querySelector('.lp-body').innerHTML = body;
        pop.querySelector('.lp-left').textContent = n ? n + ' of ' + total + ' left' : 'All ' + total + ' parts have a laminate';
      }
      pop.innerHTML = '<div class="lp-box">' + dl +
        '<div class="lp-hd"><h3>\u26a0 ' + total + ' part' + (total > 1 ? 's' : '') + ' in ' + items.length + ' item' + (items.length > 1 ? 's' : '') + ' have no laminate</h3>' +
        '<p>One laminate per item fills its parts. Open an item (\u25b8) to set parts one by one. Type a new code or pick from your list.</p></div>' +
        '<div class="lp-body"></div>' +
        '<div class="lp-ft"><span class="lp-left"></span><span style="display:flex;gap:8px">' +
        '<button class="asm-btn asm-btn-ghost" data-a="cancel">Cancel</button>' +
        '<button class="asm-btn asm-btn-ghost" data-a="skip" title="Send them as UNASSIGNED \u2014 shown red in the optimizer">Skip</button>' +
        '<button class="asm-btn asm-btn-primary" data-a="apply">Apply &amp; Optimize</button></span></div></div>';
      document.body.appendChild(pop);
      draw();

      pop.addEventListener('click', e => {
        const tg = e.target.closest('[data-tg]');
        if (tg) { open[tg.dataset.tg] = !open[tg.dataset.tg]; draw(); return; }
        const a = e.target.closest('[data-a]'); if (!a) { if (e.target === pop) pop.remove(); return; }
        if (a.dataset.a === 'cancel') { pop.remove(); return; }
        if (a.dataset.a === 'skip') { pop.remove(); skipLam = true; exportReady(); return; }
        if (a.dataset.a === 'apply') {
          const used = [];
          items.forEach(x => x.parts.forEach(p => {
            const v = (val[x.ix + ':' + p.oi] || '').trim(); if (!v || badLam(v)) return;
            const o = p.o;
            o.color = v; if (o.material) o.material = v;
            o._edited = true; o._editedFields = Object.assign({}, o._editedFields || {}, { color: true });
            if (used.indexOf(v) < 0) used.push(v);
            // the same item open in the builder (reopened for editing): keep it in step
            const sb = ctx.getSbs && (ctx.getSbs() || []).find(s => s._readyId && s._readyId === x.it.readyId);
            const so = sb && sb.outputs && sb.outputs.length === x.it.outputs.length ? sb.outputs[p.oi] : null;
            if (so && so.component === o.component) { so.color = v; if (so.material) so.material = v; so._edited = true; so._editedFields = Object.assign({}, so._editedFields || {}, { color: true }); }
          }));
          pushRecent(used.reverse());
          pop.remove();
          if (ctx.afterLam) ctx.afterLam();
          const n = ctx.getReady().reduce((s, it) => s + count(it.outputs), 0);
          if (n) ctx.showToast(n + ' part' + (n > 1 ? 's' : '') + ' still without laminate \u2014 sent as UNASSIGNED', 'error');
          skipLam = true; exportReady();
        }
      });
      pop.addEventListener('input', e => {
        const t = e.target;
        if (t.dataset.iv != null) {
          const x = items.find(y => String(y.ix) === t.dataset.iv);
          x.parts.forEach(p => { val[x.ix + ':' + p.oi] = t.value; });
          t.classList.toggle('empty', !t.value.trim());
          if (open[x.ix]) x.parts.forEach(p => { const pi = pop.querySelector('[data-pv="' + x.ix + ':' + p.oi + '"]'); if (pi) { pi.value = t.value; pi.classList.toggle('empty', !t.value.trim()); } });
          const n = left(); pop.querySelector('.lp-left').textContent = n ? n + ' of ' + total + ' left' : 'All ' + total + ' parts have a laminate';
        } else if (t.dataset.pv != null) {
          val[t.dataset.pv] = t.value; t.classList.toggle('empty', !t.value.trim());
          const ix = t.dataset.pv.split(':')[0], x = items.find(y => String(y.ix) === ix), iv = itemVal(x);
          const ii = pop.querySelector('[data-iv="' + ix + '"]');
          if (ii) { ii.value = iv.v; ii.placeholder = iv.mixed ? 'Mixed' : 'Select laminate'; ii.classList.toggle('empty', !iv.v); }
          const n = left(); pop.querySelector('.lp-left').textContent = n ? n + ' of ' + total + ' left' : 'All ' + total + ' parts have a laminate';
        }
      });
      pop.addEventListener('change', e => {
        const t = e.target; if (t.dataset.cp == null || t.value === '') return;
        const x = items.find(y => String(y.ix) === t.dataset.cp), src = ready[+t.value];
        const norm = s => String(s || '').trim().toLowerCase();
        let got = 0;
        x.parts.forEach(p => {
          const m = (src.outputs || []).find(o => isPanel(o) && !badLam(lamOf(o)) && norm(o.component) === norm(p.o.component))
            || (src.outputs || []).find(o => isPanel(o) && !badLam(lamOf(o)) && norm(o.component).replace(/\s*\d+$/, '') === norm(p.o.component).replace(/\s*\d+$/, ''));
          if (m) { val[x.ix + ':' + p.oi] = lamOf(m); got++; }
        });
        if (!got) ctx.showToast('No parts with the same names in that item', 'error');
        draw();
      });
    }

    function showExportChoiceModal(existing) {
      let modal = document.getElementById('asm-export-choice');
      if (modal) modal.remove();
      modal = document.createElement('div');
      modal.id = 'asm-export-choice';
      modal.style.cssText = 'position:fixed;inset:0;z-index:10003;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center';
      const box = document.createElement('div');
      box.style.cssText = 'background:#1A1D21;border:1px solid #3A3D42;border-radius:12px;width:420px;max-width:92vw;overflow:hidden';
      box.innerHTML =
        '<div style="padding:16px 20px;background:#222529;border-bottom:1px solid #3A3D42">' +
          '<h3 style="margin:0;color:#ECB22E;font-size:15px">Optimizer already has panels</h3></div>' +
        '<div style="padding:18px 20px;color:#D1D2D3;font-size:13px;line-height:1.5">' +
          'The optimizer already has <b style="color:#fff">' + existing + ' panel' + (existing > 1 ? 's' : '') +
          '</b> from earlier work.<br>What should happen to them?</div>';
      const foot = document.createElement('div');
      foot.style.cssText = 'padding:12px 20px;background:#222529;border-top:1px solid #3A3D42;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap';
      const mk = (txt, cls, fn) => { const b = document.createElement('button'); b.className = 'asm-btn ' + cls; b.textContent = txt; b.onclick = () => { modal.remove(); fn && fn(); }; return b; };
      foot.appendChild(mk('Cancel', 'asm-btn-ghost'));
      foot.appendChild(mk('Add to existing', 'asm-btn-ghost', () => _doExport(false)));
      foot.appendChild(mk('Replace them', 'asm-btn-primary', () => _doExport(true)));
      box.appendChild(foot);
      modal.appendChild(box);
      modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
      document.body.appendChild(modal);
    }

    // Drilling on: first work out which file and face each panel has (the drill mark on its sticker), then export as before.
    // If that fails or takes too long, the panels go without the mark.
    let _marking = false;
    function _doExport(replace) {
      if (!(window.ASMDrillUI && ASMDrillUI.on())) return _export(replace, null);
      if (_marking) return; _marking = true;
      ctx.showToast('Working out the drilling\u2026', 'success');
      ASMDrillUI.marks(ctx.getReady()).then(m => { _marking = false; _export(replace, m); }, () => { _marking = false; _export(replace, null); });
    }
    function _export(replace, marks) {
      if (replace && typeof window.replacePanelsQuiet === 'function') window.replacePanelsQuiet();
      let totalPanels = 0;

      // Catalogue category of each item (e.g. "Wardrobes") → "Unit" on Detailed stickers
      let cats = {};
      try { (window.ASMModule.imageCtx().items || []).forEach(c => { cats[c.id] = c.category || ''; }); } catch (e) {}
      // all panels in one go: the optimizer table is drawn once at the end
      const _batch = typeof window.batchPanels === 'function' ? window.batchPanels : (fn => fn());
      const _loc = window.ECLLocate ? ECLLocate.begin(ctx.getReady()) : null;      // QR part locator: this export's copy of the items
      _batch(() => ctx.getReady().forEach((it, ix) => {
        const info = { room: it.roomName || '', item: it.itemName || '', unit: cats[it.itemId] || '' };
        it.outputs.forEach((o, oi) => {
          if (isPanel(o)) {
            // addPanel(remark, l, w, qty, material, canRotate, srNo, component)
            // l = width (larger dim), w = height (smaller dim)
            const remark = o.remark || '';
            const material = missing(o) ? UNASSIGNED : (o.material || o.color || 'DW');
            const component = o.component || '';
            const band = (o.band && (o.band.l||o.band.r||o.band.t||o.band.b)) ? o.band : null;
            const drill = marks && marks[ix] && marks[ix][oi];
            window.addPanel(remark, o.w, o.h, o.qty, material, true, null, component, band, Object.assign(_loc ? { loc: _loc.loc(ix, o) } : {}, drill ? { drill: drill } : {}, info));
            totalPanels++;
          }
        });
      }));
      if (_loc) _loc.send();      // in the background; sent again before stickers are printed if it fails

      // Auto-populate stock sheets for new materials
      if (typeof window.autoPopulateStock === 'function') {
        window.autoPopulateStock();
      }

      ctx.trackAsm('export_optimizer');
      ctx.showToast(totalPanels + ' panels exported to optimizer', 'success');
      // Keep ctx.getReady() so user can return to ASM and edit
      showExportSuccessModal(totalPanels, replace);
    }

    function showExportSuccessModal(totalPanels, replaced) {
      let modal = document.getElementById('asm-export-success');
      if (modal) modal.remove();
      modal = document.createElement('div');
      modal.id = 'asm-export-success';
      modal.style.cssText = 'position:fixed;inset:0;z-index:10003;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center';
    
      const box = document.createElement('div');
      box.style.cssText = 'background:#1A1D21;border:1px solid #2EB67D;border-radius:12px;width:400px;overflow:hidden;text-align:center';
    
      const body = document.createElement('div');
      body.style.cssText = 'padding:30px';
      body.innerHTML = '<div style="font-size:40px;margin-bottom:12px">✅</div>' +
        '<div style="font-size:16px;font-weight:700;color:#fff;margin-bottom:6px">' + totalPanels + ' panels exported!</div>' +
        '<div style="font-size:12px;color:#7A7D82">' + (replaced ? 'The old optimizer panels were replaced' : 'Panels have been added to the optimizer panel list') + '</div>';
      box.appendChild(body);
    
      const foot = document.createElement('div');
      foot.style.cssText = 'padding:16px;background:#222529;border-top:1px solid #3A3D42;display:flex;gap:10px;justify-content:center';
    
      const stayBtn = document.createElement('button');
      stayBtn.className = 'asm-btn asm-btn-ghost';
      stayBtn.textContent = 'Stay in ASM';
      stayBtn.onclick = function() { modal.remove(); };
    
      const goBtn = document.createElement('button');
      goBtn.className = 'asm-btn asm-btn-primary';
      goBtn.textContent = 'Go to Optimizer →';
      goBtn.onclick = function() { modal.remove(); ctx.closeASM(); };
    
      foot.appendChild(stayBtn);
      foot.appendChild(goBtn);
      box.appendChild(foot);
    
      modal.appendChild(box);
      modal.addEventListener('click', function(e) { if (e.target === modal) modal.remove(); });
      document.body.appendChild(modal);
    }


    // Unified "Export Files" — collects RIS panels, opens ExportFiles modal
    function exportFilesRIS() {
      if (!ctx.getReady() || !ctx.getReady().length) { ctx.showToast('No items in Ready — build and save first', 'error'); return; }
      if (!window.ExportFiles) { ctx.showToast('Export module not loaded', 'error'); return; }
      const panels = [];
      ctx.getReady().forEach(it => {
        (it.outputs || []).forEach(o => {
          if (isPanel(o)) {
            const b = o.band || {};
            panels.push({
              label: o.component || o.remark || 'Panel',
              length: o.w, width: o.h, qty: o.qty,
              material: missing(o) ? UNASSIGNED : (o.material || o.color || 'DW'),
              grain: !!o.grainLocked,
              ebL: b.l || '', ebR: b.r || '', ebT: b.t || '', ebB: b.b || '',
              // extra fields for the factory CSV (one row per piece)
              pos: it.roomName || '', article: it.itemName || '', remark: o.remark || ''
            });
          }
        });
      });
      window.ExportFiles.open({
        title: (ctx.getReady()[0] && ctx.getReady()[0].roomName) || 'ASM_Export',
        orderName: ctx.getOrderName(),
        panels: panels,
        stock: [],
        onPdf: function(){ ctx.exportToPDF(); },
        onDrill: window.ASMDrillUI && ASMDrillUI.on() ? function(){ ASMDrillUI.open({ ready: ctx.getReady(), title: ctx.getOrderName() || (ctx.getReady()[0] && ctx.getReady()[0].roomName) || '' }); } : null
      });
    }

    return { exportReady: exportReady, exportFilesRIS: exportFilesRIS };
  }

  window.ASMExport = { create: create };
})();
