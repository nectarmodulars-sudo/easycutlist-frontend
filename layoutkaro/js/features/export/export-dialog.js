/* LayoutKaro · Export dialog
   Export from the Studio: plan PNG / SVG, 3D image, SketchUp (.skp / .dae), PDF / DXF, cutting list,
   view-only share link, and the upgrade dialog for locked features.
   Uses: studio-render (renderCanvas), core/util (download), export-sketchup
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- Export dialog ----------
function planSvgForExport(){
  const b = planBox(), pad = 36, W = 1600, H = Math.round(W*(b.h+pad*2)/(b.w+pad*2)), save = {view:ST.view, sel:ST.sel, d:ST.draw, p:ST.place};
  const tmp = document.createElementNS(svgNS, 'svg');
  ST.view = {cx:b.x0+b.w/2, cy:b.y0+b.h/2, k:W/(b.w+pad*2)}; ST.sel = null; ST.draw = null; ST.place = null;
  try { renderCanvas({svg:tmp, w:W, h:H, export:true}); }
  finally { Object.assign(ST, {view:save.view, sel:save.sel, draw:save.d, place:save.p}); }
  tmp.setAttribute('xmlns', svgNS); tmp.setAttribute('width', W); tmp.setAttribute('height', H);
  const bg = tmp.querySelector('[data-k="bg"]'); if (bg) bg.setAttribute('fill', '#FFFFFF');
  const css = `<style>text{font-family:'Plus Jakarta Sans',Arial,sans-serif;text-anchor:middle;dominant-baseline:middle}.st-lb{font-weight:800;fill:#1B2430}.st-lb2{fill:#5B6676}.st-tx{fill:#fff;font-weight:700}.st-tx2{fill:#1B2430;font-weight:700}.st-dim{fill:#38BDF8}.st-dim2{fill:#38BDF8}</style>`;
  return `<?xml version="1.0" encoding="UTF-8"?>` + new XMLSerializer().serializeToString(tmp).replace(/<\/svg>$/, css + '</svg>');
}
function openExport(){
  const p = P(), svg = planSvgForExport(), link = (location.origin.startsWith('http') ? location.origin : 'https://layoutkaro.com') + '/p/' + p.id.toLowerCase() + '-' + (p.shareKey || (p.shareKey = Math.random().toString(36).slice(2, 8)));
  modal(`<div class="mb st-exp"><div class="row" style="justify-content:space-between;align-items:center"><h3>${esc(p.name)}</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <div class="st-exprev">${svg.replace(/^<\?xml[^>]*>/, '')}</div>
    <h5>Download</h5>
    <div class="st-exrow"><div><b>Plan image</b><span>PNG or SVG, with furniture and sizes</span></div><div class="acts"><button class="btn sm" id="exPng">PNG</button><button class="btn sm" id="exSvg">SVG</button></div></div>
    <div class="st-exrow"><div><b>3D view</b><span>The current 3D camera as an image</span></div><div class="acts"><button class="btn sm" id="ex3d">PNG</button></div></div>
    <div class="st-exrow"><div><b>SketchUp model</b><span>Full 3D house at real size, each unit a named group · .skp opens directly; .dae via File → Import</span></div><div class="acts"><button class="btn sm gold" id="exSkpReal">.skp</button><button class="btn sm" id="exSkp">.dae</button></div></div>
    <div class="st-exrow"><div><b>Plan for CAD and print</b><span>PDF and DXF${p.unlocked ? '' : ' · unlock the project'}</span></div><div class="acts"><button class="btn sm" id="exPdf">${p.unlocked?'':'🔒 '}PDF</button><button class="btn sm" id="exDxf">${p.unlocked?'':'🔒 '}DXF</button></div></div>
    <div class="st-exrow"><div><b>Cutting list</b><span>Send every unit to EasyCutList</span></div><div class="acts"><button class="btn sm" id="exCut">${p.unlocked?'':'🔒 '}Send</button></div></div>
    <h5>Share</h5>
    <div class="st-exrow"><div><b>View-only link</b><span>Viewers can look and walk through, not edit. Turn it off any time.</span></div><label class="st-switch"><input type="checkbox" id="exShare" ${p.shared?'checked':''}><i></i></label></div>
    <div class="row" ${p.shared?'':'hidden'} id="exLinkRow"><input class="t" id="shareLink" value="${esc(link)}" readonly style="flex:1"><button class="btn sm" id="copyLink">Copy</button></div>
    ${LK.api.local ? '<p class="st-muted">Local test mode: the link works once the site is live.</p>' : ''}</div>`);
  $('mcard').classList.add('wide');
}
LK.on('click', '#stExport', () => openExport(), 'export');
LK.on('click', '#exSvg', () => download(P().name.replace(/[^\w]+/g,'-') + '-plan.svg', new Blob([planSvgForExport()], {type:'image/svg+xml'})), 'export');
LK.on('click', '#exPng', () => {
  const svg = planSvgForExport(), img = new Image(), url = URL.createObjectURL(new Blob([svg], {type:'image/svg+xml'}));
  img.onload = () => { const c = document.createElement('canvas'); c.width = img.width || 1600; c.height = img.height || 1200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0); URL.revokeObjectURL(url); c.toBlob(b => download(P().name.replace(/[^\w]+/g,'-') + '-plan.png', b)); };
  img.onerror = () => toast('Could not draw the image in this browser. Use SVG.'); img.src = url; }, 'export');
LK.on('click', '#ex3d', () => { if (!R1){ toast('Open the 3D view once, then export.'); return; } R1.renderer.render(R1.scene, R1.camera); download(P().name.replace(/[^\w]+/g,'-') + '-3d.png', R1.renderer.domElement.toDataURL('image/png')); }, 'export');
LK.on('click', '#exPdf, #exDxf, #exCut', (e, el) => { if (!P().unlocked){ closeModal(); upgradeModal(el.id === 'exCut' ? 'Sending to EasyCutList' : 'PDF and DXF export'); return; } toast(el.id === 'exCut' ? 'Sending to EasyCutList comes with the live API.' : 'PDF / DXF export is next on the build list.'); }, 'export');
LK.on('change', '#exShare', (e, el) => { P().shared = el.checked; $('exLinkRow').hidden = !el.checked; toast(el.checked ? 'Link is on. Anyone with it can view.' : 'Link turned off.'); }, 'export');
// one upgrade modal for every locked feature
function upgradeModal(what){
  modal(`<div class="mb"><div class="row" style="justify-content:space-between;align-items:center"><h3>🔒 ${esc(what)}</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <p style="margin:0;color:var(--ink2);font-size:13px">Unlock this project with 1 credit to get the quotation, cutting list, PDF and DXF. Or pick a monthly plan.</p>
    <div class="row"><button class="btn" data-close>Not now</button><button class="btn" data-s="credits" data-close>See plans</button><button class="btn gold" data-unlock>Unlock · 1 credit (you have ${S.credits})</button></div></div>`);
}
