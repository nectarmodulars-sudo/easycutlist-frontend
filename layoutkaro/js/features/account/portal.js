/* LayoutKaro · when opened from the Nectar website (/lk/ after employee login).
   Inside the Nectar portal (an iframe): the portal has its own menu, so nothing is added here, and
   window.LKB lets the portal list projects, open a quotation, start a new one and link a project to an order.
   Opened on its own at /lk/: side-menu entries for the portal and logging out.
   ?go=quote|crm|studio opens that screen first.
   Uses: account/sidebar (SIDE_MENU), store (S, P, LK.save, freshProject), projects (startProject), plan (blankPlan), pricing (totals, qLoad).
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
if (location.pathname.startsWith('/lk/')){
  const inPortal = window.top !== window;
  const so = SIDE_MENU.findIndex(m => m.k === 'signout'); if (so >= 0) SIDE_MENU.splice(so, 1); // the website's Log out replaces LayoutKaro's own sign-out
  if (!inPortal) SIDE_MENU.push({sep: 'Nectar'},
    {k: 'portal', icon: '⌂', label: 'Nectar portal', run(){ location.href = '/portal'; }},
    {k: 'logout', icon: '⎋', label: 'Log out', run(){ fetch('/api/logout', {method: 'POST'}).finally(() => location.href = '/login'); }});

  const quoteOf = p => { if (!p.read) return 0; const keep = S.cur;
    try { S.cur = p.id; return Math.round(totals().total); } catch (e) { return 0; } finally { S.cur = keep; try { qLoad(); } catch (e) {} } };
  const open = (id, screen) => { const p = S.projects.find(x => x.id === id); if (!p) return false; S.cur = id;
    if (!p.read || screen === 'plan') go('plan'); else if (screen === 'quote') go('quote'); else { if (typeof ST !== 'undefined') ST.is3d = false; go('studio'); if (screen === '3d') setTimeout(() => { if (typeof set3d === 'function') set3d(true); }, 80); }
    return true; };
  window.LKB = {
    projects: () => S.projects.map(p => ({id: p.id, name: p.name, status: p.status, upd: p.upd, read: !!p.read, order: p.order || '',
      phone: (p.cust && p.cust.phone) || '', total: quoteOf(p), vers: (p.vers || []).length})),
    open,
    screen: s => go(s),
    // new quotation without a plan (same as Quotation → New quotation): units are added room by room
    newQuote(o){ o = o || {}; const name = String(o.name || '').trim() || 'Customer', site = String(o.site || '').trim();
      const rooms = String(o.rooms || 'Kitchen').split(',').map(x => x.trim()).filter(Boolean);
      const p = startProject(name + (site ? ' · ' + site : ''), blankPlan(), true);
      p.quoteOnly = true; p.client = name; p.cust = {name, phone: String(o.phone || ''), site}; p.qrooms = rooms.length ? rooms : ['Kitchen'];
      if (o.orderId) p.order = String(o.orderId);
      LK.save(); go('quote'); return p.id; },
    link(id, orderId){ S.projects.forEach(p => { if (p.order === orderId) delete p.order; }); const p = S.projects.find(x => x.id === id); if (p) p.order = orderId; LK.save(); return !!p; },
    unlink(orderId){ S.projects.forEach(p => { if (p.order === orderId) delete p.order; }); LK.save(); }
  };
  const first = new URLSearchParams(location.search).get('go');
  if (first) window.addEventListener('load', () => setTimeout(() => { try { if (first === 'quote' && !(P() && P().read)) go('crm'); else go(first); } catch (e) {} }, 50));
}
