// ══ ASM PDF EXPORT ══
// Extracted from app-asm.js. Exposed as window.ASMPdf.
// All ASM state is passed in via a context object (ctx) so this module holds
// no shared state of its own:
//   _ctx.readyItems, _ctx.catalogue, _ctx.asmPlan, _ctx.currentClientName,
//   _ctx.showToast(msg,type), _ctx.showPricing()
// Globals used directly (same as app-asm): UNITS, profile, hasFeature.
//
// app-asm.js delegates:
//   exportToPDF()  -> ASMPdf.exportToPDF(ctx)
//   _runExport()   -> ASMPdf.runExport(ctx)
// showExportOptions / _doExportPDF are internal to this module.

/* Part groups (22 Dec): the cut list is shown in sections — Carcass (top, bottom, sides, back,
   skirting, partitions), Doors, Shelves (shelves, split verticals, small partitions), then each
   sub item (Big drawer, Small drawer row, Locker…) as before. Used by the Cutlist Builder and the PDF.
   Only the order on screen / paper changes; the item's rows keep their order. */
window.ASMGroups = (function () {
  function group(o) {
    if (o && o.subItem) return String(o.subItem);
    var c = String((o && o.component) || '').toUpperCase();
    if (/\b(DOOR|DOORS|SHUTTER|SHUTTERS|FLAP)\b/.test(c)) return 'Doors';
    if (/\b(SHELF|SHELVES|SPLIT VERTICAL|SMALL PARTITION|HALF SHELF)\b/.test(c)) return 'Shelves';
    if (/\b(TOP|BOTTOM|SIDE|SIDES|BACK|SKIRTING|PARTITION|VERTICAL|PLINTH|BASE|PATTI|STRIP|RAIL)\b/.test(c)) return 'Carcass';
    return 'Other parts';
  }
  var RANK = { Carcass: 0, Doors: 1, Shelves: 2 };
  function order(outs) {
    outs = outs || [];
    var first = {};
    outs.forEach(function (o, i) { var g = group(o); if (first[g] == null) first[g] = i; });
    function rk(g) { return RANK[g] != null ? RANK[g] : g === 'Other parts' ? 1e6 : 10 + first[g]; }
    return outs.map(function (o, i) { return i; }).sort(function (a, b) {
      var ga = group(outs[a]), gb = group(outs[b]);
      return (rk(ga) - rk(gb)) || (a - b);
    });
  }
  return { group: group, order: order };
})();

window.ASMPdf = (function () {
  let _ctx = {};   // set by entry points (exportToPDF / runExport)
  function _dord() { try { return localStorage.getItem('asm_dim_order') === 'hw' ? 'hw' : 'wh'; } catch (e) { return 'wh'; } }
  function exportToPDF(ctx) {
    _ctx = ctx || _ctx;
    if (_ctx.readyItems.length === 0) { _ctx.showToast('No items to export', 'error'); return; }
    if (_ctx.asmPlan !== 'pro') {
      const hasLockedItems = _ctx.readyItems.some(it => {
        const ci = _ctx.catalogue.find(x => x.id === it.itemId);
        return ci ? !ci.is_free : true;
      });
      if (hasLockedItems) { _ctx.showToast('PDF export with PRO items requires upgrade', 'error'); _ctx.showPricing(); return; }
    }
    showExportOptions();
  }

  // ASM PRO unlocks the PDF header extras; otherwise fall back to the Optimizer tier flags.
  function hf(flag){ if (_ctx.asmPlan==='pro') return true; try { return (typeof hasFeature==='function') ? hasFeature(flag) : false; } catch(e){ return false; } }

  function _elevPref(){ try { return localStorage.getItem('asm_pdf_elev') === '1'; } catch(e){ return false; } }

  function showExportOptions() {
    const old = document.getElementById('asm-export-modal'); if (old) old.remove();
    const gp = (typeof profile!=='undefined' && profile) ? profile : {};
    const overlay = document.createElement('div');
    overlay.id = 'asm-export-modal';
    overlay.dataset.client = _ctx.currentClientName || '';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:10005;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center';
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
    // locked: true = needs PRO, 'profile' = allowed but nothing saved in My Profile yet
    const row = (id, label, sub, checked, locked) =>
      `<label class="asm-eo-row" style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid #2A2D31;${locked?'opacity:.45':''}">
         <div><div style="font-size:13px;color:#E8E8E8">${label}${locked===true?' <span style="color:#ECB22E;font-size:10px">⭐PRO</span>':''}</div>
         <div style="font-size:11px;color:#7A7D82">${locked==='profile'?'Not set — add it in My Profile first':sub}</div></div>
         <input type="checkbox" id="${id}" ${checked&&!locked?'checked':''} ${locked?'disabled':''} style="width:18px;height:18px;accent-color:#2EB67D">
       </label>`;
    overlay.innerHTML = `
      <div style="background:#1A1D21;border:1px solid #3A3D42;border-radius:12px;width:440px;max-height:85vh;overflow:auto">
        <div style="padding:16px 20px;background:#222529;border-bottom:1px solid #3A3D42;display:flex;justify-content:space-between;align-items:center">
          <div style="font-size:15px;font-weight:700;color:#fff">📄 Export PDF Options</div>
          <button onclick="document.getElementById('asm-export-modal').remove()" style="background:none;border:none;color:#7A7D82;font-size:20px;cursor:pointer">&#10005;</button>
        </div>
        <div style="padding:16px 20px">
          ${row('eo-logo','Company Logo','Your logo from My Profile', !!gp.logo, !hf('pdfLogoHeader') ? true : (!gp.logo ? 'profile' : false))}
          ${row('eo-company','Company Name','Business name from My Profile', !!gp.biz, !hf('pdfCompanyName') ? true : (!gp.biz ? 'profile' : false))}
          <div style="padding:12px 0;border-bottom:1px solid #2A2D31">
            <div style="font-size:13px;color:#E8E8E8;margin-bottom:6px">Client Name</div>
            <input type="text" id="eo-client-text" value="${(_ctx.currentClientName||'').replace(/"/g,'&quot;')}" placeholder="Type client name" style="width:100%;padding:8px 10px;background:#222529;border:1px solid #3A3D42;border-radius:6px;color:#fff;font-size:13px;box-sizing:border-box">
          </div>
          ${row('eo-summary','Panel Summary','Components / panels line per item', true, false)}
          ${row('eo-eband','Deduct Edge Banding','Print the size the panel is CUT at: W less L+R, H less T+B', false, false)}
          ${row('eo-3d','3D View Picture','The 3D view as you framed it, atop that item', true, false)}
          ${(_ctx.showElev && _ctx.showElev() && window.ASMElev && ASMElev.pdfSvgs) ? row('eo-elev','Print Item Elevation','Front elevation + side section with sizes, below the 3D picture', _elevPref(), false) : ''}
          <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0 4px">
            <div><div style="font-size:13px;color:#E8E8E8">W×H×Qty×Material font (pt)</div>
            <div style="font-size:11px;color:#7A7D82">Component table text size</div></div>
            <input type="number" id="eo-font" value="14" min="8" max="24" style="width:60px;padding:6px 8px;background:#222529;border:1px solid #3A3D42;border-radius:6px;color:#fff;font-size:13px;text-align:center">
          </div>
        </div>
        <div style="padding:12px 20px;background:#222529;border-top:1px solid #3A3D42;display:flex;justify-content:flex-end;gap:8px">
          <button onclick="document.getElementById('asm-export-modal').remove()" style="padding:8px 16px;background:#3A3D42;border:none;border-radius:6px;color:#ABABAD;font-size:13px;cursor:pointer">Cancel</button>
          <button onclick="ASMModule._runExport()" style="padding:8px 16px;background:#ECB22E;border:none;border-radius:6px;color:#1A1D21;font-weight:700;font-size:13px;cursor:pointer">Export PDF</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
  }

  function runExport(ctx) {
    _ctx = ctx || _ctx;
    const gp = (typeof profile!=='undefined' && profile) ? profile : {};
    const modalEl = document.getElementById('asm-export-modal');
    const opt = {
      logo:    document.getElementById('eo-logo')?.checked && gp.logo,
      company: document.getElementById('eo-company')?.checked && gp.biz,
      phone:   document.getElementById('eo-company')?.checked && gp.phone,
      client:  (document.getElementById('eo-client-text')?.value || '').trim(),
      outer:   false,      // inputs are not printed: W × H × D and Qty are in each item's title
      summary: document.getElementById('eo-summary')?.checked,
      eband:   document.getElementById('eo-eband')?.checked,
      img3d:   document.getElementById('eo-3d')?.checked,
      elev:    document.getElementById('eo-elev')?.checked,
      font:    parseInt(document.getElementById('eo-font')?.value) || 14,
      biz: gp.biz, logoSrc: gp.logo, phoneNum: gp.phone
    };
    document.getElementById('asm-export-modal')?.remove();
    try { localStorage.setItem('asm_pdf_elev', opt.elev ? '1' : '0'); } catch(e){}
    if (!opt.elev) { doExportPDF(opt); return; }
    // Draw each item's elevations first (async), then build the PDF.
    _ctx.showToast && _ctx.showToast('Drawing elevations…', 'info');
    const jobs = _ctx.readyItems.map(it => {
      const sc = _ctx.getSchema ? _ctx.getSchema(it.itemId) : null;
      if (!sc || !sc.ruleCode) return Promise.resolve({});
      return ASMElev.pdfSvgs({ ruleCode: sc.ruleCode, inputs: it.inputs, item: it.itemName });
    });
    Promise.all(jobs).then(list => { opt.elevSvgs = list; doExportPDF(opt); })
      .catch(() => doExportPDF(opt));
  }


  function doExportPDF(opt) {
    opt = opt || {};
    const fs = opt.font || 14;
    /* Layout (15 Dec): A4 portrait, printed by the browser itself (no paged.js: it doubled pages and
       left blank ones). The page header is the <thead> of one outer table, so the browser repeats it on
       every page; each item's cut table repeats its own column header the same way. Page numbers are
       @page margin boxes (Chrome / Edge). Each item: title bar, 3D picture and elevations side by side,
       then its cut table with fixed column widths. The grand total follows the last item. */
    let html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
      <title>EasyCutList ASM - Size Sheet</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #222; }
        @page { size: A4 portrait; margin: 9mm 11mm 13mm 11mm;
          @bottom-left { content: "Generated by EasyCutList ASM"; font-size: 8px; color: #999; }
          @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 8px; color: #999; } }
        table.pg { width: 100%; border-collapse: collapse; }
        table.pg > thead > tr > td, table.pg > tbody > tr > td { padding: 0; border: 0; }
        .run-header { border-bottom: 1.5px solid #222; margin-bottom: 4mm; }
        .run-header table { width: 100%; border-collapse: collapse; }
        .run-header td { vertical-align: middle; padding: 0 0 5px; border: 0; }
        .run-header td.lg { width: 1%; padding-right: 10px; }
        .run-header .lg img { max-height: 34px; max-width: 80px; object-fit: contain; display: block; }
        .run-header .co { width: 40%; text-align: left; }
        .run-header .co b { display: block; font-size: 14px; font-weight: 900; letter-spacing: .2px; }
        .run-header .co span { font-size: 9.5px; color: #666; }
        .run-header .cl { width: 35%; text-align: center; font-size: 13px; font-weight: 700; color: #c0392b; }
        .run-header .dt { text-align: right; font-size: 9.5px; color: #666; white-space: nowrap; }
        .item { margin-bottom: 8mm; }
        .it-title { background: #2b2b2b; color: #fff; padding: 5px 8px; font-size: 12.5px; font-weight: 700; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .it-title .eb { color: #7ee2b8; margin-left: 6px; }
        .it-media { display: flex; gap: 4mm; align-items: flex-end; justify-content: center; padding: 3mm;
                    border: 1px solid #ddd; border-top: 0; }
        .it-media .pic { flex: 0 1 auto; max-width: 48%; text-align: center; }
        .it-media .pic img { max-width: 100%; max-height: 72mm; object-fit: contain; display: block; margin: 0 auto; }
        .it-media.solo .pic { max-width: 100%; }
        .it-media figure { margin: 0; }
        .it-media figcaption { font-size: 7.5px; font-weight: 700; color: #444; letter-spacing: .4px; margin-bottom: 2px; text-transform: uppercase; }
        .it-media svg { display: block; height: 72mm; width: auto; max-width: 100%; }
        .it-media .fr { flex: 0 1 auto; max-width: 52%; }
        .it-media .sd { flex: 0 0 auto; max-width: 22%; }
        .it-media.noimg .fr { max-width: 70%; } .it-media.noimg .sd { max-width: 28%; }
        .it-media.noimg svg { height: 95mm; }
        table.it-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        .it-table th, .it-table td { border: 1px solid #c8c8c8; padding: 3px 5px; font-size: ${fs}px; overflow: hidden; text-overflow: ellipsis; }
        .it-table thead th { background: #ececec; text-align: left; font-weight: 700; font-size: ${Math.max(9, fs - 2)}px; }
        .it-table thead th.num { text-align: right; }
        .it-table tr.grp td { background: #fff4d6; border-top: 2px solid #ECB22E; font-weight: 700; font-size: ${Math.max(9, fs - 1)}px; color: #6b4a00; padding: 3px 6px; }
        .it-table thead tr.contd th { background: #fff; border: 0; padding: 2mm 0 2px; font-size: 9px; color: #777; font-weight: 700; }
        .ihead { break-inside: avoid; break-after: avoid; }
                .it-table tbody tr:nth-child(even) td { background: #fafafa; }
        .it-table tr { break-inside: avoid; }
        .it-table td.num { text-align: right; font-weight: 700; }
        .it-table td.sr { color: #666; }
        .it-table td.bx { background: #fff !important; }
        .num-eb { color: #0a7 !important; }
        .eb-tag { display: inline-block; border: 1px solid #0a7; color: #0a7; border-radius: 3px; padding: 0 3px; font-size: 8px; font-weight: 700; margin-left: 3px; }
        .summary { font-size: 9.5px; color: #555; text-align: right; padding: 3px 1px 0; break-before: avoid; }
        .grand { margin-top: 2mm; border: 1.5px solid #222; padding: 6px 10px; display: flex; justify-content: space-between; align-items: center;
                 font-size: 12px; font-weight: 700; break-before: avoid; break-inside: avoid; }
        .grand span { font-size: 9px; font-weight: 400; color: #777; }
      </style>
    </head><body>`;

    const escH = s => String(s==null?'':s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    const today = new Date().toLocaleDateString('en-IN');
    {
      const logoImg = (opt.logo && opt.logoSrc) ? `<td class="lg"><img src="${opt.logoSrc}"></td>` : '';
      const co = (opt.company && opt.biz)
        ? `<b>${escH(opt.biz)}</b>${opt.phone && opt.phoneNum ? `<span>${escH(opt.phoneNum)}</span>` : ''}`
        : `<b>Size Sheet</b><span>EasyCutList ASM</span>`;
      // one outer table: its <thead> (the page header) is repeated by the browser on every page
      html += `<table class="pg"><thead><tr><td><div class="run-header"><table><tr>${logoImg}<td class="co">${co}</td>` +
        `<td class="cl">${opt.client ? escH(opt.client) : ''}</td><td class="dt">${today}</td></tr></table></div></td></tr></thead><tbody><tr><td>`;
    }

    let grandTotalPanels = 0;
    let globalSrNo = 0;

    _ctx.readyItems.forEach((it, idx) => {
      const inp = it.inputs;
      const _w = inp.width || inp.w || inp.W;
      const _h = inp.ht || inp.h || inp.H || inp.height;
      const _d = inp.depth || inp.d || inp.D;
      const w = _w != null ? UNITS.fromMM(_w) : '?';
      const h = _h != null ? UNITS.fromMM(_h) : '?';
      const d = _d != null ? UNITS.fromMM(_d) : '?';
      const _uLbl = (UNITS.MODES[UNITS.get()] || {}).label || '';
      const dims = (_dord() === 'hw' ? (h + ' x ' + w) : (w + ' x ' + h)) + ' x ' + d + ' (' + _uLbl + ')';
      const totalPanels = it.outputs.reduce((a, o) => a + (o.qty || 0), 0);
      grandTotalPanels += totalPanels;

      // Input summary as clean table
      // leave out the inputs the 3D view keeps up to date (layout, bay and shelf sizes): never typed, not for the shop
      const _sc = _ctx.getSchema ? _ctx.getSchema(it.itemId) : null;
      const _hid = new Set(it.hiddenKeys || ((_sc && _sc.inputs) || []).filter(i => i.section === '3d').map(i => i.key));
      const _is3d = /^wdg:/i.test(String((_sc && _sc.ruleCode) || '')) || 'layout_3d' in it.inputs;
      const _gen = /^(bay_\d|fix_shelf_\d|removable_shelf_\d|half_shelf_\d|split_vertical_\d|small_partition_\d|locker_\d|big_drawer_\d|small_drawer_row_\d|outer_set_\d)/;
      const inputRows = Object.entries(it.inputs)
        .filter(([k, v]) => v !== '' && v !== null && v !== undefined)
        .filter(([k, v]) => !_hid.has(k) && k !== 'layout_3d' && !(typeof v === 'string' && v.charAt(0) === '{') && !(_is3d && _gen.test(k)))
        .map(([k, v]) => {
          let dv = v;
          if (typeof v === 'number' && !UNITS.isCountKey(k)) dv = UNITS.fromMM(v);
          return '<td style="padding:2px 8px;border:1px solid #ddd;font-weight:600;background:#f9f9f9;font-size:9px">' + k + '</td><td style="padding:2px 8px;border:1px solid #ddd;font-size:9px">' + dv + '</td>';
        })
      
      // Show inputs in rows of 4 pairs each
      let inputTable = '<table style="width:100%;border-collapse:collapse;margin:2px 0"><tr>';
      inputRows.forEach((cell, i) => {
        inputTable += cell;
        if ((i + 1) % 4 === 0 && i < inputRows.length - 1) inputTable += '</tr><tr>';
      });
      inputTable += '</tr></table>';

      /* Does this item actually carry any edge band? The option alone is not
         enough: an item nobody has set bands on would otherwise be stamped
         "sizes after edge band deduction" while every size printed is the
         entered one — the worst kind of wrong label on a shop drawing. */
      const ebAny = !!opt.eband && it.outputs.some(o => o.band &&
        ((+o.band.l || 0) + (+o.band.r || 0) + (+o.band.t || 0) + (+o.band.b || 0)) > 0);

      const roomPrefix = it.roomName ? (String(it.roomName).trim() + ' — ') : '';
      const _uAbbr = { generic:'', mm:' (mm)', cm:' (cm)', m:' (m)', in:' (in)', in_frac:' (in)', ft_in:' (ft-in)', ft_in_frac:' (ft-in)' }[UNITS.get()] || '';

      const qty = (inp.qty || inp.item_qty || inp.wardrobe_qty || inp.Qty || 1);
      html += '<section class="item"><div class="ihead">';
      html += '<div class="it-title">' + (idx + 1) + '. ' + escH(roomPrefix + it.itemName) + '  |  ' + dims + '  |  Qty: ' + qty +
              (ebAny ? '<span class="eb">| SIZES AFTER EDGE BAND DEDUCTION</span>' : '') + '</div>';

      // the 3D picture and the elevations side by side, so the cut table starts on the same page
      const ev = opt.elev && opt.elevSvgs ? opt.elevSvgs[idx] : null;
      const hasPic = !!(opt.img3d && it.snap3d), hasEv = !!(ev && (ev.front || ev.side));
      if (hasPic || hasEv) {
        html += '<div class="it-media' + (hasPic && !hasEv ? ' solo' : '') + (!hasPic ? ' noimg' : '') + '">' +
          (hasPic ? '<div class="pic"><img src="' + it.snap3d + '" alt="3D view"></div>' : '') +
          (hasEv && ev.front ? '<figure class="fr"><figcaption>Front elevation · doors off · mm</figcaption>' + ev.front + '</figure>' : '') +
          (hasEv && ev.side ? '<figure class="sd"><figcaption>Side section</figcaption>' + ev.side + '</figure>' : '') +
          '</div>';
      }

      html += '</div>';     // title + pictures stay together
      var _wh = _dord() === 'hw'
        ? ('<th class="num">H' + _uAbbr + '</th><th class="num">W' + _uAbbr + '</th>')
        : ('<th class="num">W' + _uAbbr + '</th><th class="num">H' + _uAbbr + '</th>');
      html += '<table class="it-table"><colgroup><col style="width:6%"><col style="width:27%"><col style="width:10%"><col style="width:10%"><col style="width:6%"><col style="width:14%"><col style="width:19%"><col style="width:8%"></colgroup>' +
        '<thead><tr class="contd"><th colspan="8">Cut list · ' + (idx + 1) + '. ' + escH(it.itemName) + '</th></tr>' +
        '<tr><th>Sr</th><th>Component</th>' + _wh + '<th class="num">Qty</th><th>Color</th><th>Remark</th><th>Box No</th></tr></thead><tbody>';

      let lastG = null;
      ASMGroups.order(it.outputs).forEach((oi) => {
        const o = it.outputs[oi], g = ASMGroups.group(o);
        if (g !== lastG) { html += '<tr class="grp"><td colspan="8">' + escH(g) + '</td></tr>'; lastG = g; }
        globalSrNo++;
        let color = String(o.color || '-');
        let remark = String(o.remark || '-');

        /* EDGE BAND. The entered size is the FINISHED size; the panel is cut
           smaller by the band it carries — L+R off the width, T+B off the
           height — which is the size the saw needs. Printed only when the
           option is on and that row actually has bands set. */
        let ow = o.w || 0, oh = o.h || 0, ebTag = '';
        if (opt.eband && o.band) {
          const b = o.band;
          const lr = (+b.l || 0) + (+b.r || 0);
          const tb = (+b.t || 0) + (+b.b || 0);
          if (lr || tb) {
            ow = Math.max(1, ow - lr);
            oh = Math.max(1, oh - tb);
            ebTag = '<span class="eb-tag">EB ' +
              ['l','r','t','b'].filter(k => +b[k]).map(k => k.toUpperCase() + (+b[k])).join(' ') +
              '</span>';
          }
        }
        if (color.includes('===') || color.includes('?') || color.includes('||')) color = '-';
        if (remark.includes('===') || remark.includes('?') || remark.includes('||')) remark = '-';
        color = color.replace(/^["']|["']$/g, '');
        remark = remark.replace(/^["']|["']$/g, '');

        html += '<tr>';
        html += '<td class="sr">' + globalSrNo + '</td>';
        html += '<td>' + escH(o.component || '-') + '</td>';
        const _ebc = ebTag ? ' num-eb' : '';
        if (_dord() === 'hw') {
          html += '<td class="num' + _ebc + '">' + UNITS.fromMM(oh) + '</td>';
          html += '<td class="num' + _ebc + '">' + UNITS.fromMM(ow) + '</td>';
        } else {
          html += '<td class="num' + _ebc + '">' + UNITS.fromMM(ow) + '</td>';
          html += '<td class="num' + _ebc + '">' + UNITS.fromMM(oh) + '</td>';
        }
        html += '<td class="num">' + (o.qty || 0) + '</td>';
        html += '<td>' + escH(color) + '</td>';
        html += '<td>' + escH(remark) + (ebTag ? ' ' + ebTag : '') + '</td>';
        html += '<td class="bx"></td>';
        html += '</tr>';
      });

      html += '</tbody></table>';
      if (opt.summary) html += '<div class="summary">' + it.outputs.length + ' components | ' + totalPanels + ' panels</div>';
      html += '</section>';
    });

    html += '<div class="grand"><div>Total: ' + _ctx.readyItems.length + ' item' + (_ctx.readyItems.length === 1 ? '' : 's') + ' | ' + grandTotalPanels + ' panels</div><span>Generated and calculated with EasyCutList ASM</span></div>';
    html += '</td></tr></tbody></table>';
    // print once the pictures have loaded
    html += '<script>window.addEventListener("load",function(){setTimeout(function(){window.print();},300);});<\/script>';
    html += '</body></html>';

    // Open print window
    const printWin = window.open('', '_blank');
    if (!printWin) { _ctx.showToast('Allow popups to export PDF', 'error'); return; }
    printWin.document.write(html);
    printWin.document.close();
    printWin.focus();
  }

  // ========================================================================
  // ASM PLAN & PRICING
  // ========================================================================


  return { exportToPDF, runExport };
})();