/* asm-image-read.js — "Build from image" in the Cutlist Builder.

   The user drops a design drawing. The API (POST /asm/image-read) picks the
   closest catalogue item and fills that item's inputs. The user reviews and
   corrects the inputs here, then the item is added to the Size Builder like
   any catalogue item — so every cut size comes from the catalogue formulas.

   Needs from app-asm.js: ASMModule.imageCtx(), ASMModule.addToSBS(id, inputs),
   ASMModule.showPricing(). Units follow window.UNITS (inputs stay in mm). */
(function () {
  'use strict';
  var MAX_SIDE = 1800, MAX_PDF = 5 * 1024 * 1024;
  var st = null;                       // { ctx, img:{mediaType,data,url}, res, item, schema, vals }

  /* ── styles ── */
  var css = [
    '.asm-img-btn{display:flex;align-items:center;gap:7px;width:calc(100% - 20px);margin:0 10px 8px;padding:8px 10px;background:#222529;border:0.5px dashed #ECB22E;border-radius:8px;color:#ECB22E;font:inherit;font-size:13px;cursor:pointer}',
    '.asm-img-btn:hover{background:#2a2d31}',
    'html.asm-img-off .asm-img-btn{display:none}',
    '.asm-img-new{margin-left:auto;font-size:10px;font-weight:600;background:#ECB22E;color:#1a1d21;border-radius:10px;padding:1px 7px}',
    '#asm-img-ov{position:fixed;inset:0;z-index:10040;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}',
    '#asm-img-box{background:#1a1d21;color:#e8e8e8;border:1px solid #2A2D31;border-radius:14px;width:min(920px,100%);max-height:92vh;overflow:auto;padding:18px 20px;font-size:14px;position:relative}',
    '#asm-img-box h3{margin:0 0 4px;font-size:17px;font-weight:600;color:#fff}',
    '#asm-img-box .sub{color:#9aa0a6;font-size:13px;margin:0 0 14px}',
    '#asm-img-box .x{position:absolute;top:12px;right:14px;background:none;border:0;color:#9aa0a6;font-size:20px;cursor:pointer}',
    '.aim-drop{border:1.5px dashed #4a4f55;border-radius:12px;padding:34px 16px;text-align:center;cursor:pointer;transition:border-color .15s,background .15s}',
    '.aim-drop.over{border-color:#ECB22E;background:#22252a}',
    '.aim-drop b{display:block;font-size:15px;color:#fff;margin:8px 0 4px}',
    '.aim-drop span{color:#9aa0a6;font-size:13px}',
    '.aim-btn{background:#222529;border:0.5px solid #3A3D42;color:#e8e8e8;border-radius:8px;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer}',
    '.aim-btn:hover{border-color:#ECB22E}',
    '.aim-btn.pri{background:#ECB22E;color:#1a1d21;border-color:#ECB22E;font-weight:600}',
    '.aim-row{display:flex;gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap}',
    '.aim-foot{color:#80868b;font-size:12px;text-align:center;margin-top:10px}',
    '.aim-grid{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:16px}',
    '@media(max-width:720px){.aim-grid{grid-template-columns:1fr}}',
    '.aim-prev{background:#111;border:1px solid #2A2D31;border-radius:10px;display:flex;align-items:center;justify-content:center;min-height:200px;overflow:hidden}',
    '.aim-prev img{max-width:100%;max-height:60vh;display:block}',
    '.aim-prev .pdf{color:#9aa0a6;padding:30px;text-align:center}',
    '.aim-match{display:flex;align-items:center;gap:8px;margin-bottom:10px}',
    '.aim-match select{flex:1;background:#222529;border:0.5px solid #3A3D42;color:#fff;border-radius:8px;padding:7px 8px;font:inherit;font-size:13px}',
    '.aim-fields{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}',
    '.aim-f{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#b8bcc0}',
    '.aim-f .lb{display:flex;align-items:center;gap:5px;min-height:16px;line-height:1.2}',
    '.aim-f input,.aim-f select{background:#222529;border:0.5px solid #3A3D42;color:#fff;border-radius:6px;padding:6px 8px;font:inherit;font-size:13px;width:100%;box-sizing:border-box}',
    '.aim-f.g input,.aim-f.g select{border-color:#ECB22E}',
    '.aim-tag{font-size:10px;border-radius:8px;padding:0 6px;font-weight:600;white-space:nowrap}',
    '.aim-tag.r{background:#163d2b;color:#6fd6a0}',
    '.aim-tag.g{background:#4a3a10;color:#ECB22E}',
    '.aim-sec{font-size:11px;letter-spacing:.04em;color:#80868b;margin:12px 0 6px;text-transform:uppercase}',
    '.aim-note{background:#3a2f10;color:#f3cf6a;border-radius:8px;padding:8px 10px;font-size:13px;margin:10px 0}',
    '.aim-err{background:#3d1616;color:#ff9b9b;border-radius:8px;padding:8px 10px;font-size:13px;margin:10px 0}',
    '.aim-act{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;align-items:center}',
    '.aim-act .left{margin-right:auto;color:#80868b;font-size:12px}',
    '.aim-spin{width:28px;height:28px;border:3px solid #3A3D42;border-top-color:#ECB22E;border-radius:50%;animation:aimspin 0.9s linear infinite;margin:0 auto 10px}',
    '@keyframes aimspin{to{transform:rotate(360deg)}}'
  ].join('\n');
  function addCss() {
    if (document.getElementById('asm-img-css')) return;
    var s = document.createElement('style'); s.id = 'asm-img-css'; s.textContent = css; document.head.appendChild(s);
  }
  addCss();

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function M() { return window.ASMModule; }
  function U() { return window.UNITS; }
  function toast(m, t) { try { if (window.showToast) window.showToast(m, t); } catch (e) {} }

  function shell(inner) {
    var ov = document.getElementById('asm-img-ov');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'asm-img-ov';
      ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
      document.body.appendChild(ov);
    }
    ov.innerHTML = '<div id="asm-img-box" role="dialog" aria-label="Build from image">' +
      '<button class="x" aria-label="Close" onclick="ASMImageRead.close()">✕</button>' + inner + '</div>';
    return ov;
  }
  function close() {
    var ov = document.getElementById('asm-img-ov'); if (ov) ov.remove();
    document.removeEventListener('paste', onPaste);
    st = null;
  }

  /* ── step 1: drop zone ── */
  /* row styles for the multi-item list */
  (function () {
    var s = document.createElement('style'); s.id = 'asm-img-css2';
    s.textContent = [
      '.aim-rows{display:flex;flex-direction:column;gap:6px}',
      '.aim-r{border:0.5px solid #3A3D42;border-radius:8px;background:#1e2125}',
      '.aim-r.off{opacity:.5}',
      '.aim-rh{display:flex;align-items:center;gap:8px;padding:8px 10px;flex-wrap:wrap}',
      '.aim-rh .nm{font-weight:600;color:#fff;font-size:13px}',
      '.aim-rh select{background:#222529;border:0.5px solid #3A3D42;color:#fff;border-radius:6px;padding:4px 6px;font:inherit;font-size:12px;max-width:230px}',
      '.aim-rh .dm{margin-left:auto;color:#9aa0a6;font-size:12px;white-space:nowrap}',
      '.aim-rh .tg{cursor:pointer;color:#9aa0a6;background:none;border:0;font-size:14px;padding:0 4px}',
      '.aim-rb{padding:0 10px 10px}',
      '.aim-skip{border:0.5px dashed #3A3D42;border-radius:8px;padding:6px 10px;color:#9aa0a6;font-size:12px}',
      '.aim-tag.l{background:#4a1d1d;color:#ff9b9b}'
    ].join('\n');
    document.head.appendChild(s);
  })();

  /* ── step 1: drop zone + optional description ── */
  function open() {
    var m = M(); if (!m || !m.imageCtx) return;
    var ctx = m.imageCtx();
    if (ctx.plan !== 'pro') { m.showPricing(); return; }
    var keepNote = st && st.note || '';
    st = { ctx: ctx, note: keepNote };
    shell('<h3>Build from image</h3><p class="sub">Drop a drawing with dimensions. Every item in it is matched to your catalogue and filled in — you check them before anything is built.</p>' +
      '<div class="aim-drop" id="aim-drop" tabindex="0">' +
      '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#9aa0a6" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/></svg>' +
      '<b>Drop a design image here</b><span>JPG, PNG or PDF · a sketch, drawing or photo with dimensions</span>' +
      '<div class="aim-row"><button class="aim-btn" type="button" onclick="document.getElementById(\'aim-file\').click()">Choose file</button>' +
      '<span style="align-self:center">or paste a screenshot (Ctrl+V)</span></div>' +
      '<input type="file" id="aim-file" accept="image/jpeg,image/png,image/webp,application/pdf" style="display:none"></div>' +
      '<div class="aim-sec">Describe the design (optional, but it helps a lot)</div>' +
      '<textarea id="aim-note" rows="2" maxlength="600" placeholder="e.g. 2 separate 2-door wardrobes 840 each, 1-door 490, last 665 is drawers above a stool space, lofts on top" ' +
      'style="width:100%;box-sizing:border-box;background:#222529;border:0.5px solid #3A3D42;color:#fff;border-radius:8px;padding:8px 10px;font:inherit;font-size:13px">' + esc(keepNote) + '</textarea>' +
      '<p class="aim-foot">Kitchens, wardrobes, lofts — anything in your catalogue · uses 1 image read from your daily limit</p>');
    var dz = document.getElementById('aim-drop');
    dz.addEventListener('dragover', function (e) { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', function () { dz.classList.remove('over'); });
    dz.addEventListener('drop', function (e) {
      e.preventDefault(); dz.classList.remove('over');
      var f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) take(f);
    });
    document.getElementById('aim-file').addEventListener('change', function (e) { var f = e.target.files[0]; if (f) take(f); });
    document.addEventListener('paste', onPaste);
  }
  function noteNow() { var n = document.getElementById('aim-note'); return n ? n.value.trim() : (st && st.note) || ''; }
  function onPaste(e) {
    if (!st || st.res) return;
    if (document.activeElement && document.activeElement.id === 'aim-note') return;   // pasting text into the box
    var items = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) if (/^image\//.test(items[i].type)) { take(items[i].getAsFile()); return; }
  }

  /* ── read the file: images are shrunk to 1800px JPEG, PDFs go as they are ── */
  function take(file) {
    st.note = noteNow();
    if (file.type === 'application/pdf') {
      if (file.size > MAX_PDF) return fail('That PDF is larger than 5 MB. Export just the page with the design.');
      var fr = new FileReader();
      fr.onload = function () { send({ mediaType: 'application/pdf', data: String(fr.result).split(',')[1], url: null, name: file.name }); };
      fr.readAsDataURL(file); return;
    }
    if (!/^image\/(jpeg|png|webp|gif|bmp)/.test(file.type)) return fail('Use a JPG, PNG or PDF file.');
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var k = Math.min(1, MAX_SIDE / Math.max(im.width, im.height));
      var c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      var d = c.toDataURL('image/jpeg', 0.88);
      send({ mediaType: 'image/jpeg', data: d.split(',')[1], url: d, name: file.name });
    };
    im.onerror = function () { fail('Could not open that image.'); };
    im.src = url;
  }
  function fail(msg) {
    var box = document.getElementById('asm-img-box'); if (!box) return;
    var e = box.querySelector('.aim-err'); if (!e) { e = document.createElement('div'); e.className = 'aim-err'; box.appendChild(e); }
    e.textContent = msg;
  }

  /* ── step 2: send (also used by "Re-read with a note") ── */
  function send(img) {
    if (!st) return;
    st.img = img; st.res = null;
    shell('<h3>Build from image</h3><div style="text-align:center;padding:40px 0"><div class="aim-spin"></div>Reading the drawing… <div class="aim-foot">10–30 seconds — longer for a whole wall</div></div>');
    var ctx = st.ctx;
    fetch(ctx.api + '/image-read', {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, M().imageCtx().auth),
      body: JSON.stringify({ catalogue: ctx.catalogue, note: st.note || '', image: { mediaType: img.mediaType, data: img.data } })
    }).then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (o) {
        if (!st) return;
        if (o.s === 403 && o.j.error === 'PRO_REQUIRED') { close(); M().showPricing(); return; }
        if (o.s >= 400 || !o.j.success) { open(); fail(o.j.error || 'Could not read the image.'); return; }
        st.res = o.j;
        if (!o.j.matched) return noMatch();
        loadRows(o.j.items || [{ itemId: o.j.itemId, itemName: o.j.itemName, label: o.j.itemName, inputs: o.j.inputs,
          read: o.j.read, guessed: o.j.guessed, notes: o.j.notes, confidence: o.j.confidence }]);
      })
      .catch(function () { if (st) { open(); fail('Network problem — check your connection and try again.'); } });
  }

  function prevHTML() {
    return st.img && st.img.url ? '<img src="' + st.img.url + '" alt="Uploaded design">'
      : '<div class="pdf">PDF: ' + esc(st.img && st.img.name) + '</div>';
  }
  function rereadHTML() {
    return '<div class="aim-sec">Not read right? Re-read with a note</div>' +
      '<textarea id="aim-note" rows="2" maxlength="600" placeholder="e.g. sections 1 and 2 are separate 2-door units, no loft over the last one" ' +
      'style="width:100%;box-sizing:border-box;background:#222529;border:0.5px solid #3A3D42;color:#fff;border-radius:8px;padding:8px 10px;font:inherit;font-size:13px">' + esc(st.note || '') + '</textarea>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:6px"><button class="aim-btn" onclick="ASMImageRead._reread()">Re-read</button></div>';
  }
  function _reread() { if (!st || !st.img) return; st.note = noteNow(); send(st.img); }

  /* ── no catalogue item fits anything ── */
  function noMatch() {
    var r = st.res;
    shell('<h3>Not in your catalogue yet</h3><p class="sub">' + esc(r.reason) + '</p>' +
      (r.saved ? '<div class="aim-note" style="background:#163d2b;color:#9fe5c0">We\'ve sent this design to our team. We\'ll add it to the catalogue and notify you here when it\'s ready.</div>' : '') +
      '<div class="aim-grid"><div class="aim-prev">' + prevHTML() + '</div><div>' +
      '<div class="aim-match"><span>Use this item anyway</span><select id="aim-item">' +
      (r.options || []).map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.name) + '</option>'; }).join('') +
      '</select></div><div class="aim-act"><button class="aim-btn" onclick="ASMImageRead.open()">Try another image</button>' +
      '<button class="aim-btn pri" onclick="ASMImageRead._useAnyway()">Continue</button></div>' + rereadHTML() + '</div></div>');
  }
  function _useAnyway() {
    var id = document.getElementById('aim-item').value;
    var o = (st.res.options || []).find(function (x) { return x.id === id; }) || { name: id };
    loadRows([{ itemId: id, itemName: o.name, label: o.name, inputs: {}, read: [], guessed: [], notes: '', confidence: 'low' }], true);
  }

  /* ── item schemas (labels, types, units), cached per item ── */
  var _sc = {};
  function schemaOf(id) {
    if (_sc[id]) return Promise.resolve(_sc[id]);
    var ctx = st.ctx;
    return fetch(ctx.api + '/item/' + encodeURIComponent(id) + '?catalogue=' + encodeURIComponent(ctx.catalogue || ''), { headers: M().imageCtx().auth })
      .then(function (r) { return r.json(); }).then(function (j) { if (j && j.success) _sc[id] = j; return j; });
  }
  function rowFrom(x, sc, keep) {
    var vals = {}; (sc.inputs || []).forEach(function (i) { vals[i.key] = i.default; });
    var src = keep || x.inputs || {};
    Object.keys(src).forEach(function (k) { if (k in vals) vals[k] = src[k]; });
    return { itemId: x.itemId, itemName: sc.name || x.itemName, label: x.label || sc.name, schema: sc, vals: vals,
      read: keep ? [] : (x.read || []), guessed: keep ? [] : (x.guessed || []), notes: x.notes || '',
      confidence: x.confidence || 'medium', on: true, open: false };
  }
  function loadRows(list, keepRows) {
    Promise.all(list.map(function (x) { return schemaOf(x.itemId); })).then(function (scs) {
      if (!st) return;
      var rows = [];
      list.forEach(function (x, i) { if (scs[i] && scs[i].success) rows.push(rowFrom(x, scs[i])); });
      if (!rows.length) { fail('Could not load the matched items.'); return; }
      if (rows.length === 1) rows[0].open = true;
      st.rows = keepRows && st.rows ? st.rows.concat(rows) : rows;
      list_();
    });
  }

  /* ── step 3: the list of items ── */
  var MAIN = /^(w|h|d|width|height|ht|depth)$/;
  function isDim(i) { var u = U(); return !!(u && u.isDimension && i.type === 'number' && u.isDimension(i)); }
  function shown(i, v) { var u = U(); return isDim(i) && u.fromMMNum ? u.fromMMNum(v) : v; }
  function checks(r) {
    var n = r.guessed.length;
    (r.schema.inputs || []).forEach(function (i) { if (MAIN.test(i.key) && r.read.indexOf(i.key) < 0 && r.guessed.indexOf(i.key) < 0) n++; });
    return n;
  }
  function dimsOf(r) {
    var g = function (re) { var i = (r.schema.inputs || []).find(function (x) { return re.test(x.key); }); return i ? shown(i, r.vals[i.key]) : '—'; };
    return g(/^(w|width)$/) + ' × ' + g(/^(h|ht|height)$/) + ' × ' + g(/^(d|depth)$/);
  }
  function field(r, ri, i) {
    var v = r.vals[i.key], g = r.guessed.indexOf(i.key) >= 0, rd = r.read.indexOf(i.key) >= 0;
    var def = MAIN.test(i.key) && !rd && !g;
    var tag = g ? '<span class="aim-tag g">check</span>' : def ? '<span class="aim-tag g">default</span>' : rd ? '<span class="aim-tag r">read</span>' : '';
    var a = ' data-r="' + ri + '" data-k="' + esc(i.key) + '"', ctl;
    if (i.type === 'select') {
      ctl = '<select' + a + '>' + (i.options || []).map(function (o) {
        return '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
    } else if (i.type === 'number') {
      ctl = '<input type="number"' + a + ' value="' + esc(shown(i, v)) + '">';
    } else if (i.type === 'boolean') {
      ctl = '<select' + a + ' data-b="1"><option value="1"' + (v ? ' selected' : '') + '>Yes</option><option value="0"' + (!v ? ' selected' : '') + '>No</option></select>';
    } else {
      ctl = '<input type="text"' + a + ' value="' + esc(v) + '">';
    }
    return '<label class="aim-f' + ((g || def) ? ' g' : '') + '"><span class="lb">' + esc(i.label) + ' ' + tag + '</span>' + ctl + '</label>';
  }
  function rowHTML(r, ri, opts) {
    var n = checks(r);
    var head = '<div class="aim-rh"><input type="checkbox" ' + (r.on ? 'checked' : '') + ' onchange="ASMImageRead._tick(' + ri + ',this.checked)" aria-label="Build this item">' +
      '<span class="nm">' + esc(r.label) + '</span><select onchange="ASMImageRead._switch(' + ri + ',this.value)" aria-label="Catalogue item">' +
      opts.map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === r.itemId ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join('') + '</select>' +
      '<span class="dm">' + esc(dimsOf(r)) + '</span>' +
      (r.confidence === 'low' ? '<span class="aim-tag l">low match</span>' : '') +
      (n ? '<span class="aim-tag g">' + n + ' check</span>' : '') +
      '<button class="tg" onclick="ASMImageRead._toggle(' + ri + ')" aria-label="Show inputs">' + (r.open ? '▴' : '▾') + '</button></div>';
    if (!r.open) return '<div class="aim-r' + (r.on ? '' : ' off') + '">' + head + '</div>';
    var ins = (r.schema.inputs || []).filter(function (i) { var l = String(i.label || '').trim().toLowerCase(); return l && l !== 'mm' && !i.textFor; });
    var dims = ins.filter(function (i) { return i.type !== 'text'; }), mats = ins.filter(function (i) { return i.type === 'text'; });
    return '<div class="aim-r' + (r.on ? '' : ' off') + '">' + head + '<div class="aim-rb">' +
      (r.notes ? '<div class="aim-note" style="margin-top:0">' + esc(r.notes) + '</div>' : '') +
      '<div class="aim-fields">' + dims.map(function (i) { return field(r, ri, i); }).join('') + '</div>' +
      (mats.length ? '<div class="aim-sec">Materials</div><div class="aim-fields">' + mats.map(function (i) { return field(r, ri, i); }).join('') + '</div>' : '') +
      '</div></div>';
  }
  function list_() {
    var r = st.res || {}, rows = st.rows || [];
    var opts = (r.options || st.ctx.items || []).slice();
    rows.forEach(function (x) { if (!opts.some(function (o) { return o.id === x.itemId; })) opts.unshift({ id: x.itemId, name: x.itemName }); });
    var on = rows.filter(function (x) { return x.on; }).length;
    var unit = (U() && U().get) ? U().get() : 'mm';
    shell('<h3>' + rows.length + ' item' + (rows.length > 1 ? 's' : '') + ' found in this drawing</h3>' +
      '<p class="sub">Untick anything you don\'t want. Open an item to check its inputs. Sizes in ' + esc(unit) + '.' +
      (r.fake ? ' <b style="color:#ECB22E">Test mode — not a real reading.</b>' : '') + '</p>' +
      '<div class="aim-grid" style="grid-template-columns:minmax(0,.6fr) minmax(0,1.4fr)"><div><div class="aim-prev">' + prevHTML() + '</div>' + rereadHTML() + '</div>' +
      '<div><div class="aim-rows">' + rows.map(function (x, i) { return rowHTML(x, i, opts); }).join('') +
      (r.unmatched || []).map(function (u) { return '<div class="aim-skip">— ' + esc(u.label) + ': ' + esc(u.reason) + '</div>'; }).join('') +
      '</div>' +
      '<div style="margin-top:8px;font-size:12px;color:#9aa0a6"><a href="#" style="color:#ECB22E" onclick="ASMImageRead._add();return false">+ Add item</a> · ' +
      '<span id="aim-rep">Missing a design? <a href="#" style="color:#ECB22E" onclick="ASMImageRead._report();return false">Send it to our team</a></span></div>' +
      '<div class="aim-act"><span class="left">' + (r.left != null ? r.left + ' image reads left today' : '') + '</span>' +
      '<button class="aim-btn" onclick="ASMImageRead.open()">Another image</button>' +
      '<button class="aim-btn pri" onclick="ASMImageRead._build()"' + (on ? '' : ' disabled') + '>Build ' + on + ' item' + (on === 1 ? '' : 's') + '</button></div>' +
      '</div></div>');
    var box = document.getElementById('asm-img-box');
    box.querySelectorAll('[data-k]').forEach(function (el) {
      el.addEventListener('input', function () { collect(el); });
      el.addEventListener('change', function () { collect(el); var rr = st.rows[+el.getAttribute('data-r')]; var d = box.querySelectorAll('.aim-r .dm')[+el.getAttribute('data-r')]; if (d) d.textContent = dimsOf(rr); });
    });
  }
  function collect(el) {
    var r = st.rows[+el.getAttribute('data-r')], k = el.getAttribute('data-k');
    var i = (r.schema.inputs || []).find(function (x) { return x.key === k; }); if (!i) return;
    var v = el.value;
    if (el.getAttribute('data-b')) v = v === '1';
    else if (i.type === 'number') { v = parseFloat(v) || 0; if (isDim(i) && U().toMM) v = U().toMM(v); }
    r.vals[k] = v;
    var gi = r.guessed.indexOf(k); if (gi >= 0) r.guessed.splice(gi, 1);
    if (r.read.indexOf(k) < 0 && MAIN.test(k)) r.read.push(k);
    var f = el.closest('.aim-f'); if (f) { f.classList.remove('g'); var t = f.querySelector('.aim-tag'); if (t) t.remove(); }
  }
  function _tick(ri, on) { st.rows[ri].on = on; list_(); }
  function _toggle(ri) { st.rows[ri].open = !st.rows[ri].open; list_(); }
  // switching a row's item keeps every value whose key the new item also has
  function _switch(ri, id) {
    var old = st.rows[ri];
    schemaOf(id).then(function (sc) {
      if (!st || !sc || !sc.success) return;
      var nr = rowFrom({ itemId: id, label: old.label, notes: old.notes, confidence: 'medium' }, sc, old.vals);
      nr.open = true; st.rows[ri] = nr; list_();
    });
  }
  function _add() {
    var opts = (st.res && st.res.options) || st.ctx.items || [];
    if (!opts.length) return;
    schemaOf(opts[0].id).then(function (sc) {
      if (!st || !sc || !sc.success) return;
      var nr = rowFrom({ itemId: opts[0].id, label: 'Added item', confidence: 'medium' }, sc, {});
      nr.open = true; st.rows.push(nr); list_();
    });
  }
  function _build() {
    if (!st || !st.rows) return;
    var todo = st.rows.filter(function (r) { return r.on; }).map(function (r) { return { id: r.itemId, vals: Object.assign({}, r.vals) }; });
    if (!todo.length) return;
    close();
    var n = 0;
    todo.reduce(function (p, t) {
      return p.then(function () { return M().addToSBS(t.id, t.vals); }).then(function (iid) { if (iid) n++; });
    }, Promise.resolve()).then(function () { if (n) toast(n + ' item' + (n > 1 ? 's' : '') + ' added from image — check the cutlists', 'success'); });
  }

  /* ── "send it to our team": the image goes to the admin's Unmatched designs ── */
  function _report() {
    var box = document.getElementById('aim-rep'); if (!box || !st) return;
    box.innerHTML = '<div class="aim-sec" style="margin-top:6px">Send this design to our team</div>' +
      '<textarea id="aim-rep-note" rows="2" maxlength="500" placeholder="What should we add? e.g. unit with drawers above a stool space" ' +
      'style="width:100%;box-sizing:border-box;background:#222529;border:0.5px solid #3A3D42;color:#fff;border-radius:6px;padding:6px 8px;font:inherit;font-size:13px"></textarea>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px"><button class="aim-btn" id="aim-rep-send">Send</button></div>';
    document.getElementById('aim-rep-note').focus();
    document.getElementById('aim-rep-send').onclick = function () {
      var btn = this; btn.disabled = true; btn.textContent = 'Sending…';
      var ctx = st.ctx;
      fetch(ctx.api + '/image-report', {
        method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, M().imageCtx().auth),
        body: JSON.stringify({ catalogue: ctx.catalogue, itemId: (st.rows || []).map(function (r) { return r.itemId; }).join(',').slice(0, 120) || null,
          note: document.getElementById('aim-rep-note').value, image: { mediaType: st.img.mediaType, data: st.img.data } })
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (j.success) box.innerHTML = '<div class="aim-note" style="background:#163d2b;color:#9fe5c0;margin:6px 0 0">Sent. We\'ll add it to the catalogue and notify you here.</div>';
        else { btn.disabled = false; btn.textContent = 'Send'; fail(j.error || 'Could not send.'); }
      }).catch(function () { btn.disabled = false; btn.textContent = 'Send'; fail('Network problem — try again.'); });
    };
  }

  /* show/hide the button: asm-features.js (admin Off / Testing / Live) sets html.asm-img-off */
  function checkOn() { if (window.ASMFeatures) window.ASMFeatures.refresh(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checkOn); else checkOn();

  window.ASMImageRead = { open: open, close: close, _switch: _switch, _build: _build, _report: _report,
    _reread: _reread, _useAnyway: _useAnyway, _tick: _tick, _toggle: _toggle, _add: _add };
})();
