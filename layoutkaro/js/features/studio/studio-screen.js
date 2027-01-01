/* LayoutKaro · Studio · tools, keys, screen
   Tool switching, keyboard shortcuts, toolbar buttons and the Studio screen registration.
   Uses: all studio-* files
   Emits: studio.shown (each time the Studio opens).
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- tools ----------
function setTool(t, keepPlace){
  ST.tool = t; if (!keepPlace) cancelPlace(); if (t !== 'wall') ST.draw = null;
  document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === t)));
  const hint = {wall:'Click to start a wall, click again for each corner · double-click or Esc to finish', room:'Drag a rectangle for the ' + (ST.roomType ? ROOM_TYPE[ST.roomType].l.toLowerCase() : 'room') + ' (inside size)', pan:'Drag to move around · scroll to zoom'}[t];
  if (!ST.place){ $('stHint').hidden = !hint; if (hint) $('stHint').textContent = hint; }
  const s = stSvg(); if (s) s.style.cursor = t === 'pan' ? 'grab' : (t === 'wall' || t === 'room') ? 'crosshair' : 'default';
  LK.emit('studio.tool', t);
}

function bindStudio(){
  const s = stSvg(); if (!s || s.dataset.bound) return; s.dataset.bound = 1;
  s.addEventListener('pointerdown', e => { try { stDown(e); } catch (err) { LK.fail('studio', err); } });
  s.addEventListener('pointermove', e => { try { stMove(e); } catch (err) { LK.fail('studio', err); } });
  s.addEventListener('pointerup', e => { try { stUp(e); } catch (err) { LK.fail('studio', err); } });
  s.addEventListener('dblclick', () => { if (ST.tool === 'wall') { endDraw(); afterEdit(); } });
  s.addEventListener('wheel', e => { try { stWheel(e); } catch (err) {} }, {passive:false});
  window.addEventListener('resize', () => { if (S.screen === 'studio' && !ST.is3d) renderCanvas(); });
}
LK.on('keydown', null, e => {
  if (S.screen !== 'studio' || e.target.matches('input,select,textarea')) return false;
  const k = e.key, ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && (k === 'z' || k === 'Z') && !e.shiftKey){ e.preventDefault(); if (undo()){ ST.sel = null; afterEdit(); toast('Undone.'); } return; }
  if (ctrl && (k === 'y' || k === 'Y' || ((k === 'z' || k === 'Z') && e.shiftKey))){ e.preventDefault(); if (redo()){ ST.sel = null; afterEdit(); toast('Redone.'); } return; }
  if (ST.walk) return false;
  if (k === 'Escape'){ if (ST.place) cancelPlace(); else if (ST.draw){ endDraw(); afterEdit(); } else if (ST.tool !== 'select') setTool('select'); else select(null); closeStMenu(); renderCanvas(); return; }
  if (k === 'Delete' || k === 'Backspace'){ if (ST.sel){ e.preventDefault(); removeSel(); } return; }
  if (k === 'r' || k === 'R'){ if (ST.sel) rotateSel(); return; }
  if (k === 's' || k === 'S'){ setTool('select'); return; } if (k === 'd' || k === 'D'){ setTool('wall'); return; } if (k === 'm' || k === 'M'){ setTool('pan'); return; }
  if (k === ' '){ ST.space = true; return; }
  return false;
}, 'studio');
document.addEventListener('keyup', e => { if (e.key === ' ') ST.space = false; });
LK.on('click', '[data-tool]', (e, el) => { closeStMenu(); setTool(el.dataset.tool); }, 'studio');
LK.on('click', '#stUndo', () => { if (undo()){ ST.sel = null; afterEdit(); } else toast('Nothing to undo.'); }, 'studio');
LK.on('click', '#stRedo', () => { if (redo()){ ST.sel = null; afterEdit(); } else toast('Nothing to redo.'); }, 'studio');
LK.on('click', '#stZin', () => zoomBy(1.25), 'studio');
LK.on('click', '#stZout', () => zoomBy(.8), 'studio');
LK.on('click', '#stZfit', () => { if (ST.is3d){ if (R1 && !ST.walk) frameRoom('all'); return; } stFit(); renderCanvas(); }, 'studio');
LK.on('click', '[data-act="del"]', () => removeSel(), 'studio');
LK.on('click', '[data-act="rot"]', () => rotateSel(), 'studio');

LK.screen('studio', {show(){
  syncPlan(); bindStudio(); HIST.u = []; HIST.r = [];
  const hd = document.querySelector('.top'); if (hd) document.documentElement.style.setProperty('--hdr', hd.offsetHeight + 'px');
  if (ST.proj !== S.cur){ ST.proj = S.cur; ST.view = null; ST.sel = null; }
  if (!byId(selId) && ITEMS()[0]) selId = ITEMS()[0].id;
  requestAnimationFrame(() => { if (!ST.view) stFit(); setTool(ST.tool === 'room' ? 'select' : ST.tool); if (ST.is3d) show3dStudio(true); else renderCanvas(); renderStPanel(); renderStLeft(); });

  LK.emit('studio.shown', P());}});
