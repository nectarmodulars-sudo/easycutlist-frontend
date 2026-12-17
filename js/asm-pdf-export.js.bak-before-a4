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
    let html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
      <title>EasyCutList ASM - Size Sheet</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; font-size: 11px; color: #333; padding: 15px; }
        .header { text-align: center; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 2px solid #333; }
        .header h1 { font-size: 16px; margin-bottom: 3px; }
        .header p { font-size: 10px; color: #666; }
        .item { margin-bottom: 18px; }
        .item-table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        .item-table:first-of-type { margin-top: 0; }
        /* Title row (was .item-title) */
        .it-title-row td { background: #333; color: #fff; padding: 6px 10px; font-size: 13px; font-weight: bold; }
        /* Input rows (was .item-inputs) */
        .it-input-row td { background: #f5f5f5; padding: 3px 8px; font-size: 9px; color: #555; border: 1px solid #ddd; }
        /* the 3D picture */
        /* The picture must be free to move to the next page on its own. Glued
           to the title row (break-after:avoid) it dragged the title, the input
           grid and the whole table with it, which is what left the first page
           empty but for the header. */
        .it-img-row { break-before: auto; }
        .it-img-row td { border: 1px solid #ddd; padding: 6px; text-align: center; background: #fff; }
        .it-3d { max-width: 100%; max-height: 58mm; object-fit: contain; }
        .it-elev-row td { border: 1px solid #ddd; padding: 6px; background: #fff; }
        .it-elev { display: flex; gap: 6mm; justify-content: center; align-items: flex-start; }
        .it-elev figure { margin: 0; text-align: left; }
        .it-elev figcaption { font-size: 8px; font-weight: 700; color: #333; letter-spacing: .4px; margin-bottom: 2px; }
        .it-elev svg { display: block; height: 95mm; width: auto; max-width: 100%; }
        .it-elev .fr svg { max-width: 120mm; }
        .it-elev .sd svg { max-width: 60mm; }
        /* a size that has had its edge band taken off */
        .num-eb { color: #0a7; font-weight: 700; }
        .eb-tag { display: inline-block; border: 1px solid #0a7; color: #0a7; border-radius: 3px;
                  padding: 0 3px; font-size: 8px; font-weight: 700; margin-left: 3px; }
        .it-input-pad { background: #f5f5f5 !important; border: 1px solid #ddd; }
        /* Column-header row */
        .it-colhead th { background: #eee; padding: 4px 6px; text-align: left; font-size: ${fs}px; border: 1px solid #ccc; font-weight: 700; }
        /* Only keep the title row from being stranded alone at the very bottom
           of a page. Everything else (inputs, header, size rows) flows freely
           and fills the page — items continue immediately after one another. */
        .it-title-row { break-after: avoid; }
        .run-header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #333; padding-bottom: 8px; position: running(hdr); width: 100%; }
        @page { margin: 34mm 12mm 16mm 12mm; @top-center { content: element(hdr); } @bottom-left { content: "Generated by EasyCutList ASM"; font-size: 9px; color: #999; } @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 9px; color: #999; } }
        table { width: 100%; border-collapse: collapse; }
        tr { break-inside: avoid; }
        th { background: #eee; padding: 4px 6px; text-align: left; font-size: ${fs}px; border: 1px solid #ccc; font-weight: 700; }
        td { padding: 4px 6px; border: 1px solid #ccc; font-size: ${fs}px; }
        td.num { text-align: right; font-weight: 600; }
        .summary { font-size: 10px; color: #666; text-align: right; padding: 4px; }
        .footer { margin-top: 20px; text-align: left; font-size: 12px; color: #666; border-top: 1px solid #ccc; padding-top: 8px; }
        @media print { body { padding: 10px; } tr { page-break-inside: avoid; } }
      </style>
    </head><body>`;

    const escH = s => String(s==null?'':s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    if (opt.logo || opt.company || opt.client) {
      const center = [];
      if (opt.company && opt.biz) center.push(`<div style="font-weight:900;font-size:16px">${escH(opt.biz)}</div>`);
      if (opt.phone && opt.phoneNum) center.push(`<div style="font-size:11px;color:#666">${escH(opt.phoneNum)}</div>`);
      const logoImg = (opt.logo && opt.logoSrc) ? `<img src="${opt.logoSrc}" style="max-height:40px;max-width:90px;object-fit:contain">` : '';
      const clientHtml = opt.client ? `<div style="font-size:15px;font-weight:700;color:#c0392b;margin-top:2px">${escH(opt.client)}</div>` : '';
      html += `<div class="run-header">
        <div style="flex:1;display:flex;align-items:center;gap:12px">${logoImg}${clientHtml}</div>
        <div style="flex:1;text-align:center">${center.join('')}</div>
        <div style="flex:1;text-align:right;font-size:9px;color:#aaa">${new Date().toLocaleDateString('en-IN')}<div style="font-size:8px;color:#bbb">Generated by EasyCutList ASM</div></div>
      </div>`;
    } else {
      html += `<div class="header">
        <h1>EasyCutList - Auto Size Module (ASM)</h1>
        <p>Generated: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}</p>
      </div>`;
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

      // ONE continuous table per item: title row + input rows + column-header row
      // + size rows. paged.js flows this row-by-row, filling each page and
      // splitting between rows — no block-then-table gap.
      html += '<table class="item-table"><tbody>';

      // Title row (full width, spans all 8 columns)
      html += '<tr class="it-title-row"><td colspan="8">' + (idx + 1) + '. ' + roomPrefix + it.itemName + '  |  ' + dims + '  |  Qty: ' + (inp.qty || inp.item_qty || inp.wardrobe_qty || inp.Qty || 1) +
              (ebAny ? '  |  SIZES AFTER EDGE BAND DEDUCTION' : '') + '</td></tr>';

      // Input rows (each pair label/value; pack 4 pairs per row → 8 cells)
      if (opt.outer && inputRows.length) {
        for (let i = 0; i < inputRows.length; i += 4) {
          const chunk = inputRows.slice(i, i + 4).join('');
          // pad to 8 cells so colspan lines up
          const cellsInChunk = Math.min(4, inputRows.length - i) * 2;
          const pad = cellsInChunk < 8 ? '<td colspan="' + (8 - cellsInChunk) + '" class="it-input-pad"></td>' : '';
          html += '<tr class="it-input-row">' + chunk + pad + '</tr>';
        }
      }

      /* The 3D view the user framed, captured when the item was saved. One
         row spanning the table so paged.js can break before or after it. */
      if (opt.img3d && it.snap3d) {
        html += '<tr class="it-img-row"><td colspan="8">' +
                '<img class="it-3d" src="' + it.snap3d + '" alt="3D view">' +
                '</td></tr>';
      }

      /* Item elevation (front + side section), directly below the 3D picture. */
      const ev = opt.elev && opt.elevSvgs ? opt.elevSvgs[idx] : null;
      if (ev && (ev.front || ev.side)) {
        html += '<tr class="it-elev-row"><td colspan="8"><div class="it-elev">' +
          (ev.front ? '<figure class="fr"><figcaption>FRONT ELEVATION · doors off · mm</figcaption>' + ev.front + '</figure>' : '') +
          (ev.side  ? '<figure class="sd"><figcaption>SIDE SECTION · front on the right</figcaption>' + ev.side + '</figure>' : '') +
          '</div></td></tr>';
      }

      // Column header row (does not repeat across pages — acceptable per spec)
      var _wh = _dord() === 'hw'
        ? ('<th>H' + _uAbbr + '</th><th>W' + _uAbbr + '</th>')
        : ('<th>W' + _uAbbr + '</th><th>H' + _uAbbr + '</th>');
      html += '<tr class="it-colhead"><th>Sr</th><th>Component</th>' + _wh + '<th>Qty</th><th>Color</th><th>Remark</th><th>Box No</th></tr>';

      it.outputs.forEach((o) => {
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
        html += '<td>' + globalSrNo + '</td>';
        html += '<td>' + (o.component || '-') + '</td>';
        const _ebc = ebTag ? ' num-eb' : '';
        if (_dord() === 'hw') {
          html += '<td class="num' + _ebc + '">' + UNITS.fromMM(oh) + '</td>';
          html += '<td class="num' + _ebc + '">' + UNITS.fromMM(ow) + '</td>';
        } else {
          html += '<td class="num' + _ebc + '">' + UNITS.fromMM(ow) + '</td>';
          html += '<td class="num' + _ebc + '">' + UNITS.fromMM(oh) + '</td>';
        }
        html += '<td class="num">' + (o.qty || 0) + '</td>';
        html += '<td>' + color + '</td>';
        html += '<td>' + remark + (ebTag ? ' ' + ebTag : '') + '</td>';
        html += '<td></td>';
        html += '</tr>';
      });

      html += '</tbody></table>';
      if (opt.summary) html += '<div class="summary">' + it.outputs.length + ' components | ' + totalPanels + ' panels</div>';
    });

    html += '<div class="footer">Total: ' + _ctx.readyItems.length + ' items | ' + grandTotalPanels + ' panels<br>Generated and calculated with EasyCutList ASM</div>';
    html += '<script src="https://unpkg.com/pagedjs/dist/paged.polyfill.js"><\/script>';
    html += '<script>window.PagedConfig={auto:true,after:()=>{setTimeout(()=>window.print(),200);}};<\/script>';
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