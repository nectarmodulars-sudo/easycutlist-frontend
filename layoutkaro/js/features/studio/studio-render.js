/* LayoutKaro · Studio · drawing the plan
   renderCanvas(): rooms, units, loose furniture, walls, openings, labels, the selected piece's handles and
   clearance dimensions, and live previews. Also used for exports (planSvgForExport) and the quote side panel.
   Uses: studio-core
   Classic script: top-level names are shared with the other app scripts. */
'use strict';
// ---------- render ----------
function renderCanvas(T){
  T = T || stTarget(); const s = T.svg; if (!s || (ST.is3d && !T.export)) return;
  if (!ST.view) stFit();
  syncPlan();
  const vb = stViewBox(T), k = ST.view.k, fs = 11.5/k, lw = 1/k, pl = PLAN(), sel = ST.sel || {};
  s.setAttribute('viewBox', vb.join(' '));
  let o = `<defs><pattern id="stDots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="${Math.max(.5, 1.1/k)}" fill="#3B3B44"/></pattern>
    <marker id="stArr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 2 L5 5 L0 8" fill="none" stroke="#38BDF8" stroke-width="1.6"/></marker></defs>
    <rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="url(#stDots)" data-k="bg"/>`;
  // rooms
  // floors run under half the wall on each side, so a wall that is shortened or removed leaves open floor, not a dark gap
  const fe = (pl.wallT || 4.5)/2;
  pl.rooms.forEach(r => { const [x,y,w,h] = r.r, on = sel.k==='room' && sel.id===r.id;
    o += `<rect x="${x-fe}" y="${y-fe}" width="${w+2*fe}" height="${h+2*fe}" fill="${roomTint(r)}" data-k="room" data-id="${r.id}"/>`;
    if (on) o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#38BDF8" fill-opacity=".14" stroke="#38BDF8" stroke-width="${2*lw}" pointer-events="none"/>`; });
  // furniture
  if (UNIT.furn){
    const all0 = allPieces(); LOOSE().forEach(l => { const on = sel.k==='loose' && sel.id===l.id;
      o += `<g data-k="loose" data-id="${l.id}" class="st-pc"><rect x="${l.x}" y="${l.y}" width="${l.w}" height="${l.d}" rx="${Math.min(3,l.w/6)}" fill="${clashWith(l, all0) ? '#FFD3DC' : '#C9CDD3'}" stroke="${clashWith(l, all0) ? '#FF6B8A' : on?'#ECB22E':'#8E96A3'}" stroke-width="${(on?2.2:1)*lw}"/>${looseGlyph(l, lw)}
        ${Math.min(l.w,l.d) > 18/k*2 ? `<text x="${l.x+l.w/2}" y="${l.y+l.d/2}" font-size="${Math.min(fs*.85, l.w/7)}" class="st-tx2">${esc(l.name.split(',')[0])}</text>` : ''}</g>`; });
    const its = ITEMS(), order = its.filter(i => i.type!=='wall').concat(its.filter(i => i.type==='wall'));
    const all = allPieces();
    order.forEach(it => { const [x,y,w,h] = itemRect(it), on = sel.k==='item' && sel.id===it.id, hung = it.type==='wall', c = lam(it.lam).c, bad = clashWith(it, all);
      const fx = {N:[x,y+h-1.2,w,1.2], S:[x,y,w,1.2], E:[x,y,1.2,h], W:[x+w-1.2,y,1.2,h]}[it.face];
      const dark = ['#EEEAE2','#8FA58A','#A9733C'].includes(c);
      o += `<g data-k="item" data-id="${it.id}" class="st-pc"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${hung?'#ECB22E':c}" fill-opacity="${hung?.08:.92}" stroke="${bad?'#FF6B8A':on?'#ECB22E':(hung?'#C9962A':'#6B5428')}" stroke-width="${(on||bad?2.4:1)*lw}" ${hung?`stroke-dasharray="${4*lw} ${3*lw}"`:''}/>
        ${frontMark(it, x, y, w, h, lw, hung)}${itemGlyph(it, x, y, w, h, lw)}
        ${Math.min(w,h) > 16/k ? `<text x="${x+w/2}" y="${y+h/2}" font-size="${Math.min(fs*.82, Math.max(w,h)/9)}" class="${hung||dark?'st-tx2':'st-tx'}" ${h > w*1.6 ? `transform="rotate(-90 ${x+w/2} ${y+h/2})"` : ''}>${esc(shortName(it.name))}</text>` : ''}</g>`; });
  }
  // walls
  pl.walls.forEach(w => { const on = sel.k==='wall' && sel.id===w.id;
    wallPieces(w).forEach(([u0,u1]) => { o += `<polygon points="${poly([wP(w,u0,-w.t/2), wP(w,u1,-w.t/2), wP(w,u1,w.t/2), wP(w,u0,w.t/2)])}" fill="${w.inv?'none':(on?'#ECB22E':'#151517')}" stroke="${w.inv?'#8E96A3':(on?'#ECB22E':'#5A5A63')}" stroke-width="${lw}" ${w.inv?`stroke-dasharray="${5*lw} ${4*lw}"`:''} data-k="wall" data-id="${w.id}"/>`; });
    if (w.inv) o += `<line x1="${w.a[0]}" y1="${w.a[1]}" x2="${w.b[0]}" y2="${w.b[1]}" stroke="transparent" stroke-width="${Math.max(w.t, 10/k)}" data-k="wall" data-id="${w.id}"/>`; });
  // snap guides while dragging: the side a piece stuck to
  (ST.guides || []).forEach(([ax, v]) => { o += ax ? `<line x1="${vb[0]}" y1="${v}" x2="${vb[0]+vb[2]}" y2="${v}" stroke="#FF4FD8" stroke-width="${lw}" stroke-dasharray="${4*lw} ${3*lw}" pointer-events="none"/>`
    : `<line x1="${v}" y1="${vb[1]}" x2="${v}" y2="${vb[1]+vb[3]}" stroke="#FF4FD8" stroke-width="${lw}" stroke-dasharray="${4*lw} ${3*lw}" pointer-events="none"/>`; });
  // openings
  pl.openings.forEach(op => { const w = pl.walls.find(x => x.id===op.wall); if (w) o += opSvg(op, w, lw, sel.k==='op' && sel.id===op.id); });
  // labels
  if (UNIT.labels) pl.rooms.forEach(r => { const [x,y,w,h] = r.r; if (Math.min(w,h)*k < 46) return;
    o += `<text x="${x+w/2}" y="${y+h/2 - fs*.55}" font-size="${fs}" class="st-lb">${esc(r.name)}</text><text x="${x+w/2}" y="${y+h/2 + fs*.75}" font-size="${fs*.85}" class="st-lb2">${UNIT.dims ? ftinOrMm(w) + ' × ' + ftinOrMm(h) : fmtArea(w*h)}</text>`; });
  o += selDims(lw, fs) + selHandles(lw);
  o += stOverlay(lw, fs);
  s.innerHTML = LK.pipe('studio.svg', o, T, k);   // features add their own layers (cameras)
  const c = $('stCompass'); if (c) c.style.transform = `rotate(${pl.north||0}deg)`;
}
const ftinOrMm = v => UNIT.mode === 'mm' ? fmt(mmOf(v)) : ftin(v);
const shortName = n => n.replace(/\(.*?\)/g,'').replace('Kitchen ','').replace(' unit','').trim().split(' ').slice(0,3).join(' ');
function itemGlyph(it, x, y, w, h, lw){
  if (it.type==='bed'){ const ns = it.face==='N'||it.face==='S', head = it.face; const pw = ns ? w*.4 : h*.4;
    let s = ''; if (head==='N') s += `<rect x="${x+w*.07}" y="${y+3}" width="${w*.38}" height="${Math.min(10,h*.12)}" rx="2" fill="#fff" fill-opacity=".85"/><rect x="${x+w*.55}" y="${y+3}" width="${w*.38}" height="${Math.min(10,h*.12)}" rx="2" fill="#fff" fill-opacity=".85"/>`;
    if (head==='S') s += `<rect x="${x+w*.07}" y="${y+h-3-Math.min(10,h*.12)}" width="${w*.38}" height="${Math.min(10,h*.12)}" rx="2" fill="#fff" fill-opacity=".85"/><rect x="${x+w*.55}" y="${y+h-3-Math.min(10,h*.12)}" width="${w*.38}" height="${Math.min(10,h*.12)}" rx="2" fill="#fff" fill-opacity=".85"/>`;
    if (head==='W') s += `<rect x="${x+3}" y="${y+h*.07}" width="${Math.min(10,w*.12)}" height="${h*.38}" rx="2" fill="#fff" fill-opacity=".85"/><rect x="${x+3}" y="${y+h*.55}" width="${Math.min(10,w*.12)}" height="${h*.38}" rx="2" fill="#fff" fill-opacity=".85"/>`;
    if (head==='E') s += `<rect x="${x+w-3-Math.min(10,w*.12)}" y="${y+h*.07}" width="${Math.min(10,w*.12)}" height="${h*.38}" rx="2" fill="#fff" fill-opacity=".85"/><rect x="${x+w-3-Math.min(10,w*.12)}" y="${y+h*.55}" width="${Math.min(10,w*.12)}" height="${h*.38}" rx="2" fill="#fff" fill-opacity=".85"/>`;
    return s; }
  if (it.type==='wardrobe' && it.slide){ const ns = it.face==='N'||it.face==='S'; return ns ? `<line x1="${x+2}" y1="${y+h/2}" x2="${x+w-2}" y2="${y+h/2}" stroke="#000" stroke-opacity=".35" stroke-width="${lw}"/>` : `<line x1="${x+w/2}" y1="${y+2}" x2="${x+w/2}" y2="${y+h-2}" stroke="#000" stroke-opacity=".35" stroke-width="${lw}"/>`; }
  if (it.type==='base' && it.extra==='sink'){ const cx = x+w*.6, cy = y+h/2; return `<rect x="${cx-9}" y="${cy-7}" width="18" height="14" rx="3" fill="#D7DCE2" stroke="#7D8794" stroke-width="${lw}"/>`; }
  if (it.type==='base' && it.extra==='hob'){ const cx = x+w/2, cy = y+h/2; return `<circle cx="${cx-6}" cy="${cy}" r="4.5" fill="none" stroke="#222" stroke-width="${1.4*lw}"/><circle cx="${cx+6}" cy="${cy}" r="4.5" fill="none" stroke="#222" stroke-width="${1.4*lw}"/>`; }
  return '';
}
function looseGlyph(l, lw){
  if (l.kind==='dining') return `<rect x="${l.x+4}" y="${l.y+4}" width="${l.w-8}" height="${l.d-8}" rx="2" fill="#B7A387"/>`;
  if (l.kind==='sofa'){ const a = l.w >= l.d, fl = l.rot === 180; return a ? `<rect x="${l.x+2}" y="${fl ? l.y+2 : l.y+l.d-9}" width="${l.w-4}" height="7" rx="2" fill="#A9B0BA"/>` : `<rect x="${fl ? l.x+l.w-9 : l.x+2}" y="${l.y+2}" width="7" height="${l.d-4}" rx="2" fill="#A9B0BA"/>`; }
  if (l.kind==='plant') return `<circle cx="${l.x+l.w/2}" cy="${l.y+l.d/2}" r="${l.w/2.4}" fill="#5D8A55"/>`;
  return '';
}
function opSvg(op, w, lw, on){
  const t = w.t, a = op.s, b = op.s + op.w, col = on ? '#ECB22E' : '#38BDF8';
  let s = `<g data-k="op" data-id="${op.id}" class="st-pc"><polygon points="${poly([wP(w,a,-t/2), wP(w,b,-t/2), wP(w,b,t/2), wP(w,a,t/2)])}" fill="${isDoor(op) ? '#F4F1EA' : '#DCEEF8'}" stroke="${col}" stroke-width="${(on?2:1)*lw}"/>`;
  if (!isDoor(op)){ s += `<line x1="${wP(w,a,0)[0]}" y1="${wP(w,a,0)[1]}" x2="${wP(w,b,0)[0]}" y2="${wP(w,b,0)[1]}" stroke="${col}" stroke-width="${lw}"/>`;
    if (op.type==='slidewin') s += `<line x1="${wP(w,a,-t/5)[0]}" y1="${wP(w,a,-t/5)[1]}" x2="${wP(w,(a+b)/2+4,-t/5)[0]}" y2="${wP(w,(a+b)/2+4,-t/5)[1]}" stroke="${col}" stroke-width="${lw}"/><line x1="${wP(w,(a+b)/2-4,t/5)[0]}" y1="${wP(w,(a+b)/2-4,t/5)[1]}" x2="${wP(w,b,t/5)[0]}" y2="${wP(w,b,t/5)[1]}" stroke="${col}" stroke-width="${lw}"/>`; }
  else if (hasLeaf(op)){ const sd = op.side >= 0 ? 1 : -1, hu = op.hinge ? b : a, fu = op.hinge ? a : b, v0 = sd*t/2, hp = wP(w,hu,v0), tip = wP(w,hu,v0 + sd*op.w), fp = wP(w,fu,v0);
    const sweep = (sd > 0) !== !!op.hinge ? 1 : 0;
    s += `<line x1="${hp[0]}" y1="${hp[1]}" x2="${tip[0]}" y2="${tip[1]}" stroke="${on?'#ECB22E':'#2B2B30'}" stroke-width="${2*lw}"/><path d="M${tip[0]} ${tip[1]} A ${op.w} ${op.w} 0 0 ${sweep} ${fp[0]} ${fp[1]}" fill="none" stroke="#7D8794" stroke-width="${lw}" stroke-dasharray="${3*lw} ${2*lw}"/>`; }
  else if (op.type==='sliding' || op.type==='pocket' || op.type==='french'){ s += `<line x1="${wP(w,a,-t/5)[0]}" y1="${wP(w,a,-t/5)[1]}" x2="${wP(w,(a+b)/2+3,-t/5)[0]}" y2="${wP(w,(a+b)/2+3,-t/5)[1]}" stroke="#2B2B30" stroke-width="${2*lw}"/><line x1="${wP(w,(a+b)/2-3,t/5)[0]}" y1="${wP(w,(a+b)/2-3,t/5)[1]}" x2="${wP(w,b,t/5)[0]}" y2="${wP(w,b,t/5)[1]}" stroke="#2B2B30" stroke-width="${2*lw}"/>`; }
  return s + '</g>';
}
// dimension line with label (plan inches)
function dimLine(x1, y1, x2, y2, label, lw, fs){
  const mx = (x1+x2)/2, my = (y1+y2)/2, L = Math.hypot(x2-x1, y2-y1); if (L < .5) return '';
  const tw = label.length * fs * .58 + fs*.6;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#38BDF8" stroke-width="${1.2*lw}" marker-start="url(#stArr)" marker-end="url(#stArr)"/>
    <rect x="${mx - tw/2}" y="${my - fs*.7}" width="${tw}" height="${fs*1.4}" rx="${fs*.3}" fill="#0E2A38"/><text x="${mx}" y="${my}" font-size="${fs*.9}" class="st-dim">${label}</text>`;
}
// shutter side of a unit: a thick front edge plus an arrow pointing out into the room
function frontMark(it, x, y, w, h, lw, hung){
  const f = it.face, t = Math.max(1.4, 2.6*lw), a = Math.max(3, Math.min(Math.min(w, h) * .32, 9));
  const edge = {N:[x, y+h-t, w, t], S:[x, y, w, t], E:[x, y, t, h], W:[x+w-t, y, t, h]}[f];
  const c = {N:[x+w/2, y+h], S:[x+w/2, y], E:[x, y+h/2], W:[x+w, y+h/2]}[f], dir = {N:[0,1], S:[0,-1], E:[-1,0], W:[1,0]}[f];
  const tip = [c[0] + dir[0]*a*.9, c[1] + dir[1]*a*.9], b1 = [c[0] - dir[1]*a*.6, c[1] + dir[0]*a*.6], b2 = [c[0] + dir[1]*a*.6, c[1] - dir[0]*a*.6];
  const col = hung ? '#C9962A' : '#111';
  return `<rect x="${edge[0]}" y="${edge[1]}" width="${edge[2]}" height="${edge[3]}" fill="${col}"/><polygon points="${b1} ${tip} ${b2}" fill="${col}" stroke="#fff" stroke-width="${lw}" class="st-front"><title>Shutters / opening side</title></polygon>`;
}
function selRect(){ const s = ST.sel, o = selObj(); if (!o || !s) return null; if (s.k === 'item') return itemRect(o); if (s.k === 'loose') return [o.x, o.y, o.w, o.d]; return null; }
// 8 resize handles on the selected unit / loose piece (2 round ones on a wall's ends)
function selHandles(lw){
  if (ST.drag && ST.drag.kind === 'pan') return '';
  if (ST.sel && ST.sel.k === 'wall'){ const w = selObj(); if (!w) return ''; const hs = 11 / ST.view.k;
    return [['a', w.a], ['b', w.b]].map(([k, q]) => `<circle data-k="handle" data-id="${k}" cx="${q[0]}" cy="${q[1]}" r="${hs/2}" fill="#fff" stroke="#ECB22E" stroke-width="${2*lw}" style="cursor:move"/>`).join(''); }
  const r = selRect(); if (!r) return '';
  const [x, y, w, h] = r, hs = 9 / ST.view.k;
  return [['nw',x,y],['n',x+w/2,y],['ne',x+w,y],['e',x+w,y+h/2],['se',x+w,y+h],['s',x+w/2,y+h],['sw',x,y+h],['w',x,y+h/2]]
    .map(([k, hx, hy]) => `<rect data-k="handle" data-id="${k}" x="${hx-hs/2}" y="${hy-hs/2}" width="${hs}" height="${hs}" rx="${hs/5}" fill="#fff" stroke="#ECB22E" stroke-width="${1.6*lw}" style="cursor:${k}-resize"/>`).join('');
}
function selDims(lw, fs){
  const o = selObj(); if (!o || ST.drag && ST.drag.kind === 'pan') return ''; const s = ST.sel; let out = '';
  if (s.k==='item' || s.k==='loose'){
    const r = s.k==='item' ? itemRect(o) : [o.x, o.y, o.w, o.d], c = clearances(r); if (!c) return '';
    const mx = r[0]+r[2]/2, my = r[1]+r[3]/2, [x,y,w,h] = c.room.r;
    if (c.L > .4) out += dimLine(x, my, r[0], my, fmtLen(c.L), lw, fs); if (c.R > .4) out += dimLine(r[0]+r[2], my, x+w, my, fmtLen(c.R), lw, fs);
    if (c.T > .4) out += dimLine(mx, y, mx, r[1], fmtLen(c.T), lw, fs); if (c.B > .4) out += dimLine(mx, r[1]+r[3], mx, y+h, fmtLen(c.B), lw, fs);
    out += `<text x="${r[0]+r[2]/2}" y="${r[1]-fs*.9}" font-size="${fs*.85}" class="st-dim2">${fmtLen(r[2])} × ${fmtLen(r[3])}</text>`;
  } else if (s.k==='op'){
    const w = PLAN().walls.find(x => x.id===o.wall); if (!w) return ''; const L = wLen(w), [ea, eb] = wallJointExt(w), v = w.t/2 + 14/ST.view.k;
    const segs = []; PLAN().openings.filter(x => x.wall===w.id && x.id!==o.id).forEach(x => segs.push(x.s, x.s+x.w));
    const left = Math.max(-ea + (ea ? w.t : 0) - (ea ? w.t/2 : 0), ...segs.filter(u => u <= o.s)), right = Math.min(L + eb - (eb ? w.t : 0) + (eb ? w.t/2 : 0), ...segs.filter(u => u >= o.s+o.w));
    const p0 = wP(w, left, v), p1 = wP(w, o.s, v), p2 = wP(w, o.s+o.w, v), p3 = wP(w, right, v);
    out += dimLine(p0[0], p0[1], p1[0], p1[1], fmtLen(o.s-left), lw, fs) + dimLine(p2[0], p2[1], p3[0], p3[1], fmtLen(right-o.s-o.w), lw, fs) + dimLine(p1[0], p1[1], p2[0], p2[1], fmtLen(o.w), lw, fs);
  } else if (s.k==='wall'){
    const v = o.t/2 + 16/ST.view.k, p0 = wP(o, 0, -v), p1 = wP(o, wLen(o), -v); out += dimLine(p0[0], p0[1], p1[0], p1[1], fmtLen(wLen(o)), lw, fs);
  } else if (s.k==='room'){
    const [x,y,w,h] = o.r, g = 16/ST.view.k; out += dimLine(x, y-g, x+w, y-g, fmtLen(w), lw, fs) + dimLine(x-g, y, x-g, y+h, fmtLen(h), lw, fs);
  }
  return out;
}
// live previews: wall being drawn, room being dragged, piece being placed
function stOverlay(lw, fs){
  let o = '';
  if (ST.draw && ST.draw.pts.length){ const p = ST.draw.pts, c = ST.draw.cur || p[p.length-1];
    o += `<polyline points="${poly(p.concat([c]))}" fill="none" stroke="#ECB22E" stroke-width="${PLAN().wallT}" stroke-opacity=".55" stroke-linejoin="miter"/>`;
    const a = p[p.length-1]; o += dimLine(a[0], a[1], c[0], c[1], fmtLen(Math.hypot(c[0]-a[0], c[1]-a[1])), lw, fs);
    p.forEach(q => o += `<circle cx="${q[0]}" cy="${q[1]}" r="${3*lw}" fill="#ECB22E"/>`); }
  if (ST.drag && ST.drag.kind==='roomdraw' && ST.drag.cur){ const [x0,y0] = ST.drag.start, [x1,y1] = ST.drag.cur, x = Math.min(x0,x1), y = Math.min(y0,y1), w = Math.abs(x1-x0), h = Math.abs(y1-y0);
    o += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ECB22E" fill-opacity=".12" stroke="#ECB22E" stroke-width="${2*lw}"/>` + dimLine(x, y-12/ST.view.k, x+w, y-12/ST.view.k, fmtLen(w), lw, fs) + dimLine(x-12/ST.view.k, y, x-12/ST.view.k, y+h, fmtLen(h), lw, fs); }
  if (ST.place && ST.place.ghost){ const g = ST.place.ghost;
    if (g.op){ const w = PLAN().walls.find(x => x.id===g.wall); if (w) o += opSvg(Object.assign({id:'ghost', s:g.s}, g.op), w, lw, true); }
    else { const c = g.bad ? '#FF6B8A' : '#ECB22E'; o += `<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.d}" fill="${c}" fill-opacity=".35" stroke="${c}" stroke-width="${2*lw}"/>` + (g.bad ? `<text x="${g.x+g.w/2}" y="${g.y-fs*.9}" font-size="${fs*.85}" class="st-dim2" style="fill:#FF6B8A">Overlaps · click to place anyway</text>` : ''); } }
  return o;
}
