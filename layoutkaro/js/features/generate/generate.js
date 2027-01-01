/* LayoutKaro · Generate a plan (chat + checklist)
   Left: a short chat that collects the brief (floors, area, plot shape + main door, rooms, Vastu, extras, options).
   Every question has tap-to-answer chips; typing works too ("30x40", "3bhk", "east facing", "pooja").
   Right: checklist while gathering, progress while generating, then the options to open in the Studio.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
const GSTEPS = [['floors','Number of floors'],['area','Built-up area'],['shape','Plot shape and main door'],['rooms','Rooms'],['vastu','Vastu'],['extra','Additional requirements']];
const BHK = {1:{master:0,bedroom:1,toilet:0,ctoilet:1,dining:0,pooja:0,utility:0,balcony:1}, 2:{master:1,bedroom:1,toilet:1,ctoilet:1,dining:1,pooja:1,utility:0,balcony:1},
  3:{master:1,bedroom:1,kids:1,toilet:1,ctoilet:1,dining:1,pooja:1,utility:1,balcony:1}, 4:{master:1,bedroom:2,kids:1,toilet:2,ctoilet:1,dining:1,pooja:1,utility:1,balcony:2}};
const ROOM_COUNTERS = [['master','Master bedroom',0,2],['bedroom','Bedroom',0,4],['kids','Kids room',0,2],['guest','Guest room',0,2],['toilet','Attached toilet',0,4],['ctoilet','Common toilet',0,2],
  ['dining','Dining',0,1],['pooja','Pooja',0,1],['utility','Utility / wash',0,1],['study','Study',0,1],['servant','Servant room',0,1],['balcony','Balcony',0,2],['parking','Parking',0,1]];
let G = null;
function newBrief(){ G = {step:'floors', done:{}, msgs:[], req:{floors:1, area:0, W:0, D:0, facing:'E', rooms:clone(BHK[2]), vastu:true, openKitchen:false, style:'standard'}, n:1, busy:false, opts:null}; gBot('Let\'s plan your home. First: how many floors?'); }
function gBot(t){ G.msgs.push({who:'bot', t}); }
function gUser(t){ G.msgs.push({who:'me', t}); }
const sqftOf = r => Math.round((r.W*r.D)/144);
function roomsText(R){ const beds = (R.master||0)+(R.bedroom||0)+(R.kids||0)+(R.guest||0); const x = []; if (R.dining) x.push('dining'); if (R.pooja) x.push('pooja'); if (R.utility) x.push('utility'); if (R.study) x.push('study'); if (R.balcony) x.push(R.balcony + ' balcony'); if (R.parking) x.push('parking');
  return `${beds}BHK · ${(R.toilet||0)+(R.ctoilet||0)} toilets${x.length ? ' · ' + x.join(', ') : ''}`; }
function nextStep(){
  const order = ['floors','area','shape','rooms','vastu','extra','options']; G.step = order[order.indexOf(G.step) + 1] || 'options';
  while ((G.step === 'rooms' || G.step === 'vastu') && G.done[G.step]){ if (G.step === 'rooms') gBot('Rooms: ' + roomsText(G.req.rooms) + '.'); G.step = order[order.indexOf(G.step) + 1]; }
  if (G.step === 'area') gBot('Got it — one floor. How much built-up area are you aiming for? Tap a size or type it (sq ft or m²). You can also type the plot size, like 30x40.');
  if (G.step === 'shape') gBot(`${fmt(G.req.area)} sq ft. Now pick the plot shape and the side of the main door.`);
  if (G.step === 'rooms') gBot('Which rooms do you need? Pick a BHK or set each room.');
  if (G.step === 'vastu') gBot('Should the layout follow Vastu? (kitchen in SE, master bedroom in SW, pooja in NE, no toilet in NE)');
  if (G.step === 'extra') gBot('Anything else? For example an open kitchen, or a layout style with more storage.');
  if (G.step === 'options') gBot('Ready. How many options should I make? I\'ll rank them by Vastu.');
}
function setArea(a, W, D){
  const r = G.req; r.area = Math.max(250, Math.min(6000, Math.round(a)));
  if (W && D){ r.W = Math.round(W); r.D = Math.round(D); G.done.shape = true; } else { const side = Math.sqrt(r.area*144); r.W = Math.round(side*1.0/6)*6; r.D = Math.round(r.area*144/r.W/6)*6; }
  // a sensible BHK for the size
  if (!G.roomsSet) r.rooms = clone(BHK[r.area < 600 ? 1 : r.area < 950 ? 2 : r.area < 1600 ? 3 : 4]);
  G.done.area = true;
}
// free text: plot sizes, areas, BHK, facing, Vastu, extras
function parseBrief(t){
  const s = t.toLowerCase(), r = G.req; let hit = false;
  const plot = s.match(/(\d+(?:\.\d+)?)\s*(?:ft|')?\s*[x×*]\s*(\d+(?:\.\d+)?)/);
  if (plot){ setArea(+plot[1] * +plot[2], +plot[1]*12, +plot[2]*12); hit = true; }
  else { const a = s.match(/(\d{3,5}(?:\.\d+)?)\s*(sq\.?\s*ft|sqft|sft|ft2|sq\.?\s*m|m2|m²|sqm)?/); if (a && (G.step === 'area' || a[2])){ const v = +a[1], m2 = a[2] && /m/.test(a[2]) && !/ft/.test(a[2]); setArea(m2 ? v*10.764 : v); hit = true; } }
  const b = s.match(/([1-4])\s*-?\s*bhk/); if (b){ r.rooms = clone(BHK[+b[1]]); G.roomsSet = true; G.done.rooms = true; hit = true; }
  const f = s.match(/\b(north|east|south|west)\b(?:[\s-]*facing)?/); if (f && /facing|door|entr|road|face/.test(s)){ r.facing = f[1][0].toUpperCase(); hit = true; }
  if (/\b(no|not|skip|without)\b.*vastu|vastu\s*(not|no)/.test(s)){ r.vastu = false; G.done.vastu = true; hit = true; } else if (/vastu/.test(s)){ r.vastu = true; G.done.vastu = true; hit = true; }
  if (/open kitchen/.test(s)){ r.openKitchen = true; hit = true; }
  [['pooja','pooja'],['study','study'],['utility','utility'],['servant','servant'],['parking','parking'],['balcony','balcony'],['dining','dining']].forEach(([k, key]) => { if (new RegExp('\\b' + k).test(s) && !/\bno\s+/.test(s.split(k)[0].slice(-4))){ r.rooms[key] = Math.max(1, r.rooms[key]||0); hit = true; } });
  if (/storage|loft/.test(s)){ r.style = 'storage'; hit = true; } if (/space saver|compact|wall bed/.test(s)){ r.style = 'saver'; hit = true; }
  if (G.step === 'floors' && /^\s*\d/.test(s)){ hit = true; }
  if (G.step === 'options'){ const n = s.match(/\b([124])\b/); if (n){ G.n = +n[1]; hit = true; } }
  return hit;
}
function gAnswer(text, silent){
  if (!silent) gUser(text);
  const st = G.step, ok = parseBrief(text);
  if (st === 'floors'){ const n = parseInt(text) || 1; G.done.floors = true; if (n > 1) gBot('Multi-floor plans come in a later build. I\'ll plan the ground floor now.'); nextStep(); }
  else if (st === 'area'){ if (!G.done.area){ gBot('I could not read a size there. Try 900 sq ft, 85 m² or 30x40.'); } else { if (G.done.shape){ gBot(`Plot ${ftin(G.req.W)} × ${ftin(G.req.D)} (${fmt(sqftOf(G.req))} sq ft)` + (/facing|door/.test(text.toLowerCase()) ? `, main door on the ${({N:'north',E:'east',S:'south',W:'west'})[G.req.facing]}. Tap “Choose shape” to confirm.` : '. Which side is the main door? Tap “Choose shape” to set it.')); G.step = 'shape'; G.done.shape = false; } else nextStep(); } }
  else if (st === 'rooms'){ if (ok){ G.done.rooms = true; gBot('Rooms: ' + roomsText(G.req.rooms) + '.'); nextStep(); } else gBot('Tap a BHK or “Choose rooms”.'); }
  else if (st === 'vastu'){ if (/^\s*(y|yes|haan|ha|ok|sure)/i.test(text)){ G.req.vastu = true; } else if (/^\s*n/i.test(text)) G.req.vastu = false; G.done.vastu = true; nextStep(); }
  else if (st === 'extra'){ G.done.extra = true; gBot(ok ? 'Noted.' : 'Okay.'); nextStep(); }
  else if (st === 'options'){ if (!ok) G.n = 1; runGenerate(); return; }
  else if (ok && st !== 'shape') nextStep();
  renderGen();
}
function gChips(){
  const st = G.step; if (G.busy) return '';
  if (G.opts) return `<button type="button" class="g-chip" id="gAgain2">Start a new brief</button>`;
  const chip = (t, a) => `<button type="button" class="g-chip" data-ga="${esc(a || t)}">${esc(t)}</button>`;
  if (st === 'floors') return chip('1 floor','1') + `<button type="button" class="g-chip lock" data-toast="Multi-floor plans come in a later build.">2 floors 🔒</button><button type="button" class="g-chip lock" data-toast="Multi-floor plans come in a later build.">3 floors 🔒</button>`;
  if (st === 'area') return ['600','900','1200','1500','2000'].map(a => chip(a + ' sq ft', a + ' sq ft')).join('') + chip('30x40 plot','30x40') + chip('30x50 plot','30x50');
  if (st === 'shape') return `<button type="button" class="g-act" id="gShape">▭ Choose shape <span>›</span></button>`;
  if (st === 'rooms') return ['1','2','3','4'].map(b => chip(b + 'BHK', b + 'bhk')).join('') + `<button type="button" class="g-act" id="gRooms">▦ Choose rooms <span>›</span></button>`;
  if (st === 'vastu') return chip('Yes, follow Vastu','yes') + chip('Not needed','no');
  if (st === 'extra') return chip('Open kitchen','open kitchen') + chip('More storage (lofts)','more storage') + chip('Space saver','space saver') + chip('Nothing else','nothing');
  if (st === 'options') return `<div class="g-opts"><label>Number of options</label><div class="seg st-seg">${[1,2,4].map(n => `<button data-gn="${n}" aria-pressed="${G.n===n}">${n}</button>`).join('')}</div></div><button type="button" class="btn gold" id="gGo">✦ Generate my floor plan</button>`;
  return '';
}
function renderGen(){
  if (!G) newBrief();
  $('gMsgs').innerHTML = G.msgs.map(m => `<div class="g-msg ${m.who}">${m.html || esc(m.t)}</div>`).join('') + (G.busy ? `<div class="g-msg bot g-typing">Generating floor plan…</div>` : '');
  $('gSug').innerHTML = gChips(); $('gSug').hidden = !$('gSug').innerHTML;
  const box = $('gMsgs'); box.scrollTop = box.scrollHeight;
  if (G.opts) return renderGenOptions();
  if (G.busy) return;
  const done = k => k === 'floors' ? G.done.floors : k === 'area' ? G.done.area : k === 'shape' ? G.done.shape : k === 'rooms' ? G.done.rooms : k === 'vastu' ? G.done.vastu : G.done.extra;
  const r = G.req, val = {floors:'1 floor', area: r.area ? fmt(r.area) + ' sq ft' : '', shape: G.done.shape ? `${ftin(r.W)} × ${ftin(r.D)} · door ${({N:'north',E:'east',S:'south',W:'west'})[r.facing]}` : '', rooms: G.done.rooms ? roomsText(r.rooms) : '', vastu: G.done.vastu ? (r.vastu ? 'Follow Vastu' : 'Not needed') : '', extra: G.done.extra ? ([r.openKitchen && 'open kitchen', r.style !== 'standard' && (r.style === 'storage' ? 'more storage' : 'space saver')].filter(Boolean).join(', ') || 'none') : ''};
  $('gRight').innerHTML = `<div class="g-check"><h3>Gathering your input</h3>${GSTEPS.map(([k, l]) => `<div class="g-ci ${done(k)?'on':''} ${G.step===k?'cur':''}"><i>${done(k)?'✓':''}</i><b>${l}</b><span>${esc(val[k]||'')}</span></div>`).join('')}</div>`;
}
// ---------- shape modal ----------
function shapeModal(){
  const r = G.req; if (!r.W){ setArea(r.area || 900); G.done.area = true; }
  const S0 = {W: r.W, D: r.D, f: r.facing};
  const draw = () => {
    const k = Math.min(300/S0.W, 220/S0.D), w = S0.W*k, h = S0.D*k, x = (380-w)/2, y = (270-h)/2;
    const door = {N:[x+w/2-14, y-3, 28, 6], S:[x+w/2-14, y+h-3, 28, 6], W:[x-3, y+h/2-14, 6, 28], E:[x+w-3, y+h/2-14, 6, 28]}[S0.f];
    $('gShPrev').innerHTML = `<svg viewBox="0 0 380 270" role="img" aria-label="Plot shape"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="rgba(56,189,248,.12)" stroke="#38BDF8" stroke-width="2"/>
      <text x="${x+w/2}" y="${y+h/2-6}" text-anchor="middle" fill="#7DD3FC" font-size="13" font-weight="700">Living space</text><text x="${x+w/2}" y="${y+h/2+12}" text-anchor="middle" fill="#7DD3FC" font-size="13" font-family="JetBrains Mono,monospace">${fmt(Math.round(S0.W*S0.D/144))} ft²</text>
      <text x="${x+w/2}" y="${y-10}" text-anchor="middle" fill="#ECB22E" font-size="12" font-family="JetBrains Mono,monospace">${ftin(S0.W)}</text><text x="${x-8}" y="${y+h/2}" text-anchor="end" fill="#ECB22E" font-size="12" font-family="JetBrains Mono,monospace">${ftin(S0.D)}</text>
      <rect x="${door[0]}" y="${door[1]}" width="${door[2]}" height="${door[3]}" fill="#ECB22E"/><text x="${door[0]+door[2]/2}" y="${S0.f==='S'?door[1]+20:S0.f==='N'?door[1]-6+26:door[1]+door[3]/2+4}" text-anchor="middle" fill="#ECB22E" font-size="10" font-weight="800">${S0.f==='E'||S0.f==='W'?'':'MAIN DOOR'}</text>
      <text x="360" y="26" text-anchor="middle" fill="#ECB22E" font-size="11" font-weight="800">N</text><path d="M360 30 L355 42 L365 42 Z" fill="#ECB22E"/></svg>`;
    $('gShW').value = ftin(S0.W); $('gShD').value = ftin(S0.D);
    document.querySelectorAll('[data-gdoor]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.gdoor === S0.f)));
  };
  modal(`<div class="mb"><div class="row" style="justify-content:space-between;align-items:center"><h3>Choose shape</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <div class="g-shp" id="gShPrev"></div>
    <div class="g-shrow"><label>Width<input class="st-in" id="gShW"></label><label>Depth<input class="st-in" id="gShD"></label><button class="btn sm" id="gShRot" title="Swap width and depth">⟲</button></div>
    <div class="g-shrow"><span>Shape</span><div class="seg st-seg">${[['1','Square'],['1.33','Wide'],['0.75','Deep'],['0.6','Long']].map(([a,l]) => `<button data-gasp="${a}">${l}</button>`).join('')}</div></div>
    <div class="g-shrow"><span>Main door</span><div class="seg st-seg">${[['N','North'],['E','East'],['S','South'],['W','West']].map(([a,l]) => `<button data-gdoor="${a}">${l}</button>`).join('')}</div></div>
    <p class="st-muted">Rectangle plots for now. L and U shapes come later. North is up.</p>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" id="gShOk">Use this shape</button></div></div>`);
  G.shape = {S0, draw}; draw();
}
LK.on('click', '#gShape', () => shapeModal(), 'generate');
LK.on('click', '[data-gdoor]', (e, el) => { G.shape.S0.f = el.dataset.gdoor; G.shape.draw(); }, 'generate');
LK.on('click', '[data-gasp]', (e, el) => { const S0 = G.shape.S0, a = S0.W*S0.D, r = +el.dataset.gasp; S0.W = Math.round(Math.sqrt(a*r)/6)*6; S0.D = Math.round(a/S0.W/6)*6; G.shape.draw(); }, 'generate');
LK.on('click', '#gShRot', () => { const S0 = G.shape.S0, t = S0.W; S0.W = S0.D; S0.D = t; G.shape.draw(); }, 'generate');
LK.on('change', '#gShW, #gShD', (e, el) => { const v = parseLen(el.value); if (isNaN(v) || v < 180 || v > 1200){ toast('Use a size between 15 ft and 100 ft.'); G.shape.draw(); return; } G.shape.S0[el.id === 'gShW' ? 'W' : 'D'] = Math.round(v); G.shape.draw(); }, 'generate');
LK.on('click', '#gShOk', () => { const S0 = G.shape.S0, r = G.req; r.W = S0.W; r.D = S0.D; r.facing = S0.f; r.area = sqftOf(r); G.done.shape = true; closeModal();
  G.msgs.push({who:'me', html:`<div class="g-shapemsg"><span style="aspect-ratio:${r.W}/${r.D}"></span><b>${ftin(r.W)} × ${ftin(r.D)}</b><small>Main door: ${({N:'north',E:'east',S:'south',W:'west'})[r.facing]}</small></div>`});
  if (!G.roomsSet) r.rooms = clone(BHK[r.area < 600 ? 1 : r.area < 950 ? 2 : r.area < 1600 ? 3 : 4]);
  G.step = 'shape'; nextStep(); renderGen(); }, 'generate');
// ---------- rooms modal ----------
function roomsModal(){
  G.roomDraft = clone(G.req.rooms);
  const body = () => { const R = G.roomDraft; return `<div class="g-bhk">${[1,2,3,4].map(b => `<button type="button" class="g-chip" data-gbhk="${b}">${b}BHK</button>`).join('')}</div>
    <div class="g-rc">${ROOM_COUNTERS.map(([k, l, mn, mx]) => `<div class="g-rrow"><span>${l}</span><div class="g-cnt"><button data-gcnt="${k}:-1" aria-label="Fewer ${l}">−</button><b>${R[k]||0}</b><button data-gcnt="${k}:1" aria-label="More ${l}">+</button></div></div>`).join('')}</div>
    <p class="st-muted">Kitchen, living and a passage are always included.</p>`; };
  modal(`<div class="mb"><div class="row" style="justify-content:space-between;align-items:center"><h3>Add rooms</h3><button class="btn sm" data-close aria-label="Close">✕</button></div><div id="gRoomBody">${body()}</div>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" id="gRoomOk">Use these rooms</button></div></div>`);
  G.roomBody = body;
}
LK.on('click', '#gRooms', () => roomsModal(), 'generate');
LK.on('click', '[data-gcnt]', (e, el) => { const [k, d] = el.dataset.gcnt.split(':'), c = ROOM_COUNTERS.find(x => x[0] === k), R = G.roomDraft; R[k] = Math.max(c[2], Math.min(c[3], (R[k]||0) + (+d))); $('gRoomBody').innerHTML = G.roomBody(); }, 'generate');
LK.on('click', '[data-gbhk]', (e, el) => { G.roomDraft = clone(BHK[+el.dataset.gbhk]); $('gRoomBody').innerHTML = G.roomBody(); }, 'generate');
LK.on('click', '#gRoomOk', () => { const R = G.roomDraft, beds = (R.master||0)+(R.bedroom||0)+(R.kids||0)+(R.guest||0); if (!beds){ toast('Add at least one bedroom.'); return; }
  G.req.rooms = R; G.roomsSet = true; G.done.rooms = true; closeModal(); gUser('Rooms: ' + roomsText(R)); G.step = 'rooms'; nextStep(); renderGen(); }, 'generate');
// ---------- generate + options ----------
LK.on('click', '[data-gn]', (e, el) => { G.n = +el.dataset.gn; renderGen(); }, 'generate');
LK.on('click', '#gGo', () => runGenerate(), 'generate');
function runGenerate(){
  const r = G.req; if (!r.W || !G.done.rooms){ toast('Finish the brief first.'); return; }
  gUser(`Generate ${G.n} option${G.n>1?'s':''}`); G.busy = true; renderGen();
  const stages = ['Drawing plan outline','Placing rooms','Doors and windows','Placing modular units'];
  $('gRight').innerHTML = `<div class="g-check"><h3>Generation in progress</h3>${stages.map((s, i) => `<div class="g-ci" id="gst${i}"><i></i><b>${s}</b></div>`).join('')}</div>`;
  let i = 0; const tick = () => { const el = $('gst' + i); if (el){ el.classList.add('on'); el.querySelector('i').textContent = '✓'; } i++; if (i < stages.length) setTimeout(tick, 380); else setTimeout(finishGenerate, 300); };
  setTimeout(tick, 300);
}
function finishGenerate(){
  const r = G.req, id = newProjectId(), beds = (r.rooms.master||0)+(r.rooms.bedroom||0)+(r.rooms.kids||0)+(r.rooms.guest||0);
  const p = {id, name:`${beds}BHK · ${fmt(r.area)} sq ft · ${({N:'north',E:'east',S:'south',W:'west'})[r.facing]} facing`, status:'Draft', unlocked:false, read:true, opt:r.style, upd:'Today', vers:[], plan:blankPlan(), items:{standard:[], saver:[], storage:[]}, loose:{standard:[], saver:[], storage:[]}};
  const prev = S.cur; S.projects.unshift(p); S.cur = id;
  try {
    const opts = generateOptions(r, G.n);
    opts.forEach((o, i) => { p.plan = clone(o.plan); p.items = clone(o.items); p.loose = clone(o.loose); syncPlan(); o.svg = planSvgForExport().replace(/^<\?xml[^>]*>/, ''); o.n = i + 1; });
    G.opts = opts; G.pid = id; G.busy = false;
    const best = opts[0]; p.plan = clone(best.plan); p.items = clone(best.items); p.loose = clone(best.loose); p.alts = opts.map(o => ({plan:o.plan, items:o.items, loose:o.loose, score:o.score})); syncPlan();
    gBot(`Your plan${opts.length>1?'s are':' is'} ready. ${opts.length>1?'They are ranked by Vastu. ':''}Open one in the Studio to fine-tune walls, doors and units.`);
  } catch (err){ S.projects = S.projects.filter(x => x.id !== id); S.cur = prev; G.busy = false; gBot('That brief did not fit: ' + err.message + '. Try a bigger area or fewer rooms.'); console.error(err); }
  LK.save(); renderGen();
}
function renderGenOptions(){
  $('gRight').innerHTML = `<div class="g-res"><h3>${G.opts.length} option${G.opts.length>1?'s':''} · ${esc(roomsText(G.req.rooms))}</h3><div class="g-grid">${G.opts.map((o, i) => {
    const area = o.plan.rooms.filter(r => (ROOM_TYPE[r.type]||{}).g !== 'Outdoor').reduce((a, r) => a + r.r[2]*r.r[3], 0)/144;
    return `<div class="g-card"><div class="g-thumb">${o.svg}</div><div class="g-meta"><b>Option ${i+1}</b><span class="chip ${o.score>=70?'green':o.score>=45?'gold':'red'}">Vastu ${o.score}%</span></div>
      <div class="g-kv">${Math.round(area)} sq ft carpet · ${o.rooms} rooms · ${(o.items[G.req.style]||[]).length} units</div>
      <div class="acts"><button class="btn gold sm" data-gopen="${i}">Open in Studio</button></div></div>`; }).join('')}</div>
    <div class="acts" style="justify-content:center;margin-top:12px"><button class="btn" id="gAgain">Start a new brief</button></div></div>`;
}
LK.on('click', '[data-gopen]', (e, el) => { const o = G.opts[+el.dataset.gopen], p = S.projects.find(x => x.id === G.pid); if (!p) return; S.cur = p.id; p.plan = clone(o.plan); p.items = clone(o.items); p.loose = clone(o.loose); syncPlan(); ST.view = null; ST.sel = null; ST.proj = null; go('studio'); toast('Option ' + (+el.dataset.gopen + 1) + ' opened. Every room, wall, door and unit can be edited.'); }, 'generate');
LK.on('click', '#gAgain, #gAgain2', () => { newBrief(); renderGen(); }, 'generate');
LK.on('click', '[data-ga]', (e, el) => gAnswer(el.textContent.replace(' 🔒',''), false) || 0, 'generate');
LK.on('keydown', '#gIn', (e, el) => { if (e.key !== 'Enter' || e.shiftKey) return false; e.preventDefault(); $('gSend').click(); }, 'generate');
LK.on('click', '#gSend', () => { const el = $('gIn'), t = el.value.trim(); if (!t || G.busy) return; el.value = ''; $('gCount').textContent = '0 / 300';
  if (G.step === 'shape'){ gUser(t); if (parseBrief(t)){ if (G.done.shape){ G.step = 'shape'; nextStep(); } else gBot('Noted. Tap “Choose shape” to confirm the plot and main door.'); } else gBot('Tap “Choose shape”, or type the plot like 30x40 east facing.'); renderGen(); return; }
  gAnswer(t); }, 'generate');
LK.on('input', '#gIn', (e, el) => { $('gCount').textContent = el.value.length + ' / 300'; }, 'generate');
LK.screen('generate', {show(){ if (!G || G.opts && G.pid !== S.cur && !S.projects.some(p => p.id === G.pid)) newBrief(); renderGen(); }});
