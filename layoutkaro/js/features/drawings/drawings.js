/* LayoutKaro · Drawings screen
   Room picker, view list, key plan and the drawing sheet.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
function renderDrawings(){
  const p = P(), rooms = PLAN().rooms.filter(r => !['passage','stair'].includes(r.type) && (ROOM_TYPE[r.type]||{}).g !== 'Outdoor').map(r => r.name);
  if (!rooms.includes(dwRoom)) dwRoom = rooms[0];
  if (!dwRoom){ $('dwRooms').innerHTML = ''; $('dwSheet').innerHTML = '<p style="color:var(--ink2)">Add rooms in the studio first.</p>'; $('dwKey').innerHTML = ''; $('dwViews').innerHTML = ''; return; }
  $('dwRooms').innerHTML = rooms.map(r => `<button data-dwroom="${r}" aria-pressed="${r===dwRoom}">${r}</button>`).join('');
  const V = viewsOf(dwRoom), v = V[dwView];
  $('dwViews').innerHTML = Object.keys(V).map(k => `<button type="button" class="vbtn" data-dwview="${k}" aria-pressed="${k===dwView}"><b>${k}</b><div>${V[k].t}<span>${V[k].n}</span></div></button>`).join('');
  $('dwTitle').textContent = `${dwRoom} · ${v.t} · ${v.n}`;
  $('dwKey').innerHTML = keyPlan(dwRoom);
  $('dwSheet').innerHTML = sheet(dwRoom, v, dwView);
}
LK.on('click', '[data-dwroom]', (e, el) => { dwRoom = el.dataset.dwroom; renderDrawings(); }, 'drawings');
LK.on('click', '[data-dwview]', (e, el) => { dwView = el.dataset.dwview; renderDrawings(); }, 'drawings');
LK.on('click', '#dwPdf, #dwDxf', (e, el) => { toast(P().unlocked ? 'PDF / DXF export is next on the build list.' : 'Unlock the project to download drawings without the PREVIEW mark.'); }, 'drawings');
LK.screen('drawings', {show: renderDrawings});
