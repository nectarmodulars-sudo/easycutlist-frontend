/* asm-csa-wb.js — Catalogue settings › ITEM WORKBENCH (calibrate one item at a time).
   Server: easycutlist-api/asm-csa-items.js. Opened from the "Item workbench" tab in asm-csa.js
   (uses its API helper, so the same calibration PIN token works).

   Steps: 1 Your sizes (options + typed sizes + notes, hide / add parts)
          2 Rules found (settings or cell rules; AI chat asks how a size is made)
          3 Check 2 other sizes (tick or correct → refit)
          4 Where to apply (this item / copy workshop habits to the category → "inherited, needs a check")
   Feature switches: csaWb (this screen), csaAsk (AI chat). */
(function () {
  'use strict';
  const M = () => window.ASMModule;
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* own small toast — never alert(): a blocking dialog freezes the page */
  const toast = (m, t) => {
    try { if (M() && M().showToast) return M().showToast(m, t); if (window.showToast) return window.showToast(m, t); } catch (e) {}
    let box = document.getElementById('acwb-toast');
    if (!box) { box = document.createElement('div'); box.id = 'acwb-toast'; box.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10100;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none'; document.body.appendChild(box); }
    const d = document.createElement('div');
    d.style.cssText = 'background:' + (t === 'error' ? '#5c1f24' : t === 'success' ? '#1f3a29' : '#2a313a') + ';color:#e6e9ee;border:1px solid #444c56;border-radius:8px;padding:8px 14px;font:13px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.4);max-width:80vw';
    d.textContent = m; box.appendChild(d); setTimeout(() => d.remove(), t === 'error' ? 6000 : 3000);
  };
  const r1 = v => (v === '' || v == null || !isFinite(v)) ? v : Math.round(v * 10) / 10;
  const api = (p, b) => window.ASMCSA._api(p, b);
  const aiOn = () => !document.documentElement.classList.contains('feat-csaAsk-off');
  const SHARED_VALS = ['sidePack', 'packBoards', 'packThk', 'ctrPack', 'channel', 'facHt', 'facGap', 'boxLow', 'frontLow', 'ctrShort', 'chavi', 'backSplit', 'faciaAllow',
    'rearGap', 'depthTotal', 'bottomGroove', 'shelfClr', 'slShelf', 'doorGap', 'carDed', 'carGap'];
  const CHIPS = ['Groove', 'Gap', 'Packing', 'Board thickness', 'Our standard'];
  const QCHIPS = ['Follows an input (doors, drawers…)', 'Fixed number', 'Packing boards', 'Our standard'];
  const FL = f => f === 'h' ? 'L' : f === 'w' ? 'W' : 'qty';
  const STATUS = { ok: ['✓', 'ok'], inh: ['check', 'inh'], auto: ['check', 'inh'], '': ['—', ''] };   // auto = not set up, your habits applied automatically

  /* ── styles (dark, dim — matches the app) ── */
  const css = `
#acwb-ov{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:12px}
#acwb{--bg:#1b1f24;--card:#22272e;--ink:#cdd3da;--mut:#8b949e;--line:#363c44;--acc:#4a8fe0;--ok:#57ab5a;--warn:#d4a253;--yel:#4a3f22;--blue:#203450;--blueb:#3d6aa6;
 background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:10px;width:min(1400px,100%);height:min(900px,100%);display:flex;flex-direction:column;overflow:hidden;font:14px/1.45 system-ui,-apple-system,Segoe UI,sans-serif}
#acwb .hd{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--line)}
#acwb .hd h3{margin:0;font-size:16px;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#acwb .x{background:none;border:0;color:var(--mut);font-size:22px;cursor:pointer;width:38px;height:38px}
#acwb .bd{flex:1;display:grid;grid-template-columns:240px minmax(0,1fr) auto;min-height:0}
#acwb aside{border-right:1px solid var(--line);padding:10px;overflow:auto}
#acwb aside select{width:100%;margin-bottom:8px}
#acwb .srch{position:relative;display:flex;gap:6px;margin-bottom:8px}
#acwb .srch input{flex:1;min-width:0;background:#0d1117;border:1px solid var(--line);color:inherit;border-radius:6px;padding:7px 9px;font-size:13px}
#acwb .dd{position:absolute;top:100%;left:0;right:0;z-index:20;background:#161b22;border:1px solid var(--line);border-radius:6px;margin-top:3px;max-height:340px;overflow:auto;box-shadow:0 8px 24px #0008}
#acwb .dd .g{font-size:10.5px;text-transform:uppercase;letter-spacing:.05em;color:var(--mut);padding:7px 9px 3px}
#acwb .dd .o{padding:6px 9px;font-size:13px;cursor:pointer;display:flex;justify-content:space-between;gap:6px}#acwb .dd .o:hover,#acwb .dd .o.k{background:#2a313a}
#acwb .fold{background:#21262d;border:1px solid var(--line);color:var(--mut);border-radius:6px;cursor:pointer;padding:0 8px;font-size:14px}
#acwb aside.off{padding:10px 4px;overflow:hidden}
#acwb .it{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:6px 8px;border-radius:6px;cursor:pointer;font-size:13px}
#acwb .it:hover{background:#2a313a}#acwb .it.on{background:var(--blue);font-weight:600}
#acwb .tag{font-size:11px;padding:1px 7px;border-radius:9px;background:#2d333b;color:var(--mut);white-space:nowrap}
#acwb .tag.ok{background:#1f3a29;color:#6cc28a}#acwb .tag.inh{background:#3d2e14;color:#e0b060}
#acwb .prog{font-size:12px;color:var(--mut);margin:2px 0 10px}#acwb .bar{height:6px;background:#2d333b;border-radius:3px;overflow:hidden;margin-top:4px}#acwb .bar i{display:block;height:100%;background:var(--ok)}
#acwb main{overflow:auto;padding:12px 16px}
#acwb .steps{display:flex;gap:6px;margin-bottom:10px}#acwb .st{flex:1;padding:7px 10px;border-radius:8px;background:var(--card);border:1px solid var(--line);font-size:12px;color:var(--mut)}
#acwb .st b{display:block;color:var(--ink);font-size:13px}#acwb .st.on{border-color:var(--acc)}#acwb .st.done{border-color:#2f6b45}
#acwb .card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px;margin-bottom:10px}
#acwb .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
#acwb input,#acwb select{font:inherit;padding:5px 7px;border:1px solid var(--line);border-radius:6px;background:#1b1f24;color:var(--ink)}
#acwb label.inp{font-size:12px;color:var(--mut)}#acwb label.inp input{display:block;width:90px;margin-top:2px}
#acwb .hint{font-size:12.5px;color:var(--mut)}
#acwb .opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}
#acwb .opt{border:1px solid var(--line);border-radius:8px;padding:8px 10px}#acwb .opt:hover{border-color:var(--blueb);background:#1f2630}
#acwb .opt h4{margin:0 0 6px;font-size:12.5px}
#acwb .seg{display:inline-flex;border:1px solid var(--line);border-radius:7px;overflow:hidden}
#acwb .seg button{border:0;background:#1b1f24;color:var(--ink);padding:4px 9px;font:inherit;font-size:12.5px;cursor:pointer}#acwb .seg button.on{background:var(--acc);color:#fff}
#acwb .mini{width:62px}
#acwb table{width:auto;min-width:620px;border-collapse:collapse;font-size:13px}
#acwb td:first-child,#acwb th:first-child{min-width:170px;max-width:260px}
#acwb th,#acwb td{padding:4px 8px;border-bottom:1px solid var(--line);text-align:left}
#acwb th{font-size:11px;color:var(--mut);font-weight:600;text-transform:uppercase}
#acwb td.n,#acwb th.n{background:#1f2328;color:#7d8590;text-align:right;width:90px;font-variant-numeric:tabular-nums}
#acwb th.y,#acwb td.y{background:#1e2a23;width:108px}#acwb td.y input{width:84px;text-align:right}
#acwb .f.n{border-left:3px solid #444c56}#acwb .f.y{border-left:3px solid #3f8f5c}
#acwb th.gh{text-align:center!important;letter-spacing:.05em;border-bottom:0}#acwb th.gh.y{color:#6cc28a}
#acwb td.sp,#acwb th.sp{width:26px;background:var(--card)!important;border-bottom:0!important;padding:0}
#acwb .grp td{background:#262c34;font-weight:600;font-size:12px;color:var(--mut)}
#acwb input.blue{background:var(--blue);border-color:var(--blueb);color:#cfe2fb}#acwb input.yel{background:var(--yel);border-color:#8a7330;color:#f0dfb0}
#acwb input.hov{outline:2px solid var(--acc)}
#acwb tr.hid td{opacity:.45;text-decoration:line-through}#acwb tr.hid td.act{opacity:1;text-decoration:none}
#acwb .act button{border:0;background:none;cursor:pointer;color:var(--mut);font-size:13px}
#acwb td.act{white-space:nowrap}#acwb .act button.sw{color:var(--mut);background:#21262d;border:1px solid var(--line);border-radius:6px;width:28px;height:26px;margin-right:4px;font-size:14px}#acwb .act button.sw.on{color:#fff;background:var(--blue);border-color:var(--blueb)}
#acwb input.lang{width:130px;font-size:14px;padding:4px 8px;border:1px solid #8a7330;border-radius:6px;background:#2a2410;color:#ECB22E;margin-left:6px;font-weight:600}
#acwb .langbox{font-size:14px;font-weight:600;color:#e6e6e6;white-space:nowrap}
#acwb a.undo{font-size:11.5px;color:#ECB22E;text-decoration:none;white-space:nowrap;margin-left:2px}#acwb a.undo:hover{text-decoration:underline}
#acwb .act button.del{color:#f85149;background:#3d1c1f;border:1px solid #6e2b30;border-radius:6px;width:28px;height:26px;display:inline-flex;align-items:center;justify-content:center}#acwb .act button.del:hover{background:#5a2328;color:#ff7b72}
#acwb .note td{background:#2b2718;border-bottom-color:#4a4226}
#acwb .chip{display:inline-block;border:1px solid var(--line);border-radius:12px;padding:2px 9px;font-size:12px;margin:2px 3px 2px 0;cursor:pointer}#acwb .chip.on{background:var(--acc);color:#fff;border-color:var(--acc)}
#acwb .btn{padding:6px 13px;border-radius:7px;border:1px solid var(--line);background:#2a313a;color:var(--ink);cursor:pointer;font:inherit}
#acwb .btn.p{background:var(--acc);border-color:var(--acc);color:#fff}#acwb .btn.s{padding:3px 10px;font-size:12.5px}#acwb .btn:disabled{opacity:.45;cursor:default}
#acwb .rule{border:1px solid var(--line);border-radius:8px;padding:9px 10px;margin:7px 0;display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center}
#acwb .rule .k{font-weight:600}#acwb .rule .s{font-size:12.5px;color:var(--mut)}
#acwb .pill{font-size:11.5px;padding:2px 8px;border-radius:9px;white-space:nowrap}
#acwb .pill.set{background:#1e3350;color:#7fb0ef}#acwb .pill.cell{background:#3d2e14;color:#e0b060}#acwb .pill.ai{background:#302645;color:#b49be6}#acwb .pill.okp{background:#1f3a29;color:#6cc28a}
#acwb .ok{color:#6cc28a}#acwb .bad{color:#e5534b}
#acwb .chat{width:340px;border-left:1px solid var(--line);display:flex;flex-direction:column;min-height:0}
#acwb .chat header{padding:10px 12px;border-bottom:1px solid var(--line);font-weight:600;display:flex;justify-content:space-between;align-items:center}
#acwb .msgs{flex:1;overflow:auto;padding:10px 12px}#acwb .m{margin:6px 0;padding:8px 10px;border-radius:9px;font-size:13px;max-width:94%}
#acwb .m.ai{background:#2b2640}#acwb .m.me{background:var(--blue);margin-left:auto}
#acwb .ans{display:flex;flex-direction:column;gap:5px;margin:6px 0}#acwb .ans button{text-align:left;border:1px solid var(--line);background:#1b1f24;color:var(--ink);border-radius:8px;padding:6px 9px;cursor:pointer;font:inherit;font-size:12.5px}
#acwb .chat footer{border-top:1px solid var(--line);padding:8px;display:flex;gap:6px}#acwb .chat footer input{flex:1}
#acwb .add{border:1px dashed var(--blueb);border-radius:8px;padding:10px;margin-top:10px;background:#1f2630}
#acwb .add .g{display:grid;grid-template-columns:96px minmax(0,1fr);gap:6px 10px;align-items:center;font-size:12.5px}
#acwb .add .g > div{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}
#acwb .add .g input:not(.mini),#acwb .add .g select{max-width:100%;min-width:0}
#acwb .add textarea{width:100%;font:inherit;font-size:12.5px;padding:5px 7px;border:1px solid var(--line);border-radius:6px;background:#1b1f24;color:var(--ink);box-sizing:border-box}
#acwb .add textarea:disabled,#acwb .add .off{opacity:.4}
#acwb .pcols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);margin-top:10px;border-top:1px solid var(--line)}
#acwb .pc{padding:10px 12px 4px 0;font-size:12.5px}#acwb .pc + .pc{padding:10px 0 4px 12px;border-left:1px solid var(--line)}
#acwb .pc b{display:block;margin-bottom:6px;font-size:13px}#acwb .pc .ck{display:flex;gap:6px;align-items:center}
#acwb .pc .or{color:var(--mut);font-size:11.5px;margin:8px 0 4px}
#acwb .pq{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border-top:1px solid var(--line);padding-top:10px;margin-top:8px;font-size:12.5px}
#acwb .uin{display:inline-flex;gap:6px;align-items:center;border:1px dashed var(--blueb);border-radius:7px;padding:3px 8px;margin:2px 6px 2px 0;font-size:12.5px}
#acwb .scope label{display:flex;gap:8px;align-items:flex-start;padding:5px 0;border-bottom:1px dashed var(--line)}
#acwb .legend{font-size:12px;color:var(--mut);margin-top:8px;line-height:1.8}
#acwb .legend span{padding:0 6px;border-radius:4px}`;
  const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);

  let W = null;               // state
  let tmr = null;

  /* ── open / close ── */
  function open(key, name, itemId) {
    W = { key, name, want: itemId || null, cats: {}, cat: '', itemId: null, c: null, data: {}, typed: {}, base: {}, step: 0, rules: [], fitData: null,
          checks: [{}, {}], checkSets: null, chat: null, adding: false, hov: null, mode: 'wb', pinAsk: null, scope: {}, copyBack: false };
    shell('<div class="hint" style="padding:40px;text-align:center">Loading items…</div>');
    api('/csa/wb/list?catalogue=' + encodeURIComponent(key)).then(o => {
      if (!W) return;
      if (o.s !== 200) { close(true); toast(o.j.message || o.j.error || 'Match my Size is not available', 'error'); return; }
      W.cats = o.j.categories || {};
      W.cat = W.cats.wardrobes ? 'wardrobes' : Object.keys(W.cats)[0] || '';
      if (W.want) { const c = Object.keys(W.cats).find(k => W.cats[k].some(i => i.id === W.want)); if (c) W.cat = c; }   // opened from an item's Calibrate button
      const first = (W.want && (W.cats[W.cat] || []).find(i => i.id === W.want)) || (W.cats[W.cat] || [])[0];
      if (first) openItem(first.id); else draw();
    }).catch(() => { close(true); toast('Could not reach the server.', 'error'); });
  }
  function close(force) {
    if (!force && W && W.step > 0 && W.step < 4 && !confirm('Leave without saving this item?')) return;
    const o = document.getElementById('acwb-ov'); if (o) o.remove(); W = null;
  }
  function shell(inner) {
    let o = document.getElementById('acwb-ov');
    if (!o) {
      o = document.createElement('div'); o.id = 'acwb-ov';
      o.innerHTML = '<div id="acwb" role="dialog" aria-label="Match my Size"></div>';
      document.body.appendChild(o);
      o.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    }
    document.getElementById('acwb').innerHTML = inner;
  }
  const items = () => W.cats[W.cat] || [];
  const curItem = () => items().find(i => i.id === W.itemId) || {};

  /* ── load an item ── */
  function openItem(id) {
    if (W.itemId && W.itemId !== id && W.step > 0 && W.step < 4 && !confirm('Leave this item without saving?')) return;
    W.keepScroll = false;
    W.itemId = id; W.learn = {}; W.typed = {}; W.step = 0; W.inl = {}; W.rules = []; W.checks = [{}, {}]; W.checkSets = null; W.chat = null; W.adding = false; W.pinAsk = null;
    const it = curItem(); W.mode = it.status === 'inh' || it.status === 'auto' ? 'check' : 'wb';
    api('/csa/wb?catalogue=' + encodeURIComponent(W.key) + '&itemId=' + encodeURIComponent(id)).then(o => {
      if (!W) return;
      W.data = (o.j && o.j.data) || {}; W.data.notes = W.data.notes || {};
      W.base = {}; calc(true);
    });
  }
  function calc(first) {
    return api('/csa/wb/calc', { catalogue: W.key, itemId: W.itemId, data: W.data, inputsList: [W.base] }).then(o => {
      if (!W) return;
      if (o.s !== 200) { toast(o.j.error || 'Could not work out the sizes', 'error'); return; }
      W.c = o.j;
      if (first) { W.base = {}; (o.j.inputs || []).forEach(i => { W.base[i.key] = o.j.sets[0].inputs[i.key]; }); }
      draw();
    });
  }
  const later = () => { clearTimeout(tmr); tmr = setTimeout(calc, 300); };

  /* ── draw ── */
  function draw() {
    if (!W) return;
    const mEl = document.querySelector('#acwb main'), keepTop = mEl ? mEl.scrollTop : 0;   // redraw must not jump to the top
    const cats = Object.keys(W.cats);
    const list = items(), done = list.filter(i => i.status === 'ok').length;
    const cap = c => c.replace(/^\w/, x => x.toUpperCase());
    const side = W.sideOff ? `<button class="fold" title="Show item list" onclick="ASMCSAWB._fold()" style="width:100%;height:32px">☰</button>` :
      `<div class="srch"><input id="acwb-q" placeholder="Search item… (${esc(cap(W.cat))})" autocomplete="off" oninput="ASMCSAWB._q(this.value)" onfocus="ASMCSAWB._q(this.value)" onkeydown="ASMCSAWB._qk(event)" onblur="setTimeout(()=>ASMCSAWB._q(null),180)"><button class="fold" title="Hide item list" onclick="ASMCSAWB._fold()">⟨</button><div class="dd" id="acwb-dd" style="display:none"></div></div>
      ${W.sideOff ? '' : `<div class="prog">Calibrated ${done} / ${list.length}<div class="bar"><i style="width:${list.length ? done / list.length * 100 : 0}%"></i></div></div>`}
      ${W.sideOff ? '' : list.map(i => `<div class="it ${i.id === W.itemId ? 'on' : ''}" onclick="ASMCSAWB._item('${esc(i.id)}')"><span>${esc(i.name)}</span><span class="tag ${STATUS[i.status || ''][1]}">${STATUS[i.status || ''][0]}</span></div>`).join('')}
      ${W.sideOff ? '' : `<div class="legend"><span class="tag ok">✓</span> calibrated by you<br><span class="tag inh">check</span> copied — please check<br><span class="tag">—</span> not started</div>`}`;
    let main = '<div class="hint" style="padding:30px">Pick an item on the left.</div>';
    if (W.c) main = W.mode === 'check' ? checkView() : `<div class="steps">${['Your sizes', 'How your sizes work', 'Test on 2 other sizes', 'Where to apply'].map((t, i) =>
      `<div class="st ${i === W.step ? 'on' : i < W.step ? 'done' : ''}"><b>${i + 1}. ${t}</b>${['Options + edit cells', 'System works out why', 'Tick or correct', 'Save'][i]}</div>`).join('')}</div>` +
      [step0, step1, step2, step3, step4][W.step]();
    shell(`<div class="hd"><button class="btn s" onclick="ASMCSAWB._back()">← My catalogues</button><h3>Match my Size · ${esc(W.name)}${W.c ? ' › ' + esc(W.c.item.name) : ''}</h3>${aiOn() ? '<span class="langbox" style="margin:0 auto">Language ' + langSel() + '</span>' : ''}<button class="x" onclick="ASMCSAWB._close()" aria-label="Close">×</button></div>
      <div class="bd" style="grid-template-columns:${W.sideOff ? '44px' : '240px'} minmax(0,1fr)${W.chat ? ' auto' : ''}"><aside class="${W.sideOff ? 'off' : ''}">${side}</aside><main>${main}</main>${W.chat ? chatView() : ''}</div>`);
    const ms = document.querySelector('#acwb .msgs'); if (ms) ms.scrollTop = 1e6;
    const m2 = document.querySelector('#acwb main'); if (m2 && W.keepScroll !== false) m2.scrollTop = keepTop;
    W.keepScroll = true;
    bind();
  }
  function bind() {
    document.querySelectorAll('#acwb [data-hov]').forEach(el => {
      el.onmouseenter = () => { W.hov = el.dataset.hov; hl(); };
      el.onmouseleave = () => { W.hov = null; hl(); };
    });
  }

  /* rows for one input set: std, now, typed */
  const rowsOf = (set) => (set || W.c.sets[0]).rows;
  const ck = (r, f) => r.row + '_' + f;
  function affected(k) {
    const rs = rowsOf(), names = re => rs.filter(r => !r.sub && re.test(r.part)).map(r => r.row);
    if (k === 'top') return names(/^(top|(left|right)?\s*sides?)$/i).flatMap(i => [i + '_h']);
    if (k === 'bottom') return names(/^(bottom|(left|right)?\s*sides?)$/i).flatMap(i => [i + '_h']);
    if (k === 'back') return names(/^back$/i).flatMap(i => [i + '_h', i + '_w']);
    const p = (W.c.panel || []).find(x => x.id === k); if (!p) return [];
    return rs.filter(r => r.tags.includes(p.key)).flatMap(r => [r.row + '_h', r.row + '_w']);
  }
  function hl() {
    document.querySelectorAll('#acwb input.hov').forEach(e => e.classList.remove('hov'));
    if (W.hov) affected(W.hov).forEach(k => { const e = document.querySelector(`#acwb input[data-c="${k}"]`); if (e) e.classList.add('hov'); });
  }

  /* ── step 1: options + your sizes ── */
  function seg(k, vals, labels, cur) {
    return `<span class="seg">${vals.map((v, j) => `<button class="${cur === v ? 'on' : ''}" onclick="ASMCSAWB._opt('${k}','${v}')">${labels[j]}</button>`).join('')}</span>`;
  }
  /* back extras: set-in, thickness, behind skirting / drawers, split joint */
  function backMore(c, op) {
    const r = c.roles || {}, num = (k, v, ph) => `<input class="mini" type="number" value="${v != null ? v : ''}" placeholder="${ph}" onchange="ASMCSAWB._opt('${k}',this.value===''?null:+this.value)">`;
    const chk = (k, t) => `<label style="display:block;margin-top:4px"><input type="checkbox" ${op[k] ? 'checked' : ''} onchange="ASMCSAWB._opt('${k}',this.checked||null)"> ${t}</label>`;
    let h = '';
    if (op.back === 'outer') return `<div class="hint" style="margin-top:6px">Outer back = full height × full width, so set-in / skirting options don't apply.</div>`;
    if (r.depthN) {
      const dd = (op.backIn || 0) + (op.backThk != null ? op.backThk - r.backThkStd : 0);
      h += `<div class="row" style="margin-top:8px;gap:6px;font-size:12.5px">Back panel moved inside by ${num('backIn', op.backIn, 0)} mm · Back thickness ${num('backThk', op.backThk, r.backThkStd)} mm</div>
        <div class="hint" style="margin-top:3px">${dd ? `Shelves, verticals & drawers ${dd > 0 ? '−' : '+'}${Math.abs(dd)} mm deep` : 'std: back at the rear edge, ' + r.backThkStd + ' mm thick'}</div>`;
    }
    if (r.backSk) h += chk('backFloor', 'Back runs down behind skirting (to floor)');
    if (r.backDrw) h += chk('backDrw', 'Full height back behind bottom drawers');
    if (r.split) h += `<div class="row" style="margin-top:6px;gap:6px;font-size:12.5px">Split joint: extra minus per piece ${num('joint', op.joint, 0)} mm</div>`;
    return h;
  }
  function step0() {
    const c = W.c, op = W.data.opts || {}, dm = c.dims, inps = c.inputs || [];
    const dimKeys = [dm.W, dm.H, dm.D].filter(Boolean);
    const mine = inps.filter(i => i.mine);
    const inputs = mine.map(i => `<label class="inp">${esc(i.label)} <span class="tag" title="Box you added">yours</span><input type="number" value="${W.base[i.key] != null ? W.base[i.key] : i.def}" onchange="ASMCSAWB._in('${i.key}',this.value)"></label>`).join('') + dimKeys.map(k => { const i = inps.find(x => x.key === k); return `<label class="inp">${esc(i ? i.label : k)} (mm)<input type="number" value="${W.base[k]}" onchange="ASMCSAWB._in('${k}',this.value)"></label>`; }).join('') +
      `<details style="margin-left:6px"><summary class="hint" style="cursor:pointer">More inputs</summary><div class="row" style="margin-top:6px">${inps.filter(i => !dimKeys.includes(i.key) && !i.mine).map(i =>
        `<label class="inp">${esc(i.label)}<input type="number" value="${W.base[i.key]}" onchange="ASMCSAWB._in('${i.key}',this.value)"></label>`).join('')}</div></details>`;
    const ruled = k => affected(k).filter(c => W.data.cells && W.data.cells[c] != null);
    const box = (k, title, body) => { const rr = ruled(k); return `<div class="opt" data-hov="${k}"><h4>${title}</h4>${body}` +
      (rr.length ? `<div class="hint" style="margin-top:6px;color:var(--warn)">⚠ ${rr.length} size(s) here have your own rule, so this option doesn't change them. <a href="#" onclick="ASMCSAWB._unrule('${rr.join(',')}');return false">Remove those rules</a></div>` : '') + `</div>`; };
    let opts = '';
    if (c.roles.top) opts += box('top', 'Top', seg('top', ['inner', 'outer'], ['Inner (between sides)', 'Outer (on sides)'], op.top || 'inner'));
    if (c.roles.bottom) opts += box('bottom', 'Bottom', seg('bottom', ['inner', 'outer'], ['Inner (between sides)', 'Outer (under sides)'], op.bottom || 'inner'));
    if (c.roles.back) opts += box('back', 'Back', seg('back', ['std', 'outer', 'groove', 'inner'], ['As sheet', 'Outer (screwed behind)', 'Groove', 'Full ht inner'], op.back || 'std') +
      (op.back === 'groove' ? `<div class="row" style="margin-top:6px;font-size:12px">Sides <input class="mini" type="number" value="${op.gSide != null ? op.gSide : 10}" onchange="ASMCSAWB._opt('gSide',+this.value)"> top/bot <input class="mini" type="number" value="${op.gTB != null ? op.gTB : 10}" onchange="ASMCSAWB._opt('gTB',+this.value)"></div>
        <div style="margin-top:4px">${[10, 8, 7].map(v => `<span class="chip ${op.gSide === v && op.gTB === v ? 'on' : ''}" onclick="ASMCSAWB._groove(${v})">${v}-${v}</span>`).join('')}</div>` : '') + backMore(c, op));
    (c.panel || []).forEach(p => {
      if (p.id === 'pack') {                     // packing = boards each side × board thickness
        const vv = W.data.vals || {}, nb = vv.packBoards != null ? vv.packBoards : (p.boards != null ? p.boards : p.boardsStd);
        const plyNow = c.dims && c.dims.P && W.base[c.dims.P] != null && W.base[c.dims.P] !== '' ? +W.base[c.dims.P] : p.plyDef;   // the ply thickness typed above
        const th = vv.packThk != null ? vv.packThk : (p.thk != null ? p.thk : ''), thShow = th === '' ? plyNow : th;
        const old = vv.packBoards == null && vv.packThk == null && (vv.sidePack != null || p.value != null);
        opts += box(p.id, 'Drawer packing', `<div class="row" style="gap:6px;font-size:12.5px">
            <input class="mini" type="number" min="0" step="1" value="${nb}" onchange="ASMCSAWB._pack('packBoards',this.value)"> board(s) each side ×
            <input class="mini" type="number" min="0" value="${th}" placeholder="${plyNow}" title="Empty = follows the ply thickness input (${plyNow})" onchange="ASMCSAWB._pack('packThk',this.value)"> mm</div>
          <div style="margin-top:5px"><b>${thShow}-${thShow}</b>${nb > 1 ? ' ×' + nb : ''} · ${nb * thShow} mm each side${p.qtyTagged ? ` · packing qty ${2 * nb} per drawer set` : ''} <span class="hint">· ${th === '' ? 'thickness = ply input (' + plyNow + ')' : 'std ' + p.boardsStd + ' × ply'}</span></div>` +
          (old ? `<div class="hint" style="margin-top:4px">Now set as ${p.value != null ? p.value : vv.sidePack} mm each side (older setting) — change boards / thickness to replace it.</div>` : ''));
        return;
      }
      const v = W.data.vals && W.data.vals[p.key] != null ? W.data.vals[p.key] : (p.value != null ? p.value : p.std);
      opts += box(p.id, esc(p.label), `<input class="mini" type="number" value="${v}" ${p.pair ? `oninput="this.nextElementSibling.nextElementSibling.textContent=this.value+'-'+this.value"` : ''} onchange="ASMCSAWB._val('${p.key}',this.value)"> mm ${p.pair ? `<b style="margin-left:6px">${v}-${v}</b>` : ''} <span class="hint">· std ${p.std}</span>${p.hint ? `<div class="hint" style="margin-top:4px">${esc(p.hint)}</div>` : ''}`);
    });
    const typedN = Object.keys(W.typed).length;
    return driftBox() + `<div class="card"><div class="row" style="margin-bottom:8px">${inputs}</div>
      <div class="hint" style="margin-bottom:6px"><b>Common options</b> — choose how your workshop builds. Hover an option to see the sizes it changes.</div>
      <div class="opts">${opts || '<span class="hint">No common options for this item — type your sizes below.</span>'}</div>
      ${/slid/i.test(c.item.name) ? '' : '<div class="hint" style="margin-top:6px">Door overlap appears only in sliding wardrobes.</div>'}</div>
      <div class="card"><table>${head('ORIGINAL SIZE', 'MY SIZE', true)}${body(rowsOf(), true)}</table>
      ${W.adding ? addForm() : W.grouping ? groupForm() : `<span class="row" style="gap:8px;margin-top:10px"><button class="btn s" onclick="ASMCSAWB._adding(true)">+ Add part</button><button class="btn s" onclick="ASMCSAWB._grouping(true)">+ Add drawers / locker</button></span>`}
      <div class="legend">⚙ = size has your own rule (click to remove) · <span style="background:var(--blue);border:1px solid var(--blueb)">light blue</span> = size changed by the options above ·
        <span style="background:var(--yel);border:1px solid #8a7330">yellow</span> = size you typed (final — options won't change it) · 🗑 hides a part (can be restored)</div>
      ${W.pinAsk ? pinBox() : ''}
      <div class="row" style="justify-content:space-between;margin-top:8px">${resetBtn()}<span class="row"><span class="hint">${typedN ? typedN + ' size(s) typed' : ''}</span><button class="btn p" onclick="ASMCSAWB._fit()">Work out the rules →</button></span></div></div>`;
  }
  function driftBox() {
    const d = (W.c && W.c.drift) || [];
    if (!d.length) return '';
    return `<div class="card" style="border-color:var(--warn)"><b style="color:var(--warn)">⚠ Catalogue was updated — please check ${d.length} size(s)</b>
      <div class="hint" style="margin:4px 0">${d.slice(0, 6).map(x => `${esc(x.part)} ${FL(x.field)}: you typed ${x.want}, now ${x.now}`).join(' · ')}${d.length > 6 ? ' …' : ''}</div>
      <div class="hint">The catalogue or a setting changed (for example a re-upload added a new setting). Check now works your sizes out again.</div>
      <button class="btn s p" style="margin-top:6px" onclick="ASMCSAWB._recheck()">Check now</button></div>`;
  }
  /* back to the catalogue's own sizes: clears this item's options, settings, cell rules, added/hidden parts */
  function resetBtn() {
    const it = curItem(), has = it.status || Object.keys(W.data || {}).some(k => k !== 'notes' && W.data[k] && Object.keys(W.data[k]).length);
    if (!has) return '<span></span>';
    return W.resetArm ? `<button class="btn" style="border-color:#e5534b;color:#e5534b" onclick="ASMCSAWB._reset(true)">Click again: reset this item to standard</button>`
      : `<button class="btn" onclick="ASMCSAWB._reset(false)" title="Remove everything calibrated or inherited for this item">↺ Reset to standard</button>`;
  }
  function head(a, b, act) {
    return `<tr><th></th><th></th><th class="gh n f" colspan="2">${a}</th><th class="sp"></th><th class="gh y f" colspan="2">${b}</th>${act ? '<th></th>' : ''}</tr>
      <tr><th>Part</th><th>Qty</th><th class="n f">L</th><th class="n">W</th><th class="sp"></th><th class="y f">L</th><th class="y">W</th>${act ? '<th></th>' : ''}</tr>`;
  }
  function body(rows, edit, checkN) {
    let g = null, h = '';
    const hidden = W.data.hidden || [];
    rows.forEach(r => {
      if (!edit && hidden.includes(r.row)) return;
      const grp = r.sub || (r.added ? 'Added parts' : 'Main');
      if (grp !== g) { g = grp; h += `<tr class="grp"><td colspan="${edit ? 8 : 7}">${esc(g)}${r.group != null ? ` <span class="pill ai">added</span>` + (edit ? ` <a href="#" style="margin-left:8px;color:#e5534b" onclick="ASMCSAWB._ungroup(${r.group});return false">Remove ${esc(g.toLowerCase())}</a>` : '') : ''}</td></tr>`; }
      const hid = hidden.includes(r.row);
      const std = r.std || { h: '', w: '', q: '' };
      const cells = ['h', 'w'].map(f => {
        const k = ck(r, f);
        if (edit) {
          const t = W.typed[k], val = t != null ? t : r.now[f], cls = t != null && +t !== r.now[f] ? 'yel' : (r.std && r.now[f] !== r.std[f] ? 'blue' : '');
          const cr = W.data.cells && W.data.cells[k], crTxt = cr == null ? '' : typeof cr === 'number' ? 'Original ' + (cr > 0 ? '+ ' : '− ') + Math.abs(cr) + ' mm' : cr.f ? '= ' + plain(cr.f) : 'Original + ' + plain(cr.d);
          return `<td class="y${f === 'h' ? ' f' : ''}"><input type="number" data-c="${k}" value="${val === '' ? '' : val}" class="${cls}" ${hid || r.added || r.group != null ? 'disabled' : ''} onchange="ASMCSAWB._type('${k}',this.value,${JSON.stringify(r.now[f])})">${t != null && +t !== r.now[f] ? ` 🔒 <a href="#" class="undo" title="Undo — back to ${r.now[f]}" onclick="ASMCSAWB._undo('${k}');return false">↶ undo</a>` : ''}` +
            (cr != null && t == null ? ` <a href="#" title="Your rule: ${esc(crTxt)} — click to remove it" style="text-decoration:none" onclick="ASMCSAWB._unrule('${k}');return false">⚙</a>` : '') + `</td>`;
        }
        const cv = W.checks[checkN][k], val = cv != null ? cv : r.now[f];
        return `<td class="y${f === 'h' ? ' f' : ''}"><input type="number" value="${val === '' ? '' : val}" class="${cv != null && +cv !== r.now[f] ? 'yel' : (r.std && r.now[f] !== r.std[f] ? 'blue' : '')}" onchange="ASMCSAWB._chk(${checkN},'${k}',this.value,${JSON.stringify(r.now[f])})">${cv != null && +cv !== r.now[f] ? ' <span class="bad" title="will be refit">⟳</span>' : ''}</td>`;
      }).join('');
      h += `<tr class="${hid ? 'hid' : ''}"><td>${esc(r.part)}${r.added ? ' <span class="pill ai">added</span>' : ''}</td><td>${qtyCell(r, edit, hid)}</td>
        <td class="n f">${std.h}</td><td class="n">${std.w}</td><td class="sp"></td>${cells}` +
        (edit ? `<td class="act">${r.group != null ? '' : r.added ? `<button class="del" title="Remove part" onclick="ASMCSAWB._unadd(${r.row})"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg></button>` : hid ? `<button title="Restore" onclick="ASMCSAWB._hide(${r.row},false)">↺</button>` : `<button class="sw ${(W.data.swap || []).includes(r.row) ? 'on' : ''}" title="Swap L ↔ W for this part only" onclick="ASMCSAWB._swap(${r.row})">⇄</button><button class="del" title="Remove from cutlist (can be restored)" onclick="ASMCSAWB._hide(${r.row},true)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg></button>`}</td>` : '') + '</tr>';
      if (edit) ['q', 'h', 'w'].forEach(f => { const k = ck(r, f); if (W.typed[k] != null && +W.typed[k] !== r.now[f]) h += noteRow(k, r, f); });
    });
    return h;
  }
  function qtyCell(r, edit, hid) {
    const q = r.now.q, k = r.row + '_q';
    if (!edit || hid || r.added || r.group != null || q === '' || q == null || typeof q !== 'number') return q === '' || q == null ? '—' : esc(q);
    const t = W.typed[k], val = t != null ? t : q, cls = t != null && +t !== q ? 'yel' : (r.std && r.std.q !== q ? 'blue' : '');
    const cr = W.data.cells && W.data.cells[k];
    return `<input type="number" min="0" step="1" data-c="${k}" value="${val}" class="${cls}" style="width:56px;text-align:right" onchange="ASMCSAWB._type('${k}',this.value,${JSON.stringify(q)})">${t != null && +t !== q ? ` 🔒 <a href="#" class="undo" title="Undo — back to ${q}" onclick="ASMCSAWB._undo('${k}');return false">↶ undo</a>` : ''}` +
      (cr != null && t == null ? ` <a href="#" title="Your qty rule — click to remove it" style="text-decoration:none" onclick="ASMCSAWB._unrule('${k}');return false">⚙</a>` : '');
  }
  function noteRow(k, r, f) {
    const n = W.data.notes[k] || {}, mic = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    return `<tr class="note"><td colspan="8"><span class="hint">Why is <b>${esc(r.part)} ${FL(f)}</b> different?</span>
      ${(f === 'q' ? QCHIPS : CHIPS).map(c => `<span class="chip ${n.chip === c ? 'on' : ''}" onclick="ASMCSAWB._chip('${k}','${c}')">${c}</span>`).join('')}${aiOn() ? ' ' + langSel() : ''}
      <div class="row" style="margin-top:4px"><input style="flex:1" id="nt-${k}" placeholder="Describe in your words, then press Enter — e.g. gap 2 mm: (W − 40 − 40) ÷ 2 − 2" value="${esc(n.text || '')}"
        onchange="ASMCSAWB._note('${k}',this.value);ASMCSAWB._rowCheck('${k}')" onkeydown="if(event.key==='Enter'){this.blur();}">
      ${mic ? `<button class="btn s" title="Speak" onclick="ASMCSAWB._mic('nt-${k}','${k}')">🎤</button>` : ''}
      <button class="btn s" onclick="ASMCSAWB._rowCheck('${k}')">Check ✓</button></div>${inlineBox(k)}</td></tr>`;
  }

  /* inline check under an edited row: free solver first (settings), then the AI reads the note */
  function inlineBox(k) {
    const st = (W.inl || {})[k]; if (!st) return '';
    const box = (c, h) => `<div style="margin-top:6px;padding:6px 9px;border-radius:7px;font-size:12.5px;background:${c}">${h}</div>`;
    if (st.state === 'busy') return box('#262c34', '<span class="hint">Checking…</span>');
    if (st.state === 'set') return box('#1f3a29', `✓ Explained by <b>${esc(st.label)} ${st.from} → ${st.to}</b>` +
      (st.also && st.also.length ? `<div class="hint">Also moves: ${st.also.slice(0, 6).map(x => esc(x.part) + ' ' + FL(x.field) + ' ' + x.from + '→' + x.to).join(', ')}${st.also.length > 6 ? ' …' : ''}</div>` : ''));
    if (st.state === 'ai') return box('#1f3a29', `✓ Saved: ${st.text.startsWith('Original') ? '' : 'size = '}<b>${esc(st.text)}</b> → ${st.value}` + (st.newInput ? ` · new input box <b>${esc(st.newInput.label)}</b>` : '') +
      ` <a href="#" onclick="ASMCSAWB._unrule('${k}');ASMCSAWB._inlClear('${k}');return false">✕ remove</a>`);
    if (st.state === 'q') return box('#2b2640', `<b>?</b> ${esc(st.q)}<div class="ans" style="flex-direction:row;flex-wrap:wrap;margin:6px 0">${(st.options || []).map((o, j) =>
      `<button onclick="ASMCSAWB._rowAns('${k}',${j})">${esc(o)}</button>`).join('')}</div>
      <div class="row" style="gap:6px"><input id="ia-${k}" style="flex:1" placeholder="Or type your answer…" onkeydown="if(event.key==='Enter')ASMCSAWB._rowAns('${k}',-1)"><button class="btn s" onclick="ASMCSAWB._rowAns('${k}',-1)">Send</button></div>`);
    if (st.state === 'cell') return box('#3d2e14', `No setting explains this alone — kept as <b>${esc(st.text)}</b> — my size.` + (aiOn() ? ' Describe the logic above and press Enter, so it can be turned into a formula.' : ''));
    return box('#5c1f24', esc(st.text || 'Could not check'));
  }
  /* a rule in plain words: P12_L → "Dwr front L", input keys → their labels */
  function plain(e) {
    const rs = rowsOf(), lab = {}; ((W.c && W.c.inputs) || []).forEach(i => { lab[i.key] = i.label; });
    return String(e).replace(/\bP(\d+)_([LW])\b/g, (m, r, f) => { const x = rs.find(y => y.row === +r); return x ? x.part + ' ' + f : m; })
      .replace(/[A-Za-z_][A-Za-z0-9_]*/g, id => lab[id] || id).replace(/\*/g, '×').replace(/\s+/g, ' ').trim();
  }
  /* knowledge base: remember how each AI rule was reached; sent with Save (the server keeps it only if the rule is still used) */
  function learn(k, hist, rule, expr) {
    const n = (W.data.notes || {})[k] || {};
    W.learn = W.learn || {};
    W.learn[k] = { kind: /_q$/.test(k) ? 'qty' : 'size', cell: k, note: [n.chip, n.text].filter(Boolean).join(' '), qa: hist || [], rule, expr };
  }
  function rowAsk(k, hist, fitData) {
    const st = W.inl[k];
    api('/csa/wb/ask', { lang: aiLang, catalogue: W.key, itemId: W.itemId, data: fitData || W.data, inputs: W.base, cell: k, typed: W.typed[k], history: hist }).then(o => {
      if (!W || W.inl[k] !== st) return;
      if (o.s !== 200) { W.inl[k] = { state: 'err', text: o.j.message || o.j.error || 'Could not work it out — try again' }; return draw(); }
      if (o.j.rule) {
        if (o.j.newInput && !(W.data.newInputs || []).some(x => x.key === o.j.newInput.key)) {
          W.data.newInputs = (W.data.newInputs || []).concat([o.j.newInput]); W.base[o.j.newInput.key] = o.j.newInput.def;
        }
        W.data.cells = Object.assign({}, W.data.cells, { [k]: o.j.rule });
        const row = rowsOf().find(x => x.row === +k.split('_')[0]); if (row) W.data.names = Object.assign({}, W.data.names, { [row.row]: row.part });
        const ex = String(o.j.expr).trim();
        W.inl[k] = { state: 'ai', text: o.j.label || (o.j.kind === 'formula' ? plain(ex) : 'Original + ' + plain(ex)), value: o.j.value, newInput: o.j.newInput };
        learn(k, hist, W.inl[k].text, ex);
        return draw();
      }
      W.inl[k] = { state: 'q', q: o.j.question, options: o.j.options || [], hist, fitData };
      draw();
    }).catch(() => { if (W) { W.inl[k] = { state: 'err', text: 'Network problem — try again' }; draw(); } });
  }

  /* add part — guided fields + description; AI writes the formulas (or a simple rule, without AI) */
  /* add part — Name · Description · Length | Height · Qty; each size is "new input box" OR "describe it"; AI does the rest */
  const slug = l => 'u_' + String(l).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30);
  const sizeNow = () => { const dm = W.c.dims || {}; return [dm.W, dm.H, dm.D].filter(Boolean).map(k => k.toUpperCase() + ' ' + W.base[k]).join(' · '); };
  /* ready-made groups: small drawers (2 per row), big drawers (full width), locker — sizes follow their own input boxes */
  const GRP = { small: 'Small drawers', big: 'Big drawers', locker: 'Locker' };
  const GRP_HINT = { small: '2 drawers per row with centre patti · boxes: Small drawer qty, Small drawer ht', big: '1 drawer per row, full width · boxes: Big drawer qty, Big drawer ht', locker: 'Filler + door + shelf above and below · boxes: Locker qty, Locker ht, Locker w' };
  function groupForm() {
    const have = (W.data.groups || []).map(g => g.type), free = Object.keys(GRP).filter(t => !have.includes(t));
    if (!free.length) return `<div class="card" style="margin-top:10px"><span class="hint">Small drawers, big drawers and locker are all added already.</span> <button class="btn s" onclick="ASMCSAWB._grouping(false)">OK</button></div>`;
    const t = free.includes(W.gt) ? W.gt : free[0];
    const rs = rowsOf().filter(r => !r.added && !r.sub && r.group == null);
    const def = (rs.find(r => /fix\s*shelf/i.test(r.part)) || rs.find(r => /shelf/i.test(r.part) && !/half/i.test(r.part)) || {}).row;
    return `<div class="card" style="margin-top:10px;border-color:#8a7330"><b>Add drawers / locker</b>
      <div style="margin:8px 0">${free.map(x => `<span class="chip ${x === t ? 'on' : ''}" onclick="ASMCSAWB._gt('${x}')">${GRP[x]}</span>`).join('')}</div>
      <div class="hint" style="margin-bottom:8px">${GRP_HINT[t]}</div>
      <label class="inp">Sits in (width = this part's L, depth = its W)
        <select id="grp-ref"><option value="">Whole inner width (W − 2 × ply)</option>${rs.map(r => `<option value="${r.row}"${r.row === def ? ' selected' : ''}>${esc(r.part)} — ${r.now.h} × ${r.now.w}</option>`).join('')}</select></label>
      <div class="hint" style="margin-top:6px">Sizes use standard workshop gaps (packing 2 boards each side, channel 13.5 each side). Change qty / ht in the new input boxes above; type any size in MY SIZE later if your workshop differs.</div>
      <div class="row" style="gap:6px;justify-content:flex-end;margin-top:8px"><button class="btn s" onclick="ASMCSAWB._grouping(false)">Cancel</button><button class="btn s p" onclick="ASMCSAWB._addGroup('${t}')">Add ${GRP[t].toLowerCase()}</button></div></div>`;
  }
  function addForm() {
    const rs = rowsOf().filter(r => !r.added && r.group == null), f = W.pf = W.pf || { L: {}, W: {}, Q: { mode: 'fix', n: 1 } };
    const inps = (W.c.inputs || []).concat((W.data.newInputs || []).filter(x => !(W.c.inputs || []).some(i => i.key === x.key)).map(x => ({ key: x.key, label: x.label, mine: true })));
    const mic = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    const ta = (id, path, val, ph, off) => `<textarea id="${id}" rows="2" ${off ? 'disabled' : ''} placeholder="${ph}" onchange="ASMCSAWB._pfx('${path}',this.value)">${esc(val || '')}</textarea>`;
    const col = (k, title, ph) => {
      const c = f[k] || {}, nm = f.name ? f.name + (k === 'L' ? ' length' : ' height') : (k === 'L' ? 'Length' : 'Height');
      return `<div class="pc"><b>${title}</b>
        <label class="ck"><input type="checkbox" ${c.box ? 'checked' : ''} onchange="ASMCSAWB._pfx('${k}.box',this.checked,1)"> New input box <span class="hint">(type it for each job)</span></label>
        ${c.box ? `<div class="row" style="gap:6px;margin:6px 0 0 22px"><input style="flex:1;min-width:0" value="${esc(c.label || nm)}" placeholder="Box name" onchange="ASMCSAWB._pfx('${k}.label',this.value)"><input class="mini" type="number" value="${c.def != null ? c.def : ''}" placeholder="mm" onchange="ASMCSAWB._pfx('${k}.def',this.value)"> mm</div>` : ''}
        <div class="or">or</div><div class="${c.box ? 'off' : ''}">Description for calculation</div>${ta('pf-' + k, k + '.text', c.text, ph, c.box)}
        ${c.box ? '' : `<div class="row" style="gap:6px;margin-top:6px">${k === 'L' ? 'Length' : 'Ht / W'} at this size <input class="mini" type="number" value="${c.exp != null ? c.exp : ''}" placeholder="mm" onchange="ASMCSAWB._pfx('${k}.exp',this.value===''?null:+this.value)"> mm <span class="hint">(optional · ${esc(sizeNow())})</span></div>`}</div>`;
    };
    const q = f.Q || { mode: 'fix', n: 1 }, qm = m => `onclick="ASMCSAWB._pfx('Q.mode','${m}',1)" class="${q.mode === m ? 'on' : ''}"`;
    const myBoxes = (W.data.newInputs || []).length ? `<div class="hint" style="margin-top:8px">Your input boxes: ${(W.data.newInputs || []).map(x => `<span class="uin">${esc(x.label)} = ${x.def} <a href="#" title="Remove" onclick="ASMCSAWB._delInput('${x.key}');return false">✕</a></span>`).join(' ')}</div>` : '';
    const simple = aiOn() ? '' : `<details style="margin-top:8px" ${f.simple ? 'open' : ''} ontoggle="ASMCSAWB._pf('simple',this.open)"><summary class="hint" style="cursor:pointer">Simple rule</summary>${simpleRule(rs, inps)}
      <button class="btn s" style="margin-top:6px" onclick="ASMCSAWB._addSimple()">Add with simple rule</button></details>`;
    return `<div class="add"><div class="row" style="justify-content:space-between"><b style="font-size:13.5px">Add new part</b>${aiOn() ? '<span class="langbox">Language ' + langSel() + '</span>' : ''}</div>
      <div class="g" style="margin-top:8px">
        <span>Name *</span><input value="${esc(f.name || '')}" placeholder="Loft shelf" onchange="ASMCSAWB._pfx('name',this.value,1)">
        <span>Description</span><div class="row" style="gap:6px"><textarea id="pf-desc" rows="2" style="flex:1" placeholder="What it is, where it sits, what it touches" onchange="ASMCSAWB._pfx('desc',this.value)">${esc(f.desc || '')}</textarea>
          ${mic ? `<button class="btn s" title="Speak" onclick="ASMCSAWB._mic('pf-desc','__pf')">🎤</button>` : ''}</div>
      </div>
      <div class="pcols">${col('L', 'Length', 'full inside width minus 2')}${col('W', 'Height / width', 'same as shelf depth')}</div>
      <div class="pq"><b>Qty</b> <span class="seg"><button ${qm('fix')}>Fixed</button><button ${qm('box')}>New input box</button><button ${qm('desc')}>Describe</button></span>
        ${q.mode === 'fix' ? `<input class="mini" type="number" min="1" value="${q.n || 1}" onchange="ASMCSAWB._pfx('Q.n',this.value)"> <span class="hint">pieces per item</span>`
          : q.mode === 'box' ? `<input style="width:170px" value="${esc(q.label || (f.name ? f.name + ' qty' : ''))}" placeholder="Box name" onchange="ASMCSAWB._pfx('Q.label',this.value)"> default <input class="mini" type="number" value="${q.def != null ? q.def : 1}" onchange="ASMCSAWB._pfx('Q.def',this.value)">`
          : `<input style="flex:1;min-width:200px" value="${esc(q.text || '')}" placeholder="one per drawer · 2 per door · only if width > 1200" onchange="ASMCSAWB._pfx('Q.text',this.value)">`}</div>
      <div class="row" style="justify-content:space-between;margin-top:10px;gap:8px"><span class="hint">The formulas and the board are worked out for you</span>
        <span class="row" style="gap:6px"><button class="btn s" onclick="ASMCSAWB._adding(false)">Cancel</button>${aiOn() || (f.L.box && f.W.box && q.mode !== 'desc') ? `<button class="btn s p" onclick="ASMCSAWB._partAI()">${f.L.box && f.W.box && q.mode !== 'desc' ? 'Add part' : 'Make part →'}</button>` : ''}</span></div>
      ${myBoxes}${simple}</div>`;
  }
  const boxes = () => (W.data.newInputs || []).map(x => '= input box "' + x.label + '"');
  function simpleRule(rs, inps) {
    const rb = f => `<select id="am-${f}" onchange="ASMCSAWB._addMode('${f}',this.value)"><option value="same">Same as a part ±</option><option value="dim">From an input</option><option value="fix">Fixed size</option></select>
      <span class="r-${f}" data-m="same"><select id="as-row-${f}">${rs.map(r => `<option value="${r.row}">${esc(r.part)}${r.sub ? ' (' + esc(r.sub) + ')' : ''}</option>`).join('')}</select>
        <select id="as-f-${f}"><option value="h">L</option><option value="w">W</option></select> <select id="as-s-${f}"><option>-</option><option>+</option></select> <input class="mini" id="as-n-${f}" type="number" value="0"></span>
      <span class="r-${f}" data-m="dim" style="display:none"><select id="ad-k-${f}">${inps.map(i => `<option value="${i.key}">${esc(i.label)}</option>`).join('')}</select>
        <select id="ad-s-${f}"><option>-</option><option>+</option></select> <input class="mini" id="ad-n-${f}" type="number" value="36"> ÷ <select id="ad-v-${f}"><option>1</option><option>2</option><option>3</option><option>4</option></select></span>
      <span class="r-${f}" data-m="fix" style="display:none"><input class="mini" id="af-n-${f}" type="number" value="100"> mm</span>`;
    return `<div class="g" style="margin-top:6px"><span>L rule</span><div>${rb('l')}</div><span>W rule</span><div>${rb('w')}</div></div>`;
  }
  function ruleOf(f) {
    const v = id => (document.getElementById(id) || {}).value, m = v('am-' + f);
    if (m === 'same') return { mode: 'same', row: +v('as-row-' + f), field: v('as-f-' + f), sign: v('as-s-' + f), n: +v('as-n-' + f) || 0 };
    if (m === 'dim') return { mode: 'dim', key: v('ad-k-' + f), sign: v('ad-s-' + f), n: +v('ad-n-' + f) || 0, div: +v('ad-v-' + f) || 1 };
    return { mode: 'fix', n: +v('af-n-' + f) || 0 };
  }

  /* ── step 2: rules ── */
  function step1() {
    const op = W.data.opts || {}, OL = { top: 'Top', bottom: 'Bottom', back: 'Back', gSide: 'Back groove (sides)', gTB: 'Back groove (top/bottom)', backIn: 'Back panel moved inside by (mm)', backThk: 'Back thickness (mm)', backFloor: 'Back behind skirting', backDrw: 'Back behind bottom drawers', joint: 'Split joint extra minus (mm)' };
    const optR = Object.keys(op).filter(k => op[k] != null && !(k === 'top' && op[k] === 'inner') && !(k === 'bottom' && op[k] === 'inner') && !(k === 'back' && op[k] === 'std') && !((k === 'gSide' || k === 'gTB') && op.back !== 'groove'))
      .map(k => `<div class="rule"><div><span class="k">${OL[k] || k}: ${op[k] === true ? 'yes' : esc(op[k])}</span><div class="s">Chosen by you in options</div></div><span class="pill set">Option</span></div>`).join('');
    const pv = (W.pre && W.pre.vals) || {};
    const panelR = (W.c.panel || []).filter(p => pv[p.key] != null && !W.rules.some(r => r.key === p.key))
      .map(p => `<div class="rule"><div><span class="k">${esc(p.label)}: ${p.std} → ${pv[p.key]}</span><div class="s">Chosen by you in options</div></div><span class="pill set">Option</span></div>`).join('');
    const rr = W.rules.map((r, i) => r.type === 'set'
      ? `<div class="rule"><div><span class="k">${esc(r.label)}: ${r.from} → ${r.to}</span><div class="s">Explains your sizes: ${r.cells.map(x => esc(x.part) + ' ' + (FL(x.field))).join(', ')}</div>
          ${r.alsoChanges && r.alsoChanges.length ? `<div class="s" style="margin-top:3px">Also changes: ${r.alsoChanges.slice(0, 8).map(x => esc(x.part) + ' ' + (FL(x.field)) + ' ' + x.from + '→' + x.to).join(', ')}${r.alsoChanges.length > 8 ? ' …' : ''}
          — <a href="#" onclick="ASMCSAWB._force(${i});return false">not right? keep it as my size only</a></div>` : ''}</div><span class="pill set">Setting</span></div>`
      : `<div class="rule"><div><span class="k">${esc(r.part)} ${FL(r.field)}: ${r.from != null ? r.from + ' → ' : ''}${r.to}</span>
          <div class="s">${r.ai ? 'Rule from chat: ' + esc(r.ai) : r.qty ? `Saved as a <b>fixed ${r.to}</b> for now. If it should follow an input (doors, drawers…), describe it and ask the AI.` : `No setting explains this alone. Saved as <b>${r.off > 0 ? '+' : ''}${r.off} mm</b> for this cell — step 3 checks if it should grow with size.`}</div>
          ${!r.ai && aiOn() ? `<button class="btn s" style="margin-top:5px" onclick="ASMCSAWB._ask(${i})">Work out how it's made</button>` : ''}</div><span class="pill ${r.ai ? 'okp' : 'cell'}">${r.ai ? 'Rule ✓' : 'My size'}</span></div>`).join('');
    const added = (W.data.added || []).map(a => `<div class="rule"><div><span class="k">New part: ${esc(a.name)}</span></div><span class="pill ai">Added</span></div>`).join('') +
      (W.data.groups || []).map(g => `<div class="rule"><div><span class="k">New: ${esc(GRP[g.type] || g.type)}</span><div class="s">${g.refName ? 'Sits in ' + esc(g.refName) : 'Whole inner width'}</div></div><span class="pill ai">Added</span></div>`).join('');
    const swp = (W.data.swap || []).map(i => { const r = rowsOf().find(x => x.row === i); return `<div class="rule"><div><span class="k">L ↔ W swapped: ${esc(r ? r.part : '#' + i)}</span><div class="s">This part only — other sizes don't change</div></div><span class="pill cell">Swap</span></div>`; }).join('');
    const hid = (W.data.hidden || []).map(i => { const r = rowsOf().find(x => x.row === i); return `<div class="rule"><div><span class="k">Hidden: ${esc(r ? r.part : '#' + i)}</span></div><span class="pill cell">Hidden</span></div>`; }).join('');
    const all = optR + panelR + rr + swp + added + hid;
    return `<div class="card"><h3 style="margin:0 0 4px;font-size:15px">What changed, and why</h3>${all || '<p class="hint">Nothing changed — this item already matches your workshop.</p>'}
      <div class="row" style="justify-content:space-between;margin-top:10px"><button class="btn" onclick="ASMCSAWB._step(0)">← Back</button>
      <button class="btn p" onclick="ASMCSAWB._toCheck()">Check at other sizes →</button></div></div>`;
  }

  /* ── chat ── */
  /* AI reply language: the user's default (kept in this browser), changeable from any AI box */
  const LANGS = [['English', 'en-IN'], ['Hinglish', 'hi-IN'], ['Hindi', 'hi-IN'], ['Marathi', 'mr-IN'], ['Gujarati', 'gu-IN'], ['Tamil', 'ta-IN'], ['Telugu', 'te-IN'], ['Kannada', 'kn-IN'], ['Malayalam', 'ml-IN'], ['Bengali', 'bn-IN'], ['Punjabi', 'pa-IN'], ['Odia', 'or-IN'], ['Assamese', 'as-IN'], ['Urdu', 'ur-IN'], ['Konkani', 'hi-IN'], ['Maithili', 'hi-IN'], ['Nepali', 'ne-NP'], ['Sindhi', 'hi-IN'], ['Kashmiri', 'ur-IN'], ['Dogri', 'hi-IN'], ['Manipuri', 'bn-IN'], ['Bodo', 'hi-IN'], ['Santali', 'hi-IN'], ['Sanskrit', 'hi-IN']];   // English, Hinglish and the 22 scheduled Indian languages (mic code)
  let aiLang = 'English';
  try { const v = localStorage.getItem('asm_ai_lang'); if (v && LANGS.some(l => l[0] === v)) aiLang = v; } catch (e) {}
  // type-to-search language box (datalist): a typed name that isn't on the list goes back to the current one
  const langSel = () => `<input class="lang" list="acwb-langs" value="${aiLang}" title="Language for questions and answers (your default) — type to search" onfocus="this.select()" onchange="ASMCSAWB._lang(this.value)" autocomplete="off"><datalist id="acwb-langs">${LANGS.map(l => `<option value="${l[0]}">`).join('')}</datalist>`;
  function chatView() {
    const c = W.chat;
    return `<div class="chat"><header>Ask & build rule <span>${langSel()} <button class="x" style="width:28px;height:28px;font-size:18px" onclick="ASMCSAWB._chatX()">×</button></span></header>
      <div class="msgs">${c.msgs.map(m => m.me ? `<div class="m me">${esc(m.me)}</div>` : `<div class="m ai">${m.ai}</div>`).join('')}
      ${c.busy ? '<div class="m ai hint">Thinking…</div>' : ''}
      ${!c.busy && c.options && c.options.length && !c.rule ? `<div class="ans">${c.options.map((o, j) => `<button onclick="ASMCSAWB._reply(${j})">${esc(o)}</button>`).join('')}</div>` : ''}
      ${c.rule ? `<div class="row" style="margin-top:6px"><button class="btn s p" onclick="ASMCSAWB.${c.kind === 'part' ? '_usePart' : '_useRule'}()">${c.kind === 'part' ? 'Add this part' : 'Use this rule'}</button><button class="btn s" onclick="ASMCSAWB._reply(-2)">No, ask again</button></div>` : ''}</div>
      ${c.rule ? '' : `<footer><input id="acwb-ct" placeholder="Other — type your answer…" onkeydown="if(event.key==='Enter')ASMCSAWB._reply(-1)"><button class="btn s" onclick="ASMCSAWB._reply(-1)">Send</button></footer>`}</div>`;
  }
  function ask() {
    const c = W.chat; c.busy = true; draw();
    const req = c.kind === 'part'
      ? api('/csa/wb/part', { lang: aiLang, catalogue: W.key, itemId: W.itemId, data: W.data, inputs: W.base, part: c.part, history: c.hist })
      : api('/csa/wb/ask', { lang: aiLang, catalogue: W.key, itemId: W.itemId, data: W.data, inputs: W.base, cell: c.cell, typed: c.typed, history: c.hist });
    req.then(o => {
      if (!W || W.chat !== c) return;
      c.busy = false;
      if (o.s !== 200) { c.msgs.push({ ai: esc(o.j.message || o.j.error || 'Could not work it out — try again.') }); draw(); return; }
      if (o.j.rule && c.kind === 'part') {
        c.rule = o.j;
        const rsB = rowsOf().filter(x => !x.added && !x.sub);
        c.msgs.push({ ai: (o.j.newInput ? `New input box: <b>${esc(o.j.newInput.label)}</b> (default ${o.j.newInput.def}) — it will show in the builder's input area.<br>` : '') +
          `<b>${esc(c.part.name)}</b><br>Length = <b>${esc(plain(o.j.rule.l))}</b><br>Height = <b>${esc(plain(o.j.rule.w))}</b>` +
          (o.j.rule.q ? `<br>Qty = <b>${esc(plain(o.j.rule.q))}</b>` : '') +
          `<div style="margin-top:6px">Board like <select id="pf-board">${rsB.map(x => `<option value="${x.row}" ${o.j.board === x.row ? 'selected' : ''}>${esc(x.part)}</option>`).join('')}</select></div>` +
          (o.j.explain ? `<br><span class="hint">${esc(o.j.explain)}</span>` : '') +
          `<table style="margin-top:6px"><tr><th>Size</th><th>L</th><th>H</th>${o.j.rule.q ? '<th>Qty</th>' : ''}</tr>${(o.j.preview || []).map(p => `<tr><td>${esc(p.label)}</td><td>${p.L}</td><td>${p.W}</td>${o.j.rule.q ? `<td>${p.Q}</td>` : ''}</tr>`).join('')}</table>` +
          ((o.j.warnings || []).length ? `<div class="bad" style="margin-top:4px">⚠ ${o.j.warnings.map(esc).join('<br>⚠ ')}</div>` : '') });
      } else if (o.j.rule) {
        c.rule = o.j;
        const ex = String(o.j.expr).trim(), neg = /^-\s*\d+(\.\d+)?$/.test(ex);
        c.msgs.push({ ai: (o.j.newInput ? `New input box: <b>${esc(o.j.newInput.label)}</b> (default ${o.j.newInput.def}) — it will show in the builder's input area.<br>` : '') + `Proposed rule: <b>${o.j.kind === 'formula' ? 'size = ' + esc(ex) : 'sheet formula ' + (neg ? '− ' + esc(ex.replace(/^-\s*/, '')) : '+ ' + esc(ex))}</b><br>At your size it gives <b>${o.j.value}</b> <span class="ok">✓ matches</span>` + (o.j.explain ? `<br><span class="hint">${esc(o.j.explain)}</span>` : '') + '<br><span class="hint">Step 3 checks it at 2 more sizes.</span>' });
      } else { c.q = o.j.question; c.options = o.j.options || []; c.msgs.push({ ai: esc(o.j.question) }); }
      draw();
    }).catch(() => { c.busy = false; c.msgs.push({ ai: 'Network problem — try again.' }); draw(); });
  }

  /* ── step 3: check at 2 other sizes ── */
  function checkInputs() {
    const dm = W.c.dims, a = Object.assign({}, W.base), b = Object.assign({}, W.base);
    if (dm.W) a[dm.W] = (+W.base[dm.W] || 0) + 200;
    if (dm.H) b[dm.H] = (+W.base[dm.H] || 0) + 300; else if (dm.D) b[dm.D] = (+W.base[dm.D] || 0) + 60;
    return [a, b];
  }
  function step2() {
    if (!W.checkSets) return '<div class="card hint">Working out the sizes…</div>';
    const dm = W.c.dims;
    return W.checkSets.map((set, n) => {
      const lab = [dm.W, dm.H, dm.D].filter(Boolean).map(k => `${k.toUpperCase()} ${set.inputs[k]}`).join(' · ');
      return `<div class="card"><div class="row" style="justify-content:space-between"><b>Size ${n + 2}: ${esc(lab)}</b><span class="hint">Worked out with your rules — tick, or type the right size</span></div>
        <table>${head('ORIGINAL SIZE', 'WITH YOUR RULES', false)}${body(set.rows, false, n)}</table></div>`;
    }).join('') + `<div class="card">${refitNote()}<div class="row" style="justify-content:space-between;margin-top:8px"><button class="btn" onclick="ASMCSAWB._step(1)">← Back</button>
      <button class="btn p" onclick="ASMCSAWB._checked()">${hasCorr() ? 'Refit and check again' : 'All correct →'}</button></div></div>`;
  }
  const hasCorr = () => W.checks.some(c => Object.keys(c).length);
  function refitNote() {
    if (!hasCorr()) return '<span class="ok">✓ If every size is right, continue.</span>';
    return W.checks.map((c, n) => Object.keys(c).map(k => {
      const r = W.checkSets[n].rows.find(x => x.row === +k.split('_')[0]); const f = k.split('_')[1];
      return `<div class="rule"><div><span class="k">${esc(r ? r.part : k)} ${FL(f)}: ${r ? r.now[f] : ''} → ${c[k]}</span><div class="s">This size will be refit to change with ${n === 0 ? 'width' : 'height'}.</div></div><span class="pill cell">Refit</span></div>`;
    }).join('')).join('');
  }
  function refit() {
    const dm = W.c.dims;
    W.data.cells = W.data.cells || {};
    W.checks.forEach((c, n) => Object.keys(c).forEach(k => {
      const set = W.checkSets[n], r = set.rows.find(x => x.row === +k.split('_')[0]), f = k.split('_')[1];
      if (!r) return;
      const key = n === 0 ? dm.W : (dm.H || dm.D); if (!key) return;
      const dd = (+set.inputs[key]) - (+W.base[key]); if (!dd) return;
      const slope = r1((+c[k] - r.now[f]) / dd * 1000) / 1000;
      const term = `(${slope})*(${key}-${+W.base[key]})`, prev = W.data.cells[k];
      if (prev && prev.f) W.data.cells[k] = { f: `(${prev.f})+${term}` };
      else if (prev && prev.d) W.data.cells[k] = { d: `(${prev.d})+${term}` };
      else W.data.cells[k] = { d: `${typeof prev === 'number' ? prev : 0}+${term}` };
      W.data.names = W.data.names || {}; W.data.names[r.row] = r.part;
    }));
    W.checks = [{}, {}];
  }
  function loadChecks() {
    W.checkSets = null; draw();
    api('/csa/wb/calc', { catalogue: W.key, itemId: W.itemId, data: W.data, inputsList: checkInputs() }).then(o => {
      if (!W) return;
      if (o.s !== 200) { toast(o.j.error || 'Could not work out the sizes', 'error'); return; }
      W.data = o.j.data; W.checkSets = o.j.sets; draw();
    });
  }

  /* ── step 4: where to apply ── */
  function step3() {
    const v = W.data.vals || {}, op = W.data.opts || {};
    const lab = k => (W.c.std[k] && W.c.std[k].label) || k;
    const shared = Object.keys(v).filter(k => SHARED_VALS.includes(k)).map(k => `${esc(lab(k))}: ${v[k]}`)
      .concat(['top', 'bottom'].filter(k => op[k] === 'outer').map(k => (k === 'top' ? 'Top' : 'Bottom') + ': outer'))
      .concat(op.back === 'groove' ? [`Back groove ${op.gSide != null ? op.gSide : 10}-${op.gTB != null ? op.gTB : 10}`] : [])
      .concat(op.backIn ? ['Back panel moved inside by ' + op.backIn + ' mm'] : []).concat(op.backThk != null ? ['Back thickness ' + op.backThk + ' mm'] : [])
      .concat(op.backFloor ? ['Back behind skirting'] : []).concat(op.backDrw ? ['Back behind bottom drawers'] : []).concat(op.joint ? ['Split joint −' + op.joint + ' mm'] : []);
    const own = Object.keys(v).filter(k => !SHARED_VALS.includes(k)).map(k => `${esc(lab(k))}: ${v[k]}`)
      .concat(op.back && op.back !== 'std' ? ['Back: ' + op.back] : [])
      .concat(Object.keys(W.data.cells || {}).length ? [Object.keys(W.data.cells).length + ' my size(s)'] : [])
      .concat((W.data.added || []).length ? [(W.data.added.length) + ' added part(s)'] : [])
      .concat((W.data.groups || []).map(g => GRP[g.type] + ' added'))
      .concat((W.data.hidden || []).length ? [(W.data.hidden.length) + ' hidden part(s)'] : [])
      .concat((W.data.swap || []).length ? [(W.data.swap.length) + ' part(s) with L ↔ W swapped'] : []);
    const others = items().filter(i => i.id !== W.itemId);
    return `<div class="card scope"><h3 style="margin:0 0 4px;font-size:15px">Save ${esc(W.c.item.name)}</h3><div class="hint">Everything below is saved for this item.</div>
      <div style="margin-top:10px"><b>My factory standards</b> <span class="hint">— copied when you apply to other items</span></div>
      ${shared.length ? shared.map(x => `<label><input type="checkbox" checked disabled><div>${x}</div></label>`).join('') : '<div class="hint">none</div>'}
      <div style="margin-top:10px"><b>This item only</b></div>
      ${own.length ? own.map(x => `<label><input type="checkbox" checked disabled><div>${x}</div></label>`).join('') : '<div class="hint">none</div>'}
      ${op.back && op.back !== 'std' ? `<label><input type="checkbox" ${W.copyBack ? 'checked' : ''} onchange="ASMCSAWB._copyBack(this.checked)"><div>Also copy the back type to other items</div></label>` : ''}
      ${shared.length && others.length ? `<div style="margin-top:12px"><b>Copy my factory standards to</b> <span class="hint">(${others.filter(sel).length} selected — untick any item that should keep its own sizes)</span>
        <span class="hint" style="margin-left:8px"><a href="#" onclick="ASMCSAWB._scopeAll(true);return false">all</a> · <a href="#" onclick="ASMCSAWB._scopeAll(false);return false">none</a></span></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:0 14px">${others.map(i => `<label><input type="checkbox" ${sel(i) ? 'checked' : ''} onchange="ASMCSAWB._scope('${esc(i.id)}',this.checked)"><div>${esc(i.name)} <span class="tag ${STATUS[i.status || ''][1]}">${STATUS[i.status || ''][0]}</span></div></label>`).join('')}</div>` : ''}
      ${W.pinAsk ? pinBox() : ''}
      <div class="row" style="justify-content:space-between;margin-top:12px"><button class="btn" onclick="ASMCSAWB._step(2)">← Back</button>
      <div class="row"><button class="btn" onclick="ASMCSAWB._save(false)">Save · calibrate more items</button>
      ${shared.length && others.length ? `<button class="btn p" onclick="ASMCSAWB._confirmApply()">Save & apply standards to selected</button>` : ''}</div></div></div>${W.applyAsk ? applyDialog(shared) : ''}`;
  }
  const sel = i => W.scope[i.id] != null ? W.scope[i.id] : i.status !== 'ok';
  /* confirm before copying habits to other items: what changes, where, and the PIN in the same box */
  function applyDialog(shared) {
    const to = items().filter(i => i.id !== W.itemId && sel(i)), err = W.applyAsk.err;
    return `<div style="position:fixed;inset:0;z-index:10200;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center">
      <div class="card" style="width:min(520px,92vw);max-height:85vh;overflow:auto;border-color:var(--warn);margin:0">
        <h3 style="margin:0 0 6px;font-size:15px">Apply to ${to.length} other item${to.length === 1 ? '' : 's'}?</h3>
        <div class="hint">These factory standards from <b>${esc(W.c.item.name)}</b>:</div>
        <ul style="margin:4px 0 8px 18px;padding:0">${shared.map(x => `<li>${x}</li>`).join('')}${W.copyBack && (W.data.opts || {}).back && W.data.opts.back !== 'std' ? `<li>Back type: ${esc(W.data.opts.back)}</li>` : ''}</ul>
        <div class="hint">will be copied to:</div>
        <ul style="margin:4px 0 8px 18px;padding:0">${to.map(i => `<li>${esc(i.name)}</li>`).join('') || '<li>— none selected —</li>'}</ul>
        <div class="hint">Each of them will be marked <span class="tag inh">check</span> — open them later and confirm their sizes.</div>
        <div class="row" style="margin-top:10px"><label class="inp">PIN <span class="hint">(your password for changing settings)</span><input type="password" id="acwb-apin" inputmode="numeric" maxlength="8" style="width:120px" placeholder="if asked" onkeydown="if(event.key==='Enter')ASMCSAWB._doApply()"></label></div>
        ${err ? `<div class="bad" style="margin-top:6px">${esc(err)}</div>` : ''}
        <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" onclick="ASMCSAWB._cancelApply()">Cancel</button>
          <button class="btn p" ${to.length ? '' : 'disabled'} onclick="ASMCSAWB._doApply()">${W.applyAsk.busy ? 'Saving…' : 'Yes, save & apply'}</button></div></div></div>`;
  }
  function pinBox() {
    return `<div class="card" style="margin-top:10px;border-color:var(--warn)"><b>Enter your PIN to save</b> <span class="hint">— your password for changing settings</span>
      <div class="row" style="margin-top:6px"><input type="password" id="acwb-pin" inputmode="numeric" maxlength="8" style="width:120px" onkeydown="if(event.key==='Enter')ASMCSAWB._pin()"><button class="btn p s" onclick="ASMCSAWB._pin()">Unlock</button></div></div>`;
  }
  function step4() {
    return `<div class="card"><h3 class="ok" style="margin:0;font-size:15px">✓ ${esc(W.c.item.name)} calibrated</h3>
      <p class="hint">${W.applied ? `Factory standards copied to ${W.applied} item(s). They are marked <span class="tag inh">check</span> — sizes like back and centre partition may differ in your standard, so open each one and confirm.` : 'Pick the next item on the left.'}</p></div>`;
  }
  function save(all) {
    // remember what the user typed, so a later change (re-upload, new setting) can be spotted
    const prev = (W.data.targets && W.data.targets.typed) || {};
    W.data.targets = { base: Object.assign({}, W.base), typed: Object.assign({}, prev, W.typed) };
    api('/csa/wb/save', { catalogue: W.key, itemId: W.itemId, data: W.data, status: 'ok', learn: Object.values(W.learn || {}) }).then(o => {
      if (!W) return;
      if (o.s === 401 && o.j.error === 'PIN_REQUIRED') {
        if (all) { W.applyAsk = { err: 'Enter your calibration PIN to save' }; draw(); const p = document.getElementById('acwb-apin'); if (p) p.focus(); return; }
        W.pinAsk = { all }; draw(); return;
      }
      if (o.s !== 200) { toast(o.j.message || o.j.error || 'Could not save', 'error'); return; }
      W.pinAsk = null; curItem().status = 'ok';
      const ids = all ? items().filter(i => i.id !== W.itemId && sel(i)).map(i => i.id) : [];
      const fin = n => { W.applied = n; W.step = 4; draw(); try { M().recalcAll && M().recalcAll(); } catch (e) {} toast('Saved', 'success'); };
      if (!ids.length) return fin(0);
      api('/csa/wb/apply', { catalogue: W.key, fromItemId: W.itemId, itemIds: ids, back: W.copyBack }).then(a => {
        if (a.s !== 200) { toast(a.j.error || 'Saved, but could not copy to other items', 'error'); return fin(0); }
        ids.forEach(id => { const i = items().find(x => x.id === id); if (i) i.status = 'inh'; });
        fin(a.j.updated || ids.length);
      });
    }).catch(() => toast('Network problem — try again', 'error'));
  }

  /* ── inherited item: quick check ── */
  function checkView() {
    const rows = rowsOf(), v = W.data.vals || {}, op = W.data.opts || {};
    const what = Object.keys(v).map(k => `${esc((W.c.std[k] && W.c.std[k].label) || k)} ${v[k]}`).concat(Object.keys(op).map(k => `${k} ${op[k]}`)).join(', ');
    return driftBox() + `<div class="card"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0 0 4px;font-size:15px">${esc(W.c.item.name)} <span class="tag inh">check</span></h3>
      <span class="row" style="gap:6px"><button class="btn p" onclick="ASMCSAWB._edit()">✎ Edit item</button><button class="btn" onclick="ASMCSAWB._looks()">Looks right ✓</button></span></div>
      <div class="hint">${curItem().status === 'auto' ? 'Not set up yet — your factory standards were applied automatically' : 'Copied — please check'}: ${what || '—'}. Light blue = sizes these changed. Back type, partitions and my sizes were not copied unless you chose to.</div>
      <table style="margin-top:8px">${head('ORIGINAL SIZE', 'NOW (COPIED)', false)}${rows.map(r => `<tr><td>${esc(r.part)}</td><td>${r.now.q === '' ? '—' : esc(r.now.q)}</td><td class="n f">${r.std ? r.std.h : ''}</td><td class="n">${r.std ? r.std.w : ''}</td><td class="sp"></td>` +
        ['h', 'w'].map(f => `<td class="y${f === 'h' ? ' f' : ''}"><input value="${r.now[f]}" class="${r.std && r.now[f] !== r.std[f] ? 'blue' : ''}" readonly></td>`).join('') + '</tr>').join('')}</table>
      ${W.pinAsk ? pinBox() : ''}
      <div class="row" style="justify-content:space-between;margin-top:10px">${resetBtn()}<span class="row"><button class="btn" onclick="ASMCSAWB._edit()">Edit this item</button><button class="btn p" onclick="ASMCSAWB._looks()">Looks right ✓</button></span></div></div>`;
  }
  function looks() {
    api('/csa/wb/save', Object.assign({ catalogue: W.key, itemId: W.itemId, status: 'ok' }, curItem().status === 'auto' ? { data: W.data } : {})).then(o => {
      if (o.s === 401 && o.j.error === 'PIN_REQUIRED') { W.pinAsk = { looks: true }; draw(); return; }
      if (o.s !== 200) { toast(o.j.error || 'Could not save', 'error'); return; }
      W.pinAsk = null; curItem().status = 'ok'; W.mode = 'wb'; toast('Marked as calibrated', 'success');
      const next = items().find(i => i.status === 'inh' || i.status === 'auto'); if (next) openItem(next.id); else draw();
    });
  }

  /* ── fit ── */
  function fit(force) {
    if (!force) W.pre = JSON.parse(JSON.stringify(W.data));           // what the user set in step 1 (re-fits start from here)
    api('/csa/wb/fit', { catalogue: W.key, itemId: W.itemId, data: W.pre, inputs: W.base, typed: W.typed, forceCell: force || [] }).then(o => {
      if (!W) return;
      if (o.s !== 200) { toast(o.j.error || 'Could not work out the rules', 'error'); return; }
      W.data = Object.assign(o.j.data, { notes: W.data.notes || {} }); W.rules = o.j.rules || []; W.step = 1; W.chat = null; W.force = force || [];
      calc();
    });
  }

  window.ASMCSAWB = {
    open,
    _close: () => close(),
    _back: () => { if (W && W.step > 0 && W.step < 4 && !confirm('Leave without saving this item?')) return; close(true); if (window.ASMCalibrate) ASMCalibrate.open('cats'); },
    _cat: c => { W.cat = c; const f = items()[0]; if (f) openItem(f.id); else draw(); },
    _item: id => openItem(id),
    _fold: () => { W.sideOff = !W.sideOff; draw(); },
    /* type to search items in every category; empty box lists the categories */
    _q: q => {
      const dd = document.getElementById('acwb-dd'); if (!dd) return;
      if (q == null) { dd.style.display = 'none'; return; }
      const t = q.trim().toLowerCase(), cap = c => c.replace(/^\w/, x => x.toUpperCase());
      let h = '';
      if (!t) h = '<div class="g">Categories</div>' + Object.keys(W.cats).map(c => `<div class="o" onmousedown="ASMCSAWB._cat('${esc(c)}')"><span>${esc(cap(c))}</span><span class="tag">${W.cats[c].length}</span></div>`).join('');
      else Object.keys(W.cats).forEach(c => {
        const m = W.cats[c].filter(i => String(i.name).toLowerCase().includes(t));
        if (m.length) h += `<div class="g">${esc(cap(c))}</div>` + m.map(i => `<div class="o" onmousedown="ASMCSAWB._pick('${esc(c)}','${esc(i.id)}')"><span>${esc(i.name)}</span><span class="tag ${STATUS[i.status || ''][1]}">${STATUS[i.status || ''][0]}</span></div>`).join('');
      });
      dd.innerHTML = h || '<div class="g">No item found</div>'; dd.style.display = 'block';
    },
    _qk: e => {
      const dd = document.getElementById('acwb-dd'); if (!dd) return;
      const os = [...dd.querySelectorAll('.o')]; if (!os.length) return;
      let k = os.findIndex(o => o.classList.contains('k'));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (k >= 0) os[k].classList.remove('k'); k = e.key === 'ArrowDown' ? (k + 1) % os.length : (k <= 0 ? os.length - 1 : k - 1); os[k].classList.add('k'); os[k].scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter') { e.preventDefault(); os[k >= 0 ? k : 0].dispatchEvent(new MouseEvent('mousedown')); }
      else if (e.key === 'Escape') dd.style.display = 'none';
    },
    _pick: (c, id) => { W.cat = c; openItem(id); },
    _in: (k, v) => { W.base[k] = +v; later(); },
    _opt: (k, v) => { W.data.opts = Object.assign({}, W.data.opts, { [k]: v }); calc(); },
    _groove: v => { W.data.opts = Object.assign({}, W.data.opts, { gSide: v, gTB: v }); calc(); },
    _pack: (k, v) => {
      W.data.vals = Object.assign({}, W.data.vals);
      if (v === '' || v == null) delete W.data.vals[k]; else W.data.vals[k] = Math.max(0, +v);
      delete W.data.vals.sidePack;               // boards × thickness replaces a plain mm value
      calc();
    },
    _val: (k, v) => { W.data.vals = Object.assign({}, W.data.vals); if (v === '' || v == null) delete W.data.vals[k]; else W.data.vals[k] = +v; calc(); },
    _type: (k, v, now) => {
      if (v === '' || +v === now) delete W.typed[k]; else W.typed[k] = +v;
      if (W.inl) Object.keys(W.inl).forEach(x => { if (W.inl[x].state !== 'ai') delete W.inl[x]; });
      draw();
      const nt = document.getElementById('nt-' + k);            // put the cursor in its note box
      if (nt) { nt.focus({ preventScroll: true }); const r = nt.getBoundingClientRect(), m = document.querySelector('#acwb main');
        if (m && (r.bottom > window.innerHeight - 20 || r.top < 0)) nt.scrollIntoView({ block: 'center' }); }
    },
    _lang: v => {
      const m = LANGS.find(l => l[0].toLowerCase() === String(v || '').trim().toLowerCase());
      if (!m) { toast('Pick a language from the list', 'error'); draw(); return; }
      v = m[0]; aiLang = v; try { localStorage.setItem('asm_ai_lang', v); } catch (e) {} draw(); toast('Replies will be in ' + v, 'success'); },
    _undo: k => {                              // a size typed by mistake: back to what it was, its note / AI rule go too
      delete W.typed[k]; if (W.inl) delete W.inl[k]; if (W.learn) delete W.learn[k];
      if (W.data.notes) delete W.data.notes[k];
      if (W.data.cells && W.data.cells[k] != null && W.step === 0) { delete W.data.cells[k]; calc(); } else draw();
      toast('Undone', 'success');
    },
    _chip: (k, c) => { W.data.notes[k] = Object.assign({}, W.data.notes[k], { chip: W.data.notes[k] && W.data.notes[k].chip === c ? '' : c }); draw(); },
    _note: (k, t) => { W.data.notes[k] = Object.assign({}, W.data.notes[k], { text: t }); },
    _inlClear: k => { if (W.inl) delete W.inl[k]; draw(); },
    _rowCheck: k => {
      if (W.typed[k] == null) return;
      W.inl = W.inl || {}; const st = W.inl[k] = { state: 'busy' }; draw();
      // 1) free solver over EVERY size typed so far — one setting often explains several rows
      api('/csa/wb/fit', { catalogue: W.key, itemId: W.itemId, data: W.data, inputs: W.base, typed: W.typed }).then(o => {
        if (!W || W.inl[k] !== st) return;
        if (o.s !== 200) { W.inl[k] = { state: 'err', text: o.j.error || 'Could not check' }; return draw(); }
        const rules = o.j.rules || [];
        const set = rules.find(x => x.type === 'set' && (x.cells || []).some(c => c.cell === k));
        if (set) {                                   // mark every row this setting explains
          (set.cells || []).forEach(c => { W.inl[c.cell] = { state: 'set', label: set.label, from: set.from, to: set.to, also: set.alsoChanges }; });
          return draw();
        }
        const cr = rules.find(x => x.type === 'cell' && x.cell === k);
        if (cr && cr.ai) { W.inl[k] = { state: 'ai', text: cr.ai, value: cr.to }; return draw(); }
        const n = W.data.notes[k] || {};
        if ((n.text || n.chip) && aiOn()) {          // 2) the AI reads the note (settings found above are already applied)
          W.inl[k] = st; return rowAsk(k, [], o.j.data);
        }
        W.inl[k] = { state: 'cell', text: cr ? (cr.qty ? 'fixed ' + cr.to : (cr.off > 0 ? '+' : '') + cr.off + ' mm') : 'a fixed change' };
        draw();
      }).catch(() => { if (W) { W.inl[k] = { state: 'err', text: 'Network problem — try again' }; draw(); } });
    },
    _rowAns: (k, j) => {
      const st = W.inl[k]; if (!st || st.state !== 'q') return;
      let a = j === -1 ? ((document.getElementById('ia-' + k) || {}).value || '').trim() : st.options[j];
      if (!a) return;
      const hist = (st.hist || []).concat([{ q: st.q, a }]);
      const ns = W.inl[k] = { state: 'busy' }; draw();
      W.inl[k] = ns; rowAsk(k, hist, st.fitData);
    },
    _mic: (id, k) => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
      const r = new SR(); r.lang = (LANGS.find(l => l[0] === aiLang) || [0, navigator.language || 'en-IN'])[1]; r.interimResults = false;
      r.onresult = e => { const t = e.results[0][0].transcript, el = document.getElementById(id); if (el) el.value = (el.value ? el.value + ' ' : '') + t;
        if (k === '__pf') ASMCSAWB._pf('desc', el ? el.value : t); else ASMCSAWB._note(k, el ? el.value : t); };
      r.onerror = () => toast('Could not hear — check the microphone permission', 'error');
      try { r.start(); toast('Listening…', 'info'); } catch (e) {}
    },
    _swap: row => {
      const s = new Set(W.data.swap || []), on = !s.has(row); on ? s.add(row) : s.delete(row); W.data.swap = Array.from(s);
      const r = rowsOf().find(x => x.row === row); if (r) W.data.names = Object.assign({}, W.data.names, { [row]: r.part });
      // the user's typed sizes / rules / notes stay with the same number, so they move to the other column
      ['typed', 'inl'].forEach(o => { const h = W[o][row + '_h'], w = W[o][row + '_w']; delete W[o][row + '_h']; delete W[o][row + '_w']; if (w != null) W[o][row + '_h'] = w; if (h != null) W[o][row + '_w'] = h; });
      ['cells', 'notes'].forEach(o => { const m = W.data[o] || {}, h = m[row + '_h'], w = m[row + '_w']; delete m[row + '_h']; delete m[row + '_w']; if (w != null) m[row + '_h'] = w; if (h != null) m[row + '_w'] = h; W.data[o] = m; });
      calc(); toast(on ? 'L and W swapped for ' + (r ? r.part : 'this part') : 'Swap removed', 'success');
    },
    _hide: (row, on) => { const h = new Set(W.data.hidden || []); on ? h.add(row) : h.delete(row); W.data.hidden = Array.from(h); calc(); },
    _adding: on => { W.adding = on; if (!on) W.pf = null; if (on) W.grouping = false; draw(); },
    _grouping: on => { W.grouping = on; if (on) { W.adding = false; W.pf = null; } draw(); },
    _gt: t => { W.gt = t; draw(); },
    _addGroup: t => {
      if (!GRP[t] || (W.data.groups || []).some(g => g.type === t)) return;
      const v = (document.getElementById('grp-ref') || {}).value, ref = v === '' || v == null ? null : +v;
      const r = ref != null ? rowsOf().find(x => x.row === ref) : null;
      const ins = { small: [['u_sdwr_qty', 'Small drawer qty', 2], ['u_sdwr_ht', 'Small drawer ht', 150]], big: [['u_bdwr_qty', 'Big drawer qty', 1], ['u_bdwr_ht', 'Big drawer ht', 200]],
        locker: [['u_lock_qty', 'Locker qty', 1], ['u_lock_ht', 'Locker ht', 400], ['u_lock_w', 'Locker w', r && +r.now.h > 0 ? Math.round(+r.now.h / 2) : 450]] }[t];
      ins.forEach(([key, label, def]) => { if (!(W.data.newInputs || []).some(x => x.key === key)) { W.data.newInputs = (W.data.newInputs || []).concat([{ key, label, def }]); W.base[key] = def; } });
      W.data.groups = (W.data.groups || []).concat([{ type: t, ref, refName: r ? r.part : '' }]);
      W.grouping = false; calc(); toast(GRP[t] + ' added — set qty and ht in the new boxes above', 'success');
    },
    _ungroup: gi => {
      const g = (W.data.groups || [])[gi]; if (!g) return;
      const keys = { small: ['u_sdwr_qty', 'u_sdwr_ht'], big: ['u_bdwr_qty', 'u_bdwr_ht'], locker: ['u_lock_qty', 'u_lock_ht', 'u_lock_w'] }[g.type] || [];
      W.data.groups = W.data.groups.filter((_, i) => i !== gi);
      W.data.newInputs = (W.data.newInputs || []).filter(x => !keys.includes(x.key)); keys.forEach(k => delete W.base[k]);
      calc(); toast(GRP[g.type] + ' removed', 'success');
    },
    _pf: (k, v) => { W.pf = W.pf || {}; W.pf[k] = v; },
    _pfx: (path, v, redraw) => {
      W.pf = W.pf || { L: {}, W: {}, Q: { mode: 'fix', n: 1 } };
      const [a, b] = path.split('.');
      if (b) { W.pf[a] = Object.assign({}, W.pf[a], { [b]: v }); } else W.pf[a] = v;
      if (redraw) draw();
    },
    _addInput: () => {
      const label = ((document.getElementById('ni-label') || {}).value || '').trim(), def = +((document.getElementById('ni-def') || {}).value || 0);
      if (!label) { toast('Name the input box, e.g. Locker ht', 'error'); return; }
      const key = 'u_' + label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30);
      if ((W.c.inputs || []).some(i => i.key === key)) { toast('This item already has an input with that name', 'error'); return; }
      W.data.newInputs = (W.data.newInputs || []).concat([{ key, label, def }]); W.base[key] = def;
      W.pf = Object.assign(W.pf || {}, { ni: false }); calc(); toast('Input box "' + label + '" added', 'success');
    },
    _delInput: key => {
      const used = (W.data.added || []).some(a => [a.l, a.w].some(x => x && (x.mode === 'expr' && new RegExp('\\b' + key + '\\b').test(x.expr) || x.mode === 'dim' && x.key === key)) || (a.qty && (a.qty.per === key || new RegExp('\\b' + key + '\\b').test(a.qty.expr || ''))));
      if (used) { toast('A part still uses this input — remove that part first', 'error'); return; }
      if (/^u_(sdwr|bdwr|lock)_/.test(key) && (W.data.groups || []).length) { toast('Drawers / locker use this box — remove them first', 'error'); return; }
      W.data.newInputs = (W.data.newInputs || []).filter(x => x.key !== key); delete W.base[key]; calc();
    },
    _partAI: () => {
      const f = W.pf || {}, name = String(f.name || '').trim(), q = f.Q || { mode: 'fix', n: 1 };
      if (!name) { toast('Give the part a name', 'error'); return; }
      // ticked boxes become this item's input boxes first (so the AI and the formulas can use them)
      const mk = (label, def) => {
        label = String(label || '').trim(); if (!label) return null;
        const key = slug(label), have = (W.c.inputs || []).concat(W.data.newInputs || []).find(i => i.key === key);
        if (!have) { W.data.newInputs = (W.data.newInputs || []).concat([{ key, label, def: +def || 0 }]); W.base[key] = +def || 0; }
        return key;
      };
      const kL = f.L && f.L.box ? mk(f.L.label || name + ' length', f.L.def) : null;
      const kW = f.W && f.W.box ? mk(f.W.label || name + ' height', f.W.def) : null;
      const kQ = q.mode === 'box' ? mk(q.label || name + ' qty', q.def != null ? q.def : 1) : null;
      if ((f.L && f.L.box && !kL) || (f.W && f.W.box && !kW) || (q.mode === 'box' && !kQ)) { toast('Name the input box', 'error'); return; }
      const qty = kQ ? { n: 1, per: kQ } : { n: +q.n || 1, per: '' };
      const rs = rowsOf().filter(r => !r.added && !r.sub);
      if (kL && kW && q.mode !== 'desc') {                    // nothing to work out: sizes are typed per job
        W.data.added = (W.data.added || []).concat([{ name, board: rs[0] ? rs[0].row : null, qty,
          l: { mode: 'dim', key: kL, sign: '-', n: 0, div: 1 }, w: { mode: 'dim', key: kW, sign: '-', n: 0, div: 1 }, guide: { desc: f.desc || '' } }]);
        W.adding = false; W.pf = null; calc(); toast('Part added', 'success'); return;
      }
      if (!aiOn()) { toast('Tick "New input box" for both sizes, or use the simple rule', 'error'); return; }
      const part = { name, desc: f.desc || '', lBox: kL, lText: kL ? '' : (f.L && f.L.text) || '', wBox: kW, wText: kW ? '' : (f.W && f.W.text) || '',
        qty: q.mode === 'desc' ? { text: q.text || '' } : qty,
        expL: kL ? null : (f.L && f.L.exp != null ? f.L.exp : null), expW: kW ? null : (f.W && f.W.exp != null ? f.W.exp : null) };
      W.chat = { kind: 'part', part, qty, hist: [], msgs: [{ ai: `Working out <b>${esc(name)}</b>…` }], options: [], busy: false };
      calc(); ask();
    },
    _usePart: () => {
      const c = W.chat, f = W.pf || {}, r = c.rule;
      if (r.newInput && !(W.data.newInputs || []).some(x => x.key === r.newInput.key)) {
        W.data.newInputs = (W.data.newInputs || []).concat([r.newInput]); W.base[r.newInput.key] = r.newInput.def;
      }
      const brd = document.getElementById('pf-board'), rs = rowsOf().filter(x => !x.added && !x.sub);
      const board = brd ? +brd.value : (r.board != null ? r.board : (rs[0] ? rs[0].row : null));
      const qty = r.rule.q ? { n: 1, per: '', expr: r.rule.q } : c.qty;
      W.data.added = (W.data.added || []).concat([{ name: c.part.name, board, qty,
        l: { mode: 'expr', expr: r.rule.l, text: c.part.lText || f.desc || '' }, w: { mode: 'expr', expr: r.rule.w, text: c.part.wText || f.desc || '' },
        guide: { desc: [f.desc, c.part.lText && 'L: ' + c.part.lText, c.part.wText && 'H: ' + c.part.wText, c.part.qty && c.part.qty.text && 'Qty: ' + c.part.qty.text].filter(Boolean).join(' · ') } }]);
      W.learn = W.learn || {};
      W.learn['part:' + c.part.name] = { kind: 'part', part: c.part.name, note: [f.desc, c.part.lText && 'Length: ' + c.part.lText, c.part.wText && 'Height: ' + c.part.wText, c.part.qty && c.part.qty.text && 'Qty: ' + c.part.qty.text].filter(Boolean).join(' · '),
        qa: c.hist || [], rule: 'Length = ' + plain(r.rule.l) + ' · Height = ' + plain(r.rule.w) + (r.rule.q ? ' · Qty = ' + plain(r.rule.q) : ''), expr: JSON.stringify(r.rule) };
      W.chat = null; W.adding = false; W.pf = null; calc(); toast('Part added', 'success');
    },
    _addSimple: () => {
      const f = W.pf || {}, name = String(f.name || '').trim(); if (!name) { toast('Give the part a name', 'error'); return; }
      const rs = rowsOf().filter(r => !r.added && !r.sub);
      W.data.added = (W.data.added || []).concat([{ name, board: f.board != null && f.board !== '' ? +f.board : (rs[0] ? rs[0].row : null), qty: { n: +f.qtyN || 1, per: f.qtyPer || '' }, l: ruleOf('l'), w: ruleOf('w'),
        guide: { where: f.where || '', len: f.len || '', dep: f.dep || '', desc: f.desc || '' } }]);
      W.adding = false; W.pf = null; calc();
    },
    _addMode: (f, m) => document.querySelectorAll('#acwb .r-' + f).forEach(e => { e.style.display = e.dataset.m === m ? '' : 'none'; }),
    _unadd: row => { const base = rowsOf().filter(r => !r.added && r.group == null).length; W.data.added = (W.data.added || []).filter((_, i) => base + i !== row); calc(); },
    _fit: () => fit(),
    _force: i => { const r = W.rules[i]; fit((W.force || []).concat(r.cells.map(x => x.cell))); },
    _step: n => { W.step = n; W.chat = null; W.keepScroll = false; draw(); },
    _toCheck: () => { W.step = 2; W.chat = null; W.checks = [{}, {}]; loadChecks(); },
    _chk: (n, k, v, now) => { if (v === '' || +v === now) delete W.checks[n][k]; else W.checks[n][k] = +v; draw(); },
    _checked: () => { if (hasCorr()) { refit(); loadChecks(); toast('Refit — check the sizes again', 'info'); } else { W.step = 3; draw(); } },
    _ask: i => {
      const r = W.rules[i];
      W.chat = { idx: i, cell: r.cell, typed: r.to, hist: [], msgs: [{ ai: `<b>${esc(r.part)} ${FL(r.field)}</b>: you typed ${r.to}, the sheet gives ${r.from}. Let me find the rule.` }], options: [], busy: false };
      ask();
    },
    _reply: j => {
      const c = W.chat; if (!c || c.busy) return;
      let a;
      if (j === -2) { c.rule = null; a = 'No, that is not how we make it.'; }
      else if (j === -1) { const el = document.getElementById('acwb-ct'); a = el ? el.value.trim() : ''; if (!a) return; }
      else a = c.options[j];
      c.msgs.push({ me: a }); c.hist.push({ q: c.q || '', a }); c.options = []; ask();
    },
    _useRule: () => {
      const c = W.chat, r = W.rules[c.idx];
      if (c.rule.newInput && !(W.data.newInputs || []).some(x => x.key === c.rule.newInput.key)) {   // the AI added an input box (e.g. "Shelf qty")
        W.data.newInputs = (W.data.newInputs || []).concat([c.rule.newInput]); W.base[c.rule.newInput.key] = c.rule.newInput.def;
      }
      W.data.cells = Object.assign({}, W.data.cells, { [c.cell]: c.rule.rule });
      W.data.names = Object.assign({}, W.data.names, { [+c.cell.split('_')[0]]: r.part });
      const ex = String(c.rule.expr).trim();
      learn(c.cell, c.hist, c.rule.label || (c.rule.kind === 'formula' ? plain(ex) : 'Original + ' + plain(ex)), ex);
      r.ai = c.rule.kind === 'formula' ? 'size = ' + ex : (/^-/.test(ex) ? 'sheet formula − ' + ex.replace(/^-\s*/, '') : 'sheet formula + ' + ex); W.chat = null; calc();
    },
    _chatX: () => { W.chat = null; draw(); },
    _copyBack: on => { W.copyBack = on; },
    _scope: (id, on) => { W.scope[id] = on; draw(); },
    _scopeAll: on => { items().forEach(i => { if (i.id !== W.itemId) W.scope[i.id] = on; }); draw(); },
    _confirmApply: () => { W.applyAsk = { err: '' }; draw(); const p = document.getElementById('acwb-apin'); if (p) p.focus(); },
    _cancelApply: () => { W.applyAsk = null; draw(); },
    _doApply: () => {
      const pin = ((document.getElementById('acwb-apin') || {}).value || '').trim();
      W.applyAsk = { busy: true, err: '' }; draw();
      const go = () => { W.applyAsk = null; save(true); };
      if (!pin) return go();                          // PIN unlocked earlier in this session: no need to type it again
      if (!/^\d{4,8}$/.test(pin)) { W.applyAsk = { err: 'Enter your 4–8 digit calibration PIN' }; return draw(); }
      ASMCSA._unlock(pin).then(ok => { if (!W) return; if (!ok) { W.applyAsk = { err: 'Wrong PIN — try again' }; return draw(); } go(); });
    },
    _save: all => save(all),
    _pin: () => {
      const v = (document.getElementById('acwb-pin') || {}).value || '';
      if (!/^\d{4,8}$/.test(v.trim())) { toast('Enter your 4–8 digit calibration PIN', 'error'); return; }
      toast('Checking PIN…', 'info');
      ASMCSA._unlock(v.trim()).then(ok => { if (!ok || !W) return; const p = W.pinAsk; W.pinAsk = null; toast('Saving…', 'info'); p && p.reset ? ASMCSAWB._reset(true) : p && p.looks ? looks() : save(p && p.all); });
    },
    _edit: () => { W.mode = 'wb'; W.step = 0; draw(); },
    _unrule: list => {                       // remove saved cell rules → the cell follows the options / settings again
      W.data.cells = Object.assign({}, W.data.cells);
      String(list).split(',').forEach(k => { delete W.data.cells[k]; if (W.data.targets && W.data.targets.typed) delete W.data.targets.typed[k]; });
      calc(); toast('Rule removed — save the item to keep this', 'info');
    },
    _reset: go => {
      if (!go) { W.resetArm = true; draw(); setTimeout(() => { if (W && W.resetArm) { W.resetArm = false; draw(); } }, 5000); return; }
      W.resetArm = false;
      api('/csa/wb/save', { catalogue: W.key, itemId: W.itemId, data: {}, status: 'reset' }).then(o => {
        if (!W) return;
        if (o.s === 401 && o.j.error === 'PIN_REQUIRED') { W.pinAsk = { reset: true }; draw(); return; }
        if (o.s !== 200) { toast(o.j.error || 'Could not reset', 'error'); return; }
        W.pinAsk = null; curItem().status = ''; toast('Reset to standard', 'success');
        openItem(W.itemId);
      });
    },
    _recheck: () => {
      const t = W.data.targets || {};
      W.mode = 'wb'; W.step = 0;
      W.base = Object.assign({}, W.base, t.base || {});
      W.typed = Object.assign({}, t.typed || {});
      calc().then(() => fit());
    },
    _looks: () => looks()
  };
})();
