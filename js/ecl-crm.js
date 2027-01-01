/* ecl-crm.js — Customers (CRM): one list shared by Real 3D and LayoutKaro (Jan 2027).
   Server: /asm/crm (easycutlist-api/asm-crm.js). Kept on this device too, so it opens without the internet
   and sends what is waiting when the internet is back.
   ECLCRM.open({box, api, uid, back, projects, amountOf, openProject, openQuote, lead})
     box          element to draw in (full screen)
     api(p, body) the page's own API call (adds sign-in), GET without body
     projects()   [{id, name}] Real 3D projects a customer can be linked to
     amountOf(id) quotation total of a Real 3D project, or null
     openProject(id) / openQuote(id)   jump to that project's rooms / quotation
     lead         {name, phone, r3} open this customer (made if new, found by r3 link first)
   Classic script, no build step. */
(function () {
  'use strict';
  var STAGES = [
    { id: 'new', n: 'New', c: '#5B5B66', kind: 'open' }, { id: 'contacted', n: 'Contacted', c: '#4B6178', kind: 'open' },
    { id: 'visit', n: 'Site visit', c: '#2F7F86', kind: 'open' }, { id: 'design', n: 'Design shared', c: '#7A5CC2', kind: 'open' },
    { id: 'quoted', n: 'Quoted', c: '#3B6EA8', kind: 'open' }, { id: 'hot', n: 'Hot', c: '#E2B04A', kind: 'open' },
    { id: 'postponed', n: 'Postponed', c: '#6B4BA8', kind: 'open' }, { id: 'won', n: 'Won', c: '#3F9A5F', kind: 'won' }, { id: 'lost', n: 'Lost', c: '#C2414F', kind: 'lost' }];
  var O = null, D = null, wait = new Set(), busy = false, view = { tab: 'all', q: '', sel: '' }, sayNet = '';

  var css = document.createElement('style');
  css.textContent = [
    '.ecrm{max-width:520px;margin:auto;display:grid;gap:10px;color:#fff;font-size:15px}',
    '.ecrm .hd{display:flex;align-items:center;justify-content:space-between;gap:8px}.ecrm h2{font-size:22px;margin:0}',
    '.ecrm button{font:inherit;color:#fff;background:#2c3036;border:0;border-radius:10px;padding:9px 12px;cursor:pointer}',
    '.ecrm button.on{background:#ecb22e;color:#17191c;font-weight:700}.ecrm button.red{color:#f0997b;background:none}',
    '.ecrm input,.ecrm select,.ecrm textarea{font:inherit;font-size:16px;color:#fff;background:#2a2e33;border:1px solid #59616b;border-radius:10px;padding:10px;width:100%;min-width:0;box-sizing:border-box}',
    '.ecrm textarea{min-height:64px;resize:vertical}.ecrm small,.ecrm .mut{color:#aab0b7;font-size:13px}',
    '.ecrm .tabs{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px}.ecrm .tabs button{white-space:nowrap;padding:6px 11px;border-radius:20px;font-size:13px}',
    '.ecrm .ld{background:#23272c;border-radius:12px;padding:10px 12px;display:grid;gap:3px;cursor:pointer;text-align:left}',
    '.ecrm .ln{display:flex;justify-content:space-between;gap:8px;align-items:center}.ecrm .chip{font-size:12px;padding:3px 9px;border-radius:20px;font-weight:700;white-space:nowrap}',
    '.ecrm .g2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ecrm .g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}',
    '.ecrm label{display:grid;gap:4px;font-size:13px;color:#c3c8ce}.ecrm .due{color:#f0997b}',
    '.ecrm .hi{border-left:3px solid #3a3f46;padding:4px 0 4px 10px;font-size:14px}.ecrm .hi small{display:block}'
  ].join('\n');
  document.head.appendChild(css);

  var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  var today = function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  var nice = function (d) { return d ? new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—'; };
  var when = function (ms) { return new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };
  var rs = function (n) { n = Math.round(+n || 0); return n >= 1e5 ? '₹ ' + (n / 1e5).toFixed(1) + ' L' : '₹ ' + n.toLocaleString('en-IN'); };
  var ink = function (hex) { var n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? '#17171A' : '#FFFFFF'; };
  var KEY = function () { return 'ecl_crm_' + (O && O.uid || ''); };

  function load() {
    if (D) return; D = { stages: { t: 0, list: STAGES }, leads: {} };
    try { var q = JSON.parse(localStorage.getItem(KEY())); if (q && q.leads) D = q; } catch (e) {}
    try { (JSON.parse(localStorage.getItem(KEY() + '_w')) || []).forEach(function (k) { wait.add(k); }); } catch (e) {}
  }
  function hold() { try { localStorage.setItem(KEY(), JSON.stringify(D)); localStorage.setItem(KEY() + '_w', JSON.stringify(Array.from(wait))); } catch (e) {} }
  var stages = function () { return D.stages.list && D.stages.list.length ? D.stages.list : STAGES; };
  var stage = function (id) { return stages().find(function (s) { return s.id === id; }) || stages()[0]; };
  var leads = function () { return Object.keys(D.leads).map(function (k) { return D.leads[k]; }).filter(function (l) { return !l.del; }); };
  var isDue = function (l) { return l.fu && l.fu <= today() && stage(l.stage).kind === 'open'; };
  function amt(l) { if (l.r3 && O.amountOf) { var a = O.amountOf(l.r3); if (a != null) return a; } return +l.amt || 0; }

  /* account copy: pull everything, newer wins; then send what waits */
  async function sync() {
    try {
      var j = await O.api('/crm');
      if (j.stages && j.stages.t > (D.stages.t || 0)) D.stages = j.stages;
      (j.leads || []).forEach(function (q) { var h = D.leads[q.id]; if (!h || (h.t || 0) < q.t) D.leads[q.id] = q; });
      Object.keys(D.leads).forEach(function (k) { if (!(j.leads || []).some(function (q) { return q.id === k && q.t >= D.leads[k].t; })) wait.add(k); });
      sayNet = 'Saved in your account.'; hold(); send(); draw();
    } catch (e) { sayNet = e.status === 404 ? 'Customers are not switched on for this account yet.' : 'Saved on this device only. It will send when the internet is back.'; draw(); }
  }
  async function send(k) {
    if (k) { wait.add(k); hold(); }
    if (busy) return; busy = true;
    while (wait.size) {
      var id = Array.from(wait)[0], l = D.leads[id];
      if (!l) { wait.delete(id); continue; }
      try {
        await O.api('/crm/lead', l.del ? { id: id, t: l.t, del: true } : { id: id, t: l.t, data: l });
        wait.delete(id); sayNet = 'Saved in your account.';
      } catch (e) { if (e.status === 400) wait.delete(id); else { sayNet = 'Saved on this device only.'; break; } }
    }
    busy = false; hold();
  }
  function save(l, note, kind) { if (note) { l.hist = l.hist || []; l.hist.push({ t: note, at: Date.now(), k: kind || 'r' }); } l.t = Date.now(); D.leads[l.id] = l; hold(); send(l.id); }
  function newLead(o) { var l = Object.assign({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), date: today(), name: '', phone: '', area: '', amt: 0, stage: stages()[0].id, fu: '', called: '', r3: '', lk: '', hist: [] }, o || {}); return l; }

  function draw() { if (!O) return; if (view.sel) detail(D.leads[view.sel]); else list(); }

  function list() {
    var b = el('div', 'ecrm'), L = leads(), q = view.q.toLowerCase(), hd = el('div', 'hd'), add = el('button', 'on', '＋ Customer'), bk = el('button', '', 'Back');
    hd.append(el('h2', '', 'Customers'), add); b.append(hd);
    add.onclick = function () { var l = newLead(); D.leads[l.id] = l; view.sel = l.id; detail(l, true); };
    var cnt = { all: L.length, due: L.filter(isDue).length }; stages().forEach(function (s) { cnt[s.id] = L.filter(function (l) { return l.stage === s.id; }).length; });
    var sum = function (k) { return L.filter(function (l) { return stage(l.stage).kind === k; }).reduce(function (a, l) { return a + amt(l); }, 0); };
    b.append(el('small', '', 'Open ' + rs(sum('open')) + ' · Won ' + rs(sum('won'))));
    var s = el('input'); s.placeholder = 'Search name, phone or area'; s.value = view.q; s.setAttribute('aria-label', 'Search customers');
    s.oninput = function () { view.q = s.value; var p = s.selectionStart; list(); var n = O.box.querySelector('input'); if (n) { n.focus(); n.setSelectionRange(p, p); } };
    b.append(s);
    var tabs = el('div', 'tabs'), tab = function (id, n, c) { var t = el('button', view.tab === id ? 'on' : '', n + ' ' + (cnt[id] || 0)); if (c && view.tab !== id) { t.style.background = c; t.style.color = ink(c); } t.onclick = function () { view.tab = id; list(); }; tabs.append(t); };
    tab('all', 'All'); tab('due', 'Due', '#C2414F'); stages().forEach(function (st) { if (cnt[st.id]) tab(st.id, st.n, st.c); }); b.append(tabs);
    var vis = L.filter(function (l) { return (view.tab === 'all' || (view.tab === 'due' ? isDue(l) : l.stage === view.tab)) && (!q || (l.name + ' ' + l.phone + ' ' + l.area).toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, c) { return (isDue(c) - isDue(a)) || String(a.fu || '9').localeCompare(String(c.fu || '9')) || (c.t - a.t); });
    vis.forEach(function (l) {
      var st = stage(l.stage), r = el('button', 'ld'), a = el('div', 'ln'), c = el('div', 'ln'), chip = el('span', 'chip', st.n);
      chip.style.background = st.c; chip.style.color = ink(st.c);
      a.append(el('b', '', l.name || '(no name)'), el('b', '', rs(amt(l))));
      var f = el('span', 'mut' + (isDue(l) ? ' due' : ''), (l.area ? l.area + ' · ' : '') + (l.fu ? 'Follow-up ' + (l.fu === today() ? 'today' : nice(l.fu)) : 'No follow-up'));
      c.append(f, chip); r.append(a, c);
      var pj = l.r3 && (O.projects() || []).find(function (p) { return p.id === l.r3; });
      if (pj) r.append(el('small', '', 'Real 3D: ' + pj.name));
      r.onclick = function () { view.sel = l.id; detail(l); };
      b.append(r);
    });
    if (!vis.length) b.append(el('small', '', L.length ? 'No customer matches.' : 'No customers yet. Tap ＋ Customer.'));
    bk.onclick = function () { close(); }; b.append(bk);
    if (sayNet) b.append(el('small', '', sayNet));
    O.box.innerHTML = ''; O.box.append(b); O.box.scrollTop = 0;
  }

  function detail(l, fresh) {
    if (!l) { view.sel = ''; return list(); }
    var b = el('div', 'ecrm'), hd = el('div', 'hd'), bk = el('button', '', '← Customers');
    bk.onclick = function () { if (!l.name.trim()) { delete D.leads[l.id]; hold(); } view.sel = ''; list(); };
    hd.append(bk, el('b', '', fresh ? 'New customer' : '')); b.append(hd);
    var field = function (lab, key, type, ph) { var w = el('label', '', lab), i = el('input'); i.type = type || 'text'; i.value = l[key] || ''; if (ph) i.placeholder = ph; i.onchange = function () { l[key] = i.value.trim(); if (l.name) save(l); }; w.append(i); return w; };
    b.append(field('Name', 'name', 'text', 'Mr. Sharma'));
    var g = el('div', 'g2'); g.append(field('Phone', 'phone', 'tel', '98765 43210'), field('Area', 'area', 'text', 'Baner')); b.append(g);
    var g2 = el('div', 'g2'), sl = el('label', '', 'Stage'), ss = el('select');
    stages().forEach(function (s) { var o = el('option', '', s.n); o.value = s.id; o.selected = s.id === l.stage; ss.append(o); });
    ss.onchange = function () { if (!l.name) return; l.stage = ss.value; save(l, 'Stage: ' + stage(l.stage).n, 's'); detail(l); };
    sl.append(ss); var fl = el('label', '', 'Next follow-up'), fi = el('input'); fi.type = 'date'; fi.value = l.fu || ''; fi.onchange = function () { l.fu = fi.value; if (l.name) save(l); }; fl.append(fi);
    g2.append(sl, fl); b.append(g2);
    /* amount: from the linked Real 3D project's quotation, else typed */
    var P = O.projects() || [], lk = el('label', '', 'Real 3D project'), ps = el('select'), none = el('option', '', 'Not linked'); none.value = ''; ps.append(none);
    P.forEach(function (p) { var o = el('option', '', p.name); o.value = p.id; o.selected = p.id === l.r3; ps.append(o); });
    ps.onchange = function () { l.r3 = ps.value; if (l.name) save(l, l.r3 ? 'Linked to Real 3D: ' + (P.find(function (p) { return p.id === l.r3; }) || {}).name : 'Real 3D link removed', 'd'); detail(l); };
    lk.append(ps); b.append(lk);
    var qa = l.r3 && O.amountOf ? O.amountOf(l.r3) : null;
    if (qa != null) b.append(el('small', '', 'Amount ' + rs(qa) + ' — from this project\'s quotation.'));
    else { var al = el('label', '', 'Amount (₹)'), ai = el('input'); ai.type = 'number'; ai.min = '0'; ai.value = l.amt || ''; ai.onchange = function () { l.amt = Math.max(0, Math.round(+ai.value) || 0); if (l.name) save(l); }; al.append(ai); b.append(al); }
    var acts = el('div', 'g3'), call = el('button', '', '📞 Call'), wa = el('button', '', 'WhatsApp'), cd = el('button', '', l.called === today() ? 'Called today' : 'Called now');
    var ph = String(l.phone || '').replace(/\D/g, ''), ph91 = ph.length === 10 ? '91' + ph : ph;
    call.onclick = function () { if (!ph) return; location.href = 'tel:' + ph; };
    wa.onclick = function () { if (!ph) return; window.open('https://wa.me/' + ph91, '_blank'); };
    cd.onclick = function () { if (!l.name) return; l.called = today(); save(l, 'Called', 'c'); detail(l); };
    acts.append(call, wa, cd); b.append(acts);
    if (l.r3) { var g3 = el('div', 'g2'), o3 = el('button', '', 'Open 3D'), oq = el('button', '', '₹ Quotation'); o3.onclick = function () { close(); O.openProject(l.r3); }; oq.onclick = function () { close(); O.openQuote(l.r3); }; g3.append(o3, oq); b.append(g3); }
    var rl = el('label', '', 'What they said'), rt = el('textarea'), ra = el('button', 'on', 'Add'); rt.placeholder = 'Wants walnut, will confirm after site visit…';
    ra.onclick = function () { var t = rt.value.trim(); if (!t || !l.name) return; save(l, t, 'r'); detail(l); };
    rl.append(rt); b.append(rl, ra);
    (l.hist || []).slice().reverse().forEach(function (h) { var d = el('div', 'hi', h.t); d.append(el('small', '', when(h.at))); b.append(d); });
    var del = el('button', 'red', 'Delete customer'), sure = 0;
    del.onclick = function () { if (!sure) { sure = 1; del.textContent = 'Sure? Tap again'; setTimeout(function () { sure = 0; del.textContent = 'Delete customer'; }, 3000); return; } D.leads[l.id] = { id: l.id, del: true, t: Date.now() }; hold(); send(l.id); view.sel = ''; list(); };
    if (!fresh) b.append(del);
    O.box.innerHTML = ''; O.box.append(b); O.box.scrollTop = 0;
    if (fresh) { var n = b.querySelector('input'); if (n) n.focus(); }
  }

  function close() { var o = O; if (!o) return; O = null; view.sel = ''; o.box.innerHTML = ''; if (o.back) o.back(); }

  window.ECLCRM = {
    open: function (opts) {
      O = opts; load(); view.sel = '';
      if (opts.lead) {
        var w = opts.lead, f = leads().find(function (l) { return w.r3 && l.r3 === w.r3; }) || leads().find(function (l) { return w.phone && String(l.phone).replace(/\D/g, '') === String(w.phone).replace(/\D/g, ''); });
        if (!f) { f = newLead({ name: w.name || '', phone: w.phone || '', r3: w.r3 || '', stage: 'quoted' }); if (f.name) save(f, 'Added from the quotation', 'd'); else D.leads[f.id] = f; }
        view.sel = f.id;
      }
      draw(); sync();
    }
  };
})();
