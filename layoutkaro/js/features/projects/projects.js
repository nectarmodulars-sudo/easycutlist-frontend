/* LayoutKaro · Projects screen
   Project cards, new project, open, duplicate, history.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
function renderProjects(){
  $('pstart').innerHTML = `<h2 class="st-hello">What would you like to create?</h2><div class="st-start">
    <button type="button" class="st-card" data-start="generate"><i class="c1">✦</i><b>Generate a plan</b><span>Answer a few questions, get a plan back</span><em>Plot · BHK · Vastu · rooms</em><u>Set requirements →</u></button>
    <button type="button" class="st-card" data-start="upload"><i class="c2">⇪</i><b>Upload a plan</b><span>Photo, scan or PDF of your house plan</span><em>JPG · PNG · PDF</em><u>Choose a file →</u></button>
    <button type="button" class="st-card" data-start="scratch"><i class="c3">✎</i><b>Draw from scratch</b><span>Drag rooms or draw walls on a blank canvas</span><em>Indian room types · ft-in or mm</em><u>Open the canvas →</u></button>
    <button type="button" class="st-card" data-start="template"><i class="c4">▦</i><b>Start from a template</b><span>Ready 1BHK, 2BHK and 3BHK plans</span><em>Doors, windows, Vastu set</em><u>Pick a template →</u></button></div>
    <p class="st-hello sm" style="font-weight:500">Your ${S.projects.length} projects are listed in <button type="button" class="btn sm gold" data-go-crm>CRM →</button></p>`;
  $('plist').innerHTML = '';   // project cards moved to the CRM: one list of customers
}

function newProjectId(){ let n = S.projects.length + 1; while (S.projects.some(p => p.id === 'P' + n)) n++; return 'P' + n; }
LK.on('click', '#newProj', () => { const id = newProjectId(); S.projects.unshift(freshProject({id, name:'New project · ' + id, status:'Draft', unlocked:false, read:false, opt:'standard', upd:'Today', vers:[]})); S.cur = id; go('plan'); }, 'projects');
LK.on('click', '[data-open]', (e, el) => { S.cur = el.dataset.open; go(P().read ? 'studio' : 'plan'); }, 'projects');
function startProject(name, plan, read){ const id = newProjectId(); const p = {id, name, status:'Draft', unlocked:false, read, opt:'standard', upd:'Today', vers:[], plan, items:{standard:[], saver:[], storage:[]}, loose:{standard:[], saver:[], storage:[]}}; S.projects.unshift(p); S.cur = id; syncPlan(); return p; }
LK.on('click', '[data-start]', (e, el) => { const k = el.dataset.start;
  if (k === 'generate'){ newBrief(); go('generate'); return; }
  if (k === 'upload'){ TR.cv = null; TR.src = null; TR.rooms = []; const p = startProject('New project · upload', sampleToPlan(), false); Object.keys(OPTIONS).forEach(o => { p.items[o] = clone(OPTIONS[o].items); p.loose[o] = clone(OPTIONS[o].loose); }); go('plan'); return; }
  if (k === 'scratch'){ startProject('New project · from scratch', blankPlan(), true); ST.tool = 'select'; go('studio'); setTimeout(() => { $('stHint').hidden = false; $('stHint').textContent = 'Start with Rooms ▾ below: pick a room, then drag it on the canvas. Or ✎ to draw walls.'; }, 50); return; }
  modal(`<div class="mb"><div class="row" style="justify-content:space-between;align-items:center"><h3>Pick a template</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <div class="st-tpls"><button type="button" data-tpl="1bhk"><b>1BHK</b><span>≈ 450 sq ft · hall, kitchen, bedroom, toilet, dry balcony</span></button>
    <button type="button" data-tpl="2bhk"><b>2BHK</b><span>≈ 650 sq ft · hall, kitchen, 2 bedrooms, pooja (sample with 3 layouts)</span></button>
    <button type="button" data-tpl="3bhk"><b>3BHK</b><span>≈ 1,250 sq ft · hall, dining, kitchen, utility, 3 bedrooms, 2 toilets, pooja, balcony</span></button></div></div>`); }, 'projects');
LK.on('click', '[data-tpl]', (e, el) => { const k = el.dataset.tpl; closeModal();
  if (k === '2bhk'){ const p = startProject('2BHK template', sampleToPlan(), true); Object.keys(OPTIONS).forEach(o => { p.items[o] = clone(OPTIONS[o].items); p.loose[o] = clone(OPTIONS[o].loose); }); }
  else { startProject(TEMPLATES[k].name.split(' ·')[0] + ' template', blankPlan(), true); buildTemplate(k); furnishAll(); }
  go('studio'); toast('Template ready. Click any room, wall, door or unit to edit it.'); }, 'projects');
LK.on('click', '[data-dup]', (e, el) => { const src = S.projects.find(p => p.id === el.dataset.dup), c = clone(src); c.id = newProjectId(); c.name = src.name + ' (copy)'; c.unlocked = false; c.vers = []; c.status = 'Draft'; c.upd = 'Today'; S.projects.unshift(c); renderProjects(); toast('Duplicated. Layout and edits copied; unlock again to quote.'); }, 'projects');
LK.on('click', '[data-hist]', (e, el) => { const h = $('h-' + el.dataset.hist); h.hidden = !h.hidden; }, 'projects');
LK.on('click', '[data-restore]', (e, el) => { toast('Restored v' + el.dataset.restore.split(':')[1] + '. The current version is kept as a new revision.'); }, 'projects');
LK.screen('projects', {show: renderProjects});
LK.on('click', '[data-go-crm]', () => go('crm'), 'projects');
