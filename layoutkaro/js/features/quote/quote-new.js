/* LayoutKaro · Quote · new quote
   A quotation without a plan: customer, site and room names; units are added room by room.
   Uses: features/projects (startProject), quote-screen
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---- new quote without a plan ----
LK.on('click', '#qNew', () => {
  modal(`<div class="mb"><div class="row" style="justify-content:space-between;align-items:center"><h3>New quotation</h3><button class="btn sm" data-close aria-label="Close">✕</button></div>
    <p style="margin:0;color:var(--ink2);font-size:13px">No plan needed. Add units room by room; each gets its 3D picture in the PDF. You can add a plan later.</p>
    <label class="co-f">Customer name *<input class="t" id="nqName" placeholder="e.g. Mr. Deshpande"></label>
    <label class="co-f">Site / project<input class="t" id="nqSite" placeholder="e.g. 2BHK, Baner"></label>
    <label class="co-f">Rooms (comma separated)<input class="t" id="nqRooms" value="Kitchen, Hall, Bedroom 1, Bedroom 2"></label>
    <div class="row"><button class="btn" data-close>Cancel</button><button class="btn gold" id="nqGo">Create quotation</button></div></div>`);
  setTimeout(() => $('nqName').focus(), 50);
}, 'quote');
LK.on('click', '#nqGo', () => {
  const name = $('nqName').value.trim(), site = $('nqSite').value.trim(); if (!name){ toast('Add the customer name.'); return; }
  const rooms = $('nqRooms').value.split(',').map(x => x.trim()).filter(Boolean);
  const p = startProject(name + (site ? ' · ' + site : ''), blankPlan(), true);
  p.quoteOnly = true; p.client = name; p.cust = {name}; p.qrooms = rooms.length ? rooms : ['Kitchen'];
  closeModal(); LK.save(); go('quote'); toast('Quotation started. Use + Add line in a room to add units.');
}, 'quote');
