/* LayoutKaro · project bar + My projects list
   Header: the open project's name (click to rename) and a Save button (saves to this PC now and says so).
   ☰ My projects: a list of saved projects to open, rename, duplicate or delete.
   Uses: core/store (S, P, LK.save, PC_SAVE), account/sidebar (SIDE_MENU)
   Hooks: LK.beforeGo (refresh the bar on every screen change)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const isDefaultName = n => !n || /^New project\b/.test(n);
const whenText = t => { if (!t) return ''; const d = new Date(t), now = new Date(), hm = d.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
  return d.toDateString() === now.toDateString() ? 'today ' + hm : d.toLocaleDateString([], {day: 'numeric', month: 'short'}) + ' ' + hm; };

// ---------- header bar ----------
(function mountBar(){
  const nav = document.querySelector('.top .nav'); if (!nav || $('pBar')) return;
  const b = document.createElement('div'); b.className = 'pbar'; b.id = 'pBar'; b.hidden = true;
  b.innerHTML = `<button type="button" class="pb-name" id="pbName" title="Rename project"></button><span class="pb-st" id="pbSt"></span><button type="button" class="btn sm gold pb-save" id="pbSave">💾 Save</button>`;
  nav.after(b);
})();
function pbRefresh(){
  const b = $('pBar'); if (!b) return; const p = P(), show = !!p && S.screen !== 'projects' && S.screen !== 'credits' && S.screen !== 'admin';
  b.hidden = !show; if (!show) return;
  $('pbName').textContent = p.name || 'Untitled project';
  $('pbSt').textContent = p.savedAt ? 'Saved ' + whenText(p.savedAt) : 'Not saved yet';
}
LK.beforeGo.push(() => setTimeout(pbRefresh, 0));
setTimeout(pbRefresh, 0);

// save now; waits for the PC to confirm
async function saveProject(){
  const p = P(); if (!p) return;
  p.savedAt = Date.now(); p.upd = LK.today ? LK.today() : 'Today';
  LK.save(); const body = JSON.stringify(S);
  if (typeof PC_SAVE !== 'undefined' && PC_SAVE){
    try { const r = await fetch('/api/state', {method: 'PUT', headers: {'Content-Type': 'application/json'}, body}); if (!r.ok) throw new Error('HTTP ' + r.status);
      toast('Saved “' + p.name + '”.'); }
    catch (e) { toast('Could not save.'); }
  } else toast('Saved “' + p.name + '”.');
  pbRefresh(); if (S.screen === 'studio' && typeof renderStPanel === 'function') renderStPanel();
}
function nameModal(title, value, done){
  modal(`<div class="mb co-m"><div class="row" style="justify-content:space-between;align-items:center"><h3>${esc(title)}</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <label class="co-f">Project name<input class="t" id="pnIn" value="${esc(value)}" placeholder="e.g. Kulkarni · 2BHK Kothrud" maxlength="80"></label>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" id="pnOk">Save</button></div></div>`);
  PN.done = done; setTimeout(() => { const i = $('pnIn'); if (i){ i.focus(); i.select(); } }, 30);
}
const PN = {done: null};
function pnOk(){ const v = ($('pnIn').value || '').trim(); if (!v){ toast('Type a name for the project.'); return; } closeModal(); PN.done && PN.done(v); }
LK.on('click', '#pnOk', pnOk, 'project bar');
LK.on('keydown', '#pnIn', e => { if (e.key !== 'Enter') return false; pnOk(); }, 'project bar');
LK.on('click', '#pbSave', () => { const p = P(); if (!p) return;
  if (isDefaultName(p.name)) nameModal('Save project', '', v => { p.name = v; saveProject(); });
  else saveProject(); }, 'project bar');
LK.on('click', '#pbName', () => { const p = P(); if (!p) return;
  nameModal('Rename project', isDefaultName(p.name) ? '' : p.name, v => { p.name = v; saveProject(); }); }, 'project bar');
// Ctrl+S saves too
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S') && P() && !$('pBar').hidden){ e.preventDefault(); $('pbSave').click(); } });

// ---------- ☰ My projects ----------
const MP = {q: '', del: null};
function myProjectsModal(){
  modal(`<div class="mb co-m mp-m"><div class="row" style="justify-content:space-between;align-items:center"><h3>My projects</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <input class="t" id="mpQ" placeholder="Search projects…" aria-label="Search projects" value="${esc(MP.q)}">
    <div class="mp-list" id="mpList"></div>
    <div class="row"><button type="button" class="btn" data-mpnew>＋ New project</button></div></div>`);
  $('mcard').classList.add('wide'); mpDraw();
}
function mpDraw(){
  const q = MP.q.toLowerCase(), L = S.projects.filter(p => !q || (p.name || '').toLowerCase().includes(q))
    .slice().sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  $('mpList').innerHTML = L.length ? L.map(p => { const last = p.vers && p.vers[p.vers.length - 1], rooms = p.plan && p.plan.rooms ? p.plan.rooms.length : 0;
    return `<div class="mp-row${p.id === S.cur ? ' on' : ''}"><div class="mp-i"><b>${esc(p.name || 'Untitled project')}</b>
      <small>${p.savedAt ? 'Saved ' + whenText(p.savedAt) : 'Updated ' + esc(p.upd || '')}${rooms ? ' · ' + rooms + ' rooms' : ''}${last ? ' · ₹ ' + fmt(last.tot) : ''}${p.id === S.cur ? ' · open now' : ''}</small></div>
      <span class="row" style="gap:6px">${MP.del === p.id
        ? `<span class="mp-ask">Delete this project?</span><button type="button" class="btn sm" data-mpno>No</button><button type="button" class="btn sm mp-del" data-mpyes="${p.id}">Yes, delete</button>`
        : `<button type="button" class="btn sm gold" data-mpopen="${p.id}">Open</button><button type="button" class="btn sm" data-mpren="${p.id}">Rename</button><button type="button" class="btn sm" data-mpdup="${p.id}">Duplicate</button><button type="button" class="btn sm" data-mpdel="${p.id}" aria-label="Delete ${esc(p.name)}">🗑</button>`}</span></div>`; }).join('')
    : '<p class="fn-hint">No projects match.</p>';
}
LK.on('input', '#mpQ', (e, el) => { MP.q = el.value; mpDraw(); }, 'my projects');
LK.on('click', '[data-mpopen]', (e, el) => { S.cur = el.dataset.mpopen; closeModal(); LK.save(); go(P().read ? 'studio' : 'plan'); }, 'my projects');
LK.on('click', '[data-mpren]', (e, el) => { const p = S.projects.find(x => x.id === el.dataset.mpren); if (!p) return;
  nameModal('Rename project', isDefaultName(p.name) ? '' : p.name, v => { p.name = v; p.savedAt = Date.now(); LK.save(); myProjectsModal(); pbRefresh(); }); }, 'my projects');
LK.on('click', '[data-mpdup]', (e, el) => { const src = S.projects.find(p => p.id === el.dataset.mpdup); if (!src) return;
  const c = clone(src); c.id = newProjectId(); c.name = src.name + ' (copy)'; c.unlocked = false; c.vers = []; c.status = 'Draft'; c.upd = LK.today(); c.savedAt = Date.now();
  S.projects.unshift(c); LK.save(); mpDraw(); toast('Duplicated “' + src.name + '”.'); }, 'my projects');
LK.on('click', '[data-mpdel]', (e, el) => { MP.del = el.dataset.mpdel; mpDraw(); }, 'my projects');
LK.on('click', '[data-mpno]', () => { MP.del = null; mpDraw(); }, 'my projects');
LK.on('click', '[data-mpyes]', (e, el) => { const id = el.dataset.mpyes, p = S.projects.find(x => x.id === id); MP.del = null;
  if (!p) return; if (S.projects.length === 1){ toast('Keep at least one project.'); mpDraw(); return; }
  S.projects = S.projects.filter(x => x.id !== id); if (S.cur === id) S.cur = S.projects[0].id;
  LK.save(); mpDraw(); toast('Deleted “' + p.name + '”.');
  if (S.screen === 'projects') renderProjects(); pbRefresh(); }, 'my projects');
LK.on('click', '[data-mpnew]', () => { closeModal(); go('projects'); }, 'my projects');
// the sidebar's "My projects" opens this list
(function(){ const m = SIDE_MENU.find(x => x.k === 'projects'); if (m) m.run = () => myProjectsModal(); })();
