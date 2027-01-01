/* photo-list.js: photo of a handwritten list -> panel rows. The user checks the rows before they are added.
   The button only shows when the server is set up for it (GET /opt/photo-ready). Copied from Sheet Optimizer, 1 Jan 2027. */
(function () {
  'use strict';
  var UNIT = { mm: 1, cm: 10, in: 25.4, ft: 304.8 }, rows = [], src = '', input = null, ID = 'photo-modal';
  window.PHOTO_READY = false;
  // EasyCutList: the button shows when the server has a key and admin → Features has "Optimizer: photo…" on for this user.
  function check() {
    fetch(API_URL + '/opt/photo-ready', { headers: authHeader(), cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      window.PHOTO_READY = !!j.ready;
      var b = document.getElementById('photo-btn'); if (b) b.hidden = !window.PHOTO_READY;
    }).catch(function () {});
  }
  check();
  if (typeof supa !== 'undefined' && supa) supa.auth.onAuthStateChange(function () { setTimeout(check, 0); });

  window.openPhotoList = function () {
    if (!hasFeature('photoList')) return showUpgrade('Photo to cut list');
    if (!input) { input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.style.display = 'none'; document.body.appendChild(input); input.onchange = function () { var f = input.files[0]; input.value = ''; if (f) send(f); }; }
    input.click();
  };
  function box(html) {
    var d = document.getElementById(ID);
    if (!d) { d = document.createElement('div'); d.id = ID; d.className = 'modal-overlay no-print'; document.body.appendChild(d); }
    d.innerHTML = '<div class="modal so-modal so-photo" role="dialog" aria-modal="true" aria-label="Photo to cut list"><div class="so-mh"><div class="modal-title">Photo to cut list</div><button class="btn btn-ghost" id="ph-x" aria-label="Close">✕</button></div>' + html + '</div>';
    d.style.display = 'flex'; d.querySelector('#ph-x').onclick = shut; return d;
  }
  var job = 0;
  function shut() { if (rows.length && !confirm('Close without adding these panels?')) return; job++; rows = []; document.getElementById(ID).style.display = 'none'; }

  async function shrink(file) {          // photo turned upright, longest side 2000 px, JPG
    var bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  }
  async function send(file) {
    var me = ++job; rows = [];
    try { src = await shrink(file); } catch (e) { box('<p class="so-err">This file could not be opened as a photo. Try a JPG or PNG.</p>'); return; }
    if (me !== job) return;
    box('<div class="so-wait"><img src="' + src + '" alt="Your photo"><p role="status">Reading the list. This can take up to a minute.</p></div>');
    try {
      var r = await fetch(API_URL + '/opt/photo-list', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, authHeader()), body: JSON.stringify({ image: src.split(',')[1] }) });
      var j = await r.json().catch(function () { return {}; }); if (me !== job) return;
      if (!r.ok) throw new Error(j.error || 'The photo could not be read. Please try again.');
      if (!j.rows.length) throw new Error('No cutting list was found in this photo. Hold the phone straight above the paper, in good light.');
      rows = j.rows; review(j.unit, j.left);
    } catch (e) {
      if (me !== job) return;
      var d = box('<p class="so-err">' + esc(e.message === 'Failed to fetch' ? 'The server cannot be reached. Check the internet and try again.' : e.message) + '</p><div class="modal-btns"><button class="btn btn-accent" id="ph-again">Choose another photo</button></div>');
      d.querySelector('#ph-again').onclick = window.openPhotoList;
    }
  }

  function review(unit, left) {
    var hw = _dordR() === 'hw', un = rows.filter(function (r) { return r.unsure; }).length, firstMat = (panelRows.find(function (p) { return p.material; }) || {}).material || 'Plywood';
    var d = box('<div class="modal-sub"><b>Check every row against the photo.</b> Handwriting can be misread.' + (un ? ' <span class="so-un">' + un + ' row' + (un > 1 ? 's are' : ' is') + ' hard to read and marked orange.</span>' : '') + '</div>' +
      '<div class="so-row so-min"><label>Sizes are in <select id="ph-unit">' + (unit === 'unknown' ? '<option value="">Choose</option>' : '') + [['mm', 'mm'], ['cm', 'cm'], ['in', 'inch'], ['ft', 'feet']].map(function (u) { return '<option value="' + u[0] + '"' + (u[0] === unit ? ' selected' : '') + '>' + u[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>Written as <select id="ph-ord"><option value="wh"' + (hw ? '' : ' selected') + '>W × H</option><option value="hw"' + (hw ? ' selected' : '') + '>H × W</option></select></label><label>Material where none is written <input type="text" id="ph-mat" value="' + esc(firstMat) + '"></label></div>' +
      '<div class="so-split"><a href="#" id="ph-img" title="Zoom in or out"><img src="' + src + '" alt="Your photo"></a><div class="so-tbl"><table><thead><tr><th>#</th><th>Name</th><th id="ph-ha"></th><th id="ph-hb"></th><th>Qty</th><th>Material</th><th>Remark</th><th></th></tr></thead><tbody></tbody></table></div></div>' +
      '<div class="so-err" id="ph-err" hidden></div><div class="modal-btns"><span class="so-left">' + left + ' photo' + (left === 1 ? '' : 's') + ' left this month</span>' + (panelRows.length ? '<button class="btn btn-ghost" data-go="replace">Replace my list</button>' : '') + '<button class="btn btn-accent" data-go="add">Add ' + rows.length + ' rows</button></div>');
    var tb = d.querySelector('tbody'), COL = [['name', 'text'], ['a', 'number'], ['b', 'number'], ['qty', 'number'], ['material', 'text'], ['remark', 'text']];
    function heads() { var o = d.querySelector('#ph-ord').value; d.querySelector('#ph-ha').textContent = o === 'hw' ? 'H' : 'W'; d.querySelector('#ph-hb').textContent = o === 'hw' ? 'W' : 'H'; }
    function table() {
      tb.innerHTML = rows.map(function (r, i) { return '<tr' + (r.unsure ? ' class="so-unsure"' : '') + '><td>' + (i + 1) + '</td>' + COL.map(function (c) { return '<td class="c-' + c[0] + '"><input type="' + c[1] + '"' + (c[1] === 'number' ? ' step="any" min="0"' : '') + ' data-i="' + i + '" data-k="' + c[0] + '" aria-label="Row ' + (i + 1) + ' ' + c[0] + '" value="' + esc(c[1] === 'number' && !r[c[0]] ? '' : r[c[0]]) + '"></td>'; }).join('') + '<td><button class="del-btn" style="color:#C62828" data-x="' + i + '" aria-label="Delete row ' + (i + 1) + '">✕</button></td></tr>'; }).join('');
      d.querySelector('[data-go="add"]').textContent = 'Add ' + rows.length + ' row' + (rows.length === 1 ? '' : 's');
    }
    heads(); table();
    d.querySelector('#ph-ord').onchange = heads;
    d.querySelector('#ph-img').onclick = function (e) { e.preventDefault(); this.classList.toggle('big'); };
    tb.oninput = function (e) { var t = e.target, r = rows[t.dataset.i]; if (!r) return; r[t.dataset.k] = t.type === 'number' ? +t.value : t.value; if (r.a > 0 && r.b > 0) { r.unsure = false; t.closest('tr').classList.remove('so-unsure'); } };
    tb.onclick = function (e) { var b = e.target.closest('[data-x]'); if (b) { rows.splice(+b.dataset.x, 1); table(); } };
    d.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { add(d, b.dataset.go === 'replace'); }; });
  }
  function add(d, replace) {
    var u = d.querySelector('#ph-unit').value, hw = d.querySelector('#ph-ord').value === 'hw', mat = d.querySelector('#ph-mat').value.trim() || 'Plywood', err = d.querySelector('#ph-err');
    var bad = rows.findIndex(function (r) { return !(r.a > 0) || !(r.b > 0) || !(r.qty >= 1); });
    err.hidden = !!u && bad < 0 && !!rows.length;
    if (!u) { err.textContent = 'Choose the unit: mm, cm, inch or feet.'; d.querySelector('#ph-unit').focus(); return; }
    if (!rows.length) { err.textContent = 'There are no rows to add.'; return; }
    if (bad >= 0) { err.textContent = 'Row ' + (bad + 1) + ' needs both sizes and a quantity.'; return; }
    if (replace && !confirm('Remove the ' + panelRows.length + ' panel rows you have now?')) return;
    if (replace) replacePanelsQuiet();
    var k = UNIT[u], n = rows.length;
    batchPanels(function () { rows.forEach(function (r) { var a = Math.round(r.a * k * 10) / 10, b = Math.round(r.b * k * 10) / 10; addPanel(r.remark, hw ? b : a, hw ? a : b, Math.round(r.qty), r.material.trim() || mat, true, null, r.name); }); });
    rows = []; shut(); showNote(n + ' panel rows added.');
  }
})();
