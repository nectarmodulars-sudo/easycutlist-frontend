/* LayoutKaro · Quote · move to room
   Right-click a quote line: move it to another room, or to a new room you name. For units from the layout this only
   changes where the line is listed in the quote and PDF (it.qRoom); the unit stays where it stands in the plan.
   Uses: quote-screen (qTable), quote-edit (qRedraw, pushUndo), engine/pricing (qRoomOf), studio.css (.st-ctx menu look)
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
const QM = {k: null};   // 'i<id>' layout unit or 'x<id>' extra line
function qmRooms(){
  return [...new Set([...(PLAN && PLAN() ? (PLAN().rooms || []).map(r => r.name) : []), ...(P().qrooms || []), ...QITEMS().map(qRoomOf), ...QX().map(x => x.room)].filter(Boolean))];
}
function qmTarget(){ const k = QM.k; if (!k) return null; return k[0] === 'i' ? QITEMS().find(i => String(i.id) === k.slice(1)) : QX().find(x => String(x.id) === k.slice(1)); }
function qmClose(){ const m = $('qmMenu'); if (m) m.hidden = true; }
function qmOpen(e, k){
  QM.k = k; const o = qmTarget(); if (!o) return; e.preventDefault();
  const cur = k[0] === 'i' ? qRoomOf(o) : o.room, home = k[0] === 'i' && o.qRoom && o.qRoom !== o.room ? o.room : null;
  let m = $('qmMenu'); if (!m){ m = document.createElement('div'); m.id = 'qmMenu'; m.className = 'st-ctx qm-menu'; m.setAttribute('role', 'menu'); document.body.appendChild(m); }
  m.innerHTML = `<div class="qm-h">${esc(o.name || 'Item')}<small>in ${esc(cur || 'Other')}</small></div><div class="qm-l">Move to room</div>
    ${qmRooms().filter(r => r !== cur).map(r => `<button type="button" role="menuitem" data-qmv="${esc(r)}"><span>→</span>${esc(r)}${r === home ? '<kbd>where it stands</kbd>' : ''}</button>`).join('')}
    <hr><button type="button" role="menuitem" data-qmnew><span>＋</span>New room…</button>`;
  m.hidden = false; const W = m.offsetWidth, H = m.offsetHeight;
  m.style.left = Math.min(e.clientX, innerWidth - W - 8) + 'px'; m.style.top = Math.max(8, Math.min(e.clientY, innerHeight - H - 8)) + 'px';
}
function qmMove(room){
  const o = qmTarget(); qmClose(); if (!o || !room) return; pushUndo();
  if (QM.k[0] === 'i'){ if (room === o.room) delete o.qRoom; else o.qRoom = room; } else o.room = room;
  qRedraw(); toast(`Moved “${o.name || 'item'}” to ${room}.` + (QM.k[0] === 'i' && o.qRoom ? ' (Quote only: the unit stays in its place on the plan.)' : ''));
}
document.addEventListener('contextmenu', e => { if (S.screen !== 'quote' || !e.target.closest) return;
  const tr = e.target.closest('#qt tr[data-row], #qt tr[data-xrow]'); if (!tr || e.target.closest('input,select,textarea')) return;
  qmOpen(e, tr.dataset.row ? 'i' + tr.dataset.row : 'x' + tr.dataset.xrow); });
document.addEventListener('pointerdown', e => { const m = $('qmMenu'); if (m && !m.hidden && !m.contains(e.target)) qmClose(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') qmClose(); });
LK.on('click', '[data-qmv]', (e, el) => qmMove(el.dataset.qmv), 'quote');
LK.on('click', '[data-qmnew]', () => { qmClose();
  modal(`<div class="mb co-m"><div class="row" style="justify-content:space-between;align-items:center"><h3>Move to a new room</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <label class="co-f">Room name<input class="t" id="qmName" placeholder="e.g. Guest bedroom" maxlength="40"></label>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" id="qmNewOk">Create and move</button></div></div>`);
  setTimeout(() => $('qmName') && $('qmName').focus(), 30); }, 'quote');
function qmNewOk(){ const v = ($('qmName').value || '').trim(); if (!v){ toast('Type a room name.'); return; }
  const p = P(); p.qrooms = p.qrooms || []; if (!p.qrooms.includes(v)) p.qrooms.push(v); closeModal(); qmMove(v); }
LK.on('click', '#qmNewOk', qmNewOk, 'quote');
LK.on('keydown', '#qmName', e => { if (e.key !== 'Enter') return false; qmNewOk(); }, 'quote');
