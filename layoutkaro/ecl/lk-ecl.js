/* LayoutKaro inside EasyCutList · part 1, loaded before every LayoutKaro file.
   LayoutKaro itself is a straight copy of C:\work\LAYOUTKARO (made by tools/lk-sync.js); this layer connects it to EasyCutList:
   - login, API address and switches come from the page around it (js/layoutkaro-tab.js → LayoutKaro.host)
   - what LayoutKaro saves goes to the user's EasyCutList account, only the projects that changed
   - every /api/... address LayoutKaro asks for is sent to the matching /asm/lk/... route
   Nothing of a project is kept in the browser, so two people on one PC never see each other's work. */
'use strict';
window.LKE = (function () {
  const KEY = 'layoutkaro_state_v1', host = (() => { try { return window.parent !== window && window.parent.LayoutKaro && window.parent.LayoutKaro.host; } catch (e) { return null; } })();
  const nativeFetch = window.fetch.bind(window), base = () => host.api() + '/lk';
  const E = { features: {}, limits: {}, email: '', shots: '/api/shots/', status: 'saved', host, on: k => !!E.features[k] };
  let mem = null, last = { rest: '', sort: '', projects: new Map() }, timer = null, running = null, blocked = false, warned = false;

  // ---------- saved state: LayoutKaro thinks it writes to the browser ----------
  const get = Storage.prototype.getItem, set = Storage.prototype.setItem, del = Storage.prototype.removeItem;
  Storage.prototype.getItem = function (k) { return k === KEY ? mem : get.call(this, k); };
  Storage.prototype.setItem = function (k, v) { if (k !== KEY) return set.call(this, k, v); mem = String(v); later(1500); };
  Storage.prototype.removeItem = function (k) { if (k !== KEY) return del.call(this, k); };
  const beacon = navigator.sendBeacon ? navigator.sendBeacon.bind(navigator) : () => false;
  navigator.sendBeacon = (u, d) => /^\/api\//.test(String(u)) ? true : beacon(u, d);

  function split(txt) {
    const s = JSON.parse(txt), P = s.projects || []; delete s.projects; delete s.savedAt; delete s.screen; delete s.lastScreen;
    return { rest: JSON.stringify(s), sort: JSON.stringify(P.map(p => p.id)), projects: P };
  }
  function changes() {
    if (!mem) return null;
    const n = split(mem), body = { changed: [], deleted: [] }, seen = new Set(), sent = new Map();
    n.projects.forEach(p => { seen.add(p.id); const j = JSON.stringify(p), o = last.projects.get(p.id);
      if (!o || (o.json !== j && !o.conflict)) { body.changed.push({ id: p.id, rev: o ? o.rev : 0, data: p }); sent.set(p.id, j); } });
    last.projects.forEach((o, id) => { if (!seen.has(id)) body.deleted.push(id); });
    if (n.rest !== last.rest || n.sort !== last.sort) { body.rest = JSON.parse(n.rest); body.sort = JSON.parse(n.sort); }
    return body.changed.length || body.deleted.length || body.rest ? { body, n, sent } : null;
  }
  function state(s) { E.status = s; const p = document.getElementById('modePill'); if (p) { p.textContent = { saved: 'Saved', saving: 'Saving…', error: 'Not saved' }[s]; p.className = 'pill lke-' + s; } }
  function later(ms) { if (blocked) return; clearTimeout(timer); timer = setTimeout(() => { E.flush(); }, ms); }
  const say = t => { if (typeof toast === 'function') toast(t); };
  async function push() {
    const c = changes(); if (!c) { state('saved'); return true; }
    state('saving');
    try {
      const r = await nativeFetch(base() + '/state', { method: 'PUT', headers: head(true), body: JSON.stringify(c.body) }), j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { const e = new Error(r.status === 404 ? 'Saving is not possible right now; trying again. Keep this tab open.' : j.error || 'Could not save (' + r.status + '); trying again.'); e.stop = r.status === 400 || r.status === 413; throw e; }
      c.body.deleted.forEach(id => last.projects.delete(id));
      c.sent.forEach((json, id) => { if (j.revs && j.revs[id]) last.projects.set(id, { json, rev: j.revs[id] }); });
      if (c.body.rest) { last.rest = c.n.rest; last.sort = c.n.sort; }
      if (j.conflicts && j.conflicts.length) {
        const nm = c.n.projects.filter(p => j.conflicts.includes(p.id)).map(p => '“' + p.name + '”').join(', ');
        j.conflicts.forEach(id => last.projects.set(id, Object.assign({ json: '', rev: 0 }, last.projects.get(id), { conflict: true })));
        state('error'); clash(nm); return false;
      }
      if (warned) { warned = false; say('Saving works again.'); }
      if (changes()) later(300); else state('saved');
      return true;
    } catch (e) {
      state('error'); if (!warned) { warned = true; say(e.message === 'Failed to fetch' ? 'No connection. Your work is still open here; trying again.' : e.message); }
      later(e.stop ? 60000 : 6000); return false;
    }
  }
  // one save at a time; waits for the running one, then sends what is left
  E.flush = async function () { clearTimeout(timer); while (running) await running; running = push(); try { return await running; } finally { running = null; } };
  E.dirty = () => { try { return !!changes(); } catch (e) { return false; } };
  window.addEventListener('beforeunload', e => { if (!E.leaving && E.dirty()) { E.flush(); e.preventDefault(); e.returnValue = ''; } });

  function clash(names) {
    if (document.getElementById('lkeClash')) return;
    const d = document.createElement('div'); d.id = 'lkeClash'; d.className = 'lke-bar'; d.setAttribute('role', 'alert');
    d.innerHTML = '<span></span><button type="button" class="btn sm gold">Reload</button>';
    d.firstChild.textContent = names + ' was changed on another device or tab. Reload to open the newer version; your last changes here are not saved.';
    d.lastChild.onclick = () => { E.leaving = true; location.reload(); }; document.body.appendChild(d);
  }

  // ---------- server addresses ----------
  function head(json) { return Object.assign(json ? { 'Content-Type': 'application/json' } : {}, host.auth()); }
  const answer = (o, code) => new Response(JSON.stringify(o), { status: code || 200, headers: { 'Content-Type': 'application/json' } });
  window.fetch = function (u, o) {
    let s = typeof u === 'string' ? u : (u && u.url) || '';
    if (E.shots !== '/api/shots/' && s.startsWith(E.shots) && o && o.method && o.method !== 'GET') s = '/api/shots/' + s.slice(E.shots.length);
    if (!s.startsWith('/api/')) return nativeFetch(u, o);
    const p = s.slice(5), pass = path => nativeFetch(base() + path, Object.assign({}, o, { headers: head(!!(o && o.body)) }));
    if (p === 'state') return Promise.resolve(answer({ ok: true }));                       // saving is done by push() above
    if (p === 'ai-status') return Promise.resolve(answer({ ok: E.on('lkPlanRead') }));
    if (p === 'render-status') return Promise.resolve(answer({ ok: E.on('lkRender') }));
    if (p === 'read-plan' || p === 'render') return pass('/' + p);
    if (/^(shots|models)\/[a-z0-9]{2,32}$/.test(p)) return pass('/' + p);
    return Promise.resolve(answer({ ok: false }, 404));
  };

  // ---------- start ----------
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function cover(html) { let c = document.getElementById('lkeCover'); if (!c) { c = document.createElement('div'); c.id = 'lkeCover'; document.body.appendChild(c); } c.innerHTML = html; return c; }
  async function load() {
    for (let i = 0; i < 20 && !host.auth().Authorization; i++) await wait(250);
    if (!host.auth().Authorization) throw new Error('Please sign in to EasyCutList first.');
    const r = await nativeFetch(base() + '/state', { headers: head(), cache: 'no-store' }), j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || 'LayoutKaro could not be opened (' + r.status + ').');
    E.features = j.features || {}; E.limits = j.limits || {}; E.email = j.email || ''; E.shots = base() + '/f/' + j.files + '/shots/';
    let st;
    if (j.projects.length) {
      st = Object.assign({}, j.rest || {}, { projects: j.projects.map(p => p.data) });
      last.projects = new Map(j.projects.map(p => [p.id, { json: JSON.stringify(p.data), rev: p.rev }]));
    } else {                                                                              // first visit: the sample project
      st = await (await nativeFetch('ecl/sample.json?v=' + E.ver)).json(); if (j.rest) st = Object.assign({}, j.rest, { projects: st.projects });
    }
    st.credits = st.credits || 0; st.ledger = st.ledger || []; if (!st.projects.length) throw new Error('The sample project is missing. Run sync-layoutkaro.bat again.');
    if (!st.projects.some(p => p.id === st.cur)) st.cur = st.projects[0].id;
    mem = JSON.stringify(st);
    if (j.projects.length) { const n = split(mem); last.rest = n.rest; last.sort = n.sort; }
  }
  E.boot = async function (ver, scripts) {
    E.ver = ver;
    if (!host) { cover('<div><b>LayoutKaro</b><p>Open LayoutKaro from its tab in EasyCutList.</p><a class="btn gold" href="../?app=1">Open EasyCutList</a></div>'); return; }
    cover('<div role="status"><b>LayoutKaro</b><p>Opening your projects…</p></div>');
    const slow = setTimeout(() => cover('<div role="status"><b>LayoutKaro</b><p>The server is waking up. This can take up to a minute.</p></div>'), 6000);
    try { await load(); }
    catch (e) { clearTimeout(slow); const c = cover('<div role="alert"><b>LayoutKaro</b><p></p><button type="button" class="btn gold">Try again</button></div>'); c.querySelector('p').textContent = e.message === 'Failed to fetch' ? 'No connection to the server.' : e.message; c.querySelector('button').onclick = () => E.boot(ver, scripts); return; }
    clearTimeout(slow);
    let failed = '';
    await Promise.all(scripts.map(src => new Promise(done => { const s = document.createElement('script'); s.async = false; s.src = src; s.onload = done; s.onerror = () => { failed = src; done(); }; document.body.appendChild(s); })));
    if (failed) { const c = cover('<div role="alert"><b>LayoutKaro</b><p>A part of LayoutKaro did not load. Check the connection.</p><button type="button" class="btn gold">Reload</button></div>'); c.querySelector('button').onclick = () => { E.leaving = true; location.reload(); }; return; }
    const c = document.getElementById('lkeCover'); if (c) c.remove(); state('saved');
  };
  return E;
})();
