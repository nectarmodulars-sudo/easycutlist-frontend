/* asm-3d-view.js — the Image | 3D View | Output sizes tabs of a Size
   Builder item and the single shared WebGL view (asm-3d-core.js / ASM3D).
   Load BEFORE app-asm.js.

   Split out of app-asm.js. Owns which item has the live 3D view and which tab
   each item is on; reads items and schemas through ctx.

       const V = ASMView.create({ getSbs, getSchemas, showToast, buildVideoBtn });
 */

(function () {
  'use strict';

  function create(ctx) {
    // === Live 3D view (rule-engine driven) ==================================
    // One WebGL context is shared by the whole page, so exactly one item can
    // show its 3D model at a time. Everything else keeps the image view.
    let _active3d = null;                    // instanceId currently showing 3D

    function has3D(schema) {
      return !!(schema && schema.ruleCode && window.ASM3D && ASM3D.available(schema.ruleCode));
    }

    // Diagram section contents: plain images when the item has no rule code,
    // tabbed Image | 3D when it has one.
    function buildDiagramBody(inst, schema, imagesHtml) {
      const imgPane = imagesHtml + ctx.buildVideoBtn(schema);
      if (!has3D(schema)) return imgPane;
      const id = inst.instanceId, on = (_active3d === id);
      return '<div class="asm-view-tabs">' +
          '<button class="asm-view-tab' + (on ? ' on' : '') + '" id="tab3d_' + id + '" ' +
            'onclick="ASMModule.show3DView(\'' + id + '\')"><span class="dot"></span>3D View</button>' +
          '<button class="asm-view-tab" id="tabout_' + id + '" ' +
            'onclick="ASMModule.showOutView(\'' + id + '\')"><span class="dot"></span>Output sizes</button>' +
          (elevOn() ? '<button class="asm-view-tab" id="tabelev_' + id + '" ' +
            'onclick="ASMModule.showElevView(\'' + id + '\');ASMView_seenElev()"><span class="dot"></span>Elevations' +
            (elevNew() ? '<span class="asm-new-pill">NEW</span>' : '') + '</button>' : '') +
          (window.ASMPresets ? '<button class="asm-view-tab" id="tabsav_' + id + '" ' +
            'onclick="ASMView_showSaved(\'' + id + '\')"><span class="dot"></span>Saved models</button>' : '') +
          '<button class="asm-view-tab' + (on ? '' : ' on') + '" id="tabimg_' + id + '" ' +
            'onclick="ASMModule.showImageView(\'' + id + '\')"><span class="dot"></span>Image</button>' +
        '</div>' +
        '<div class="asm-view-pane" id="paneimg_' + id + '"' + (on ? ' style="display:none"' : '') + '>' + imgPane + '</div>' +
        '<div class="asm-view-pane asm3d-mount" id="pane3d_' + id + '"' + (on ? '' : ' style="display:none"') + '></div>' +
        /* the output table is parked here when its tab is picked; it lives
           further down the item until then */
        '<div class="asm-view-pane asm-out-pane" id="paneout_' + id + '" style="display:none"></div>' +
        (elevOn() ? '<div class="asm-view-pane asm-elev-pane" id="paneelev_' + id + '" style="display:none"></div>' : '') +
        '<div class="asm-view-pane asm-sav-pane" id="panesav_' + id + '" style="display:none"></div>';
    }

    /* Saved models tab: the item's saved models as pictures (asm-presets.js draws it).
       ASMView_active tells the presets module which item's 3D is live, for the thumbnail. */
    window.ASMView_showSaved = function (instanceId) { setViewTabs(instanceId, 'sav'); };
    window.ASMView_active = function () { return _active3d; };

    /* The Elevations tab is switched on and off for everyone from the local
       admin (UI settings → showElevations). Off = the tab is not even drawn. */
    /* "NEW" pill on the Elevations tab — shown to everyone until 1 Dec 2026
       (two weeks from launch), then it disappears by itself. */
    var ELEV_NEW_UNTIL = new Date('2026-12-01T00:00:00+05:30').getTime();
    function elevNew() { return Date.now() < ELEV_NEW_UNTIL; }
    window.ASMView_seenElev = function () {};

    function elevOn() {
      return !!(ctx.showElev && ctx.showElev() && window.ASMElev);
    }

    function renderElev(instanceId) {
      const pane = document.getElementById('paneelev_' + instanceId);
      const inst = ctx.getSbs().find(i => i.instanceId === instanceId);
      if (!pane || !inst) return;
      const schema = ctx.getSchemas()[inst.itemId];
      if (!has3D(schema)) { pane.innerHTML = '<div class="ael-msg">No 3D rule for this item, so no elevations.</div>'; return; }
      window.ASMElev.mount(pane, { id: instanceId, ruleCode: schema.ruleCode,
                                   inputs: inst.inputs, item: inst.itemName });
    }

    /* Which tab each item is on. A full re-render rebuilds the item from the
       template, which puts the tabs back to their default and the output block
       back at its anchor — so the tab has to be re-applied afterwards, the same
       way the 3D canvas is remounted. Without this, typing a value made the
       Output sizes pane go blank. */
    const _viewMode = {};

    function setViewTabs(instanceId, mode) {
      _viewMode[instanceId] = mode;
      const t1 = document.getElementById('tabimg_' + instanceId);
      const t2 = document.getElementById('tab3d_' + instanceId);
      const t3 = document.getElementById('tabout_' + instanceId);
      const p1 = document.getElementById('paneimg_' + instanceId);
      const p2 = document.getElementById('pane3d_' + instanceId);
      const p3 = document.getElementById('paneout_' + instanceId);
      const t4 = document.getElementById('tabelev_' + instanceId);
      const p4 = document.getElementById('paneelev_' + instanceId);
      if (mode === 'elev' && !p4) mode = 'img';       // the tab was switched off
      _viewMode[instanceId] = mode;
      if (t1) t1.classList.toggle('on', mode === 'img');
      if (t2) t2.classList.toggle('on', mode === '3d');
      if (t3) t3.classList.toggle('on', mode === 'out');
      if (p1) p1.style.display = (mode === 'img') ? '' : 'none';
      if (p2) p2.style.display = (mode === '3d') ? '' : 'none';
      if (p3) p3.style.display = (mode === 'out') ? '' : 'none';
      if (t4) t4.classList.toggle('on', mode === 'elev');
      if (p4) p4.style.display = (mode === 'elev') ? '' : 'none';
      const t5 = document.getElementById('tabsav_' + instanceId);
      const p5 = document.getElementById('panesav_' + instanceId);
      if (t5) t5.classList.toggle('on', mode === 'sav');
      if (p5) p5.style.display = (mode === 'sav') ? '' : 'none';
      parkOutputs(instanceId, mode === 'out');
      if (mode === 'elev') renderElev(instanceId);
      if (mode === 'sav' && p5 && window.ASMPresets && ASMPresets.gallery) ASMPresets.gallery(p5, instanceId);
    }

    /* The output table is one block in the item. For the Output sizes tab it is
       MOVED into the tab pane and moved back when another tab is picked, so
       there is only ever one copy of it and every id and handler on its rows
       keeps working. `outhome_` is the empty anchor it came from. */
    function parkOutputs(instanceId, inPane) {
      const blk = document.getElementById('out_' + instanceId);
      const home = document.getElementById('outhome_' + instanceId);
      const pane = document.getElementById('paneout_' + instanceId);
      if (!blk || !home || !pane) return;
      if (inPane) { if (blk.parentNode !== pane) pane.appendChild(blk); blk.style.display = ''; }
      else {
        if (blk.parentNode !== home.parentNode) home.parentNode.insertBefore(blk, home.nextSibling);
        blk.style.display = 'none';
      }
    }

    /* Leaving the 3D tab only HIDES the pane. Closing the viewer would throw
       away the camera angle and every shelf the user had moved, so coming back
       showed a freshly solved model in default positions. The canvas stays
       alive in the hidden pane; it is closed only when another item takes the
       single WebGL context, or when the DOM is rebuilt. */
    function showOutView(instanceId) {
      setViewTabs(instanceId, 'out');
    }

    function showElevView(instanceId) {
      setViewTabs(instanceId, 'elev');
    }

    function showImageView(instanceId) {
      setViewTabs(instanceId, 'img');
    }

    function show3DView(instanceId) {
      const inst = ctx.getSbs().find(i => i.instanceId === instanceId);
      if (!inst) return;
      const schema = ctx.getSchemas()[inst.itemId];
      if (!has3D(schema)) { ctx.showToast('No 3D rule set for this item', 'error'); return; }
      // only one live WebGL view at a time
      if (_active3d && _active3d !== instanceId) {
        try { ASM3D.close(); } catch (e) {}
        setViewTabs(_active3d, 'img');
      }
      const mount = document.getElementById('pane3d_' + instanceId);
      if (!mount) return;
      /* the viewer is still alive in the hidden pane — show it as the user left
         it instead of solving the item again from scratch */
      if (_active3d === instanceId && ASM3D.current && mount.firstChild) {
        setViewTabs(instanceId, '3d');
        setTimeout(function () { try { ASM3D.resize(); } catch (e) {} }, 0);
        return;
      }
      _active3d = instanceId;
      setViewTabs(instanceId, '3d');
      ASM3D.open(mount, { ruleCode: schema.ruleCode, inputs: inst.inputs, item: inst.itemName, instanceId: instanceId, std3d: inst._std3d || null,
        rows: function () { const it = ctx.getSbs().find(i => i.instanceId === instanceId); return it ? it.outputs : []; } })
        .then(function (ok) { if (!ok) { _active3d = null; } });
    }

    // Called after any full re-render, which throws the canvas away with the DOM.
    function remount3D() {
      // every item that was showing its output table gets it back
      ctx.getSbs().forEach(function (i) {
        if (_viewMode[i.instanceId] === 'out') setViewTabs(i.instanceId, 'out');
        if (_viewMode[i.instanceId] === 'elev') setViewTabs(i.instanceId, 'elev');
      });
      if (!_active3d) return;
      const id = _active3d;
      if (!ctx.getSbs().some(i => i.instanceId === id)) {   // the item is gone
        try { ASM3D.close(); } catch (e) {}
        _active3d = null;
        return;
      }
      _active3d = null;
      const keep = _viewMode[id];             // e.g. Output sizes after + Add Rows: put the 3D back, stay on that tab
      show3DView(id);
      if (keep && keep !== '3d') setViewTabs(id, keep);
    }

    /* One write-back from a syncing engine. Returns true when it was handled here. */
    function applyOut(id, d) {
      const inst = ctx.getSbs().find(i => i.instanceId === id);
      const schema = inst && ctx.getSchemas()[inst.itemId];
      const def = schema && (schema.inputs || []).find(i => i.key === d.key);
      if (!def || def.section !== '3d') return false;
      if (typeof d.value === 'string') { ASMModule.updateInput(id, d.key, d.value, 'text'); return true; }
      const shown = (d.raw || !window.UNITS || !UNITS.fromMMNum) ? d.value : UNITS.fromMMNum(d.value);
      ASMModule.updateInput(id, d.key, shown, 'number');
      return true;
    }
    /* An item whose 3D tab is closed still keeps its hidden inputs right: the engine is solved
       without a viewer after each typed change and its write-backs applied. */
    const _syncTimer = {};
    function syncClosed(instanceId) {
      if (!window.ASM3D || !ASM3D.syncInputs) return;
      clearTimeout(_syncTimer[instanceId]);
      _syncTimer[instanceId] = setTimeout(function () {
        const inst = ctx.getSbs().find(i => i.instanceId === instanceId);
        const schema = inst && ctx.getSchemas()[inst.itemId];
        if (!inst || !has3D(schema) || _active3d === instanceId) return;
        ASM3D.syncInputs({ ruleCode: schema.ruleCode, inputs: inst.inputs, item: inst.itemName })
          .then(function (list) { (list || []).forEach(function (d) { applyOut(instanceId, d); }); })
          .catch(function () {});
      }, 200);
    }

    // Push new SBS values into the open model. No rebuild of the DOM, so the
    // user's camera angle and any dragged shelf positions survive.
    const _elevTimer = {};
    function push3D(instanceId) {
      // the drawings follow the typing too, a beat behind so they redraw once
      if (_viewMode[instanceId] === 'elev') {
        clearTimeout(_elevTimer[instanceId]);
        _elevTimer[instanceId] = setTimeout(function () { renderElev(instanceId); }, 250);
      }
      if (_active3d !== instanceId || !window.ASM3D) { syncClosed(instanceId); return; }
      const inst = ctx.getSbs().find(i => i.instanceId === instanceId);
      if (inst) { try { ASM3D.update(inst.inputs); } catch (e) {} }
    }

    // The 3D wrote an input back (dragging the drawer line sets the hanger space): put it into the
    // item like typing would, so the cutlist recalculates, and show it in the input box.
    if (!window._asm3dInputHook) {
      window._asm3dInputHook = true;
      window.addEventListener('asm3d:input', function (e) {
        const id = _active3d, d = e.detail || {};
        if (!id || !d.key || !window.ASMModule || !ASMModule.updateInput) return;
        // Hidden inputs of a syncing engine (a count, a size in mm, or the "Layout 3D" text)
        // are written quietly; the hanger space keeps its toast.
        if (applyOut(id, d)) return;
        if (typeof d.value === 'string') {      // a material set on the 3D card: the item's box shows it too
          ASMModule.updateInput(id, d.key, d.value, 'text');
          const tb = document.querySelector('input[oninput*="updateInput(\'' + id + '\',\'' + d.key + '\'"]');
          if (tb) { tb.value = d.value; tb.style.transition = 'background .6s'; tb.style.background = '#2EB67D55'; setTimeout(function () { tb.style.background = ''; }, 700); }
          return;
        }
        const shown = (d.raw || !window.UNITS || !UNITS.fromMMNum) ? d.value : UNITS.fromMMNum(d.value);
        ASMModule.updateInput(id, d.key, shown, 'number');
        const box = document.querySelector('input[oninput*="updateInput(\'' + id + '\',\'' + d.key + '\'"]');
        if (box) { box.value = shown; box.style.transition = 'background .6s'; box.style.background = '#2EB67D55'; setTimeout(function () { box.style.background = ''; }, 700); }
        // a count the 3D changed (a shelf added, a drawer removed): quiet, the box just follows
        if (!d.quiet && ASMModule.showToast) ASMModule.showToast('Hanger space set to ' + Math.round(d.value) + ' mm', 'success');
      });
    }

    return {
      has3D: has3D, buildDiagramBody: buildDiagramBody, setViewTabs: setViewTabs,
      showOutView: showOutView, showImageView: showImageView, show3DView: show3DView,
      showElevView: showElevView,
      remount3D: remount3D, push3D: push3D,
      active: function () { return _active3d; },          // instanceId with the live 3D view
      mode: function (id) { return _viewMode[id]; }       // 'img' | '3d' | 'out' | undefined
    };
  }

  window.ASMView = { create: create };
})();
