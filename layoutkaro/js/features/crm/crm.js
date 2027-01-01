/* LayoutKaro · CRM (leads)
   One list of customers: stage, typed responses with history, next follow-up, last called, and one click to
   the customer's 2D plan, 3D or quotation. Amount comes from the linked project's live quotation total
   (imported amount until a project is linked). Stages are edited in Admin. Google Sheet import: CSV, once.
   Data: S.crm = {stages:[{id,n,c,kind:'open'|'won'|'lost'}], leads:[{id,date,called,name,phone,area,amt,stage,fu,proj,qLink,dLink,hist:[{t,at,k}]}]}
         dates are 'YYYY-MM-DD'; hist k: r = response, s = stage change, d = design/project
   Uses: store (S, P, LK.save), projects (startProject not needed: freshProject, newProjectId), pricing (totals, qLoad),
         studio-3d (set3d), router (go)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const CRM_STAGES = [
  {id:'new', n:'New', c:'#5B5B66', kind:'open'}, {id:'contacted', n:'Contacted', c:'#4B6178', kind:'open'},
  {id:'visit', n:'Site visit', c:'#2F7F86', kind:'open'}, {id:'design', n:'Design shared', c:'#7A5CC2', kind:'open'},
  {id:'quoted', n:'Quoted', c:'#3B6EA8', kind:'open'}, {id:'hot', n:'Hot', c:'#E2B04A', kind:'open'},
  {id:'postponed', n:'Postponed', c:'#6B4BA8', kind:'open'}, {id:'won', n:'Won', c:'#3F9A5F', kind:'won'}, {id:'lost', n:'Lost', c:'#C2414F', kind:'lost'}];
const CRM = () => { S.crm = S.crm || {}; if (!S.crm.stages || !S.crm.stages.length) S.crm.stages = clone(CRM_STAGES); S.crm.leads = S.crm.leads || []; return S.crm; };
const CR = {sel: null, tab: 'all', q: '', draft: ''};
const crmStage = id => CRM().stages.find(s => s.id === id) || CRM().stages[0];
const isoToday = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
const crmDate = d => d ? new Date(d + 'T00:00').toLocaleDateString('en-IN', {day:'2-digit', month:'short', year: d.slice(0,4) === String(new Date().getFullYear()) ? undefined : '2-digit'}) : '—';
const crmWhen = ms => new Date(ms).toLocaleString('en-IN', {day:'numeric', month:'short', hour:'numeric', minute:'2-digit'});
const leadById = id => CRM().leads.find(l => l.id === id);
const isDue = l => l.fu && l.fu <= isoToday() && crmStage(l.stage).kind === 'open';
// readable text on a stage colour
const inkOn = hex => { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; return (r*299 + g*587 + b*114) / 1000 > 150 ? '#17171A' : '#FFFFFF'; };

// amount: the linked project's live quotation total, else the typed / imported amount
function leadAmt(l){
  const p = l.proj && S.projects.find(x => x.id === l.proj); if (!p || !p.read) return +l.amt || 0;
  const keep = S.cur; try { S.cur = p.id; return Math.round(totals().total); } catch (e) { return +l.amt || 0; } finally { S.cur = keep; try { qLoad(); } catch (e) {} }
}

// ---------- list ----------
function renderCrm(){
  const el = $('crmBody'); if (!el) return; const C = CRM(), L = C.leads, q = CR.q.toLowerCase(), today = isoToday();
  const amt = {}; L.forEach(l => amt[l.id] = leadAmt(l));
  const cnt = {all: L.length, due: L.filter(isDue).length}; C.stages.forEach(s => cnt[s.id] = L.filter(l => l.stage === s.id).length);
  const sum = f => L.filter(f).reduce((a, l) => a + amt[l.id], 0), kind = k => l => crmStage(l.stage).kind === k;
  const lakh = n => '₹ ' + (n / 1e5).toFixed(1) + ' L';
  const vis = L.filter(l => (CR.tab === 'all' || (CR.tab === 'due' ? isDue(l) : l.stage === CR.tab)) && (!q || (l.name + ' ' + l.phone + ' ' + l.area).toLowerCase().includes(q)))
    .sort((a, b) => (isDue(b) - isDue(a)) || (b.date || '').localeCompare(a.date || ''));
  const tabs = [['all', 'All'], ['due', 'Follow-up due']].concat(C.stages.map(s => [s.id, s.n]));
  const opts = v => C.stages.map(s => `<option value="${s.id}"${s.id === v ? ' selected' : ''}>${esc(s.n)}</option>`).join('');
  el.innerHTML = `<div class="crm-stats">
      <div class="crm-st"><span>Follow-ups due</span><b class="g">${cnt.due}</b></div>
      <div class="crm-st"><span>Open leads</span><b>${L.filter(kind('open')).length} · ${lakh(sum(kind('open')))}</b></div>
      <div class="crm-st"><span>Won</span><b class="ok">${L.filter(kind('won')).length} · ${lakh(sum(kind('won')))}</b></div>
      <div class="crm-st"><span>Lost</span><b>${L.filter(kind('lost')).length} · ${lakh(sum(kind('lost')))}</b></div></div>
    <div class="crm-tabs" role="group" aria-label="Filter leads">${tabs.map(([id, n]) => `<button type="button" class="btn sm" data-crmtab="${id}" aria-pressed="${CR.tab === id}">${esc(n)} ${cnt[id] || 0}</button>`).join('')}</div>
    <div class="crm-main"><div class="card crm-list"><div class="tbl"><table class="crm-t">
      <thead><tr><th class="n">Sr</th><th>Lead date</th><th>Customer</th><th class="n">Amount</th><th>Stage</th><th>Latest response</th><th>Follow-up</th><th>Last called</th><th>Phone</th><th>Open</th></tr></thead><tbody>
      ${vis.map((l, i) => { const st = crmStage(l.stage), last = l.hist.find(h => h.k === 'r'), p = l.proj && S.projects.find(x => x.id === l.proj);
        return `<tr data-lead="${l.id}" class="${CR.sel === l.id ? 'on' : ''}" style="--rc:${st.c}">
          <td class="n crm-sr">${i + 1}</td><td>${crmDate(l.date)}</td><td><b>${esc(l.name || 'No name')}</b><small>${esc(l.area || '')}${l.src ? (l.area ? ' · ' : '') + esc(l.src) : ''}</small></td>
          <td class="n">${amt[l.id] ? '₹ ' + fmt(amt[l.id]) : '—'}${p && p.read ? '<small>from quote</small>' : ''}</td>
          <td><select class="crm-chip" data-lstage="${l.id}" aria-label="Stage" style="background:${st.c};color:${inkOn(st.c)}">${opts(l.stage)}</select></td>
          <td class="crm-resp">${last ? esc(last.t) : '<span class="crm-mute">No response yet</span>'}</td>
          <td class="${isDue(l) ? 'crm-due' : ''}">${l.fu ? (l.fu === today ? 'Today' : l.fu < today && isDue(l) ? 'Overdue · ' + crmDate(l.fu) : crmDate(l.fu)) : '—'}</td>
          <td>${crmDate(l.called)}</td><td class="crm-ph">${esc(l.phone || '')}</td>
          <td><div class="crm-open">${p ? `<button type="button" class="btn sm" data-lgo="2d" data-id="${l.id}">2D</button><button type="button" class="btn sm" data-lgo="3d" data-id="${l.id}">3D</button><button type="button" class="btn sm" data-lgo="quote" data-id="${l.id}">Quote</button>`
            : `<button type="button" class="btn sm crm-new" data-lgo="new" data-id="${l.id}">+ Design</button>`}</div></td></tr>`; }).join('')}
      </tbody></table>${vis.length ? '' : `<p class="crm-empty">${L.length ? 'No leads match.' : 'No leads yet. Add one, or import your Google Sheet as CSV.'}</p>`}</div></div>
      ${crmPanel()}</div>`;
}

// ---------- lead panel ----------
function crmPanel(){
  const l = leadById(CR.sel); if (!l) return '';
  const C = CRM(), p = l.proj && S.projects.find(x => x.id === l.proj), a = leadAmt(l), ph = (l.phone || '').replace(/\D/g, ''), wa = ph.length === 10 ? '91' + ph : ph;
  const fld = (lab, f, v, type) => `<label class="crm-f"><span>${lab}</span><input class="t" ${type ? `type="${type}"` : ''} data-lf="${f}" value="${esc(v || '')}"></label>`;
  return `<aside class="card crm-panel" aria-label="Lead">
    <div class="crm-ph1"><input class="t crm-name" data-lf="name" value="${esc(l.name || '')}" placeholder="Customer name" aria-label="Customer name"><button type="button" class="btn sm" id="crmClose" aria-label="Close">✕</button></div>
    <div class="crm-row">${ph ? `<a class="btn sm" href="tel:${ph}">Call</a><a class="btn sm" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<button type="button" class="btn sm" id="crmCopy">Copy number</button></div>
    <div class="crm-g2">
      <label class="crm-f"><span>Stage</span><select class="t" data-lf="stage">${C.stages.map(s => `<option value="${s.id}"${s.id === l.stage ? ' selected' : ''}>${esc(s.n)}</option>`).join('')}</select></label>
      ${fld('Next follow-up', 'fu', l.fu, 'date')}${fld('Phone', 'phone', l.phone)}${fld('Area', 'area', l.area)}${fld('Lead date', 'date', l.date, 'date')}${fld('Last called', 'called', l.called, 'date')}
    </div>
    <label class="crm-f"><span>Type response</span><textarea class="t" id="crmDraft" rows="3" placeholder="What did the customer say?">${esc(CR.draft)}</textarea></label>
    <div class="crm-row">${['Cnr', 'Call back', 'Visit fixed', 'Budget issue', 'Postpone'].map(t => `<button type="button" class="btn sm crm-qk" data-lq="${t}">${t}</button>`).join('')}<button type="button" class="btn sm gold" id="crmSave">Save</button></div>
    <div class="crm-sec">Design &amp; quotation</div>
    ${p ? `<div class="crm-row"><button type="button" class="btn gold" data-lgo="2d" data-id="${l.id}">2D plan</button><button type="button" class="btn" data-lgo="3d" data-id="${l.id}">3D</button><button type="button" class="btn" data-lgo="quote" data-id="${l.id}">Quotation</button></div>
         <div class="crm-kv"><span>Project</span><b>${esc(p.name)}</b></div><div class="crm-kv"><span>Amount</span><b>${a ? '₹ ' + fmt(a) : '—'}${p.read ? ' · live quote' : ''}</b></div>
         <div class="crm-row"><button type="button" class="crm-link" id="crmUnlink">Unlink project</button><button type="button" class="crm-link crm-del" data-lpdel="${l.id}">Delete project</button></div>`
      : `<div class="crm-row"><button type="button" class="btn gold" data-lgo="new" data-id="${l.id}">+ Create design (upload plan)</button></div>
         <label class="crm-f"><span>Or link an existing project</span><select class="t" id="crmLink"><option value="">Choose a project…</option>${S.projects.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>
         ${fld('Amount (until a quote is linked)', 'amt', l.amt ? String(l.amt) : '', 'number')}`}
    ${l.qLink || l.dLink ? `<div class="crm-row">${l.qLink ? `<a class="btn sm" href="${esc(l.qLink)}" target="_blank" rel="noopener">Old quotation file ↗</a>` : ''}${l.dLink ? `<a class="btn sm" href="${esc(l.dLink)}" target="_blank" rel="noopener">Old design file ↗</a>` : ''}</div>` : ''}
    <div class="crm-sec">History</div>
    <ol class="crm-hist">${l.hist.map(h => `<li class="k-${h.k}"><span>${esc(h.t)}</span><small>${crmWhen(h.at)}</small></li>`).join('') || '<li><small>Nothing yet.</small></li>'}</ol>
    <button type="button" class="crm-link crm-del" id="crmDel">Delete lead</button></aside>`;
}
function crmUpd(){ LK.save(); renderCrm(); }
function crmHist(l, t, k){ l.hist.unshift({t, at: Date.now(), k}); }
function crmSetStage(l, id){ if (l.stage === id) return; l.stage = id; crmHist(l, 'Stage → ' + crmStage(id).n, 's'); }

LK.on('click', '[data-crmtab]', (e, el) => { CR.tab = el.dataset.crmtab; renderCrm(); return false; }, 'crm');
LK.on('input', '#crmQ', (e, el) => { CR.q = el.value; renderCrm(); return false; }, 'crm');
LK.on('click', '[data-lead]', (e, el) => { if (e.target.closest('select,button,a,input')) return false; CR.sel = el.dataset.lead; CR.draft = ''; renderCrm(); return false; }, 'crm');
LK.on('change', '[data-lstage]', (e, el) => { const l = leadById(el.dataset.lstage); if (l){ crmSetStage(l, el.value); crmUpd(); } }, 'crm');
LK.on('change', '[data-lf]', (e, el) => { const l = leadById(CR.sel); if (!l) return; const f = el.dataset.lf;
  if (f === 'stage') crmSetStage(l, el.value); else if (f === 'amt') l.amt = +el.value || 0; else l[f] = el.value.trim();
  crmUpd(); }, 'crm');
LK.on('input', '#crmDraft', (e, el) => { CR.draft = el.value; return false; }, 'crm');
LK.on('click', '[data-lq]', (e, el) => { const d = $('crmDraft'); CR.draft = (CR.draft ? CR.draft + ' - ' : '') + el.dataset.lq; if (d){ d.value = CR.draft; d.focus(); } return false; }, 'crm');
LK.on('click', '#crmSave', () => { const l = leadById(CR.sel), t = CR.draft.trim(); if (!l) return; if (!t){ toast('Type a response first.'); return; }
  crmHist(l, t, 'r'); l.called = isoToday(); CR.draft = ''; crmUpd(); toast('Response saved. Last called set to today.'); }, 'crm');
LK.on('click', '#crmClose', () => { CR.sel = null; renderCrm(); }, 'crm');
LK.on('click', '#crmCopy', () => { const l = leadById(CR.sel); if (l && l.phone){ navigator.clipboard && navigator.clipboard.writeText(l.phone); toast('Number copied.'); } }, 'crm');
LK.on('click', '#crmDel', () => { const l = leadById(CR.sel); if (!l || !confirm('Delete lead “' + (l.name || 'No name') + '”? Its project stays.')) return; CRM().leads = CRM().leads.filter(x => x !== l); CR.sel = null; crmUpd(); }, 'crm');
LK.on('change', '#crmLink', (e, el) => { const l = leadById(CR.sel); if (!l || !el.value) return; l.proj = el.value; crmHist(l, 'Linked to project ' + S.projects.find(x => x.id === el.value).name, 'd'); crmUpd(); }, 'crm');
LK.on('click', '#crmUnlink', () => { const l = leadById(CR.sel); if (!l) return; l.amt = leadAmt(l); delete l.proj; crmHist(l, 'Project unlinked', 'd'); crmUpd(); }, 'crm');
LK.on('click', '#crmNew', () => { const id = 'L' + Date.now().toString(36); CRM().leads.unshift({id, date: isoToday(), called: '', name: '', phone: '', area: '', amt: 0, stage: CRM().stages[0].id, fu: isoToday(), hist: [{t: 'Lead added', at: Date.now(), k: 's'}]});
  CR.sel = id; CR.tab = 'all'; CR.q = ''; const s = $('crmQ'); if (s) s.value = ''; crmUpd(); setTimeout(() => { const n = document.querySelector('.crm-name'); if (n) n.focus(); }, 30); }, 'crm');

// one click to the customer's plan, 3D or quotation
LK.on('click', '[data-lgo]', (e, el) => { const l = leadById(el.dataset.id); if (!l) return; const k = el.dataset.lgo;
  if (k === 'new'){ const id = newProjectId(); S.projects.unshift(freshProject({id, name: (l.name || 'Customer') + (l.area ? ' · ' + l.area : ''), status: 'Draft', unlocked: false, read: false, opt: 'standard', upd: LK.today(), vers: []}));
    l.proj = id; if (crmStage(l.stage).id === 'new' && CRM().stages.some(s => s.id === 'design')) crmSetStage(l, 'design'); crmHist(l, 'Design project created', 'd'); S.cur = id; LK.save(); go('plan'); return; }
  const p = S.projects.find(x => x.id === l.proj); if (!p){ toast('That project was deleted.'); delete l.proj; crmUpd(); return; }
  S.cur = p.id; if (!p.read){ go('plan'); return; }
  if (k === 'quote'){ go('quote'); return; }
  ST.is3d = false; go('studio'); if (k === '3d') setTimeout(() => { if (typeof set3d === 'function') set3d(true); }, 80); }, 'crm');

// ---------- right-click a lead: open, delete project, delete lead ----------
function crmDelProject(l, alsoLead){
  const p = l && l.proj && S.projects.find(x => x.id === l.proj); if (!p) return toast('No project linked.');
  if (S.projects.length === 1) return toast('Keep at least one project.');
  if (!confirm('Delete project “' + p.name + '”' + (alsoLead ? ' and this lead' : '') + '? Its plan, design and quotation go.')) return;
  S.projects = S.projects.filter(x => x.id !== p.id); if (S.cur === p.id) S.cur = S.projects[0].id;
  if (alsoLead){ CRM().leads = CRM().leads.filter(x => x !== l); if (CR.sel === l.id) CR.sel = null; }
  else { l.amt = 0; delete l.proj; crmHist(l, 'Project “' + p.name + '” deleted', 'd'); }
  crmUpd(); if (typeof pbRefresh === 'function') pbRefresh(); toast('Deleted “' + p.name + '”.');
}
function crmMenuClose(){ const m = $('crmMenu'); if (m) m.hidden = true; }
document.addEventListener('contextmenu', e => {
  const tr = S.screen === 'crm' && e.target.closest && e.target.closest('tr[data-lead]'); if (!tr) return; e.preventDefault();
  const l = leadById(tr.dataset.lead); if (!l) return; const hasP = l.proj && S.projects.some(x => x.id === l.proj);
  let m = $('crmMenu'); if (!m){ m = document.createElement('div'); m.id = 'crmMenu'; m.className = 'st-ctx'; m.setAttribute('role', 'menu'); document.body.appendChild(m); }
  const it = (k, i, t) => `<button type="button" role="menuitem" data-lm="${k}" data-id="${l.id}"><span>${i}</span>${t}</button>`;
  m.innerHTML = it('open', '▤', 'Open lead')
    + (hasP ? it('2d', '▭', 'Open 2D plan') + it('3d', '◧', 'Open 3D') + it('quote', '₹', 'Open quotation') + '<hr>' + it('pdel', '✕', 'Delete project') + it('both', '✕', 'Delete project and lead')
            : it('new', '+', 'Create design') + '<hr>')
    + it('ldel', '✕', 'Delete lead only');
  m.hidden = false; const W = m.offsetWidth, H = m.offsetHeight; m.style.left = Math.min(e.clientX, innerWidth - W - 8) + 'px'; m.style.top = Math.min(e.clientY, innerHeight - H - 8) + 'px';
});
document.addEventListener('pointerdown', e => { const m = $('crmMenu'); if (m && !m.hidden && !m.contains(e.target)) crmMenuClose(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') crmMenuClose(); });
LK.on('click', '[data-lm]', (e, el) => { crmMenuClose(); const l = leadById(el.dataset.id), k = el.dataset.lm; if (!l) return;
  if (k === 'open'){ CR.sel = l.id; CR.draft = ''; renderCrm(); return; }
  if (k === 'pdel') return crmDelProject(l, false);
  if (k === 'both') return crmDelProject(l, true);
  if (k === 'ldel'){ if (!confirm('Delete lead “' + (l.name || 'No name') + '”? Its project stays.')) return; CRM().leads = CRM().leads.filter(x => x !== l); if (CR.sel === l.id) CR.sel = null; crmUpd(); return; }
  const b = document.createElement('button'); b.dataset.lgo = k; b.dataset.id = l.id; b.hidden = true; $('crmBody').appendChild(b); b.click(); b.remove(); }, 'crm');
LK.on('click', '[data-lpdel]', (e, el) => crmDelProject(leadById(el.dataset.lpdel), false), 'crm');

// ---------- CSV import (Google Sheet → File → Download → CSV) ----------
function parseCsv(t){ const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++){ const c = t[i];
    if (q){ if (c === '"'){ if (t[i+1] === '"'){ f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ','){ row.push(f); f = ''; } else if (c === '\n' || c === '\r'){ if (c === '\r' && t[i+1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; }
  if (f || row.length){ row.push(f); rows.push(row); } return rows.filter(r => r.some(x => x.trim())); }
// "3/14/2026 16:11" (sheet timestamp, month first) or "25/3/2026" (day first); a part over 12 settles it
function csvDate(s, monthFirst){ const m = /(\d{1,4})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/.exec(s || ''); if (!m) return '';
  let [a, b, y] = [+m[1], +m[2], +m[3]]; if (m[1].length === 4){ [y, a, b] = [+m[1], +m[2], +m[3]]; return y + '-' + String(a).padStart(2,'0') + '-' + String(b).padStart(2,'0'); }
  if (y < 100) y += 2000; let d, mo; if (a > 12){ d = a; mo = b; } else if (b > 12){ mo = a; d = b; } else if (monthFirst){ mo = a; d = b; } else { d = a; mo = b; }
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return ''; return y + '-' + String(mo).padStart(2,'0') + '-' + String(d).padStart(2,'0'); }
function csvAmt(s){ s = String(s || '').toLowerCase().replace(/[₹,\s]/g, ''); const k = /^([\d.]+)k$/.exec(s), l = /^([\d.]+)(l|lakh|lac)$/.exec(s); return k ? +k[1]*1000 : l ? +l[1]*1e5 : (parseFloat(s) || 0); }
function importCsv(text){
  const rows = parseCsv(text); if (rows.length < 2) return toast('That file has no rows.');
  const H = rows[0].map(h => h.trim().toLowerCase()), col = re => H.findIndex(h => re.test(h));
  const c = {ts: col(/timestamp|lead date|^date$/), call: col(/call/), name: col(/name/), amt: col(/amount|value/), resp: col(/response|remark|note/), ph: col(/phone|mobile|contact/), area: col(/area|location|address/), fu: col(/follow/), q: col(/quotation|quote/), d: col(/design/)};
  if (c.name < 0) return toast('No “Name” column found in the CSV.');
  const C = CRM(), seen = new Set(C.leads.map(l => (l.name + '|' + (l.phone || '').replace(/\D/g, '')).toLowerCase()));
  let n = 0, skip = 0, merged = 0;
  rows.slice(1).forEach((r, i) => { const g = k => c[k] >= 0 ? (r[c[k]] || '').trim() : '';
    const name = g('name'); if (!name) return; const key = (name + '|' + g('ph').replace(/\D/g, '')).toLowerCase(); if (seen.has(key)){ skip++; return; } seen.add(key);
    const date = csvDate(g('ts'), true), called = csvDate(g('call'), false), resp = g('resp'), r0 = resp.trim().toLowerCase();
    const stage = /^d+$/.test(r0) ? 'won' : r0 === 'ol' ? 'lost' : resp ? 'contacted' : 'new';
    const at = Date.parse((called || date || isoToday()) + 'T12:00') || Date.now();
    // same customer already here from a project (no phone yet): fill that lead instead of adding a second one
    const twin = C.leads.find(l => !l.phone && custName(l.name).toLowerCase() === custName(name).toLowerCase());
    if (twin){ Object.assign(twin, {phone: g('ph'), area: g('area') || twin.area, date: date || twin.date, called: called || twin.called, fu: csvDate(g('fu'), false) || twin.fu,
        amt: twin.amt || csvAmt(g('amt')), qLink: /^https?:/.test(g('q')) ? g('q') : twin.qLink || '', dLink: /^https?:/.test(g('d')) ? g('d') : twin.dLink || ''});
      if (crmStage(twin.stage).kind === 'open' && ['won','lost'].includes(stage) && C.stages.some(s => s.id === stage)) twin.stage = stage;
      if (resp) twin.hist.push({t: resp, at, k: 'r'}); twin.hist.push({t: 'Details imported from Google Sheet', at, k: 's'}); twin.hist.sort((x, y) => y.at - x.at); merged++; return; }
    C.leads.push({id: 'L' + Date.now().toString(36) + i, date, called, name, phone: g('ph'), area: g('area'), amt: csvAmt(g('amt')), fu: csvDate(g('fu'), false),
      stage: C.stages.some(s => s.id === stage) ? stage : C.stages[0].id, qLink: /^https?:/.test(g('q')) ? g('q') : '', dLink: /^https?:/.test(g('d')) ? g('d') : '',
      hist: (resp ? [{t: resp, at, k: 'r'}] : []).concat([{t: 'Imported from Google Sheet', at, k: 's'}])}); n++; });
  crmUpd(); toast('Imported ' + n + ' leads' + (merged ? ', ' + merged + ' matched to existing projects' : '') + (skip ? ', ' + skip + ' already in the list skipped' : '') + '. Sheet colours can’t come through a CSV: set Hot / Postponed stages by hand.');
}
LK.on('click', '#crmImp', () => { const f = $('crmFile'); f.value = ''; f.click(); }, 'crm');
LK.on('change', '#crmFile', (e, el) => { const f = el.files && el.files[0]; if (!f) return; f.text().then(importCsv).catch(err => LK.fail('crm import', err)); return false; }, 'crm');

// every project shows in the CRM: a project with no lead gets one (once; a deleted lead does not come back).
// A lead with the same customer name (the part before " · ") is linked instead of adding a second one.
const custName = n => String(n || '').split(' · ')[0].trim();
function projDate(p){ if (p.savedAt) { const d = new Date(p.savedAt); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
  const m = /^(\d{1,2}) ([A-Za-z]{3})/.exec(p.upd || ''); if (!m) return isoToday();
  const mo = 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].toLowerCase()) / 3 + 1, y = new Date().getFullYear(); if (mo < 1) return isoToday();
  const iso = y + '-' + String(mo).padStart(2,'0') + '-' + m[1].padStart(2,'0'); return iso > isoToday() ? (y - 1) + iso.slice(4) : iso; }
function crmSyncProjects(){
  const C = CRM(); C.seen = C.seen || []; let n = 0, linked = 0;
  const has = id => C.stages.some(s => s.id === id);
  S.projects.forEach(p => {
    if (C.seen.includes(p.id)) return; C.seen.push(p.id);
    if (C.leads.some(l => l.proj === p.id)) return;
    const nm = custName(p.name), same = nm && C.leads.find(l => !l.proj && custName(l.name).toLowerCase() === nm.toLowerCase());
    if (same){ same.proj = p.id; crmHist(same, 'Linked to project ' + p.name, 'd'); linked++; return; }
    const st = p.status === 'Won' && has('won') ? 'won' : p.status === 'Sent' && has('quoted') ? 'quoted' : p.read && has('design') ? 'design' : C.stages[0].id;
    const date = projDate(p);
    C.leads.push({id: 'L' + Date.now().toString(36) + n, date, called: '', name: /^new project$/i.test(nm) || !nm ? p.name : nm, phone: '', area: /^new project$/i.test(nm) ? '' : (p.name.split(' · ')[1] || '').trim(), amt: 0, stage: st, fu: '', proj: p.id,
      hist: [{t: 'Added from project “' + p.name + '”', at: Date.parse(date + 'T12:00') || Date.now(), k: 'd'}]}); n++; });
  if (n || linked){ LK.save(); toast((n ? n + ' project' + (n > 1 ? 's' : '') + ' added as leads' : '') + (n && linked ? ', ' : '') + (linked ? linked + ' linked to existing leads' : '') + '.'); }
}
// fill empty lead details from the linked project: customer details typed at PDF export (phone, name, site),
// or a 10-digit number written in the project name ("Vasant Patil 9049318957")
function crmFillFromProjects(){
  let ch = 0;
  CRM().leads.forEach(l => { const p = l.proj && S.projects.find(x => x.id === l.proj); if (!p) return; const c = p.cust || {};
    const inName = (/(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5})/.exec(p.name) || [])[1];
    if (!l.phone && (c.phone || inName)){ l.phone = (c.phone || inName).trim(); ch++; }
    if (!l.area && c.site){ l.area = c.site.trim(); ch++; }
    if (c.name && (!l.name || /^new project/i.test(l.name))){ l.name = c.name.trim(); ch++; }
    if (inName && l.name.includes(inName)){ l.name = l.name.replace(inName, '').trim(); ch++; } });
  if (ch) LK.save();
}
// enquiries from the Nectar website form (only when LayoutKaro runs inside the website): each becomes a New lead once
async function crmPullEnquiries(){
  let j; try { const r = await fetch('/api/enquiries'); if (!r.ok) return; j = await r.json(); } catch (e) { return; }
  const C = CRM(); C.enqSeen = C.enqSeen || []; let n = 0;
  (j.list || []).forEach(e => { if (C.enqSeen.includes(e.id)) return; C.enqSeen.push(e.id);
    const d = new Date(e.at), iso = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
    C.leads.unshift({id: 'L' + e.id, date: iso, called: '', name: e.name, phone: e.phone, area: e.area || '', amt: 0, stage: C.stages[0].id, fu: isoToday(), src: 'Website',
      hist: (e.msg ? [{t: e.msg, at: e.at, k: 'r'}] : []).concat([{t: 'Website enquiry' + (e.need ? ': ' + e.need : ''), at: e.at, k: 's'}])}); n++; });
  if (n){ LK.save(); if (S.screen === 'crm') renderCrm(); toast(n + ' new website enquir' + (n > 1 ? 'ies' : 'y') + ' added as leads.'); }
}
LK.screen('crm', {show(){ CRM(); crmSyncProjects(); crmFillFromProjects(); renderCrm(); crmPullEnquiries(); }});

// ---------- Admin: lead stages ----------
function renderCrmStages(){
  const el = $('crmStages'); if (!el) return; const C = CRM();
  el.innerHTML = `<table><thead><tr><th>Stage</th><th>Colour</th><th>Counts as</th><th class="n">Leads</th><th></th></tr></thead><tbody>
    ${C.stages.map((s, i) => `<tr><td><input class="t" data-csn="${i}" value="${esc(s.n)}" aria-label="Stage name"></td>
      <td><input type="color" data-csc="${i}" value="${s.c}" aria-label="Stage colour"></td>
      <td><select class="t" data-csk="${i}" aria-label="Counts as"><option value="open"${s.kind === 'open' ? ' selected' : ''}>Open (follow up)</option><option value="won"${s.kind === 'won' ? ' selected' : ''}>Won</option><option value="lost"${s.kind === 'lost' ? ' selected' : ''}>Lost</option></select></td>
      <td class="n">${C.leads.filter(l => l.stage === s.id).length}</td>
      <td><div class="crm-row"><button type="button" class="btn sm" data-csm="${i}:-1" aria-label="Move up"${i ? '' : ' disabled'}>↑</button><button type="button" class="btn sm" data-csm="${i}:1" aria-label="Move down"${i < C.stages.length - 1 ? '' : ' disabled'}>↓</button><button type="button" class="btn sm" data-csd="${i}">Delete</button></div></td></tr>`).join('')}
    </tbody></table><div class="crm-row" style="padding:10px 12px"><button type="button" class="btn sm gold" id="csAdd">+ Add stage</button><button type="button" class="btn sm" id="csReset">Reset to default stages</button></div>`;
}
LK.on('change', '[data-csn]', (e, el) => { const s = CRM().stages[+el.dataset.csn]; s.n = el.value.trim() || s.n; LK.save(); renderCrmStages(); }, 'admin');
LK.on('change', '[data-csc]', (e, el) => { CRM().stages[+el.dataset.csc].c = el.value; LK.save(); }, 'admin');
LK.on('change', '[data-csk]', (e, el) => { CRM().stages[+el.dataset.csk].kind = el.value; LK.save(); }, 'admin');
LK.on('click', '[data-csm]', (e, el) => { const [i, d] = el.dataset.csm.split(':').map(Number), A = CRM().stages, j = i + d; if (j < 0 || j >= A.length) return; [A[i], A[j]] = [A[j], A[i]]; LK.save(); renderCrmStages(); }, 'admin');
LK.on('click', '[data-csd]', (e, el) => { const C = CRM(), i = +el.dataset.csd, s = C.stages[i], used = C.leads.filter(l => l.stage === s.id);
  if (C.stages.length < 2) return toast('Keep at least one stage.');
  const to = C.stages[i ? 0 : 1];
  if (!confirm('Delete stage “' + s.n + '”?' + (used.length ? ' Its ' + used.length + ' leads move to “' + to.n + '”.' : ''))) return;
  used.forEach(l => { l.stage = to.id; crmHist(l, 'Stage “' + s.n + '” deleted → ' + to.n, 's'); }); C.stages.splice(i, 1); LK.save(); renderCrmStages(); }, 'admin');
LK.on('click', '#csAdd', () => { CRM().stages.push({id: 'st' + Date.now().toString(36), n: 'New stage', c: '#5B8DB8', kind: 'open'}); LK.save(); renderCrmStages(); }, 'admin');
LK.on('click', '#csReset', () => { if (!confirm('Go back to the default stages? Leads in stages that no longer exist move to “New”.')) return; const C = CRM(); C.stages = clone(CRM_STAGES);
  C.leads.forEach(l => { if (!C.stages.some(s => s.id === l.stage)) l.stage = 'new'; }); LK.save(); renderCrmStages(); }, 'admin');
LK.hook('admin.shown', renderCrmStages);
