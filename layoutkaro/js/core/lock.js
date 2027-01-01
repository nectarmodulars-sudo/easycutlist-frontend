/* LayoutKaro · project lock
   Free preview vs unlocked project. One credit unlocks the quotation, cutting list, PDF and DXF for a project.
   Loaded as a classic script: top-level names are shared with the other app scripts. */
'use strict';
function lockPane(el, title){
  const locked = !P().unlocked;
  el.classList.toggle('locked', locked);
  let ov = el.querySelector('.lockov'); if (ov) ov.remove();
  if (locked){ ov = document.createElement('div'); ov.className = 'lockov'; ov.innerHTML = lockCard(title); el.appendChild(ov); }
}
function lockCard(title){
  return `<div class="lockcard"><h3>🔒 ${title}</h3><p>Your layouts and 3D are free. One credit unlocks everything for this project:</p>
    <ul><li>Full quotation with totals and PDF</li><li>Cutting list → Optimizer</li><li>Share link, DXF export</li><li>Unlimited edits and revisions for 60 days</li></ul>
    <button class="btn gold" data-unlock>Unlock · 1 credit (you have ${S.credits})</button>${S.credits ? '' : '<button class="btn" data-s="credits">Buy credits</button>'}</div>`;
}

LK.on('click', '[data-unlock]', () => {
  if (S.credits < 1){ go('credits'); toast('No credits left. Pick a pack below.'); return; }
  LK.api.unlock(P().id).then(() => {
    setCredits(S.credits - 1); P().unlocked = true; addLedger('Unlocked: ' + P().name, -1, 'you'); closeModal(); LK.save();
    toast('Unlocked. Quotation, cutting list, PDF and DXF are ready.');
    const def = LK.screens[S.screen]; if (def && def.show) def.show();
  }).catch(err => toast('Could not unlock: ' + err.message));
}, 'unlock');
